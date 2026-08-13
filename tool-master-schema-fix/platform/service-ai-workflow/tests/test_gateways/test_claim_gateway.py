"""Tests for the claim gateway nodes."""

from datetime import date, datetime, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

import app.components.gateways.claim as mod


@pytest.fixture
def data_client():
    """Return a mocked DataServiceClient-like object."""
    return SimpleNamespace(search_docs=AsyncMock(), create_document=AsyncMock())


@pytest.fixture
def claim_client():
    """Return a mocked ClaimServiceClient-like object."""
    return SimpleNamespace(upsert_claim=AsyncMock())


def _minimal_claim_payload():
    """Return a minimal valid claim payload for pydantic validation."""
    return {
        "id": "C1",
        "encounter": {"id": "E1"},
        "organization_id": "ORG1",
        "summary": "Done",
        "patient": {
            "id": "P1",
            "firstname": "Pat",
            "lastname": "Smith",
        },
        "provider": {
            "firstname": "Doc",
            "lastname": "Jones",
            "npi": "1234567890",
        },
        "payer": {"id": "PAY1", "name": "Payer"},
        "status": "complete",
        "created_at": "2024-01-01T00:00:00Z",
        "updated_at": "2024-01-01T00:00:00Z",
    }


def test_claim_retriever_run_raises_not_implemented(data_client):
    """Raise NotImplementedError for sync run()."""
    node = mod.ClaimRetrieverNode(data_client=data_client)
    with pytest.raises(NotImplementedError):
        node.run(claim_id="C1", organization_id="ORG1")


def test_normalize_master_schema_payload_returns_unmodified_when_claim_missing():
    """Leave payload unchanged when there is no claim object to normalize."""
    payload = {"misc": {"patient_encounter": {"person_id": "P1"}}}

    out = mod._normalize_master_schema_payload(payload)

    assert out["misc"]["patient_encounter"] == [{"person_id": "P1"}]
    assert "claim" not in out


def test_normalize_master_schema_payload_removes_unmapped_patient_encounter_fields():
    """Strip source bookkeeping columns that are not in the strict ES mapping."""
    payload = {
        "misc": {
            "patient_encounter": [
                {
                    "claim_id": "C1",
                    "enc_nbr": 123,
                    "person_id": 1,
                    "practice_id": 2,
                }
            ]
        }
    }

    out = mod._normalize_master_schema_payload(payload)

    assert out["misc"]["patient_encounter"] == [
        {
            "enc_nbr": 123,
            "person_id": "1",
            "practice_id": "2",
        }
    ]


def test_normalize_master_schema_payload_skips_non_dict_service_lines():
    """Ignore malformed service line items while normalizing valid ones."""
    payload = {
        "claim": {
            "serviceLines": [
                "not-a-dict",
                {},
                {"submission": "not-a-dict"},
                {"submission": {"modifiers": "25"}},
            ]
        }
    }

    out = mod._normalize_master_schema_payload(payload)

    assert out["claim"]["serviceLines"][0] == "not-a-dict"
    assert out["claim"]["serviceLines"][1] == {}
    assert out["claim"]["serviceLines"][2] == {"submission": "not-a-dict"}
    assert out["claim"]["serviceLines"][3]["submission"]["modifiers"] == ["25"]


def test_normalize_master_schema_payload_copies_allowed_amount_alias():
    """Preserve per-service allowed amount before generated-model validation."""
    payload = {
        "claim": {
            "serviceLines": [
                {
                    "submission": {"referenceId": "SL1"},
                    "remittance": {"allowed_amount": 85},
                }
            ]
        }
    }

    out = mod._normalize_master_schema_payload(payload)
    service_line = out["claim"]["serviceLines"][0]

    assert service_line["remittance"]["allowedAmount"] == 85


def test_normalize_master_schema_payload_converts_empty_loop2300_codes_to_list():
    """Normalize empty string diagnosisCodes to an empty list."""
    payload = {"claim": {"loop2300": {"diagnosisCodes": ""}}}

    out = mod._normalize_master_schema_payload(payload)

    assert out["claim"]["loop2300"]["diagnosisCodes"] == []


def test_normalize_master_schema_payload_converts_claim_note_string_to_list():
    """Normalize scalar claimNote payloads into the list schema shape."""
    payload = {"claim": {"loop2300": {"claimNote": ""}}}

    out = mod._normalize_master_schema_payload(payload)

    assert out["claim"]["loop2300"]["claimNote"] == []


