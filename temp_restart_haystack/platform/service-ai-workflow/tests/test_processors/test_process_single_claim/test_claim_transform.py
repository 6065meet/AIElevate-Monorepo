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
        "organization_id",
        "payer_id",
        "payer_name",
        "payer_alias",
        "patient",
        "provider",
        "patient_encounter",
        "source_created_at",
        "source_modified_at",
        "source_claim_guid",
        "policy_bot_enrichment",
    }
    assert expected_keys.issubset(wm.keys())

    # Basic field checks
    assert wm["service_date"] == "2024-10-08"
    assert wm["claim_id_nbr"] == "2338835"
    assert wm["organization_id"] == "ORG1"
    assert wm["person_id"] == "3f6646df-a652-4d8f-ad84-e20563b7ff2b"
    assert wm["practice_id"] == "0001"

    # JSON serialization fields should round-trip
    assert json.loads(wm["loop2000s"]) == sample_claim_doc["misc"]["loop2000s"]
    assert wm["original_837"] == sample_claim_doc["misc"]["original_837"]
    assert wm["policy_bot_enrichment"] == sample_claim_doc["policy_bot_enrichment"]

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
    assert out["service_lines"][0]["submission"]["procedureCode"] == "99214"
    assert out["organization_id"] == "ORG1"
    assert out["claim_id_nbr"] == "2338835"
    assert out["hopi"] == "[]"
    assert out["phys_ex"] == "[]"
    assert out["dap"] == "[{'foo': 'bar'}]"
    assert out["orders"] == "[{'actTextDisplay': 'COMPREHENSIVE METABOLIC PANEL'}]"
    assert out["policy_bot_enrichment"] == sample_claim_doc["policy_bot_enrichment"]


@pytest.mark.asyncio
async def test_claim_formatter_node_run_async_returns_working_memory(sample_claim_doc):
    """Test that ClaimFormatterNode.run_async() returns split memory fields."""
    node = ClaimFormatterNode()
    out = await node.run_async(sample_claim_doc, organization_id="ORG1")

    assert out["service_date"] == "2024-10-08"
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
    assert wm["person_id"] == ""
    assert wm["practice_id"] == ""
    assert wm["policy_bot_enrichment"] == []
    assert wm["source_claim_guid"] == ""