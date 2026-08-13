"""Tests for source-aware retrieval helpers."""
# ruff: noqa: D103

from unittest.mock import AsyncMock, MagicMock

import pytest

from app.utils.athena_client_factory import AthenaConnectionConfigurationError
from app.utils.schema_query_builder import SchemaQueryBuilder
from app.utils.source_aware_retriever import (
    AthenaClientBundle,
    AthenaClientFactory,
    AthenaSourceAdapter,
    SourceAdapterRegistry,
    SourceAwareRetrievalError,
    SourceAwareRetrieverNode,
    SqlSourceAdapter,
    StaticSourceAdapter,
    UnsupportedSourceAdapter,
    _apply_step_outputs,
    _evaluate_expression,
    _filter_rows,
    _json_path,
    _render_templates,
    _to_plain_data,
)
from app.utils.source_lookup_cache import SourceLookupCache
from app.utils.source_mapping_definitions import (
    EhrLookupDefinition,
    OrgFieldMapping,
    SourceLookupMethod,
)


def _lookup_definition() -> EhrLookupDefinition:
    return EhrLookupDefinition.model_validate(
        {
            "ehr_vendor_id": "nextgen",
            "definition_name": "Default NextGen EHR lookup definition",
            "status": "active",
            "version": 1,
            "connection_roles": {
                "primary_sql": {
                    "connection_type": "sql",
                    "resolution": "organization_connection_ids",
                    "required": True,
                }
            },
            "lookup_methods": {
                "nextgen.misc.encounter_bootstrap": {
                    "source_type": "sql",
                    "connection_role": "primary_sql",
                    "request": {"schema_path": "misc.encounter_bootstrap"},
                }
            },
        }
    )


def _athena_lookup_definition() -> EhrLookupDefinition:
    return EhrLookupDefinition.model_validate(
        {
            "ehr_vendor_id": "athena",
            "definition_name": "Default Athena EHR lookup definition",
            "status": "active",
            "version": 1,
            "connection_roles": {
                "athena_rest": {
                    "connection_type": "api",
                    "resolution": "organization_connection_ids",
                    "required": False,
                }
            },
            "lookup_methods": {
                "athena.static.claim": {
                    "source_type": "static",
                    "connection_role": "athena_rest",
                    "request": {"kind": "static", "body": {"claim_id": "CLM001"}},
                }
            },
            "lookup_plans": {
                "athena.plan.encounter_bootstrap": {
                    "schema_path": "misc.encounter_bootstrap",
                    "steps": [{"id": "claim", "lookup_method": "athena.static.claim"}],
                    "response": {
                        "rows_path": "$steps.claim.rows",
                        "shape": "rows",
                    },
                }
            },
        }
    )


def _org_mapping() -> OrgFieldMapping:
    return OrgFieldMapping.model_validate(
        {
            "ehr_vendor_id": "nextgen",
            "mapping_name": "Default NextGen org field mapping template",
            "status": "active",
            "version": 1,
            "field_mappings": {
                "misc.encounter_bootstrap": {
                    "input_fields": ["claim_id"],
                    "lookup_method": "nextgen.misc.encounter_bootstrap",
                    "output_fields": ["person_id", "enc_id"],
                }
            },
        }
    )


def _athena_org_mapping() -> OrgFieldMapping:
    return OrgFieldMapping.model_validate(
        {
            "ehr_vendor_id": "athena",
            "mapping_name": "Default Athena phase-2 org field mapping template",
            "status": "active",
            "version": 1,
            "field_mappings": {
                "misc.encounter_bootstrap": {
                    "input_fields": ["claim_id"],
                    "lookup_plan": "athena.plan.encounter_bootstrap",
                }
            },
        }
    )


class _FakeAthenaFactory:
    def __init__(
        self,
        *,
        api_client: object | None = None,
        fhir_client: object | None = None,
        context: dict | None = None,
    ) -> None:
        self.api_client = api_client or object()
        self.fhir_client = fhir_client or object()
        self.context = context or {"practice_id": "195900", "base_url": "https://api"}
        self.connection_ids: list[str] = []

    async def create(self, connection_id: str) -> AthenaClientBundle:
        self.connection_ids.append(connection_id)
        return AthenaClientBundle(
            api_client=self.api_client,
            fhir_client=self.fhir_client,
            auth=None,
            context=self.context,
        )


@pytest.mark.asyncio
async def test_sql_adapter_renders_schema_path_like_schema_query_builder():
    data_client = MagicMock()
    data_client.execute_sql = AsyncMock(return_value={"rows": [{"enc_id": "E1"}]})
    data_client.get_doc_properties = AsyncMock()
    lookup_method = SourceLookupMethod.model_validate(
        {
            "source_type": "sql",
            "connection_role": "primary_sql",
            "request": {"schema_path": "misc.encounter_bootstrap"},
        }
    )

    result = await SqlSourceAdapter(data_client=data_client).fetch(
        lookup_method=lookup_method,
        connection_id="conn-1",
        schema_path="misc.encounter_bootstrap",
        timeout_ms=None,
        params={"claim_id": "CLM001"},
    )

    expected_sql = SchemaQueryBuilder().get_query(
        "misc.encounter_bootstrap",
        claim_id="CLM001",
    )
    assert result == {"rows": [{"enc_id": "E1"}]}
    assert data_client.execute_sql.call_args.kwargs["sql"] == expected_sql
    assert data_client.execute_sql.call_args.kwargs["connection_id"] == "conn-1"


@pytest.mark.asyncio
async def test_sql_adapter_prefers_embedded_sql_over_schema_path():
    data_client = MagicMock()
    data_client.execute_sql = AsyncMock(return_value={"rows": [{"enc_id": "E1"}]})
    lookup_method = SourceLookupMethod.model_validate(
        {
            "source_type": "sql",
            "connection_role": "primary_sql",
            "request": {
                "schema_path": "misc.encounter_bootstrap",
                "sql": "SELECT enc_id FROM claims WHERE claim_id = '{CLAIM_ID}'",
                "parameters": [
                    {"name": "claim_id", "placeholder": "CLAIM_ID", "required": True}
                ],
            },
        }
    )

    await SqlSourceAdapter(data_client=data_client).fetch(
        lookup_method=lookup_method,
        connection_id="conn-1",
        schema_path="misc.encounter_bootstrap",
        timeout_ms=None,
        params={"claim_id": "CLM001"},
    )

    assert data_client.execute_sql.call_args.kwargs["sql"] == (
        "SELECT enc_id FROM claims WHERE claim_id = 'CLM001'"
    )


