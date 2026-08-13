"""Tests for the service line orchestrator and remediation supercomponent."""

from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

import app.components.processors.process_single_claim.service_line_orchestrator as mod


def _sock(tp, *, mandatory=True, default=None):
    """Build a minimal Haystack socket metadata dict."""
    return {"type": tp, "is_mandatory": mandatory, "default_value": default}


class _FakeAsyncPipeline:
    """Fake AsyncPipeline that records components, connections, and run_async."""

    def __init__(self) -> None:
        """Initialize fake pipeline state."""
        self.added = []
        self.connections = []
        self.run_async = AsyncMock()

    def add_component(self, name, component):
        """Record a component addition."""
        self.added.append((name, component))

    def connect(self, source, target):
        """Record a pipeline connection."""
        self.connections.append((source, target))

    def inputs(self, *args, **kwargs):
        """Return pipeline inputs used by supercomponent mapping validation."""
        return {
            "lead_agent": {
                "think_budget": _sock(int, mandatory=False, default=256),
                "denial": _sock(object),
                "denied_service_line": _sock(object),
                "clinical_context": _sock(object),
                "temperature": _sock(float, mandatory=False, default=0.0),
            },
            "formatter_agent": {
                "think_budget": _sock(int, mandatory=False, default=256),
                "denied_service_line_json": _sock(str),
                "temperature": _sock(float, mandatory=False, default=0.0),
            },
            "coverage_analysis": {
                "think_budget": _sock(int, mandatory=False, default=128),
                "denied_service_line": _sock(object),
                "payer_name": _sock(str),
                "payer_alias": _sock(object, mandatory=False, default=None),
                "temperature": _sock(float, mandatory=False, default=0.0),
            },
            "post_processor": {
                "claim_id": _sock(object, mandatory=False, default=None),
                "svc_line_id": _sock(object, mandatory=False, default=None),
                "service_line_output": _sock(object),
                "coverage": _sock(object, mandatory=False, default=None),
            },
        }

    def outputs(self, *args, **kwargs):
        """Return pipeline outputs used by supercomponent mapping validation."""
        # Haystack may call outputs(include_components_with_connected_outputs=True)
        return {
            "lead_agent": {
                "analysis": _sock(object),
            },
            "formatter_agent": {
                "service_line_output": _sock(object),
            },
            "coverage_analysis": {
                "coverage": _sock(object, mandatory=False, default=None),
            },
            "post_processor": {
                "result": _sock(dict),
            },
        }


@pytest.fixture
def denial_dict_mixed():
    """Return a dict denial containing mixed denied line types."""

    class _DeniedLineObj:
        """Object denied line with model_dump_json and svc_line_id."""

        def __init__(self, svc_line_id: str) -> None:
            """Initialize denied line."""
            self.svc_line_id = svc_line_id

        def model_dump_json(self, **_kwargs) -> str:
            """Return a JSON string."""
            return f'{{"svc_line_id": "{self.svc_line_id}"}}'

    return {
        "claim_id": "C123",
        "denied_service_lines": [
            {"svc_line_id": "01", "cpt": "99214"},
            _DeniedLineObj("02"),
        ],
    }


@pytest.fixture
def clinical_context_dict():
    """Return a minimal clinical context dict."""
    return {
        "claim_id": "C123",
        "overall_clinical_summary": None,
        "service_line_evidence": [],
    }


def test_service_line_remediation_pipeline_wires_components(monkeypatch):
    """Wire internal components and mappings for ServiceLineRemediationPipeline."""
    fake_pipeline = _FakeAsyncPipeline()
    monkeypatch.setattr(mod, "AsyncPipeline", lambda: fake_pipeline)

    monkeypatch.setattr(mod, "LeadServiceLineAgentNode", lambda: SimpleNamespace())
    monkeypatch.setattr(mod, "FormatServiceLineAgentNode", lambda: SimpleNamespace())
    monkeypatch.setattr(mod, "CoverageAnalysisNode", lambda: SimpleNamespace())

    _slrp = mod.ServiceLineRemediationPipeline()

    assert _slrp.input_mapping["lead_think_budget"] == ["lead_agent.think_budget"]
    assert _slrp.input_mapping["format_think_budget"] == [
        "formatter_agent.think_budget"
    ]
    assert _slrp.input_mapping["coverage_think_budget"] == [
        "coverage_analysis.think_budget"
    ]
    assert _slrp.input_mapping["denial"] == ["lead_agent.denial"]
    assert _slrp.input_mapping["denied_service_line"] == [
        "lead_agent.denied_service_line",
        "coverage_analysis.denied_service_line",
    ]
    assert _slrp.input_mapping["clinical_context"] == ["lead_agent.clinical_context"]
    assert _slrp.input_mapping["payer_name"] == ["coverage_analysis.payer_name"]
    assert _slrp.input_mapping["payer_alias"] == ["coverage_analysis.payer_alias"]
    assert _slrp.input_mapping["denied_service_line_json"] == [
        "formatter_agent.denied_service_line_json"
    ]
    assert _slrp.input_mapping["claim_id"] == ["post_processor.claim_id"]
    assert _slrp.input_mapping["svc_line_id"] == ["post_processor.svc_line_id"]

    assert _slrp.output_mapping == {"post_processor.result": "output"}

    added_names = [name for name, _ in fake_pipeline.added]
    assert added_names == [
        "lead_agent",
        "formatter_agent",
        "coverage_analysis",
        "post_processor",
    ]

    assert (
        "lead_agent.analysis",
        "formatter_agent.lead_analysis",
    ) in fake_pipeline.connections
    assert (
        "formatter_agent.service_line_output",
        "post_processor.service_line_output",
    ) in fake_pipeline.connections
    assert (
        "coverage_analysis.coverage",
        "post_processor.coverage",
    ) in fake_pipeline.connections


