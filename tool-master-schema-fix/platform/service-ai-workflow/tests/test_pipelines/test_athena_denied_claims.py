"""Tests for Athena denied-claims phase-1 discovery."""
# ruff: noqa: D103

from datetime import date
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest
from library_ai_athena_api import (
    AthenaClaim,
    AthenaDepartment,
    AthenaPagedResponse,
)

from app.models.denied_claims import DeniedClaim
from app.pipelines.denied_claims_remediation.athena.connection import (
    AthenaConnectionConfigurationError,
    AthenaConnectionResolver,
    AthenaConnectionSettings,
)
from app.pipelines.denied_claims_remediation.athena.cursor import (
    AthenaClaimsCursor,
    AthenaCursorError,
)
from app.pipelines.denied_claims_remediation.athena.normalizer import (
    AthenaDeniedClaimNormalizer,
)
from app.pipelines.denied_claims_remediation.athena.retriever import (
    AthenaDeniedClaimsRetrieverNode,
)
from app.pipelines.denied_claims_remediation.gateways import (
    VendorAwareDeniedClaimsRetrieverNode,
)


def _claim(
    claim_id: str = "6033",
    created: str = "07/01/2026",
    *,
    last_modified: str | None = "07/02/2026",
    procedure_transaction_id: str | None = None,
    transaction_id: str | None = None,
) -> AthenaClaim:
    payload = {"claimid": claim_id, "claimcreateddate": created}
    if last_modified is not None:
        payload["lastmodified"] = last_modified
    if procedure_transaction_id is not None:
        payload["procedures"] = [{"transactionid": procedure_transaction_id}]
    if transaction_id is not None:
        payload["transactionid"] = transaction_id
    return AthenaClaim.model_validate(payload)


@pytest.mark.asyncio
async def test_athena_connection_resolver_parses_practice_scoped_api_connection():
    connections_client = MagicMock()
    connections_client.get_connection = AsyncMock(
        return_value={
            "id": "athena-conn",
            "type": "api",
            "config": {
                "type": "api",
                "url": "https://api.preview.platform.athenahealth.com/v1/195900",
                "auth": {
                    "type": "oauth2_client_credentials",
                    "token_url": (
                        "https://api.preview.platform.athenahealth.com/oauth2/v1/token"
                    ),
                    "client_id": "client",
                    "client_secret": "secret",
                },
            },
            "last_processed_at": "2026-07-01T12:00:00Z",
        }
    )
    resolver = AthenaConnectionResolver(connections_client=connections_client)

    settings = await resolver.resolve("athena-conn")

    assert settings.base_url == "https://api.preview.platform.athenahealth.com"
    assert settings.practice_id == "195900"
    assert settings.scopes is None


@pytest.mark.asyncio
async def test_athena_connection_resolver_handles_wrapped_connection_shape():
    connections_client = MagicMock()
    connections_client.get_connection = AsyncMock(
        return_value={
            "id": "athena-conn",
            "last_processed_at": "2026-07-01T12:00:00Z",
            "properties": {
                "type": "api",
                "config": {
                    "type": "api",
                    "url": "https://api.platform.athenahealth.com/v1/195900",
                    "auth": {
                        "type": "oauth2_client_credentials",
                        "token_url": "https://api.platform.athenahealth.com/token",
                        "client_id": "client",
                        "client_secret": "secret",
                        "scope": "scope-one scope-two",
                    },
                },
            },
        }
    )
    resolver = AthenaConnectionResolver(connections_client=connections_client)

    settings = await resolver.resolve("athena-conn")

    assert settings.base_url == "https://api.platform.athenahealth.com"
    assert settings.practice_id == "195900"
    assert settings.scopes == ("scope-one scope-two",)
    assert settings.last_processed_at == "2026-07-01T12:00:00Z"