@pytest.mark.asyncio
async def test_sql_adapter_validates_connection_and_request_shape():
    data_client = MagicMock()
    data_client.execute_sql = AsyncMock(return_value={"rows": []})
    missing_request = SourceLookupMethod.model_validate(
        {
            "source_type": "sql",
            "connection_role": "primary_sql",
            "request": {},
        }
    )
    schema_request = SourceLookupMethod.model_validate(
        {
            "source_type": "sql",
            "connection_role": "primary_sql",
            "request": {"schema_path": "misc.encounter_bootstrap"},
        }
    )
    adapter = SqlSourceAdapter(data_client=data_client)

    with pytest.raises(SourceAwareRetrievalError, match="requires a connection_id"):
        await adapter.fetch(
            lookup_method=schema_request,
            connection_id=None,
            schema_path="misc.encounter_bootstrap",
            timeout_ms=None,
            params={"claim_id": "CLM001"},
        )

    with pytest.raises(SourceAwareRetrievalError, match="schema_path or sql"):
        await adapter.fetch(
            lookup_method=missing_request,
            connection_id="sql-1",
            schema_path="misc.encounter_bootstrap",
            timeout_ms=None,
            params={"claim_id": "CLM001"},
        )

    await adapter.fetch(
        lookup_method=schema_request,
        connection_id="sql-1",
        schema_path="misc.encounter_bootstrap",
        timeout_ms=2500,
        params={"claim_id": "CLM001"},
    )
    assert data_client.execute_sql.call_args.kwargs["timeout_ms"] == 2500


@pytest.mark.asyncio
async def test_source_aware_retriever_uses_profile_and_explicit_connection_id():
    data_client = MagicMock()
    data_client.execute_sql = AsyncMock(return_value={"rows": [{"enc_id": "E1"}]})
    data_client.get_doc_properties = AsyncMock()
    mapping_loader = MagicMock()
    mapping_loader.get_org_field_mapping = AsyncMock(return_value=_org_mapping())
    mapping_loader.get_ehr_lookup_definition = AsyncMock(
        return_value=_lookup_definition()
    )
    connection_resolver = MagicMock()
    connection_resolver.get_ehr_vendor_id = AsyncMock(return_value="nextgen")
    connection_resolver.resolve_connection_id = AsyncMock(return_value="conn-1")

    node = SourceAwareRetrieverNode(
        data_client=data_client,
        mapping_loader=mapping_loader,
        connection_resolver=connection_resolver,
        adapter_registry=SourceAdapterRegistry(
            sql_adapter=SqlSourceAdapter(data_client=data_client)
        ),
    )

    rows = await node.query_from_source(
        schema_path="misc.encounter_bootstrap",
        connection_id="conn-1",
        org_id="org-1",
        claim_id="CLM001",
    )

    assert rows == [{"enc_id": "E1"}]
    mapping_loader.get_org_field_mapping.assert_awaited_once_with(
        org_id="org-1",
        ehr_vendor_id="nextgen",
    )
    mapping_loader.get_ehr_lookup_definition.assert_awaited_once_with("nextgen")
    connection_resolver.resolve_connection_id.assert_awaited_once()
    assert data_client.execute_sql.call_args.kwargs["connection_id"] == "conn-1"


@pytest.mark.asyncio
async def test_source_aware_retriever_legacy_path_without_org_id():
    data_client = MagicMock()
    data_client.execute_sql = AsyncMock(return_value={"rows": [{"enc_id": "E1"}]})
    mapping_loader = MagicMock()
    mapping_loader.get_org_field_mapping = AsyncMock()

    node = SourceAwareRetrieverNode(
        data_client=data_client,
        mapping_loader=mapping_loader,
    )

    rows = await node.query_from_source(
        schema_path="misc.encounter_bootstrap",
        connection_id="conn-1",
        claim_id="CLM001",
    )

    assert rows == [{"enc_id": "E1"}]
    mapping_loader.get_org_field_mapping.assert_not_called()
    assert data_client.execute_sql.call_args.kwargs["connection_id"] == "conn-1"


@pytest.mark.asyncio
async def test_source_aware_retriever_executes_lookup_plan():
    data_client = MagicMock()
    data_client.get_doc_properties = AsyncMock()
    mapping_loader = MagicMock()
    mapping_loader.get_org_field_mapping = AsyncMock(return_value=_athena_org_mapping())
    mapping_loader.get_ehr_lookup_definition = AsyncMock(
        return_value=_athena_lookup_definition()
    )
    connection_resolver = MagicMock()
    connection_resolver.get_ehr_vendor_id = AsyncMock(return_value="athena")
    connection_resolver.resolve_connection_id = AsyncMock(return_value=None)

    node = SourceAwareRetrieverNode(
        data_client=data_client,
        mapping_loader=mapping_loader,
        connection_resolver=connection_resolver,
    )

    rows = await node.query_from_source(
        schema_path="misc.encounter_bootstrap",
        org_id="org-1",
        claim_id="CLM001",
    )

    assert rows == [{"claim_id": "CLM001"}]
    mapping_loader.get_ehr_lookup_definition.assert_awaited_once_with("athena")


