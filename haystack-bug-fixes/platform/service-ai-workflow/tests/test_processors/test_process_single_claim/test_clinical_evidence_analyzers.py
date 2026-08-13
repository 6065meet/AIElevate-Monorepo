"""Tests for the clinical evidence analyzer agent nodes."""

import json
from types import SimpleNamespace

import pytest

from app.components.processors.process_single_claim.clinical_evidence_analyzers import (
    DapAgentNode,
    HopiAgentNode,
    OrdersAgentNode,
    PhysicalExamAgentNode,
    _extract_denial_field,
    _serialize_denied_lines,
)


@pytest.fixture
def working_memory():
    """Return minimal working memory for clinical evidence agent nodes."""
    return {
        "service_date": "2024-10-08",
        "hopi": "HOPI TEXT",
        "phys_ex": "PHYS EX TEXT",
        "dap": "DAP TEXT",
        "orders": "ORDERS TEXT",
    }


@pytest.fixture
def denial_dict():
    """Return a minimal denial dict for clinical evidence agent nodes."""
    return {
        "claim_id": "2338835",
        "claims_info": "CLAIMS INFO",
        "denied_service_lines": [{"line": "01", "code": "99214"}],
    }


@pytest.fixture
def parsed_result_dict():
    """Return a valid parsed_result dict for ClinicalEvidenceBundle."""
    return {
        "narrative_summary": "Summary text.",
        "service_line_evidence": [],
    }


def test_extract_denial_field_from_object():
    """Extract denial fields from a typed object."""
    denial = SimpleNamespace(claim_id="C1", claims_info="X")
    assert _extract_denial_field(denial, "claim_id") == "C1"
    assert _extract_denial_field(denial, "claims_info") == "X"


def test_extract_denial_field_from_dict():
    """Extract denial fields from a dict."""
    denial = {"claim_id": "C2", "claims_info": "Y"}
    assert _extract_denial_field(denial, "claim_id") == "C2"
    assert _extract_denial_field(denial, "claims_info") == "Y"


def test_extract_denial_field_default_when_missing():
    """Return default when a denial field is missing."""
    denial = {}
    assert _extract_denial_field(denial, "claim_id", default="") == ""
    assert _extract_denial_field(denial, "claim_id", default="NA") == "NA"


def test_serialize_denied_lines_from_dict_round_trips():
    """Serialize denied lines from a dict as JSON."""
    denial = {"denied_service_lines": [{"a": 1}, {"b": 2}]}
    s = _serialize_denied_lines(denial)
    assert json.loads(s) == [{"a": 1}, {"b": 2}]


def test_serialize_denied_lines_from_object_with_model_dump():
    """Serialize denied lines from objects that implement model_dump."""
    line = SimpleNamespace(model_dump=lambda: {"line": "01"})
    denial = SimpleNamespace(denied_service_lines=[line])
    s = _serialize_denied_lines(denial)
    assert json.loads(s) == [{"line": "01"}]


def test_serialize_denied_lines_type_error_returns_empty_list():
    """Return [] when denied lines cannot be serialized."""
    denial = {"denied_service_lines": [object()]}
    assert _serialize_denied_lines(denial) == "[]"


def test_hopi_run_raises_not_implemented(working_memory, denial_dict, llm_mock):
    """Raise NotImplementedError for sync run on HopiAgentNode."""
    node = HopiAgentNode(llm_generator=llm_mock)
    with pytest.raises(NotImplementedError):
        node.run(
            service_date=working_memory["service_date"],
            hopi=working_memory["hopi"],
            denial=denial_dict,
        )


@pytest.mark.asyncio
async def test_hopi_run_async_validates_service_date(llm_mock, denial_dict):
    """Raise ValueError when service_date is None in HopiAgentNode."""
    node = HopiAgentNode(llm_generator=llm_mock)
    with pytest.raises(ValueError, match="service_date cannot be None"):
        await node.run_async(service_date=None, hopi="HOPI TEXT", denial=denial_dict)