@pytest.mark.asyncio
async def test_athena_connection_resolver_accepts_base_url_with_practice_id():
    connections_client = MagicMock()
    connections_client.get_connection = AsyncMock(
        return_value={
            "id": "athena-conn",
            "type": "api",
            "config": {
                "type": "api",
                "url": "https://api.preview.platform.athenahealth.com",
                "practice_id": "195900",
                "auth": {
                    "type": "oauth2_client_credentials",
                    "token_url": "https://tokens.example/token",
                    "client_id": "client",
                    "client_secret": "secret",
                },
            },
        }
    )
    resolver = AthenaConnectionResolver(connections_client=connections_client)

    settings = await resolver.resolve("athena-conn")

    assert settings.base_url == "https://api.preview.platform.athenahealth.com"
    assert settings.practice_id == "195900"


@pytest.mark.asyncio
async def test_athena_connection_resolver_rejects_non_api_connection():
    connections_client = MagicMock()
    connections_client.get_connection = AsyncMock(
        return_value={"id": "sql-conn", "type": "sql", "config": {"type": "sql"}}
    )
    resolver = AthenaConnectionResolver(connections_client=connections_client)

    with pytest.raises(AthenaConnectionConfigurationError, match="API connection"):
        await resolver.resolve("sql-conn")


@pytest.mark.asyncio
async def test_athena_connection_resolver_rejects_missing_practice_id():
    connections_client = MagicMock()
    connections_client.get_connection = AsyncMock(
        return_value={
            "id": "athena-conn",
            "type": "api",
            "config": {
                "type": "api",
                "url": "https://api.preview.platform.athenahealth.com",
                "auth": {
                    "type": "oauth2_client_credentials",
                    "token_url": "https://tokens.example/token",
                    "client_id": "client",
                    "client_secret": "secret",
                },
            },
        }
    )
    resolver = AthenaConnectionResolver(connections_client=connections_client)

    with pytest.raises(AthenaConnectionConfigurationError, match="practice_id"):
        await resolver.resolve("athena-conn")


@pytest.mark.asyncio
async def test_athena_connection_resolver_rejects_mismatched_practice_id():
    connections_client = MagicMock()
    connections_client.get_connection = AsyncMock(
        return_value={
            "id": "athena-conn",
            "type": "api",
            "config": {
                "type": "api",
                "url": "https://api.preview.platform.athenahealth.com/v1/195900",
                "practice_id": "200000",
                "auth": {
                    "type": "oauth2_client_credentials",
                    "token_url": "https://tokens.example/token",
                    "client_id": "client",
                    "client_secret": "secret",
                },
            },
        }
    )
    resolver = AthenaConnectionResolver(connections_client=connections_client)

    with pytest.raises(AthenaConnectionConfigurationError, match="does not match"):
        await resolver.resolve("athena-conn")


@pytest.mark.asyncio
async def test_athena_connection_resolver_wraps_connection_load_failure():
    connections_client = MagicMock()
    connections_client.get_connection = AsyncMock(side_effect=RuntimeError("boom"))
    resolver = AthenaConnectionResolver(connections_client=connections_client)

    with pytest.raises(AthenaConnectionConfigurationError, match="could not be loaded"):
        await resolver.resolve("athena-conn")


@pytest.mark.asyncio
async def test_athena_connection_resolver_rejects_invalid_auth():
    connections_client = MagicMock()
    connections_client.get_connection = AsyncMock(
        return_value={
            "id": "athena-conn",
            "type": "api",
            "config": {
                "type": "api",
                "url": "https://api.preview.platform.athenahealth.com/v1/195900",
                "auth": {
                    "type": "api_key",
                    "token_url": "https://tokens.example/token",
                    "client_id": "client",
                    "client_secret": "secret",
                },
            },
        }
    )
    resolver = AthenaConnectionResolver(connections_client=connections_client)

    with pytest.raises(
        AthenaConnectionConfigurationError,
        match="oauth2_client_credentials",
    ):
        await resolver.resolve("athena-conn")


def test_athena_connection_resolver_rejects_bad_url_and_practice_values():
    with pytest.raises(AthenaConnectionConfigurationError, match="base URL"):
        AthenaConnectionResolver._base_url_and_practice_id(
            url="https://api.preview.platform.athenahealth.com/v1/195900?x=1",
            connection_id="athena-conn",
            connection={},
            config={},
        )

    with pytest.raises(AthenaConnectionConfigurationError, match="numeric"):
        AthenaConnectionResolver._base_url_and_practice_id(
            url="https://api.preview.platform.athenahealth.com",
            connection_id="athena-conn",
            connection={},
            config={"practiceid": "abc"},
        )