def test_model_to_dict_with_empty_strings_restores_missing_string_fields():
    """Validated claim serialization should keep string fields as empty strings."""

    class _InnerModel(mod.BaseModel):
        present: str
        missing: str | None = None

    class _OuterModel(mod.BaseModel):
        inner: _InnerModel
        missing_top_level: str | None = None
        non_string_field: list[str] | None = None

    out = mod._model_to_dict_with_empty_strings(
        _OuterModel(inner=_InnerModel(present="value"))
    )

    assert out["inner"]["present"] == "value"
    assert out["inner"]["missing"] == ""
    assert out["missing_top_level"] == ""
    assert out["non_string_field"] is None


def test_model_to_dict_with_empty_strings_serializes_date_values_to_iso_strings():
    """Validated models should emit JSON-safe ISO strings for date-like values."""

    class _DateModel(mod.BaseModel):
        service_date: date
        captured_at: datetime

    out = mod._model_to_dict_with_empty_strings(
        _DateModel(
            service_date=date(2025, 5, 29),
            captured_at=datetime(2025, 5, 29, 12, 30, tzinfo=timezone.utc),
        )
    )

    assert out["service_date"] == "2025-05-29"
    assert out["captured_at"] == "2025-05-29T12:30:00+00:00"


@pytest.mark.asyncio
async def test_claim_retriever_run_async_returns_first_hit_source_and_claim_id(
    data_client,
):
    """Return validated master schema output and echo the requested identifiers."""
    data_client.search_docs.return_value = {
        "hits": {
            "hits": [{"_source": {"claim": {"claimIdNumber": "C1"}, "org_id": "O"}}]
        }
    }
    node = mod.ClaimRetrieverNode(data_client=data_client, index="IDX")

    out = await node.run_async(claim_id="C1", organization_id="ORG1")

    assert out["claim_id"] == "C1"
    assert out["organization_id"] == "ORG1"
    assert out["claim"]["org_id"] == "O"
    assert out["claim"]["claim"]["claimIdNumber"] == "C1"
    assert out["claim"]["claim"]["createTimestamp"] == ""
    assert out["claim"]["claim_id"] == ""

    data_client.search_docs.assert_awaited_once()
    kwargs = data_client.search_docs.call_args.kwargs
    assert kwargs["index"] == "IDX"
    assert kwargs["query_body"] == {
        "query": {
            "bool": {
                "must": [
                    {
                        "bool": {
                            "should": [
                                {"term": {"claim_id": "C1"}},
                                {"term": {"claim_id.keyword": "C1"}},
                                {"term": {"claim.claimIdNumber": "C1"}},
                                {"term": {"claim.claimIdNumber.keyword": "C1"}},
                            ],
                            "minimum_should_match": 1,
                        }
                    },
                    {
                        "bool": {
                            "should": [
                                {"term": {"org_id": "ORG1"}},
                                {"term": {"org_id.keyword": "ORG1"}},
                            ],
                            "minimum_should_match": 1,
                        }
                    },
                ]
            }
        }
    }


@pytest.mark.asyncio
async def test_claim_retriever_run_async_accepts_naive_policy_enrichment_timestamp(
    data_client,
):
    """Allow naive stored policy enrichment timestamps to validate."""
    data_client.search_docs.return_value = {
        "hits": {
            "hits": [
                {
                    "_source": {
                        "claim": {"claimIdNumber": "C1"},
                        "org_id": "ORG1",
                        "policy_bot_enrichment": [],
                        "policy_bot_enrichment_timestamp": "2026-04-14T20:37:16.963373",
                    }
                }
            ]
        }
    }
    node = mod.ClaimRetrieverNode(data_client=data_client, index="IDX")

    out = await node.run_async(claim_id="C1", organization_id="ORG1")

    assert out["claim"]["policy_bot_enrichment_timestamp"] == (
        "2026-04-14T20:37:16.963373"
    )


@pytest.mark.asyncio
async def test_claim_retriever_run_async_accepts_naive_master_schema_datetimes(
    data_client,
):
    """Allow naive master-schema datetime strings that are stored in SQL format."""
    data_client.search_docs.return_value = {
        "hits": {
            "hits": [
                {
                    "_source": {
                        "claim": {"claimIdNumber": "C1"},
                        "org_id": "ORG1",
                        "clinical": {
                            "historical": {
                                "dap": [
                                    {
                                        "EncounterDate": "2008-06-26 15:20:00",
                                        "Assessment": "assessment",
                                        "Plan": "plan",
                                    }
                                ]
                            }
                        },
                        "misc": {
                            "encounter_timestamp": "2026-04-15 09:12:33",
                        },
                    }
                }
            ]
        }
    }
    node = mod.ClaimRetrieverNode(data_client=data_client, index="IDX")

    out = await node.run_async(claim_id="C1", organization_id="ORG1")

    assert out["claim"]["clinical"]["historical"]["dap"][0]["EncounterDate"] == (
        "2008-06-26 15:20:00"
    )
    assert out["claim"]["misc"]["encounter_timestamp"] == "2026-04-15 09:12:33"