@pytest.mark.asyncio
async def test_athena_adapter_dispatches_client_method_and_extracts_rows():
    class FakeAthenaApiClient:
        def __init__(self) -> None:
            self.calls: list[dict] = []

        async def get_claim(self, claim_id: str) -> dict:
            self.calls.append({"claim_id": claim_id})
            return {
                "claimid": claim_id,
                "patientid": "PAT001",
                "appointmentid": "ENC001",
            }

    class FakeClientFactory:
        def __init__(self) -> None:
            self.api_client = FakeAthenaApiClient()

        async def create(self, connection_id: str) -> AthenaClientBundle:
            return AthenaClientBundle(
                api_client=self.api_client,
                fhir_client=MagicMock(),
                auth=None,
                context={"practice_id": "195900", "base_url": "https://api"},
            )

    lookup_method = SourceLookupMethod.model_validate(
        {
            "source_type": "athena_api",
            "connection_role": "athena_rest",
            "request": {
                "kind": "client_method",
                "client_method": "get_claim",
                "args": {"claim_id": "{CLAIM_ID}"},
            },
            "response": {"rows_path": "$", "shape": "object"},
            "extract": {
                "claim_id": "$.claimid",
                "person_id": "$.patientid",
                "enc_id": "$.appointmentid",
            },
        }
    )
    factory = FakeClientFactory()

    result = await AthenaSourceAdapter(client_factory=factory).fetch(
        lookup_method=lookup_method,
        connection_id="api-1",
        schema_path="misc.encounter_bootstrap",
        timeout_ms=None,
        params={"claim_id": "CLM001"},
    )

    assert result["rows"] == [
        {"claim_id": "CLM001", "person_id": "PAT001", "enc_id": "ENC001"}
    ]
    assert factory.api_client.calls == [{"claim_id": "CLM001"}]


@pytest.mark.asyncio
async def test_athena_adapter_dispatches_fhir_client_method():
    class FakeFHIRClient:
        def __init__(self) -> None:
            self.calls: list[dict] = []

        async def search(self, resource_type: str, params: dict) -> dict:
            self.calls.append({"resource_type": resource_type, "params": params})
            return {
                "entry": [
                    {
                        "resource": {
                            "id": "condition-1",
                            "clinicalStatus": {"text": "active"},
                        }
                    }
                ]
            }

    class FakeClientFactory:
        def __init__(self) -> None:
            self.fhir_client = FakeFHIRClient()

        async def create(self, connection_id: str) -> AthenaClientBundle:
            return AthenaClientBundle(
                api_client=object(),
                fhir_client=self.fhir_client,
                auth=None,
                context={"practice_id": "195900", "base_url": "https://api"},
            )

    lookup_method = SourceLookupMethod.model_validate(
        {
            "source_type": "athena_fhir",
            "connection_role": "athena_rest",
            "request": {
                "kind": "client_method",
                "client_method": "search",
                "args": {
                    "resource_type": "Condition",
                    "params": {"patient": "{PATIENT_ID}"},
                },
            },
            "response": {"rows_path": "$.entry[*].resource", "shape": "rows"},
            "extract": {
                "condition_fhir_id": "$.id",
                "clinical_status": "$.clinicalStatus",
            },
        }
    )
    factory = FakeClientFactory()

    result = await AthenaSourceAdapter(client_factory=factory).fetch(
        lookup_method=lookup_method,
        connection_id="api-1",
        schema_path="clinical.historical.dap",
        timeout_ms=None,
        params={"patient_id": "PAT001"},
    )

    assert result["rows"] == [
        {
            "condition_fhir_id": "condition-1",
            "clinical_status": {"text": "active"},
        }
    ]
    assert factory.fhir_client.calls == [
        {"resource_type": "Condition", "params": {"patient": "PAT001"}}
    ]


@pytest.mark.asyncio
async def test_athena_adapter_uses_source_cache_for_identical_raw_payloads():
    class FakeAthenaApiClient:
        def __init__(self) -> None:
            self.calls: list[str] = []

        async def get_claim(self, claim_id: str) -> dict:
            self.calls.append(claim_id)
            return {
                "claimid": claim_id,
                "patientid": "PAT001",
                "procedures": [{"procedurecode": "99215"}],
            }

    api_client = FakeAthenaApiClient()
    factory = _FakeAthenaFactory(api_client=api_client)
    cache = SourceLookupCache()
    claim_method = SourceLookupMethod.model_validate(
        {
            "source_type": "athena_api",
            "connection_role": "athena_rest",
            "request": {
                "kind": "client_method",
                "client_method": "get_claim",
                "args": {"claim_id": "{CLAIM_ID}"},
            },
            "response": {"rows_path": "$", "shape": "object"},
            "extract": {"claim_id": "$.claimid"},
        }
    )
    patient_method = claim_method.model_copy(
        update={"extract": {"patient_id": "$.patientid"}}
    )
    adapter = AthenaSourceAdapter(client_factory=factory)

    claim_result = await adapter.fetch(
        lookup_method=claim_method,
        connection_id="api-1",
        schema_path="misc.encounter_bootstrap",
        timeout_ms=None,
        params={"claim_id": "CLM001"},
        source_cache=cache,
    )
    patient_result = await adapter.fetch(
        lookup_method=patient_method,
        connection_id="api-1",
        schema_path="misc.loop_2000b",
        timeout_ms=None,
        params={"claim_id": "CLM001"},
        source_cache=cache,
    )

    assert claim_result["rows"] == [{"claim_id": "CLM001"}]
    assert patient_result["rows"] == [{"patient_id": "PAT001"}]
    assert api_client.calls == ["CLM001"]
    assert factory.connection_ids == ["api-1"]


@pytest.mark.asyncio
async def test_athena_adapter_uses_shared_runtime_bundle_by_default(monkeypatch):
    class FakeAthenaApiClient:
        def __init__(self) -> None:
            self.close = AsyncMock()
            self.calls: list[str] = []

        async def get_claim(self, claim_id: str) -> dict:
            self.calls.append(claim_id)
            return {"claimid": claim_id}

    api_client = FakeAthenaApiClient()
    bundle = AthenaClientBundle(
        connection_id="api-1",
        api_client=api_client,
        fhir_client=MagicMock(),
        auth=None,
        context={"practice_id": "195900", "base_url": "https://api"},
    )
    get_bundle = AsyncMock(return_value=bundle)
    monkeypatch.setattr(
        "app.utils.source_aware_retriever.get_athena_client_bundle",
        get_bundle,
    )
    lookup_method = SourceLookupMethod.model_validate(
        {
            "source_type": "athena_api",
            "connection_role": "athena_rest",
            "request": {
                "kind": "client_method",
                "client_method": "get_claim",
                "args": {"claim_id": "{CLAIM_ID}"},
            },
            "response": {"rows_path": "$", "shape": "object"},
        }
    )

    result = await AthenaSourceAdapter().fetch(
        lookup_method=lookup_method,
        connection_id="api-1",
        schema_path="misc.encounter_bootstrap",
        timeout_ms=None,
        params={"claim_id": "CLM001"},
    )

    assert result["rows"] == [{"claimid": "CLM001"}]
    get_bundle.assert_awaited_once_with("api-1")
    assert api_client.calls == ["CLM001"]
    api_client.close.assert_not_awaited()


