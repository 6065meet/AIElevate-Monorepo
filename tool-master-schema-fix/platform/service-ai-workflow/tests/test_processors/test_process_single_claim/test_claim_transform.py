"""Tests for claim_transform.py."""

import ast
import json

import pytest

from app.pipelines.process_single_claim.processors.claim_transform import (
    ClaimFormatterNode,
    build_working_memory,
)


@pytest.fixture
def sample_claim_doc():
    """Fixture for a sample claim document."""
    # Minimal document containing only fields used by build_working_memory()
    return {
        "claim": {
            "claimIdNumber": "2338835",
            "serviceLines": [
                {
                    "submission": {
                        "serviceDate": "2024-10-08",
                        "procedureCode": "99214",  # should slice to first 5 anyway
                        "procedureDescription": "Est Pt Visit, Office, Mod.",
                    }
                }
            ],
        },
        "clinical": {
            "historical": {
                "dap": [{"foo": "bar"}],
                "orders": [{"actTextDisplay": "COMPREHENSIVE METABOLIC PANEL"}],
                "physical_exam_history": [],
                "hopi": [],
                "clinical_notes": [
                    {
                        "image_id": "IMG1",
                        "extracted_text": "Sample clinical note content.",
                        "text_extraction_status": "success",
                    }
                ],
            }
        },
        "misc": {
            "loop2000s": "~HL*1**20*1~NM1*85*2*...",
            "original_837": "~CLM*A00004387194*140***...",
            "patient_encounter": [
                {
                    "person_id": "3f6646df-a652-4d8f-ad84-e20563b7ff2b",
                    "practice_id": "0001",
                }
            ],
        },
        "policy_bot_enrichment": [
            {
                "line_reference_id": "R1",
                "cpt": "99214mds",
                "plan": {"id": "PLAN-1", "name": "Aetna"},
                "relevant_policies": [{"id": "POL-1", "title": "Policy 1"}],
            }
        ],
    }


@pytest.fixture
def sample_claim_doc_multiple_lines_with_dupes(sample_claim_doc):
    """Fixture for a sample claim document with multiple service lines, some dupes."""
    # Add a 2nd service line with same CPT/desc (should dedupe in "procedures")
    doc = json.loads(json.dumps(sample_claim_doc))  # cheap deep copy
    doc["claim"]["serviceLines"].append(
        {
            "submission": {
                "serviceDate": "2024-10-08",
                "procedureCode": "99214ZZZ",  # slices to "99214"
                "procedureDescription": "Est Pt Visit, Office, Mod.",
            }
        }
    )
    return doc


def test_build_working_memory_happy_path(sample_claim_doc):
    """Test that build_working_memory produces expected output."""
    wm = build_working_memory(sample_claim_doc, organization_id="ORG1")

    # Required keys present
    expected_keys = {
        "service_lines",
        "dap",
        "orders",
        "phys_ex",
        "hopi",
        "procedures",
        "loop2000s",
        "original_837",
        "person_id",
        "practice_id",
        "claim_id_nbr",
        "service_date",
        "coverage_state",
        "organization_id",
        "payer_id",
        "payer_name",
        "payer_alias",
        "payer_claim_type",
        "patient",
        "provider",
        "patient_encounter",
        "source_created_at",
        "source_modified_at",
        "source_claim_guid",
        "policy_bot_enrichment",
        "clinical_notes",
    }
    assert expected_keys.issubset(wm.keys())

    # Basic field checks
    assert wm["service_date"] == "2024-10-08"
    assert wm["coverage_state"] == ""
    assert wm["claim_id_nbr"] == "2338835"
    assert wm["organization_id"] == "ORG1"
    assert wm["person_id"] == "3f6646df-a652-4d8f-ad84-e20563b7ff2b"
    assert wm["practice_id"] == "0001"

    # JSON serialization fields should round-trip
    assert json.loads(wm["loop2000s"]) == sample_claim_doc["misc"]["loop2000s"]
    assert wm["original_837"] == sample_claim_doc["misc"]["original_837"]
    assert wm["policy_bot_enrichment"] == sample_claim_doc["policy_bot_enrichment"]
    assert wm["clinical_notes"] == "--- NOTE IMG1 ---\nSample clinical note content."

    # procedures is stored as str(list(set(...))) -> parse and compare as a set
    procedures_list = ast.literal_eval(wm["procedures"])
    assert set(procedures_list) == {"99214 - Est Pt Visit, Office, Mod."}


def test_build_working_memory_dedupes_procedures(
    sample_claim_doc_multiple_lines_with_dupes,
):
    """Test that build_working_memory deduplicates procedure codes."""
    wm = build_working_memory(sample_claim_doc_multiple_lines_with_dupes, "ORG1")
    procedures_list = ast.literal_eval(wm["procedures"])
    # even with dupes in input, set size should be 1
    assert set(procedures_list) == {"99214 - Est Pt Visit, Office, Mod."}