@pytest.mark.asyncio
async def test_claim_retriever_run_async_normalizes_legacy_patient_encounter_list(
    data_client,
):
    """Preserve list-shaped misc.patient_encounter payloads via MasterSchema."""
    data_client.search_docs.return_value = {
        "hits": {
            "hits": [
                {
                    "_source": {
                        "claim": {"claimIdNumber": "C1"},
                        "org_id": "ORG1",
                        "misc": {
                            "patient_encounter": [
                                {"person_id": "P1", "practice_id": "PR1"}
                            ]
                        },
                    }
                }
            ]
        }
    }
    node = mod.ClaimRetrieverNode(data_client=data_client)

    out = await node.run_async(claim_id="C1", organization_id="ORG1")

    encounter = out["claim"]["misc"]["patient_encounter"][0]
    assert encounter["person_id"] == "P1"
    assert encounter["practice_id"] == "PR1"
    assert encounter["checkin_datetime"] == ""
    assert encounter["checkout_datetime"] == ""
    assert encounter["enc_nbr"] is None


@pytest.mark.asyncio
async def test_claim_retriever_run_async_normalizes_legacy_patient_encounter_object(
    data_client,
):
    """Normalize object-shaped patient encounter payloads into the list standard."""
    data_client.search_docs.return_value = {
        "hits": {
            "hits": [
                {
                    "_source": {
                        "claim": {
                            "claimIdNumber": "C1",
                            "loop2300": {"diagnosisCodes": ["I10"]},
                            "serviceLines": [
                                {
                                    "submission": {
                                        "diagnosisPointers": ["1"],
                                        "diagnosisCodes": [
                                            {
                                                "code": "I10",
                                                "description": "HTN",
                                            }
                                        ],
                                        "modifiers": "",
                                        "serviceDate": "2025-05-29",
                                    }
                                }
                            ],
                        },
                        "org_id": "ORG1",
                        "misc": {
                            "patient_encounter": {
                                "person_id": "P1",
                                "practice_id": "PR1",
                            }
                        },
                    }
                }
            ]
        }
    }
    node = mod.ClaimRetrieverNode(data_client=data_client)

    out = await node.run_async(claim_id="C1", organization_id="ORG1")

    encounter = out["claim"]["misc"]["patient_encounter"][0]
    assert encounter["person_id"] == "P1"
    assert encounter["practice_id"] == "PR1"
    assert encounter["checkin_datetime"] == ""
    assert encounter["checkout_datetime"] == ""
    assert encounter["enc_nbr"] is None

    submission = out["claim"]["claim"]["serviceLines"][0]["submission"]
    assert submission["diagnosisPointers"] == ["1"]
    assert submission["diagnosisCodes"][0]["code"] == "I10"
    assert submission["diagnosisCodes"][0]["description"] == "HTN"
    assert submission["modifiers"] == []
    assert submission["serviceDate"] == "2025-05-29"
    assert out["claim"]["claim"]["loop2300"]["diagnosisCodes"] == ["I10"]


@pytest.mark.asyncio
async def test_claim_retriever_run_async_normalizes_naive_clinical_note_timestamp(
    data_client,
):
    """Promote naive enhanced clinical-note timestamps to timezone-aware strings."""
    data_client.search_docs.return_value = {
        "hits": {
            "hits": [
                {
                    "_source": {
                        "claim": {"claimIdNumber": "C1"},
                        "org_id": "ORG1",
                        "clinical": {
                            "historical": {
                                "clinical_notes": [
                                    {
                                        "enc_id": "E1",
                                        "create_timestamp": (
                                "2026-04-20T15:56:15.357000"
                            ),
                                    }
                                ]
                            }
                        },
                    }
                }
            ]
        }
    }
    node = mod.ClaimRetrieverNode(data_client=data_client, index="IDX")

    out = await node.run_async(claim_id="C1", organization_id="ORG1")

    result_ts = out["claim"]["clinical"]["historical"]["clinical_notes"][0][
        "create_timestamp"
    ]
    assert result_ts == "2026-04-20T15:56:15.357000+00:00"