@pytest.mark.asyncio
async def test_athena_adapter_closes_injected_factory_bundle():
    class FakeAthenaApiClient:
        def __init__(self) -> None:
            self.close = AsyncMock()

        async def get_claim(self, claim_id: str) -> dict:
            return {"claimid": claim_id}

    api_client = FakeAthenaApiClient()
    factory = _FakeAthenaFactory(api_client=api_client)
    lookup_method = SourceLookupMethod.model_validate(
        {
            "source_type": "athena_api",
            "connection_role": "athena_rest",
            "request": {
                "kind": "client_method",
                "client_method": "get_claim",
                "args": {"claim_id": "{CLAIM_ID}"},
            },
            "response": {"rows_path": "$", "shape": "object"},
        }
    )

    await AthenaSourceAdapter(client_factory=factory).fetch(
        lookup_method=lookup_method,
        connection_id="api-1",
        schema_path="misc.encounter_bootstrap",
        timeout_ms=None,
        params={"claim_id": "CLM001"},
    )

    assert factory.connection_ids == ["api-1"]
    api_client.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_athena_adapter_cache_separates_different_args():
    class FakeAthenaApiClient:
        def __init__(self) -> None:
            self.calls: list[str] = []

        async def get_claim(self, claim_id: str) -> dict:
            self.calls.append(claim_id)
            return {"claimid": claim_id}

    api_client = FakeAthenaApiClient()
    adapter = AthenaSourceAdapter(
        client_factory=_FakeAthenaFactory(api_client=api_client)
    )
    cache = SourceLookupCache()
    lookup_method = SourceLookupMethod.model_validate(
        {
            "source_type": "athena_api",
            "connection_role": "athena_rest",
            "request": {
                "kind": "client_method",
                "client_method": "get_claim",
                "args": {"claim_id": "{CLAIM_ID}"},
            },
            "response": {"rows_path": "$", "shape": "object"},
        }
    )

    await adapter.fetch(
        lookup_method=lookup_method,
        connection_id="api-1",
        schema_path="misc.claim",
        timeout_ms=None,
        params={"claim_id": "CLM001"},
        source_cache=cache,
    )
    await adapter.fetch(
        lookup_method=lookup_method,
        connection_id="api-1",
        schema_path="misc.claim",
        timeout_ms=None,
        params={"claim_id": "CLM002"},
        source_cache=cache,
    )

    assert api_client.calls == ["CLM001", "CLM002"]


@pytest.mark.asyncio
async def test_athena_adapter_without_source_cache_preserves_direct_call_behavior():
    class FakeAthenaApiClient:
        def __init__(self) -> None:
            self.calls: list[str] = []

        async def get_claim(self, claim_id: str) -> dict:
            self.calls.append(claim_id)
            return {"claimid": claim_id}

    api_client = FakeAthenaApiClient()
    adapter = AthenaSourceAdapter(
        client_factory=_FakeAthenaFactory(api_client=api_client)
    )
    lookup_method = SourceLookupMethod.model_validate(
        {
            "source_type": "athena_api",
            "connection_role": "athena_rest",
            "request": {
                "kind": "client_method",
                "client_method": "get_claim",
                "args": {"claim_id": "{CLAIM_ID}"},
            },
            "response": {"rows_path": "$", "shape": "object"},
        }
    )

    await adapter.fetch(
        lookup_method=lookup_method,
        connection_id="api-1",
        schema_path="misc.claim",
        timeout_ms=None,
        params={"claim_id": "CLM001"},
    )
    await adapter.fetch(
        lookup_method=lookup_method,
        connection_id="api-1",
        schema_path="misc.claim",
        timeout_ms=None,
        params={"claim_id": "CLM001"},
    )

    assert api_client.calls == ["CLM001", "CLM001"]


@pytest.mark.asyncio
async def test_athena_adapter_reuses_raw_cache_with_current_post_filter_params():
    class FakeAthenaApiClient:
        def __init__(self) -> None:
            self.calls = 0

        async def list_departments(self) -> dict:
            self.calls += 1
            return {
                "departments": [
                    {"departmentid": "1", "name": "Cardiology"},
                    {"departmentid": "2", "name": "Radiology"},
                ]
            }

    api_client = FakeAthenaApiClient()
    adapter = AthenaSourceAdapter(
        client_factory=_FakeAthenaFactory(api_client=api_client)
    )
    cache = SourceLookupCache()
    lookup_method = SourceLookupMethod.model_validate(
        {
            "source_type": "athena_api",
            "connection_role": "athena_rest",
            "request": {
                "kind": "client_method",
                "client_method": "list_departments",
                "post_filter": {"field": "departmentid", "equals": "{DEPARTMENT_ID}"},
            },
            "response": {"rows_path": "$.departments", "shape": "rows"},
        }
    )

    first = await adapter.fetch(
        lookup_method=lookup_method,
        connection_id="api-1",
        schema_path="misc.department",
        timeout_ms=None,
        params={"department_id": "1"},
        source_cache=cache,
    )
    second = await adapter.fetch(
        lookup_method=lookup_method,
        connection_id="api-1",
        schema_path="misc.department",
        timeout_ms=None,
        params={"department_id": "2"},
        source_cache=cache,
    )

    assert first["rows"] == [{"departmentid": "1", "name": "Cardiology"}]
    assert second["rows"] == [{"departmentid": "2", "name": "Radiology"}]
    assert api_client.calls == 1


