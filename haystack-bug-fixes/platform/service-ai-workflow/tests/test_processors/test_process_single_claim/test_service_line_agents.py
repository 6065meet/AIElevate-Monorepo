"""Tests for the service line remediation agent components."""

import pytest

import app.components.processors.process_single_claim.service_line_agents as mod
from app.models.clinical_evidence import (
    MergedClinicalContext,
    NoteLocation,
    ServiceLineEvidence,
)
from app.models.denial import ClaimLevelDenial, Denial, DeniedServiceLine
from app.models.service_line import LeadServiceLineAnalysis, ServiceLineOutput


@pytest.fixture
def merged_context():
    """Return a MergedClinicalContext with evidence for two service lines."""
    return MergedClinicalContext(
        claim_id="C1",
        overall_clinical_summary="Overall summary text.",
        service_line_evidence=[
            ServiceLineEvidence(
                svc_line_id="01",
                cpt="99214",
                dx_codes=["I10"],
                policy_criterion="Medical necessity",
                clinical_snippet="Snippet 1",
                note_location=NoteLocation(
                    source="HOPI", encounter_id="E1", date="2024-10-08", section="HOPI"
                ),
                supports_service=True,
                supports_appeal=True,
                confidence=0.9,
            ),
            ServiceLineEvidence(
                svc_line_id="02",
                cpt=None,
                dx_codes=[],
                policy_criterion=None,
                clinical_snippet="Snippet 2",
                note_location=None,
                supports_service=False,
                supports_appeal=None,
                confidence=None,
            ),
        ],
    )


@pytest.fixture
def denial_obj():
    """Return a minimal Denial model instance."""
    return Denial(
        claim_id="C1",
        claim_level=ClaimLevelDenial(summary="Denied."),
        denied_service_lines=[
            DeniedServiceLine(svc_line_id="01", payer_denial_text="Denied."),
            DeniedServiceLine(svc_line_id="02", payer_denial_text="Denied."),
        ],
    )


def test_render_evidence_for_line_returns_no_evidence_message(merged_context):
    """Return a message when no evidence matches the service line."""
    text = mod._render_evidence_for_line("NOPE", merged_context)
    assert "No structured clinical evidence" in text


def test_render_evidence_for_line_formats_blocks(merged_context):
    """Render evidence blocks with key fields and location formatting."""
    text = mod._render_evidence_for_line("01", merged_context)
    assert "svc_line_id: 01" in text
    assert "CPT: 99214" in text
    assert "DX: I10" in text
    assert "supports_service: True" in text
    assert "policy_criterion: Medical necessity" in text
    assert "clinical_snippet: Snippet 1" in text
    assert "source=HOPI" in text
    assert "encounter_id=E1" in text
    assert "date=2024-10-08" in text
    assert "section=HOPI" in text


def test_lead_service_line_agent_run_raises_not_implemented(
    llm_mock, denial_obj, merged_context
):
    """Raise NotImplementedError for sync run."""
    node = mod.LeadServiceLineAgentNode(llm_generator=llm_mock)
    with pytest.raises(NotImplementedError):
        node.run(
            denial=denial_obj,
            denied_service_line=denial_obj.denied_service_lines[0],
            clinical_context=merged_context,
        )


@pytest.mark.asyncio
async def test_lead_service_line_agent_run_async_calls_llm_and_builds_model(
    llm_mock, denial_obj, merged_context
):
    """Call LLM and validate LeadServiceLineAnalysis output."""
    llm_mock.run_async.return_value = {"parsed_result": {"text": "Narrative analysis."}}

    node = mod.LeadServiceLineAgentNode(llm_generator=llm_mock)
    out = await node.run_async(
        denial=denial_obj,
        denied_service_line=denial_obj.denied_service_lines[0],
        clinical_context=merged_context,
        think_budget=12,
        temperature=0.3,
    )

    assert isinstance(out["analysis"], LeadServiceLineAnalysis)
    assert out["analysis"].text == "Narrative analysis."

    llm_mock.run_async.assert_awaited_once()
    kwargs = llm_mock.run_async.call_args.kwargs
    assert kwargs["think_budget"] == 12
    assert kwargs["temperature"] == 0.3
    assert "messages" in kwargs
    assert "schema" in kwargs