@pytest.mark.asyncio
async def test_claim_retriever_run_async_normalizes_blank_provider_id(data_client):
    """Allow legacy blank providerId values by restoring them to missing."""
    data_client.search_docs.return_value = {
        "hits": {
            "hits": [
                {
                    "_source": {
                        "claim": {
                            "claimIdNumber": "C1",
                            "loop2300": {
                                "referringProvider": {
                                    "firstName": "Doc",
                                    "providerId": "",
                                }
                            },
                        },
                        "org_id": "ORG1",
                    }
                }
            ]
        }
    }
    node = mod.ClaimRetrieverNode(data_client=data_client, index="IDX")

    out = await node.run_async(claim_id="C1", organization_id="ORG1")

    assert out["claim"]["claim"]["loop2300"]["referringProvider"]["providerId"] == ""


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
async def test_claim_retriever_run_async_raises_error_when_hit_source_is_empty(
    data_client,
):
    """Raise error when Elasticsearch returns a hit with an empty _source."""
    data_client.search_docs.return_value = {"hits": {"hits": [{"_source": {}}]}}
    node = mod.ClaimRetrieverNode(data_client=data_client)

    with pytest.raises(RuntimeError) as exc_info:
        await node.run_async(claim_id="CEMPTY", organization_id="ORG1")

    assert "Claim document is empty" in str(exc_info.value)
    assert "CEMPTY" in str(exc_info.value)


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


def test_save_processed_claim_run_raises_not_implemented(claim_client):
    """Raise NotImplementedError for sync run()."""
    node = mod.SaveProcessedClaimNode(claim_client=claim_client)
    with pytest.raises(NotImplementedError):
        node.run(claim_data={"id": "C1"})


@pytest.mark.asyncio
async def test_save_processed_claim_run_async_calls_create_document_and_returns_result(
    claim_client,
):
    """Call upsert_claim and return its result under save_result."""
    claim_client.upsert_claim.return_value = {"result": "created", "_id": "abc"}
    node = mod.SaveProcessedClaimNode(claim_client=claim_client)

    claim_data = _minimal_claim_payload()
    out = await node.run_async(claim_data=claim_data)

    assert out == {"save_result": {"result": "created", "_id": "abc"}}
    claim_client.upsert_claim.assert_awaited_once()


@pytest.mark.asyncio
async def test_save_processed_claim_run_async_preserves_execution_id(claim_client):
    """Validated claim model should preserve optional execution_id."""
    claim_client.upsert_claim.return_value = {"result": "created", "_id": "abc"}
    node = mod.SaveProcessedClaimNode(claim_client=claim_client)

    claim_data = _minimal_claim_payload()
    claim_data["execution_id"] = "exec-123"

    out = await node.run_async(claim_data=claim_data)

    assert out == {"save_result": {"result": "created", "_id": "abc"}}
    claim_client.upsert_claim.assert_awaited_once()
    claim_model = claim_client.upsert_claim.call_args.args[0]
    assert claim_model.execution_id == "exec-123"


@pytest.mark.asyncio
async def test_save_processed_claim_run_async_wraps_exceptions(claim_client):
    """Wrap underlying exceptions as RuntimeError."""
    claim_client.upsert_claim.side_effect = Exception("db down")
    node = mod.SaveProcessedClaimNode(claim_client=claim_client)

    with pytest.raises(RuntimeError, match=r"Failed to save processed claim: db down"):
        await node.run_async(claim_data=_minimal_claim_payload())


def test_sanitize_dates_converts_birthdate_to_date_only(claim_client):
    """Convert ISO timestamp birthdate to strict_date format."""
    node = mod.SaveProcessedClaimNode(claim_client=claim_client)

    claim = {
        "patient": {
            "birthdate": "1947-07-05T00:00:00Z",
        }
    }

    node._sanitize_dates(claim)

    assert claim["patient"]["birthdate"] == "1947-07-05"


def test_sanitize_dates_does_not_modify_other_fields(claim_client):
    """Do not modify non-birthdate fields."""
    node = mod.SaveProcessedClaimNode(claim_client=claim_client)

    claim = {
        "patient": {
            "firstname": "John",
            "lastname": "Doe",
        }
    }

    original = claim.copy()

    node._sanitize_dates(claim)

    assert claim == original


def test_sanitize_dates_handles_nested_lists(claim_client):
    """Normalize birthdates inside lists recursively."""
    node = mod.SaveProcessedClaimNode(claim_client=claim_client)

    claim = {
        "dependents": [
            {"birthdate": "2000-01-01T12:00:00Z"},
            {"birthdate": "1999-02-02T00:00:00Z"},
        ]
    }

    node._sanitize_dates(claim)

    assert claim["dependents"][0]["birthdate"] == "2000-01-01"
    assert claim["dependents"][1]["birthdate"] == "1999-02-02"


def test_sanitize_dates_keeps_date_only_values(claim_client):
    """Leave already strict_date values unchanged."""
    node = mod.SaveProcessedClaimNode(claim_client=claim_client)

    claim = {
        "patient": {
            "birthdate": "1947-07-05",
        }
    }

    node._sanitize_dates(claim)

    assert claim["patient"]["birthdate"] == "1947-07-05"