def test_claim_formatter_node_run_returns_working_memory(sample_claim_doc):
    """Test that ClaimFormatterNode.run() returns split memory fields."""
    node = ClaimFormatterNode()
    out = node.run(sample_claim_doc, organization_id="ORG1")

    assert out["service_date"] == "2024-10-08"
    assert out["coverage_state"] == ""
    assert out["service_lines"][0]["submission"]["procedureCode"] == "99214"
    assert out["organization_id"] == "ORG1"
    assert out["claim_id_nbr"] == "2338835"
    assert out["hopi"] == "[]"
    assert out["phys_ex"] == "[]"
    assert out["dap"] == "[{'foo': 'bar'}]"
    assert out["orders"] == "[{'actTextDisplay': 'COMPREHENSIVE METABOLIC PANEL'}]"
    assert out["policy_bot_enrichment"] == sample_claim_doc["policy_bot_enrichment"]
    assert out["clinical_notes"] == "--- NOTE IMG1 ---\nSample clinical note content."


@pytest.mark.asyncio
async def test_claim_formatter_node_run_async_returns_working_memory(sample_claim_doc):
    """Test that ClaimFormatterNode.run_async() returns split memory fields."""
    node = ClaimFormatterNode()
    out = await node.run_async(sample_claim_doc, organization_id="ORG1")

    assert out["service_date"] == "2024-10-08"
    assert out["coverage_state"] == ""
    assert len(out["service_lines"]) == 1
    assert out["organization_id"] == "ORG1"
    assert out["policy_bot_enrichment"][0]["line_reference_id"] == "R1"


def test_claim_formatter_node_empty_claim_raises_value_error():
    """Test that ClaimFormatterNode raises ValueError on empty claim."""
    node = ClaimFormatterNode()
    with pytest.raises(ValueError, match="Claim document cannot be empty"):
        node.run({}, organization_id="ORG1")


def test_claim_formatter_node_missing_required_field_raises_value_error(
    sample_claim_doc,
):
    """Test that ClaimFormatterNode raises ValueError on missing required field."""
    node = ClaimFormatterNode()
    broken = json.loads(json.dumps(sample_claim_doc))
    del broken["claim"]["serviceLines"]  # will cause KeyError

    with pytest.raises(ValueError, match=r"missing required field"):
        node.run(broken, organization_id="ORG1")


def test_claim_formatter_node_unexpected_exception_becomes_runtime_error(
    sample_claim_doc, monkeypatch
):
    """Test that unexpected exceptions in ClaimFormatterNode become RuntimeError."""
    # Force build_working_memory to raise a non-KeyError exception
    from app.pipelines.process_single_claim.processors import claim_transform as mod

    def boom(_claim, _organization_id):
        raise Exception("kaboom")

    monkeypatch.setattr(mod, "build_working_memory", boom)

    node = ClaimFormatterNode()
    with pytest.raises(
        RuntimeError, match=r"Failed to format claim into working memory:"
    ):
        node.run(sample_claim_doc, organization_id="ORG1")


def test_build_working_memory_defaults_optional_fields():
    """Optional payer and enrichment fields should default cleanly when absent."""
    claim = {
        "claim": {
            "claimIdNumber": "CID-1",
            "serviceLines": [
                {
                    "submission": {
                        "serviceDate": "2024-01-01",
                        "procedureCode": "G0506mds",
                        "procedureDescription": "Care management",
                    }
                }
            ],
            "loop2000b": {},
            "loop2300": {},
        },
        "clinical": {
            "historical": {
                "dap": [],
                "orders": [],
                "physical_exam_history": [],
                "hopi": [],
                "clinical_notes": [],
            }
        },
        "misc": {
            "loop2000s": [],
            "patient_encounter": [],
        },
    }

    wm = build_working_memory(claim, organization_id="ORG2")
    assert wm["service_lines"][0]["submission"]["procedureCode"] == "G0506"
    assert wm["payer_id"] == ""
    assert wm["payer_name"] == ""
    assert wm["payer_alias"] == ""
    assert wm["coverage_state"] == ""
    assert wm["person_id"] == ""
    assert wm["practice_id"] == ""
    assert wm["policy_bot_enrichment"] == []
    assert wm["source_claim_guid"] == ""
    assert wm["clinical_notes"] == ""
    assert wm["payer_claim_type"] == ""


def test_build_working_memory_coverage_state_prefers_service_facility(
    sample_claim_doc,
):
    """CMS coverage state should prefer loop2300 service facility state."""
    claim = json.loads(json.dumps(sample_claim_doc))
    claim["claim"]["loop2300"] = {
        "serviceFacility": {"state": "TX"},
        "renderingProvider": {},
    }
    claim["claim"]["loop2000a"] = {"provider": {"state": "OK"}}

    wm = build_working_memory(claim, organization_id="ORG1")

    assert wm["coverage_state"] == "TX"