@pytest.mark.asyncio
async def test_athena_fhir_cache_key_is_stable_without_mutating_args():
    class FakeFHIRClient:
        def __init__(self) -> None:
            self.calls: list[dict] = []

        async def search(self, resource_type: str, params: dict) -> dict:
            self.calls.append({"resource_type": resource_type, "params": params})
            return {
                "entry": [
                    {
                        "resource": {
                            "resourceType": resource_type,
                            "id": params["patient"],
                        }
                    }
                ]
            }

    fhir_client = FakeFHIRClient()
    adapter = AthenaSourceAdapter(
        client_factory=_FakeAthenaFactory(fhir_client=fhir_client)
    )
    cache = SourceLookupCache()
    lookup_method = SourceLookupMethod.model_validate(
        {
            "source_type": "athena_fhir",
            "connection_role": "athena_rest",
            "request": {
                "kind": "client_method",
                "client_method": "search",
                "args": {
                    "resource_type": "Encounter",
                    "params": {"patient": "{PATIENT_ID}"},
                },
            },
            "response": {"rows_path": "$.entry[*].resource", "shape": "rows"},
        }
    )

    await adapter.fetch(
        lookup_method=lookup_method,
        connection_id="api-1",
        schema_path="clinical.encounter",
        timeout_ms=None,
        params={"patient_id": "PAT001"},
        source_cache=cache,
    )
    await adapter.fetch(
        lookup_method=lookup_method,
        connection_id="api-1",
        schema_path="clinical.encounter",
        timeout_ms=None,
        params={"patient_id": "PAT001"},
        source_cache=cache,
    )

    assert fhir_client.calls == [
        {"resource_type": "Encounter", "params": {"patient": "PAT001"}}
    ]
    assert lookup_method.request.args == {
        "resource_type": "Encounter",
        "params": {"patient": "{PATIENT_ID}"},
    }


@pytest.mark.asyncio
async def test_source_aware_lookup_plans_share_athena_source_cache():
    class FakeAthenaApiClient:
        def __init__(self) -> None:
            self.calls: list[str] = []

        async def get_claim(self, claim_id: str) -> dict:
            self.calls.append(claim_id)
            return {
                "claimid": claim_id,
                "patientid": "PAT001",
                "procedures": [{"procedurecode": "99215"}],
            }

    definition = EhrLookupDefinition.model_validate(
        {
            "ehr_vendor_id": "athena",
            "definition_name": "Athena",
            "status": "active",
            "version": 1,
            "connection_roles": {
                "athena_rest": {
                    "connection_type": "api",
                    "resolution": "organization_connection_ids",
                    "required": False,
                }
            },
            "lookup_methods": {
                "athena.rest.claim.by_id": {
                    "source_type": "athena_api",
                    "connection_role": "athena_rest",
                    "request": {
                        "kind": "client_method",
                        "client_method": "get_claim",
                        "args": {"claim_id": "{CLAIM_ID}"},
                    },
                    "response": {"rows_path": "$", "shape": "object"},
                    "extract": {
                        "claim_id": "$.claimid",
                        "patient_id": "$.patientid",
                        "procedures": "$.procedures",
                    },
                }
            },
            "lookup_plans": {
                "athena.plan.encounter_bootstrap": {
                    "schema_path": "misc.encounter_bootstrap",
                    "steps": [
                        {"id": "claim", "lookup_method": "athena.rest.claim.by_id"}
                    ],
                    "response": {"rows_path": "$steps.claim.rows", "shape": "rows"},
                },
                "athena.plan.loop_2400": {
                    "schema_path": "misc.loop_2400",
                    "steps": [
                        {"id": "claim", "lookup_method": "athena.rest.claim.by_id"}
                    ],
                    "response": {
                        "rows_path": "$steps.claim.rows[0].procedures",
                        "shape": "rows",
                    },
                },
            },
        }
    )
    mapping = OrgFieldMapping.model_validate(
        {
            "ehr_vendor_id": "athena",
            "mapping_name": "Athena",
            "status": "active",
            "version": 1,
            "field_mappings": {
                "misc.encounter_bootstrap": {
                    "input_fields": ["claim_id"],
                    "lookup_plan": "athena.plan.encounter_bootstrap",
                },
                "misc.loop_2400": {
                    "input_fields": ["claim_id"],
                    "lookup_plan": "athena.plan.loop_2400",
                },
            },
        }
    )
    mapping_loader = MagicMock()
    mapping_loader.get_org_field_mapping = AsyncMock(return_value=mapping)
    mapping_loader.get_ehr_lookup_definition = AsyncMock(return_value=definition)
    connection_resolver = MagicMock()
    connection_resolver.get_ehr_vendor_id = AsyncMock(return_value="athena")
    connection_resolver.resolve_connection_id = AsyncMock(return_value="api-1")
    data_client = MagicMock()
    data_client.get_doc_properties = AsyncMock()
    api_client = FakeAthenaApiClient()
    node = SourceAwareRetrieverNode(
        data_client=data_client,
        mapping_loader=mapping_loader,
        connection_resolver=connection_resolver,
        adapter_registry=SourceAdapterRegistry(
            athena_adapter=AthenaSourceAdapter(
                client_factory=_FakeAthenaFactory(api_client=api_client)
            )
        ),
    )
    cache = SourceLookupCache()

    encounter_rows = await node.query_from_source(
        schema_path="misc.encounter_bootstrap",
        connection_id="api-1",
        org_id="org-1",
        claim_id="CLM001",
        source_cache=cache,
    )
    loop_rows = await node.query_from_source(
        schema_path="misc.loop_2400",
        connection_id="api-1",
        org_id="org-1",
        claim_id="CLM001",
        source_cache=cache,
    )

    assert encounter_rows == [
        {
            "claim_id": "CLM001",
            "patient_id": "PAT001",
            "procedures": [{"procedurecode": "99215"}],
        }
    ]
    assert loop_rows == [{"procedurecode": "99215"}]
    assert api_client.calls == ["CLM001"]


def test_athena_client_factory_uses_shared_oauth_auth():
    from library_ai_auth import OAuthClientCredentialsAuth

    auth = AthenaClientFactory._build_auth(
        {
            "type": "oauth2_client_credentials",
            "token_url": "https://auth.example/token",
            "client_id": "client",
            "client_secret": "secret",
            "scopes": ["system/Patient.read", "system/Claim.read"],
        }
    )

    assert isinstance(auth, OAuthClientCredentialsAuth)
    assert auth.token_url == "https://auth.example/token"
    assert auth.client_id == "client"
    assert auth.scope == "system/Patient.read system/Claim.read"