@pytest.mark.asyncio
async def test_hopi_run_async_validates_denial(llm_mock, working_memory):
    """Raise ValueError when denial is empty in HopiAgentNode."""
    node = HopiAgentNode(llm_generator=llm_mock)
    with pytest.raises(ValueError, match="denial cannot be empty"):
        await node.run_async(
            service_date=working_memory["service_date"],
            hopi=working_memory["hopi"],
            denial={},
        )


@pytest.mark.asyncio
async def test_hopi_run_async_calls_llm_and_returns_bundle(
    working_memory, denial_dict, llm_mock, parsed_result_dict
):
    """Return ClinicalEvidenceBundle when LLM returns parsed_result dict."""
    llm_mock.run_async.return_value = {"parsed_result": dict(parsed_result_dict)}

    node = HopiAgentNode(llm_generator=llm_mock)
    out = await node.run_async(
        service_date=working_memory["service_date"],
        hopi=working_memory["hopi"],
        denial=denial_dict,
        think_budget=123,
        temperature=0.2,
    )

    assert "clinical_evidence" in out
    evidence = out["clinical_evidence"]
    assert evidence.claim_id == "2338835"
    assert evidence.source == "hopi"
    assert evidence.narrative_summary == "Summary text."
    assert evidence.service_line_evidence == []

    llm_mock.run_async.assert_awaited_once()
    kwargs = llm_mock.run_async.call_args.kwargs
    assert kwargs["think_budget"] == 123
    assert kwargs["temperature"] == 0.2
    assert "messages" in kwargs
    assert "schema" in kwargs


@pytest.mark.asyncio
async def test_hopi_run_async_empty_llm_result_raises(
    working_memory, denial_dict, llm_mock
):
    """Raise RuntimeError when LLM returns empty parsed_result."""
    llm_mock.run_async.return_value = {"parsed_result": None}

    node = HopiAgentNode(llm_generator=llm_mock)
    with pytest.raises(RuntimeError, match=r"HOPI analysis failed for claim 2338835:"):
        await node.run_async(
            service_date=working_memory["service_date"],
            hopi=working_memory["hopi"],
            denial=denial_dict,
        )


@pytest.mark.asyncio
async def test_hopi_run_async_llm_exception_wrapped(
    working_memory, denial_dict, llm_mock
):
    """Wrap LLM exceptions in a RuntimeError with claim id."""
    llm_mock.run_async.side_effect = RuntimeError("boom")

    node = HopiAgentNode(llm_generator=llm_mock)
    with pytest.raises(RuntimeError, match=r"HOPI analysis failed for claim 2338835:"):
        await node.run_async(
            service_date=working_memory["service_date"],
            hopi=working_memory["hopi"],
            denial=denial_dict,
        )


def test_physical_exam_run_raises_not_implemented(
    working_memory, denial_dict, llm_mock
):
    """Raise NotImplementedError for sync run on PhysicalExamAgentNode."""
    node = PhysicalExamAgentNode(llm_generator=llm_mock)
    with pytest.raises(NotImplementedError):
        node.run(
            service_date=working_memory["service_date"],
            phys_ex=working_memory["phys_ex"],
            denial=denial_dict,
        )


@pytest.mark.asyncio
async def test_physical_exam_run_async_validates_service_date(llm_mock, denial_dict):
    """Raise ValueError when service_date is None in PhysicalExamAgentNode."""
    node = PhysicalExamAgentNode(llm_generator=llm_mock)
    with pytest.raises(ValueError, match="service_date cannot be None"):
        await node.run_async(
            service_date=None, phys_ex="PHYS EX TEXT", denial=denial_dict
        )


@pytest.mark.asyncio
async def test_physical_exam_run_async_validates_denial(llm_mock, working_memory):
    """Raise ValueError when denial is empty in PhysicalExamAgentNode."""
    node = PhysicalExamAgentNode(llm_generator=llm_mock)
    with pytest.raises(ValueError, match="denial cannot be empty"):
        await node.run_async(
            service_date=working_memory["service_date"],
            phys_ex=working_memory["phys_ex"],
            denial={},
        )