def test_athena_connection_resolver_helpers_cover_scope_and_build_client(monkeypatch):
    class FakeAuth:
        def __init__(self, **kwargs):
            self.kwargs = kwargs

    class FakeApiClient:
        def __init__(self, **kwargs):
            self.kwargs = kwargs

    monkeypatch.setattr(
        "app.utils.athena_client_factory.OAuthClientCredentialsAuth",
        FakeAuth,
    )
    monkeypatch.setattr(
        "app.utils.athena_client_factory.AthenaApiClient",
        FakeApiClient,
    )

    settings = AthenaConnectionSettings(
        connection_id="athena-conn",
        base_url="https://api.preview.platform.athenahealth.com",
        practice_id="195900",
        token_url="https://tokens.example/token",
        client_id="client",
        client_secret="secret",
        scopes=("scope-one", "scope-two"),
    )

    client, auth = AthenaConnectionResolver.build_client(settings)

    assert auth.kwargs["scope"] == ("scope-one", "scope-two")
    assert client.kwargs["practice_id"] == "195900"
    assert AthenaConnectionResolver._scopes(["scope-one", "", "scope-two"]) == (
        "scope-one",
        "scope-two",
    )
    assert AthenaConnectionResolver._scopes(None) is None
    assert AthenaConnectionResolver._unwrap_properties("not-a-dict") == {}


def test_athena_cursor_uses_explicit_timestamp_as_created_start_date():
    cursor = AthenaClaimsCursor()

    date_range = cursor.created_date_range(
        run_by_timestamp="2026-07-06T12:00:00Z",
        today=date(2026, 7, 7),
    )

    assert date_range is not None
    assert date_range.start_date.isoformat() == "2026-07-06"
    assert date_range.end_date.isoformat() == "2026-07-07"
    assert cursor.created_date_range(run_by_timestamp=None) is None
    assert cursor.created_date_range(run_by_timestamp=" ") is None


def test_athena_cursor_parses_supported_dates_and_rejects_invalid_values():
    cursor = AthenaClaimsCursor()

    date_range = cursor.created_date_range(
        run_by_timestamp="07/06/2026",
        today=date(2026, 7, 7),
    )

    assert date_range is not None
    assert date_range.start_date.isoformat() == "2026-07-06"

    with pytest.raises(AthenaCursorError, match="Could not parse"):
        cursor.created_date_range(run_by_timestamp="not-a-date")


def test_athena_normalizer_returns_denied_claim_from_claim_service_line():
    normalizer = AthenaDeniedClaimNormalizer()

    result = normalizer.normalize(
        org_id="org-1",
        claim=_claim(procedure_transaction_id="9001"),
    )

    assert isinstance(result, DeniedClaim)
    assert result.claim_id == "6033"
    assert result.trans_id == "9001"
    assert result.org_id == "org-1"
    assert result.claim_create_timestamp.isoformat() == "2026-07-01T00:00:00"
    assert result.denial_timestamp.isoformat() == "2026-07-02T00:00:00"


def test_athena_normalizer_falls_back_to_claim_transaction_id():
    normalizer = AthenaDeniedClaimNormalizer()

    result = normalizer.normalize(
        org_id="org-1",
        claim=_claim(procedure_transaction_id=None, transaction_id="claim-tx"),
    )

    assert result is not None
    assert result.trans_id == "claim-tx"


def test_athena_normalizer_uses_claim_created_date_when_last_modified_is_missing():
    normalizer = AthenaDeniedClaimNormalizer()

    result = normalizer.normalize(
        org_id="org-1",
        claim=_claim(
            last_modified=None,
            procedure_transaction_id="9001",
        ),
    )

    assert result is not None
    assert result.denial_timestamp.isoformat() == "2026-07-01T00:00:00"