def test_orchestrator_run_raises_not_implemented():
    """Raise NotImplementedError for sync run."""
    node = mod.ServiceLineProcessingOrchestratorNode()
    with pytest.raises(NotImplementedError):
        node.run(denial={"denied_service_lines": []}, clinical_context={})


@pytest.mark.asyncio
async def test_orchestrator_run_async_returns_empty_when_no_denied_lines(monkeypatch):
    """Return empty list when there are no denied service lines."""
    # Shared pipeline is built in __init__, so we stub the super_component
    # factory instead of AsyncPipeline.
    monkeypatch.setattr(
        mod,
        "ServiceLineRemediationPipeline",
        lambda: SimpleNamespace(run_async=AsyncMock()),
    )

    node = mod.ServiceLineProcessingOrchestratorNode()
    out = await node.run_async(
        denial={"claim_id": "C1", "denied_service_lines": []},
        clinical_context={},
    )
    assert out == {"service_lines_results": []}


@pytest.mark.asyncio
async def test_orchestrator_run_async_gathers_results_for_denied_lines(
    monkeypatch, denial_dict_mixed, clinical_context_dict
):
    """Call shared pipeline once per denied line via asyncio.gather."""
    mock_run_async = AsyncMock(
        side_effect=[
            {"output": {"ok": 1}},
            {"output": {"ok": 2}},
        ]
    )
    fake_shared_pipeline = SimpleNamespace(run_async=mock_run_async)
    monkeypatch.setattr(
        mod,
        "ServiceLineRemediationPipeline",
        lambda: fake_shared_pipeline,
    )

    node = mod.ServiceLineProcessingOrchestratorNode()
    out = await node.run_async(
        denial=denial_dict_mixed,
        clinical_context=clinical_context_dict,
        lead_think_budget=111,
        format_think_budget=222,
        temperature=0.4,
    )

    assert out == {"service_lines_results": [{"ok": 1}, {"ok": 2}]}

    # Shared pipeline's run_async should have been awaited once per service line
    assert mock_run_async.await_count == 2

    call0_kwargs = mock_run_async.call_args_list[0].kwargs
    assert call0_kwargs["claim_id"] == "C123"
    assert call0_kwargs["svc_line_id"] == "01"
    assert call0_kwargs["lead_think_budget"] == 111
    assert call0_kwargs["format_think_budget"] == 222
    assert call0_kwargs["temperature"] == 0.4

    call1_kwargs = mock_run_async.call_args_list[1].kwargs
    assert call1_kwargs["svc_line_id"] == "02"


def test_post_processor_run_sets_timestamp_and_ids(monkeypatch):
    """Set created_at and populate claim_id and svc_line_id."""

    class _FixedDatetime:
        """Fixed datetime shim."""

        @staticmethod
        def now(tz=None):
            """Return a fixed time."""
            return datetime(2025, 1, 2, 3, 4, 5, tzinfo=timezone.utc)

    monkeypatch.setattr(mod, "datetime", _FixedDatetime)

    comp = mod._PostProcessServiceLineComponent()
    out = comp.run(
        service_line_output={"recommended_disposition": "appeal"},
        claim_id="C1",
        svc_line_id="01",
    )
    res = out["result"]
    assert res["created_at"] == "2025-01-02T03:04:05Z"
    assert res["claim_id"] == "C1"
    assert res["svc_line_id"] == "01"


@pytest.mark.asyncio
async def test_post_processor_run_async_works_with_model_dump(monkeypatch):
    """Post-process outputs provided as a model-like object."""

    class _FixedDatetime:
        """Fixed datetime shim."""

        @staticmethod
        def now(tz=None):
            """Return a fixed time."""
            return datetime(2025, 6, 7, 8, 9, 10, tzinfo=timezone.utc)

    monkeypatch.setattr(mod, "datetime", _FixedDatetime)

    class _ModelLike:
        """Model-like object with model_dump()."""

        def model_dump(self):
            """Return underlying dict."""
            return {
                "recommended_disposition": "appeal",
                "claim_id": "WRONG",
                "svc_line_id": "WRONG",
            }

    comp = mod._PostProcessServiceLineComponent()
    out = await comp.run_async(
        service_line_output=_ModelLike(), claim_id="C9", svc_line_id="99"
    )
    res = out["result"]
    assert res["created_at"] == "2025-06-07T08:09:10Z"
    assert res["claim_id"] == "C9"
    assert res["svc_line_id"] == "99"


def test_post_processor_does_not_override_ids_when_none(monkeypatch):
    """Preserve existing ids when claim_id/svc_line_id not provided."""

    class _FixedDatetime:
        """Fixed datetime shim."""

        @staticmethod
        def now(tz=None):
            """Return a fixed time."""
            return datetime(2025, 2, 3, 4, 5, 6, tzinfo=timezone.utc)

    monkeypatch.setattr(mod, "datetime", _FixedDatetime)

    comp = mod._PostProcessServiceLineComponent()
    out = comp.run(
        service_line_output={
            "claim_id": "KEEP",
            "svc_line_id": "KEEP",
            "recommended_disposition": "appeal",
        },
        claim_id=None,
        svc_line_id=None,
    )
    res = out["result"]
    assert res["claim_id"] == "KEEP"
    assert res["svc_line_id"] == "KEEP"
    assert res["created_at"] == "2025-02-03T04:05:06Z"