@pytest.mark.asyncio
async def test_physical_exam_run_async_calls_llm_and_returns_bundle(
    working_memory, denial_dict, llm_mock, parsed_result_dict
):
    """Return ClinicalEvidenceBundle when LLM returns parsed_result dict."""
    llm_mock.run_async.return_value = {"parsed_result": dict(parsed_result_dict)}

    node = PhysicalExamAgentNode(llm_generator=llm_mock)
    out = await node.run_async(
        service_date=working_memory["service_date"],
        phys_ex=working_memory["phys_ex"],
        denial=denial_dict,
    )

    evidence = out["clinical_evidence"]
    assert evidence.claim_id == "2338835"
    assert evidence.source == "physical_exam"
    assert evidence.narrative_summary == "Summary text."
    assert evidence.service_line_evidence == []


@pytest.mark.asyncio
async def test_physical_exam_run_async_empty_llm_result_raises(
    working_memory, denial_dict, llm_mock
):
    """Raise RuntimeError when LLM returns empty parsed_result."""
    llm_mock.run_async.return_value = {"parsed_result": ""}

    node = PhysicalExamAgentNode(llm_generator=llm_mock)
    with pytest.raises(
        RuntimeError, match=r"Physical exam analysis failed for claim 2338835:"
    ):
        await node.run_async(
            service_date=working_memory["service_date"],
            phys_ex=working_memory["phys_ex"],
            denial=denial_dict,
        )


@pytest.mark.asyncio
async def test_physical_exam_run_async_llm_exception_wrapped(
    working_memory, denial_dict, llm_mock
):
    """Wrap LLM exceptions in a RuntimeError with claim id."""
    llm_mock.run_async.side_effect = RuntimeError("boom")

    node = PhysicalExamAgentNode(llm_generator=llm_mock)
    with pytest.raises(
        RuntimeError, match=r"Physical exam analysis failed for claim 2338835:"
    ):
        await node.run_async(
            service_date=working_memory["service_date"],
            phys_ex=working_memory["phys_ex"],
            denial=denial_dict,
        )


def test_dap_run_raises_not_implemented(working_memory, denial_dict, llm_mock):
    """Raise NotImplementedError for sync run on DapAgentNode."""
    node = DapAgentNode(llm_generator=llm_mock)
    with pytest.raises(NotImplementedError):
        node.run(
            service_date=working_memory["service_date"],
            dap=working_memory["dap"],
            denial=denial_dict,
        )


@pytest.mark.asyncio
async def test_dap_run_async_validates_service_date(llm_mock, denial_dict):
    """Raise ValueError when service_date is None in DapAgentNode."""
    node = DapAgentNode(llm_generator=llm_mock)
    with pytest.raises(ValueError, match="service_date cannot be None"):
        await node.run_async(service_date=None, dap="DAP TEXT", denial=denial_dict)


@pytest.mark.asyncio
async def test_dap_run_async_validates_denial(llm_mock, working_memory):
    """Raise ValueError when denial is empty in DapAgentNode."""
    node = DapAgentNode(llm_generator=llm_mock)
    with pytest.raises(ValueError, match="denial cannot be empty"):
        await node.run_async(
            service_date=working_memory["service_date"],
            dap=working_memory["dap"],
            denial={},
        )


@pytest.mark.asyncio
async def test_dap_run_async_calls_llm_and_returns_bundle(
    working_memory, denial_dict, llm_mock, parsed_result_dict
):
    """Return ClinicalEvidenceBundle when LLM returns parsed_result dict."""
    llm_mock.run_async.return_value = {"parsed_result": dict(parsed_result_dict)}

    node = DapAgentNode(llm_generator=llm_mock)
    out = await node.run_async(
        service_date=working_memory["service_date"],
        dap=working_memory["dap"],
        denial=denial_dict,
    )

    evidence = out["clinical_evidence"]
    assert evidence.claim_id == "2338835"
    assert evidence.source == "dap"
    assert evidence.narrative_summary == "Summary text."
    assert evidence.service_line_evidence == []