@pytest.mark.parametrize(
    "claim",
    [
        _claim("", "07/01/2026", procedure_transaction_id="9001"),
        _claim("6033", "not-a-date", procedure_transaction_id="9001"),
        _claim("6033", "07/01/2026", procedure_transaction_id=None),
    ],
)
def test_athena_normalizer_skips_missing_required_fields(claim):
    normalizer = AthenaDeniedClaimNormalizer()

    assert (
        normalizer.normalize(
            org_id="org-1",
            claim=claim,
        )
        is None
    )


def test_athena_normalizer_parses_supported_datetime_formats():
    normalizer = AthenaDeniedClaimNormalizer()

    assert normalizer._parse_datetime("2026-07-01 12:13:14.123456") is not None
    assert normalizer._parse_datetime("2026-07-01 12:13:14") is not None
    assert normalizer._parse_datetime("2026-07-01") is not None
    assert normalizer._text(None) is None


class _FakeAuth:
    def __init__(self) -> None:
        self.closed = False

    async def aclose(self) -> None:
        self.closed = True


class _FakeAthenaClient:
    def __init__(self) -> None:
        self.closed = False
        self.department_queries: list[dict] = []
        self.page_queries: list[dict] = []
        self.get_claim_calls: list[str] = []
        self.detail_claims: dict[str, AthenaClaim] = {}

    async def iter_departments(self, query, *, limit, offset):
        self.department_queries.append(
            {"query": query, "limit": limit, "offset": offset}
        )
        yield AthenaDepartment.model_validate({"departmentid": "1"})
        yield AthenaDepartment.model_validate({"departmentid": "21"})

    async def iter_claim_pages(self, query, *, limit, offset):
        self.page_queries.append({"query": query, "limit": limit, "offset": offset})
        yield AthenaPagedResponse[AthenaClaim](
            items=[
                _claim("6033", procedure_transaction_id="tx-6033"),
                _claim("6033", procedure_transaction_id="tx-6033"),
                _claim("6034", procedure_transaction_id="tx-6034"),
            ],
            limit=limit,
            offset=offset,
        )

    async def get_claim(self, claim_id):
        self.get_claim_calls.append(str(claim_id))
        return self.detail_claims[str(claim_id)]

    async def close(self):
        self.closed = True


def _claim_processing_data_client(
    claim_create_timestamp: str | None = "2026-07-05T12:00:00Z",
) -> MagicMock:
    data_client = MagicMock()
    hits = []
    if claim_create_timestamp is not None:
        hits.append({"_source": {"claim_create_timestamp": claim_create_timestamp}})
    data_client.search_docs = AsyncMock(return_value={"hits": {"hits": hits}})
    return data_client


@pytest.mark.asyncio
async def test_athena_retriever_uses_claims_search_without_detail_fetch():
    connection_resolver = MagicMock()
    connection_resolver.resolve = AsyncMock(
        return_value=SimpleNamespace(
            connection_id="athena-conn",
            last_processed_at="2026-07-06T12:00:00Z",
        )
    )
    fake_client = _FakeAthenaClient()
    fake_auth = _FakeAuth()

    retriever = AthenaDeniedClaimsRetrieverNode(
        connection_resolver=connection_resolver,
        athena_client_factory=lambda _settings: (fake_client, fake_auth),
        page_limit=500,
    )

    result = await retriever.run(
        connection_id="athena-conn",
        org_id="org-1",
        run_by_timestamp="2026-07-01T12:00:00Z",
    )

    assert [claim.claim_id for claim in result["claims"]] == ["6033", "6034"]
    assert fake_client.closed is True
    assert fake_auth.closed is True
    assert fake_client.department_queries == [
        {
            "query": {"showalldepartments": True},
            "limit": 500,
            "offset": 0,
        }
    ]
    assert len(fake_client.page_queries) == 2
    assert [query["query"]["departmentid"] for query in fake_client.page_queries] == [
        "1",
        "21",
    ]
    assert [
        query["query"]["claimfilters"][0].value for query in fake_client.page_queries
    ] == ["OPEN", "OPEN"]
    assert all(
        query["query"]["createdstartdate"].isoformat() == "2026-07-01"
        for query in fake_client.page_queries
    )
    assert all("createdenddate" in query["query"] for query in fake_client.page_queries)
    assert all(
        query["query"]["showservicetypeaddons"] is True
        and query["query"]["showcustomfields"] is True
        and query["query"]["showlocalpatientid"] is True
        for query in fake_client.page_queries
    )
    assert fake_client.get_claim_calls == []


