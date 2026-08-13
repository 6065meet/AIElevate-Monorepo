"""Tests for the claim gateway nodes."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

import app.components.gateways.claim as mod


@pytest.fixture
def data_client():
    """Return a mocked DataServiceClient-like object."""
    return SimpleNamespace(search_docs=AsyncMock(), create_document=AsyncMock())


def test_claim_retriever_run_raises_not_implemented(data_client):
    """Raise NotImplementedError for sync run()."""
    node = mod.ClaimRetrieverNode(data_client=data_client)
    with pytest.raises(NotImplementedError):
        node.run(claim_id="C1", organization_id="ORG1")


@pytest.mark.asyncio
async def test_claim_retriever_run_async_returns_first_hit_source_and_claim_id(
    data_client,
):
    """Return first hit _source and echo claim_id."""
    data_client.search_docs.return_value = {
        "hits": {
            "hits": [{"_source": {"claim": {"claimIdNumber": "C1"}, "org_id": "O"}}]
        }
    }
    node = mod.ClaimRetrieverNode(data_client=data_client, index="IDX")

    out = await node.run_async(claim_id="C1", organization_id="ORG1")

    assert out == {
        "claim": {"claim": {"claimIdNumber": "C1"}, "org_id": "O"},
        "claim_id": "C1",
    }

    data_client.search_docs.assert_awaited_once()
    kwargs = data_client.search_docs.call_args.kwargs
    assert kwargs["index"] == "IDX"
    assert kwargs["query_body"] == {
        "query": {
            "bool": {
                "must": [
                    {"term": {"claim.claimIdNumber.keyword": "C1"}},
                    {"term": {"org_id.keyword": "ORG1"}},
                ]
            }
        }
    }


@pytest.mark.asyncio
async def test_claim_retriever_run_async_raises_error_when_no_hits(data_client):
    """Raise error when search returns no hits (empty document)."""
    data_client.search_docs.return_value = {"hits": {"hits": []}}
    node = mod.ClaimRetrieverNode(data_client=data_client)

    with pytest.raises(RuntimeError) as exc_info:
        await node.run_async(claim_id="C404", organization_id="ORG1")

    assert "Claim document cannot be empty" in str(exc_info.value)
    assert "C404" in str(exc_info.value)


@pytest.mark.asyncio
async def test_claim_retriever_run_async_wraps_exceptions(data_client):
    """Wrap underlying exceptions as RuntimeError with claim id and index."""
    data_client.search_docs.side_effect = Exception("boom")
    node = mod.ClaimRetrieverNode(data_client=data_client, index="my_index")

    with pytest.raises(
        RuntimeError, match=r"Failed to retrieve claim C1 from my_index index: boom"
    ):
        await node.run_async(claim_id="C1", organization_id="ORG1")


def test_search_medical_codes_run_raises_not_implemented(data_client):
    """Raise NotImplementedError for sync run()."""
    node = mod.SearchMedicalCodesNode(data_client=data_client)
    with pytest.raises(NotImplementedError):
        node.run(icd10=["I10"], cpt4=["99214"])


@pytest.mark.asyncio
async def test_search_medical_codes_run_async_returns_empty_when_no_inputs(data_client):
    """Return empty hits when icd10 and cpt4 are both empty."""
    node = mod.SearchMedicalCodesNode(data_client=data_client)

    out = await node.run_async(icd10=None, cpt4=None)

    assert out == {"codes_result": {"hits": {"hits": []}}}
    data_client.search_docs.assert_not_awaited()


@pytest.mark.asyncio
async def test_search_medical_codes_run_async_builds_query_and_calls_search_docs(
    data_client,
):
    """Build nested should clauses and call data_client.search_docs()."""
    data_client.search_docs.return_value = {"hits": {"hits": [{"_id": "1"}]}}
    node = mod.SearchMedicalCodesNode(data_client=data_client, index="medical_codes_v2")

    out = await node.run_async(icd10=["I10", "E11.9"], cpt4=["99214"])

    assert out == {"codes_result": {"hits": {"hits": [{"_id": "1"}]}}}

    data_client.search_docs.assert_awaited_once()
    kwargs = data_client.search_docs.call_args.kwargs
    assert kwargs["index"] == "medical_codes_v2"

    qb = kwargs["query_body"]
    assert qb["_source"] is True
    assert qb["size"] == 100
    assert qb["query"]["bool"]["minimum_should_match"] == 1

    should = qb["query"]["bool"]["should"]
    assert len(should) == 2

    dx_nested = should[0]["nested"]
    assert dx_nested["path"] == "codes"
    assert dx_nested["query"]["bool"]["must"][0] == {"term": {"codes.type": "ICD10"}}
    assert dx_nested["query"]["bool"]["must"][1] == {
        "terms": {"codes.code": ["I10", "E11.9"]}
    }
    assert dx_nested["inner_hits"]["name"] == "dx"

    proc_nested = should[1]["nested"]
    assert proc_nested["path"] == "codes"
    assert proc_nested["query"]["bool"]["must"][0] == {"term": {"codes.type": "CPT4"}}
    assert proc_nested["query"]["bool"]["must"][1] == {
        "terms": {"codes.code": ["99214"]}
    }
    assert proc_nested["inner_hits"]["name"] == "proc"


@pytest.mark.asyncio
async def test_search_medical_codes_run_async_wraps_exceptions(data_client):
    """Wrap underlying exceptions as RuntimeError."""
    data_client.search_docs.side_effect = Exception("nope")
    node = mod.SearchMedicalCodesNode(data_client=data_client)

    with pytest.raises(RuntimeError, match=r"Failed to search medical codes: nope"):
        await node.run_async(icd10=["I10"], cpt4=None)


def test_save_processed_claim_run_raises_not_implemented(data_client):
    """Raise NotImplementedError for sync run()."""
    node = mod.SaveProcessedClaimNode(data_client=data_client)
    with pytest.raises(NotImplementedError):
        node.run(claim_data={"id": "C1"})


@pytest.mark.asyncio
async def test_save_processed_claim_run_async_calls_create_document_and_returns_result(
    data_client,
):
    """Call create_document and return its result under save_result."""
    data_client.create_document.return_value = {"result": "created", "_id": "abc"}
    node = mod.SaveProcessedClaimNode(data_client=data_client, index="claims_out")

    out = await node.run_async(claim_data={"id": "C1", "status": "complete"})

    assert out == {"save_result": {"result": "created", "_id": "abc"}}
    data_client.create_document.assert_awaited_once_with(
        index="claims_out", document_body={"id": "C1", "status": "complete"}
    )


@pytest.mark.asyncio
async def test_save_processed_claim_run_async_wraps_exceptions(data_client):
    """Wrap underlying exceptions as RuntimeError."""
    data_client.create_document.side_effect = Exception("db down")
    node = mod.SaveProcessedClaimNode(data_client=data_client)

    with pytest.raises(RuntimeError, match=r"Failed to save processed claim: db down"):
        await node.run_async(claim_data={"id": "C1"})


def test_sanitize_dates_converts_birthdate_to_date_only(data_client):
    """Convert ISO timestamp birthdate to strict_date format."""
    node = mod.SaveProcessedClaimNode(data_client=data_client)

    claim = {
        "patient": {
            "birthdate": "1947-07-05T00:00:00Z",
        }
    }

    node._sanitize_dates(claim)

    assert claim["patient"]["birthdate"] == "1947-07-05"


def test_sanitize_dates_does_not_modify_other_fields(data_client):
    """Do not modify non-birthdate fields."""
    node = mod.SaveProcessedClaimNode(data_client=data_client)

    claim = {
        "patient": {
            "firstname": "John",
            "lastname": "Doe",
        }
    }

    original = claim.copy()

    node._sanitize_dates(claim)

    assert claim == original


def test_sanitize_dates_handles_nested_lists(data_client):
    """Normalize birthdates inside lists recursively."""
    node = mod.SaveProcessedClaimNode(data_client=data_client)

    claim = {
        "dependents": [
            {"birthdate": "2000-01-01T12:00:00Z"},
            {"birthdate": "1999-02-02T00:00:00Z"},
        ]
    }

    node._sanitize_dates(claim)

    assert claim["dependents"][0]["birthdate"] == "2000-01-01"
    assert claim["dependents"][1]["birthdate"] == "1999-02-02"


def test_sanitize_dates_keeps_date_only_values(data_client):
    """Leave already strict_date values unchanged."""
    node = mod.SaveProcessedClaimNode(data_client=data_client)

    claim = {
        "patient": {
            "birthdate": "1947-07-05",
        }
    }

    node._sanitize_dates(claim)

    assert claim["patient"]["birthdate"] == "1947-07-05"