@pytest.mark.asyncio
async def test_dap_run_async_empty_llm_result_raises(
    working_memory, denial_dict, llm_mock
):
    """Raise RuntimeError when LLM returns empty parsed_result."""
    llm_mock.run_async.return_value = {"parsed_result": False}

    node = DapAgentNode(llm_generator=llm_mock)
    with pytest.raises(RuntimeError, match=r"DAP analysis failed for claim 2338835:"):
        await node.run_async(
            service_date=working_memory["service_date"],
            dap=working_memory["dap"],
            denial=denial_dict,
        )


@pytest.mark.asyncio
async def test_dap_run_async_llm_exception_wrapped(
    working_memory, denial_dict, llm_mock
):
    """Wrap LLM exceptions in a RuntimeError with claim id."""
    llm_mock.run_async.side_effect = RuntimeError("boom")

    node = DapAgentNode(llm_generator=llm_mock)
    with pytest.raises(RuntimeError, match=r"DAP analysis failed for claim 2338835:"):
        await node.run_async(
            service_date=working_memory["service_date"],
            dap=working_memory["dap"],
            denial=denial_dict,
        )


def test_orders_run_raises_not_implemented(working_memory, denial_dict, llm_mock):
    """Raise NotImplementedError for sync run on OrdersAgentNode."""
    node = OrdersAgentNode(llm_generator=llm_mock)
    with pytest.raises(NotImplementedError):
        node.run(
            service_date=working_memory["service_date"],
            orders=working_memory["orders"],
            denial=denial_dict,
        )


@pytest.mark.asyncio
async def test_orders_run_async_validates_service_date(llm_mock, denial_dict):
    """Raise ValueError when service_date is None in OrdersAgentNode."""
    node = OrdersAgentNode(llm_generator=llm_mock)
    with pytest.raises(ValueError, match="service_date cannot be None"):
        await node.run_async(
            service_date=None, orders="ORDERS TEXT", denial=denial_dict
        )


@pytest.mark.asyncio
async def test_orders_run_async_validates_denial(llm_mock, working_memory):
    """Raise ValueError when denial is empty in OrdersAgentNode."""
    node = OrdersAgentNode(llm_generator=llm_mock)
    with pytest.raises(ValueError, match="denial cannot be empty"):
        await node.run_async(
            service_date=working_memory["service_date"],
            orders=working_memory["orders"],
            denial={},
        )


@pytest.mark.asyncio
async def test_orders_run_async_calls_llm_and_returns_bundle(
    working_memory, denial_dict, llm_mock, parsed_result_dict
):
    """Return ClinicalEvidenceBundle when LLM returns parsed_result dict."""
    llm_mock.run_async.return_value = {"parsed_result": dict(parsed_result_dict)}

    node = OrdersAgentNode(llm_generator=llm_mock)
    out = await node.run_async(
        service_date=working_memory["service_date"],
        orders=working_memory["orders"],
        denial=denial_dict,
    )

    evidence = out["clinical_evidence"]
    assert evidence.claim_id == "2338835"
    assert evidence.source == "orders"
    assert evidence.narrative_summary == "Summary text."
    assert evidence.service_line_evidence == []


@pytest.mark.asyncio
async def test_orders_run_async_empty_llm_result_raises(
    working_memory, denial_dict, llm_mock
):
    """Raise RuntimeError when LLM returns empty parsed_result."""
    llm_mock.run_async.return_value = {"parsed_result": 0}

    node = OrdersAgentNode(llm_generator=llm_mock)
    with pytest.raises(
        RuntimeError, match=r"Orders analysis failed for claim 2338835:"
    ):
        await node.run_async(
            service_date=working_memory["service_date"],
            orders=working_memory["orders"],
            denial=denial_dict,
        )


@pytest.mark.asyncio
async def test_orders_run_async_llm_exception_wrapped(
    working_memory, denial_dict, llm_mock
):
    """Wrap LLM exceptions in a RuntimeError with claim id."""
    llm_mock.run_async.side_effect = RuntimeError("boom")

    node = OrdersAgentNode(llm_generator=llm_mock)
    with pytest.raises(
        RuntimeError, match=r"Orders analysis failed for claim 2338835:"
    ):
        await node.run_async(
            service_date=working_memory["service_date"],
            orders=working_memory["orders"],
            denial=denial_dict,
        )