@pytest.mark.asyncio
async def test_lead_service_line_agent_run_async_works_with_dict_inputs(
    llm_mock, merged_context
):
    """Support denial and denied_service_line passed as dicts."""
    llm_mock.run_async.return_value = {"parsed_result": {"text": "OK"}}

    denial = {"claim_id": "C9", "claims_info": "info", "denied_service_lines": []}
    denied_line = {"svc_line_id": "01", "payer_denial_text": "Denied."}

    node = mod.LeadServiceLineAgentNode(llm_generator=llm_mock)
    out = await node.run_async(
        denial=denial,
        denied_service_line=denied_line,
        clinical_context=merged_context,
    )

    assert out["analysis"].text == "OK"


@pytest.mark.asyncio
async def test_lead_service_line_agent_run_async_uses_model_dump_json_when_available(
    llm_mock, denial_obj, merged_context
):
    """Prefer model_dump_json() for denied service line serialization."""
    llm_mock.run_async.return_value = {"parsed_result": {"text": "OK"}}

    class _DeniedLineWithDump(DeniedServiceLine):
        """Denied line with model_dump_json passthrough."""

    denied_line = _DeniedLineWithDump(svc_line_id="01", payer_denial_text="Denied.")

    node = mod.LeadServiceLineAgentNode(llm_generator=llm_mock)
    out = await node.run_async(
        denial=denial_obj,
        denied_service_line=denied_line,
        clinical_context=merged_context,
    )
    assert out["analysis"].text == "OK"
    llm_mock.run_async.assert_awaited_once()


@pytest.mark.asyncio
async def test_lead_service_line_agent_defaults_overall_summary_when_missing(
    llm_mock, denial_obj, merged_context
):
    """Default overall summary when clinical_context has None."""
    llm_mock.run_async.return_value = {"parsed_result": {"text": "OK"}}

    ctx = MergedClinicalContext(
        claim_id=merged_context.claim_id,
        overall_clinical_summary=None,
        service_line_evidence=merged_context.service_line_evidence,
    )

    captured = {}

    def _capture_run(**kwargs):
        """Capture prompt inputs and return a prompt."""
        captured.update(kwargs)
        return {"prompt": "PROMPT"}

    node = mod.LeadServiceLineAgentNode(llm_generator=llm_mock)
    node.prompt_builder.run = _capture_run  # type: ignore[assignment]

    out = await node.run_async(
        denial=denial_obj,
        denied_service_line=denial_obj.denied_service_lines[0],
        clinical_context=ctx,
    )

    assert out["analysis"].text == "OK"
    assert (
        captured["overall_clinical_summary"] == "No overall clinical summary provided."
    )


@pytest.mark.asyncio
async def test_lead_service_line_agent_run_async_raises_on_empty_parsed_result(
    llm_mock, denial_obj, merged_context
):
    """Raise ValueError when LLM returns empty parsed_result."""
    llm_mock.run_async.return_value = {"parsed_result": None}

    node = mod.LeadServiceLineAgentNode(llm_generator=llm_mock)
    with pytest.raises(
        ValueError, match="Lead service line agent returned empty response"
    ):
        await node.run_async(
            denial=denial_obj,
            denied_service_line=denial_obj.denied_service_lines[0],
            clinical_context=merged_context,
        )


def test_format_service_line_agent_run_raises_not_implemented(llm_mock):
    """Raise NotImplementedError for sync run."""
    node = mod.FormatServiceLineAgentNode(llm_generator=llm_mock)
    with pytest.raises(NotImplementedError):
        node.run(denied_service_line_json="{}", lead_analysis={"text": "x"})