@pytest.mark.asyncio
async def test_athena_client_bundle_close_accepts_sync_and_async_closers():
    class SyncApiClient:
        def __init__(self) -> None:
            self.closed = False

        def close(self) -> None:
            self.closed = True

    class AsyncAuth:
        def __init__(self) -> None:
            self.closed = False

        async def aclose(self) -> None:
            self.closed = True

    api_client = SyncApiClient()
    auth = AsyncAuth()

    await AthenaClientBundle(
        api_client=api_client,
        fhir_client=object(),
        auth=auth,
        context={},
    ).close()

    assert api_client.closed is True
    assert auth.closed is True


def test_athena_client_factory_normalizes_base_url_with_practice_path():
    base_url, practice_id = AthenaClientFactory._base_url_and_practice_id(
        {"properties": {"practice_id": "195900"}},
        {"url": "https://api.preview.platform.athenahealth.com/v1/195900"},
    )

    assert base_url == "https://api.preview.platform.athenahealth.com"
    assert practice_id == "195900"


def test_athena_client_factory_rejects_mismatched_practice_path():
    with pytest.raises(AthenaConnectionConfigurationError, match="does not match"):
        AthenaClientFactory._base_url_and_practice_id(
            {},
            {
                "url": "https://api.preview.platform.athenahealth.com/v1/195900",
                "practice_id": "200000",
            },
        )


def test_athena_client_factory_rejects_missing_config_parts():
    with pytest.raises(AthenaConnectionConfigurationError, match="missing config"):
        AthenaClientFactory._connection_config({"properties": {}})

    with pytest.raises(AthenaConnectionConfigurationError, match="missing config.url"):
        AthenaClientFactory._base_url_and_practice_id({}, {"practice_id": "195900"})

    with pytest.raises(AthenaConnectionConfigurationError, match="practice_id"):
        AthenaClientFactory._base_url_and_practice_id({}, {"url": "https://api"})

    assert AthenaClientFactory._build_auth({"type": "none"}) is None
    with pytest.raises(
        AthenaConnectionConfigurationError,
        match="oauth2_client_credentials",
    ):
        AthenaClientFactory._build_auth({"type": "api_key"})


@pytest.mark.asyncio
async def test_athena_client_factory_create_builds_shared_clients():
    connections_client = MagicMock()
    connections_client.get_connection = AsyncMock(
        return_value={
            "type": "api",
            "config": {
                "type": "api",
                "url": "https://api.preview.platform.athenahealth.com/v1/195900",
                "auth": {
                    "type": "oauth2_client_credentials",
                    "token_url": "https://auth.example/token",
                    "client_id": "client",
                    "client_secret": "secret",
                },
            },
        }
    )

    bundle = await AthenaClientFactory(connections_client).create("api-1")

    assert bundle.connection_id == "api-1"
    assert bundle.context["practice_id"] == "195900"
    assert bundle.context["base_url"] == (
        "https://api.preview.platform.athenahealth.com"
    )
    assert bundle.api_client is not None
    assert bundle.fhir_client is not None
    await bundle.close()


@pytest.mark.asyncio
async def test_source_aware_retriever_surfaces_athena_mapping_errors():
    data_client = MagicMock()
    data_client.execute_sql = AsyncMock()
    data_client.get_doc_properties = AsyncMock()
    mapping_loader = MagicMock()
    mapping_loader.get_org_field_mapping = AsyncMock(return_value=_athena_org_mapping())
    mapping_loader.get_ehr_lookup_definition = AsyncMock(
        return_value=_athena_lookup_definition()
    )
    connection_resolver = MagicMock()
    connection_resolver.get_ehr_vendor_id = AsyncMock(return_value="athena")

    node = SourceAwareRetrieverNode(
        data_client=data_client,
        mapping_loader=mapping_loader,
        connection_resolver=connection_resolver,
    )

    with pytest.raises(SourceAwareRetrievalError, match="has no mapping"):
        await node.query_from_source(
            schema_path="misc.unmapped",
            connection_id="api-1",
            org_id="org-1",
            claim_id="CLM001",
        )

    data_client.execute_sql.assert_not_called()


@pytest.mark.asyncio
async def test_source_aware_retriever_keeps_nextgen_legacy_fallback():
    data_client = MagicMock()
    data_client.execute_sql = AsyncMock(return_value={"rows": [{"enc_id": "E1"}]})
    data_client.get_doc_properties = AsyncMock()
    mapping_loader = MagicMock()
    mapping_loader.get_org_field_mapping = AsyncMock(
        side_effect=RuntimeError("missing")
    )
    connection_resolver = MagicMock()
    connection_resolver.get_ehr_vendor_id = AsyncMock(return_value="nextgen")

    rows = await SourceAwareRetrieverNode(
        data_client=data_client,
        mapping_loader=mapping_loader,
        connection_resolver=connection_resolver,
    ).query_from_source(
        schema_path="misc.encounter_bootstrap",
        connection_id="sql-1",
        org_id="org-1",
        claim_id="CLM001",
    )

    assert rows == [{"enc_id": "E1"}]
    assert data_client.execute_sql.await_count == 1


@pytest.mark.asyncio
async def test_static_and_unsupported_adapters_validate_runtime_contracts():
    static_method = SourceLookupMethod.model_validate(
        {
            "source_type": "static",
            "connection_role": "athena_rest",
            "request": {"kind": "static", "body": {"id": "1"}},
        }
    )
    result = await StaticSourceAdapter().fetch(
        lookup_method=static_method,
        connection_id=None,
        schema_path="misc.static",
        timeout_ms=None,
        params={},
    )
    assert result == {"rows": [{"id": "1"}]}

    bad_static_method = SourceLookupMethod.model_validate(
        {
            "source_type": "static",
            "connection_role": "athena_rest",
            "request": {"kind": "static", "body": "not rows"},
        }
    )
    with pytest.raises(SourceAwareRetrievalError, match="list or object"):
        await StaticSourceAdapter().fetch(
            lookup_method=bad_static_method,
            connection_id=None,
            schema_path="misc.static",
            timeout_ms=None,
            params={},
        )

    with pytest.raises(SourceAwareRetrievalError, match="not implemented"):
        await UnsupportedSourceAdapter("rest").fetch(
            lookup_method=static_method,
            connection_id="api-1",
            schema_path="misc.rest",
            timeout_ms=None,
            params={},
        )


