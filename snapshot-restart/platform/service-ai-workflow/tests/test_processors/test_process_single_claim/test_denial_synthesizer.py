"""Tests for the denial synthesizer and output formatter components."""

from unittest.mock import AsyncMock

import pytest

import app.components.processors.process_single_claim.denial_synthesizer as mod
from app.models.denial import ClaimLevelDenial, Denial, DeniedServiceLine


@pytest.fixture
def service_lines():
    """Return minimal service lines payload for denial synthesis."""
    return {
        "service_lines": [
            {
                "submission": {
                    "serviceDate": "2024-10-08",
                    "procedureCode": "99214",
                    "procedureDescription": "Est Pt Visit",
                },
                "remittance": {"status": "denial"},
            }
        ]
    }


@pytest.fixture
def denial_parsed_dict():
    """Return a valid Denial parsed_result dict excluding claim_id."""
    return {
        "claim_level": {"summary": "Denied due to missing information."},
        "denied_service_lines": [
            {"svc_line_id": "01", "payer_denial_text": "Denied: CO-50"}
        ],
    }


def test_denial_synthesizer_run_raises_not_implemented(llm_mock, service_lines):
    """Raise NotImplementedError for sync run in DenialSynthesizerNode."""
    node = mod.DenialSynthesizerNode(llm_generator=llm_mock)
    with pytest.raises(NotImplementedError):
        node.run(claim_id="C1", service_lines=service_lines["service_lines"])


@pytest.mark.asyncio
async def test_synthesize_denial_with_llm_async_validates_service_lines(llm_mock):
    """Raise ValueError when service_lines is empty."""
    node = mod.DenialSynthesizerNode(llm_generator=llm_mock)
    with pytest.raises(ValueError, match="service_lines cannot be empty"):
        await node._synthesize_denial_with_llm_async(
            [], think_budget=1, temperature=0.0
        )


@pytest.mark.asyncio
async def test_synthesize_denial_with_llm_async_calls_llm(llm_mock, service_lines):
    """Build prompt/messages and call llm_generator.run_async."""
    llm_mock.run_async.return_value = {
        "parsed_result": {"claim_level": {"summary": "x"}}
    }

    node = mod.DenialSynthesizerNode(llm_generator=llm_mock)
    out = await node._synthesize_denial_with_llm_async(
        service_lines=service_lines["service_lines"],
        think_budget=123,
        temperature=0.2,
    )

    assert out == {"parsed_result": {"claim_level": {"summary": "x"}}}
    llm_mock.run_async.assert_awaited_once()

    kwargs = llm_mock.run_async.call_args.kwargs
    assert kwargs["think_budget"] == 123
    assert kwargs["temperature"] == 0.2
    assert "messages" in kwargs
    assert "schema" in kwargs


@pytest.mark.asyncio
async def test_synthesize_denial_with_llm_async_wraps_exceptions(
    llm_mock, service_lines
):
    """Wrap unexpected errors in RuntimeError."""
    llm_mock.run_async.side_effect = RuntimeError("boom")

    node = mod.DenialSynthesizerNode(llm_generator=llm_mock)
    with pytest.raises(RuntimeError, match="Denial synthesis LLM call failed:"):
        await node._synthesize_denial_with_llm_async(
            service_lines=service_lines["service_lines"],
            think_budget=1,
            temperature=0.0,
        )


@pytest.mark.asyncio
async def test_denial_synthesizer_run_async_calls_formatter(
    llm_mock, service_lines, denial_parsed_dict
):
    """Call LLM synthesis and pass parsed_result into formatter."""
    node = mod.DenialSynthesizerNode(llm_generator=llm_mock)

    synth_mock = AsyncMock(return_value={"parsed_result": dict(denial_parsed_dict)})
    node._synthesize_denial_with_llm_async = synth_mock  # type: ignore[assignment]

    fmt_mock = AsyncMock(return_value={"denial": "SENTINEL"})
    node.output_formatter.run_async = fmt_mock  # type: ignore[assignment]

    out = await node.run_async(
        claim_id="C123",
        service_lines=service_lines["service_lines"],
        think_budget=222,
        temperature=0.1,
    )

    assert out == {"denial": "SENTINEL"}

    synth_mock.assert_awaited_once_with(service_lines["service_lines"], 222, 0.1)
    fmt_mock.assert_awaited_once()
    assert fmt_mock.call_args.kwargs["claim_id"] == "C123"
    assert fmt_mock.call_args.kwargs["parsed_result"] == denial_parsed_dict


def test_denial_output_formatter_run_formats_dict(denial_parsed_dict):
    """Build a Denial from a dict and inject claim_id."""
    fmt = mod.DenialOutputFormatter()
    out = fmt.run(claim_id="C1", parsed_result=dict(denial_parsed_dict))

    denial = out["denial"]
    assert isinstance(denial, Denial)
    assert denial.claim_id == "C1"
    assert denial.claim_level.summary == "Denied due to missing information."
    assert len(denial.denied_service_lines) == 1
    assert denial.denied_service_lines[0].svc_line_id == "01"


@pytest.mark.asyncio
async def test_denial_output_formatter_run_async_formats_dict(denial_parsed_dict):
    """Format dict parsed_result in async formatter."""
    fmt = mod.DenialOutputFormatter()
    out = await fmt.run_async(claim_id="C1", parsed_result=dict(denial_parsed_dict))
    assert out["denial"].claim_id == "C1"


def test_denial_output_formatter_accepts_denial_instance():
    """Update claim_id on a Denial instance."""
    fmt = mod.DenialOutputFormatter()

    denial = Denial(
        claim_id="OLD",
        claim_level=ClaimLevelDenial(summary="Denied."),
        denied_service_lines=[
            DeniedServiceLine(svc_line_id="01", payer_denial_text="Denied.")
        ],
    )
    out = fmt.run(claim_id="NEW", parsed_result=denial)

    assert out["denial"].claim_id == "NEW"
    assert denial.claim_id == "NEW"


def test_denial_output_formatter_rejects_empty_parsed_result():
    """Raise ValueError when parsed_result is empty."""
    fmt = mod.DenialOutputFormatter()
    with pytest.raises(ValueError, match="Parsed result cannot be empty"):
        fmt.run(claim_id="C1", parsed_result=None)


def test_denial_output_formatter_rejects_wrong_type():
    """Raise ValueError when parsed_result has wrong type."""
    fmt = mod.DenialOutputFormatter()
    with pytest.raises(ValueError, match="Expected dict or Denial instance"):
        fmt.run(claim_id="C1", parsed_result="nope")


def test_denial_output_formatter_validation_error_bubbles():
    """Bubble ValidationError when Denial model validation fails."""
    fmt = mod.DenialOutputFormatter()

    bad = {
        "claim_level": {"summary": "Denied."},
        "denied_service_lines": [{"svc_line_id": "01"}],  # missing payer_denial_text
    }

    with pytest.raises(Exception) as excinfo:
        fmt.run(claim_id="C1", parsed_result=bad)

    # Don't over-specify pydantic internals; just ensure it's a validation failure.
    assert "validation error" in str(excinfo.value).lower()
    assert "payer_denial_text" in str(excinfo.value)