@pytest.mark.asyncio
async def test_format_service_line_agent_run_async_calls_llm_and_builds_model(llm_mock):
    """Call LLM and validate ServiceLineOutput output."""
    llm_mock.run_async.return_value = {
        "parsed_result": {
            "analysis": {
                "instructions": "Add modifier 25.",
                "rationale": "Documentation supports distinct E/M.",
            },
            "confidence_score": 0.8,
            "diagnosis": [
                {
                    "description": "Essential hypertension",
                    "type": "ICD-10",
                    "value": "I10",
                }
            ],
            "payment": {
                "allowed_amount": 120.0,
                "billed_amount": 180.0,
                "denied_amount": 60.0,
                "paid_amount": 60.0,
                "potential_amount": 60.0,
            },
            "procedure": {
                "description": "Office/outpatient visit, established",
                "type": "CPT",
                "value": "99214",
            },
            "summary": "Add modifier 25 and resubmit with documentation.",
        }
    }

    node = mod.FormatServiceLineAgentNode(llm_generator=llm_mock)
    out = await node.run_async(
        denied_service_line_json='{"svc_line_id": "01"}',
        lead_analysis=LeadServiceLineAnalysis(text="Narrative."),
        think_budget=33,
        temperature=0.0,
    )

    assert isinstance(out["service_line_output"], ServiceLineOutput)
    assert out["service_line_output"].procedure.value == "99214"

    llm_mock.run_async.assert_awaited_once()
    kwargs = llm_mock.run_async.call_args.kwargs
    assert kwargs["think_budget"] == 33
    assert kwargs["temperature"] == 0.0
    assert "messages" in kwargs
    assert "schema" in kwargs


@pytest.mark.asyncio
async def test_format_service_line_agent_run_async_extracts_lead_text_from_dict(
    llm_mock,
):
    """Extract lead analysis text from dict inputs."""
    llm_mock.run_async.return_value = {
        "parsed_result": {
            "confidence_score": 0.6,
            "diagnosis": [
                {
                    "description": "Essential hypertension",
                    "type": "ICD-10",
                    "value": "I10",
                }
            ],
            "payment": {
                "allowed_amount": 50.0,
                "billed_amount": 80.0,
                "denied_amount": 30.0,
                "paid_amount": 50.0,
                "potential_amount": 30.0,
            },
            "procedure": {
                "description": "Office visit",
                "type": "CPT",
                "value": "99213",
            },
            "summary": "Correct CPT and resubmit.",
        }
    }

    node = mod.FormatServiceLineAgentNode(llm_generator=llm_mock)
    out = await node.run_async(
        denied_service_line_json="{}",
        lead_analysis={"text": "From dict."},
    )
    assert isinstance(out["service_line_output"], ServiceLineOutput)


@pytest.mark.asyncio
async def test_format_service_line_agent_run_async_extracts_lead_text_from_string(
    llm_mock,
):
    """Convert lead analysis to string when passed as a str."""
    llm_mock.run_async.return_value = {
        "parsed_result": {
            "confidence_score": 0.55,
            "diagnosis": [
                {
                    "description": "Hyperlipidemia",
                    "type": "ICD-10",
                    "value": "E78.2",
                }
            ],
            "payment": {
                "allowed_amount": 70.0,
                "billed_amount": 100.0,
                "denied_amount": 30.0,
                "paid_amount": 70.0,
                "potential_amount": 30.0,
            },
            "procedure": {
                "description": "Electrocardiogram",
                "type": "CPT",
                "value": "93000",
            },
            "summary": "Use CPT 93000 and resubmit.",
        }
    }

    node = mod.FormatServiceLineAgentNode(llm_generator=llm_mock)
    out = await node.run_async(
        denied_service_line_json="{}",
        lead_analysis="raw string analysis",
    )
    assert isinstance(out["service_line_output"], ServiceLineOutput)


@pytest.mark.asyncio
async def test_format_service_line_agent_run_async_raises_on_empty_parsed_result(
    llm_mock,
):
    """Raise ValueError when LLM returns empty parsed_result."""
    llm_mock.run_async.return_value = {"parsed_result": ""}

    node = mod.FormatServiceLineAgentNode(llm_generator=llm_mock)
    with pytest.raises(
        ValueError, match="Format service line agent returned empty response"
    ):
        await node.run_async(denied_service_line_json="{}", lead_analysis="x")