@pytest.mark.asyncio
async def test_athena_retriever_uses_claim_processing_timestamp_when_missing():
    connection_resolver = MagicMock()
    connection_resolver.resolve = AsyncMock(
        return_value=AthenaConnectionSettings(
            connection_id="athena-conn",
            base_url="https://api.preview.platform.athenahealth.com",
            practice_id="195900",
            token_url="https://tokens.example/token",
            client_id="client",
            client_secret="secret",
            scopes=None,
            last_processed_at="2026-07-06T12:00:00Z",
        )
    )
    fake_client = _FakeAthenaClient()
    fake_auth = _FakeAuth()
    data_client = _claim_processing_data_client("2026-07-05T12:00:00Z")

    retriever = AthenaDeniedClaimsRetrieverNode(
        connection_resolver=connection_resolver,
        athena_client_factory=lambda _settings: (fake_client, fake_auth),
        data_client=data_client,
        page_limit=500,
    )

    await retriever.run(connection_id="athena-conn", org_id="org-1")

    assert all(
        query["query"]["createdstartdate"].isoformat() == "2026-07-05"
        for query in fake_client.page_queries
    )
    data_client.search_docs.assert_awaited_once()


@pytest.mark.asyncio
async def test_athena_retriever_uses_settings_timestamp_when_no_claim_processing():
    connection_resolver = MagicMock()
    connection_resolver.resolve = AsyncMock(
        return_value=AthenaConnectionSettings(
            connection_id="athena-conn",
            base_url="https://api.preview.platform.athenahealth.com",
            practice_id="195900",
            token_url="https://tokens.example/token",
            client_id="client",
            client_secret="secret",
            scopes=None,
            last_processed_at="2026-07-06T12:00:00Z",
        )
    )
    fake_client = _FakeAthenaClient()
    data_client = _claim_processing_data_client(None)

    retriever = AthenaDeniedClaimsRetrieverNode(
        connection_resolver=connection_resolver,
        athena_client_factory=lambda _settings: (fake_client, _FakeAuth()),
        data_client=data_client,
        page_limit=500,
    )

    await retriever.run(connection_id="athena-conn", org_id="org-1")

    assert all(
        query["query"]["createdstartdate"].isoformat() == "2025-06-01"
        for query in fake_client.page_queries
    )
    data_client.search_docs.assert_awaited_once()


@pytest.mark.asyncio
async def test_athena_retriever_fetches_detail_once_for_claims_missing_transaction_id():
    class DetailClient(_FakeAthenaClient):
        async def iter_claim_pages(self, query, *, limit, offset):
            self.page_queries.append({"query": query, "limit": limit, "offset": offset})
            yield AthenaPagedResponse[AthenaClaim](
                items=[_claim("6033"), _claim("6033")],
                limit=limit,
                offset=offset,
            )

    connection_resolver = MagicMock()
    connection_resolver.resolve = AsyncMock(
        return_value=AthenaConnectionSettings(
            connection_id="athena-conn",
            base_url="https://api.preview.platform.athenahealth.com",
            practice_id="195900",
            token_url="https://tokens.example/token",
            client_id="client",
            client_secret="secret",
            scopes=None,
            last_processed_at="2026-07-06T12:00:00Z",
        )
    )
    fake_client = DetailClient()
    fake_client.detail_claims["6033"] = _claim("6033", transaction_id="tx-6033")

    retriever = AthenaDeniedClaimsRetrieverNode(
        connection_resolver=connection_resolver,
        athena_client_factory=lambda _settings: (fake_client, _FakeAuth()),
        data_client=_claim_processing_data_client(),
        page_limit=500,
    )

    result = await retriever.run(connection_id="athena-conn", org_id="org-1")

    assert [claim.trans_id for claim in result["claims"]] == ["tx-6033"]
    assert fake_client.get_claim_calls == ["6033"]