def test_build_working_memory_coverage_state_falls_back_to_billing_provider(
    sample_claim_doc,
):
    """CMS coverage state should fall back to loop2000a provider state."""
    claim = json.loads(json.dumps(sample_claim_doc))
    claim["claim"]["loop2300"] = {"renderingProvider": {}}
    claim["claim"]["loop2000a"] = {"provider": {"state": "OK"}}

    wm = build_working_memory(claim, organization_id="ORG1")

    assert wm["coverage_state"] == "OK"


def test_build_working_memory_payer_alias_uses_master_schema_alias_name(
    sample_claim_doc,
):
    """Payer alias should read the master-schema camelCase aliasName field."""
    claim = json.loads(json.dumps(sample_claim_doc))
    claim["claim"]["loop2000b"] = {
        "payer": {"name": "Local Plan", "aliasName": "Medicare Part B"},
        "patient": {},
        "subscriber": {},
    }

    wm = build_working_memory(claim, organization_id="ORG1")

    assert wm["payer_alias"] == "Medicare Part B"


def test_build_working_memory_extracts_x12_claim_type_from_loop2000s(
    sample_claim_doc,
):
    """Formatter should expose SBR09 claim filing indicator for payer routing."""
    claim = json.loads(json.dumps(sample_claim_doc))
    claim["misc"]["loop2000s"] = (
        "~HL*1**20*1~HL*2*1*22*0~SBR*P*18*GROUP******MB~NM1*IL*1"
    )

    wm = build_working_memory(claim, organization_id="ORG1")

    assert wm["payer_claim_type"] == "MB"


# ---------------------------------------------------------------------------
# Payer address field tests
# ---------------------------------------------------------------------------

_MINIMAL_CLINICAL = {
    "historical": {
        "dap": [],
        "orders": [],
        "physical_exam_history": [],
        "hopi": [],
        "clinical_notes": [],
    }
}

_MINIMAL_MISC: dict = {"loop2000s": [], "patient_encounter": []}


def _make_claim_doc(payer: dict) -> dict:
    """Return a minimal claim document with the given payer dict."""
    return {
        "claim": {
            "claimIdNumber": "CID-ADDR",
            "serviceLines": [
                {
                    "submission": {
                        "serviceDate": "2024-01-01",
                        "procedureCode": "99213",
                        "procedureDescription": "Office visit",
                    }
                }
            ],
            "loop2000b": {"payer": payer},
            "loop2300": {
                "renderingProvider": {
                    "firstName": "Jane",
                    "lastName": "Doe",
                    "middleInitial": "",
                    "providerId": "1111111111",
                }
            },
        },
        "clinical": _MINIMAL_CLINICAL,
        "misc": {
            "loop2000s": [],
            "patient_encounter": [{"person_id": "p1", "practice_id": "pr1"}],
        },
    }


def test_build_working_memory_includes_payer_address_fields():
    """Payer address fields are extracted from loop2000b.payer when present."""
    doc = _make_claim_doc(
        {
            "id": "P1",
            "name": "Aetna",
            "address": "100 Main St",
            "city": "Hartford",
            "state": "CT",
            "zip": "06103",
        }
    )
    wm = build_working_memory(doc, organization_id="ORG1")
    assert wm["payer_address"] == "100 Main St"
    assert wm["payer_city"] == "Hartford"
    assert wm["payer_state"] == "CT"
    assert wm["payer_zip"] == "06103"


def test_build_working_memory_payer_address_defaults_to_empty_strings():
    """Payer address fields default to empty strings when absent."""
    doc = _make_claim_doc({"id": "P1", "name": "Aetna"})
    wm = build_working_memory(doc, organization_id="ORG1")
    assert wm["payer_address"] == ""
    assert wm["payer_city"] == ""
    assert wm["payer_state"] == ""
    assert wm["payer_zip"] == ""


def test_claim_formatter_frontend_context_includes_payer_address():
    """ClaimFormatterNode threads payer address fields into frontend_context."""
    doc = _make_claim_doc(
        {
            "id": "P2",
            "name": "Blue Cross",
            "address": "200 Park Ave",
            "city": "New York",
            "state": "NY",
            "zip": "10166",
        }
    )
    node = ClaimFormatterNode()
    out = node.run(doc, organization_id="ORG1")
    ctx = out["frontend_context"]
    assert ctx["payer_address"] == "200 Park Ave"
    assert ctx["payer_city"] == "New York"
    assert ctx["payer_state"] == "NY"
    assert ctx["payer_zip"] == "10166"