@pytest.mark.asyncio
async def test_athena_adapter_supports_sync_methods_generators_and_filters():
    class FakeApiClient:
        def list_departments(self) -> dict:
            return {
                "departments": [
                    {"departmentid": "1", "name": "Cardiology"},
                    {"departmentid": "2", "name": "Radiology"},
                ]
            }

        async def iter_claims(self, status: str):
            yield {"claimid": "CLM001", "status": status}
            yield {"claimid": "CLM002", "status": status}

    api_client = FakeApiClient()
    adapter = AthenaSourceAdapter(
        client_factory=_FakeAthenaFactory(api_client=api_client)
    )
    departments_method = SourceLookupMethod.model_validate(
        {
            "source_type": "athena_api",
            "connection_role": "athena_rest",
            "request": {
                "kind": "client_method",
                "client_method": "list_departments",
                "post_filter": {"field": "departmentid", "equals": "{DEPARTMENT_ID}"},
            },
            "response": {"rows_path": "$.departments", "shape": "rows"},
        }
    )
    claims_method = SourceLookupMethod.model_validate(
        {
            "source_type": "athena_api",
            "connection_role": "athena_rest",
            "request": {
                "kind": "client_method",
                "client_method": "iter_claims",
                "args": {"status": "{STATUS}"},
            },
            "response": {"rows_path": "$.rows", "shape": "rows"},
        }
    )

    departments = await adapter.fetch(
        lookup_method=departments_method,
        connection_id="api-1",
        schema_path="misc.department",
        timeout_ms=None,
        params={"department_id": "2"},
    )
    claims = await adapter.fetch(
        lookup_method=claims_method,
        connection_id="api-1",
        schema_path="misc.claims",
        timeout_ms=None,
        params={"status": "denied"},
    )

    assert departments["rows"] == [{"departmentid": "2", "name": "Radiology"}]
    assert claims["rows"] == [
        {"claimid": "CLM001", "status": "denied"},
        {"claimid": "CLM002", "status": "denied"},
    ]


@pytest.mark.asyncio
async def test_athena_adapter_supports_fhir_iter_search_and_missing_method_errors():
    class FakeFHIRClient:
        async def iter_search(self, resource_type: str, params: dict):
            yield {
                "entry": [
                    {
                        "resource": {
                            "resourceType": resource_type,
                            "id": params["patient"],
                        }
                    }
                ]
            }

    adapter = AthenaSourceAdapter(
        client_factory=_FakeAthenaFactory(fhir_client=FakeFHIRClient())
    )
    lookup_method = SourceLookupMethod.model_validate(
        {
            "source_type": "athena_fhir",
            "connection_role": "athena_rest",
            "request": {
                "kind": "client_method",
                "client_method": "iter_search",
                "args": {
                    "resource_type": "Encounter",
                    "params": {"patient": "{PATIENT_ID}"},
                },
            },
            "response": {
                "rows_path": "$.bundles[*].entry[*].resource",
                "shape": "rows",
            },
        }
    )

    result = await adapter.fetch(
        lookup_method=lookup_method,
        connection_id="api-1",
        schema_path="clinical.historical.encounters",
        timeout_ms=None,
        params={"patient_id": "PAT001"},
    )

    assert result["rows"] == [{"resourceType": "Encounter", "id": "PAT001"}]

    missing_method = SourceLookupMethod.model_validate(
        {
            "source_type": "athena_fhir",
            "connection_role": "athena_rest",
            "request": {"kind": "client_method", "client_method": "missing"},
        }
    )
    with pytest.raises(SourceAwareRetrievalError, match="AthenaFHIRClient"):
        await adapter.fetch(
            lookup_method=missing_method,
            connection_id="api-1",
            schema_path="clinical.missing",
            timeout_ms=None,
            params={},
        )


@pytest.mark.asyncio
async def test_athena_adapter_rejects_invalid_method_configuration():
    adapter = AthenaSourceAdapter(client_factory=_FakeAthenaFactory())
    missing_connection = SourceLookupMethod.model_validate(
        {
            "source_type": "athena_api",
            "connection_role": "athena_rest",
            "request": {"kind": "client_method", "client_method": "get_claim"},
        }
    )
    inactive = SourceLookupMethod.model_validate(
        {
            "source_type": "athena_api",
            "connection_role": "athena_rest",
            "status": "draft",
            "request": {"kind": "client_method", "client_method": "get_claim"},
        }
    )
    missing_client_method = SourceLookupMethod.model_validate(
        {
            "source_type": "athena_api",
            "connection_role": "athena_rest",
            "request": {"kind": "client_method"},
        }
    )
    unsupported_client_method = SourceLookupMethod.model_validate(
        {
            "source_type": "athena_api",
            "connection_role": "athena_rest",
            "request": {"kind": "client_method", "client_method": "missing"},
        }
    )

    with pytest.raises(SourceAwareRetrievalError, match="requires a connection_id"):
        await adapter.fetch(
            lookup_method=missing_connection,
            connection_id=None,
            schema_path="misc.claim",
            timeout_ms=None,
            params={},
        )
    with pytest.raises(SourceAwareRetrievalError, match="not active"):
        await adapter.fetch(
            lookup_method=inactive,
            connection_id="api-1",
            schema_path="misc.claim",
            timeout_ms=None,
            params={},
        )
    with pytest.raises(SourceAwareRetrievalError, match="requires client_method"):
        await adapter.fetch(
            lookup_method=missing_client_method,
            connection_id="api-1",
            schema_path="misc.claim",
            timeout_ms=None,
            params={},
        )
    with pytest.raises(SourceAwareRetrievalError, match="AthenaApiClient"):
        await adapter.fetch(
            lookup_method=unsupported_client_method,
            connection_id="api-1",
            schema_path="misc.claim",
            timeout_ms=None,
            params={},
        )