@pytest.mark.asyncio
async def test_athena_retriever_handles_empty_pages_missing_ids_and_limit_validation():
    retriever = AthenaDeniedClaimsRetrieverNode(
        connection_resolver=MagicMock(),
        athena_client_factory=MagicMock(),
        page_limit=1,
    )

    assert retriever._new_claims_from_page(
        [AthenaClaim.model_validate({}), _claim("6033")],
        set(),
    ) == [_claim("6033")]
    assert (
        await retriever._discover_claims(
            athena_client=SimpleNamespace(
                iter_departments=lambda *_args, **_kwargs: _empty_async_departments(),
                iter_claim_pages=lambda *_args, **_kwargs: _empty_async_pages(),
            ),
            org_id="org-1",
            created_date_range=None,
        )
        == []
    )

    with pytest.raises(ValueError, match="greater than 0"):
        AthenaDeniedClaimsRetrieverNode(page_limit=-1)

    assert (
        retriever._normalize_claim(
            org_id="org-1",
            claim=AthenaClaim.model_validate({}),
        )
        is None
    )


async def _empty_async_pages():
    if False:
        yield None


async def _empty_async_departments():
    if False:
        yield None


@pytest.mark.asyncio
async def test_vendor_aware_retriever_delegates_nextgen():
    vendor_resolver = MagicMock()
    vendor_resolver.resolve = AsyncMock(return_value="nextgen")

    class NextGenRetriever:
        def __init__(self) -> None:
            self.called = False

        async def run(self, **_kwargs):
            self.called = True
            return {"claims": ["sql"]}

    class AthenaRetriever:
        def __init__(self) -> None:
            self.called = False

        async def run(self, **_kwargs):
            self.called = True
            return {"claims": ["athena"]}

    nextgen = NextGenRetriever()
    athena = AthenaRetriever()

    retriever = VendorAwareDeniedClaimsRetrieverNode(
        vendor_resolver=vendor_resolver,
        nextgen_retriever=nextgen,
        athena_retriever=athena,
    )

    result = await retriever.run(connection_id="conn", org_id="org")

    assert result == {"claims": ["sql"]}
    assert nextgen.called is True
    assert athena.called is False


@pytest.mark.asyncio
async def test_vendor_aware_retriever_delegates_athena():
    vendor_resolver = MagicMock()
    vendor_resolver.resolve = AsyncMock(return_value="athena")

    class NextGenRetriever:
        def __init__(self) -> None:
            self.called = False

        async def run(self, **_kwargs):
            self.called = True
            return {"claims": ["sql"]}

    class AthenaRetriever:
        def __init__(self) -> None:
            self.called = False

        async def run(self, **_kwargs):
            self.called = True
            return {"claims": ["athena"]}

    nextgen = NextGenRetriever()
    athena = AthenaRetriever()

    retriever = VendorAwareDeniedClaimsRetrieverNode(
        vendor_resolver=vendor_resolver,
        nextgen_retriever=nextgen,
        athena_retriever=athena,
    )

    result = await retriever.run(connection_id="conn", org_id="org")

    assert result == {"claims": ["athena"]}
    assert nextgen.called is False
    assert athena.called is True


@pytest.mark.asyncio
async def test_vendor_aware_retriever_rejects_unsupported_vendor_and_uses_run_async():
    vendor_resolver = MagicMock()
    vendor_resolver.resolve = AsyncMock(return_value="unknown")
    retriever = VendorAwareDeniedClaimsRetrieverNode(vendor_resolver=vendor_resolver)

    with pytest.raises(RuntimeError, match="Unsupported organization EHR vendor"):
        await retriever.run(connection_id="conn", org_id="org")

    class AsyncDelegate:
        async def run_async(self, **kwargs):
            return {"claims": [kwargs["connection_id"]]}

    result = await retriever._run_delegate(
        AsyncDelegate(),
        connection_id="conn",
        org_id="org",
        run_by_timestamp=None,
    )

    assert result == {"claims": ["conn"]}