@pytest.mark.asyncio
async def test_lookup_plan_supports_outputs_for_each_optional_and_append_merge():
    definition = EhrLookupDefinition.model_validate(
        {
            "ehr_vendor_id": "athena",
            "definition_name": "Athena",
            "status": "active",
            "version": 1,
            "connection_roles": {
                "athena_rest": {
                    "connection_type": "api",
                    "resolution": "organization_connection_ids",
                    "required": False,
                }
            },
            "lookup_methods": {
                "athena.static.claim": {
                    "source_type": "static",
                    "connection_role": "athena_rest",
                    "request": {
                        "kind": "static",
                        "body": {"claim_id": "CLM001", "lines": ["A", "B"]},
                    },
                },
                "athena.static.line": {
                    "source_type": "static",
                    "connection_role": "athena_rest",
                    "request": {
                        "kind": "static",
                        "body": {"line_id": "{line_id}"},
                        "parameters": [{"name": "line_id", "required": True}],
                    },
                    "response": {"rows_path": "$.rows", "shape": "rows"},
                },
                "athena.static.optional": {
                    "source_type": "rest",
                    "connection_role": "athena_rest",
                    "request": {"kind": "client_method"},
                },
            },
            "lookup_plans": {
                "athena.plan.lines": {
                    "schema_path": "misc.loop_2400",
                    "steps": [
                        {
                            "id": "claim",
                            "lookup_method": "athena.static.claim",
                            "outputs": {"first_line": "$.lines[0]"},
                        },
                        {
                            "id": "optional",
                            "lookup_method": "athena.static.optional",
                            "optional": True,
                        },
                        {
                            "id": "lines",
                            "lookup_method": "athena.static.line",
                            "for_each": "$steps.claim.lines",
                            "inputs": {"claim_id": "$steps.claim.claim_id"},
                        },
                    ],
                    "response": {"merge_strategy": "append"},
                }
            },
        }
    )
    mapping = OrgFieldMapping.model_validate(
        {
            "ehr_vendor_id": "athena",
            "mapping_name": "Athena",
            "status": "active",
            "version": 1,
            "field_mappings": {
                "misc.loop_2400": {
                    "input_fields": ["claim_id"],
                    "lookup_plan": "athena.plan.lines",
                }
            },
        }
    )
    mapping_loader = MagicMock()
    mapping_loader.get_org_field_mapping = AsyncMock(return_value=mapping)
    mapping_loader.get_ehr_lookup_definition = AsyncMock(return_value=definition)
    connection_resolver = MagicMock()
    connection_resolver.get_ehr_vendor_id = AsyncMock(return_value="athena")
    connection_resolver.resolve_connection_id = AsyncMock(return_value=None)
    data_client = MagicMock()
    data_client.get_doc_properties = AsyncMock()

    rows = await SourceAwareRetrieverNode(
        data_client=data_client,
        mapping_loader=mapping_loader,
        connection_resolver=connection_resolver,
    ).query_from_source(
        schema_path="misc.loop_2400",
        org_id="org-1",
        claim_id="CLM001",
    )

    assert rows == [
        {"claim_id": "CLM001", "lines": ["A", "B"], "first_line": "A"},
        {"line_id": "A"},
        {"line_id": "B"},
    ]


def test_source_aware_retriever_helpers_cover_error_and_merge_paths():
    definition = _athena_lookup_definition()
    with pytest.raises(SourceAwareRetrievalError, match="has no lookup_plan"):
        SourceAwareRetrieverNode._get_lookup_plan(definition, "athena.plan.missing")

    merged = SourceAwareRetrieverNode._merge_lookup_plan_result(
        definition.lookup_plans["athena.plan.encounter_bootstrap"],
        {"claim": {"rows": {"not": "a list"}}},
    )
    assert merged == {"rows": [{"not": "a list"}]}

    source_plan = definition.lookup_plans["athena.plan.encounter_bootstrap"]
    default_plan = source_plan.model_copy(
        update={
            "response": source_plan.response.model_copy(
                update={"rows_path": "", "merge_strategy": None}
            )
        }
    )
    assert SourceAwareRetrieverNode._merge_lookup_plan_result(
        default_plan,
        {
            "claim": {"rows": [{"claim_id": "CLM001"}]},
            "patient": {"rows": [{"patient_id": "PAT001"}]},
        },
    ) == {"rows": [{"claim_id": "CLM001", "patient_id": "PAT001"}]}

    node = SourceAwareRetrieverNode.__new__(SourceAwareRetrieverNode)
    node.data_client = MagicMock()
    node.query_builder = SchemaQueryBuilder()
    assert isinstance(node._adapter_registry(), SourceAdapterRegistry)
    assert node._mapping_loader() is not None
    assert node._connection_resolver() is not None
    assert node._extract_rows({"rows": {"bad": "shape"}}) == []

    assert _filter_rows([{"id": "1"}, "bad"], {"field": "id", "equals": "1"}, params={})
    assert _filter_rows([{"id": "1"}], {"equals": "1"}, params={}) == [{"id": "1"}]
    assert _filter_rows([{"id": "1"}], {"field": "id", "equals": ""}, params={}) == [
        {"id": "1"}
    ]
    assert (
        _evaluate_expression("$.claim_id", inputs={"claim_id": "CLM001"}, steps={})
        == "CLM001"
    )
    assert (
        _evaluate_expression(
            "$steps.claim.patient_id",
            inputs={},
            steps={"claim": {"rows": [{"patient_id": "PAT001"}]}},
        )
        == "PAT001"
    )
    assert _apply_step_outputs({"rows": []}, {"x": "$.id"}) == {"rows": []}


def test_template_json_and_plain_data_helpers_cover_nested_shapes():
    class PageLike:
        items = [1]

        def model_dump(self, **kwargs) -> dict:
            assert kwargs["by_alias"] is True
            return {"items": [{"id": "1"}], "ignored_none": None}

    rendered = _render_templates(
        {"patient": "{PATIENT_ID}", "skip": None, "nested": ["{claim_id}"]},
        {"patient_id": "PAT001", "claim_id": "CLM001"},
    )

    assert rendered == {"patient": "PAT001", "nested": ["CLM001"]}
    assert _json_path({"a": 1}, None) == {"a": 1}
    assert _json_path({"a": 1}, "$") == {"a": 1}
    assert _json_path({"a": [{"b": 1}, {"b": 2}]}, "$.a[*].b") == [1, 2]
    assert _json_path({"a": [{"b": 1}]}, "$.a[0].b") == 1
    assert _json_path({"a": []}, "$.a[2].b") is None
    assert _json_path({"a": 1}, "a") is None
    assert _to_plain_data(PageLike()) == {
        "items": [{"id": "1"}],
        "ignored_none": None,
        "rows": [{"id": "1"}],
    }
