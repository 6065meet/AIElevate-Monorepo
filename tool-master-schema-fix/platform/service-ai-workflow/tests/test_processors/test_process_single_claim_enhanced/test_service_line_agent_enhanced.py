"""Tests for enhanced service-line executor and helpers."""

import json
from types import SimpleNamespace

import pytest
from pydantic import ValidationError

import app.pipelines.process_single_claim_enhanced.prompts.structured_output as structured_prompt_module  # noqa: E501
import app.pipelines.process_single_claim_enhanced.service_lines.agent as agent_module  # noqa: E501
import app.pipelines.process_single_claim_enhanced.service_lines.formatting as formatting_module  # noqa: E501
import app.pipelines.process_single_claim_enhanced.service_lines.repair as repair_module  # noqa: E501
import app.pipelines.process_single_claim_enhanced.service_lines.validation as validation_module  # noqa: E501
import app.pipelines.process_single_claim_enhanced.tools.logging as logging_module  # noqa: E501
import app.pipelines.process_single_claim_enhanced.tools.openai_adapter as openai_adapter_module  # noqa: E501


class _FakeToolCall:
    def __init__(self, tool_id: str, name: str, arguments: dict):
        self.id = tool_id
        self.type = "function"
        self.function = SimpleNamespace(
            name=name,
            arguments=json.dumps(arguments),
        )


class _FakeResponse:
    def __init__(self, tool_calls, content="", finish_reason="tool_calls", usage=None):
        message = SimpleNamespace(content=content, tool_calls=tool_calls)
        self.choices = [SimpleNamespace(message=message, finish_reason=finish_reason)]
        self.usage = usage


@pytest.mark.asyncio
async def test_service_line_agent_returns_finalize_payload(monkeypatch):
    """Run path should return the validated final structured payload."""
    executor = agent_module.ServiceLineAgentExecutor()
    responses = iter(
        [
            _FakeResponse(tool_calls=[], content="", finish_reason="stop"),
            _FakeResponse(
                tool_calls=[],
                content=(
                    '{"action_path":"appeal_admin",'
                    '"denial_root_cause":"medical_necessity",'
                    '"reasoning":"Used gathered evidence.",'
                    '"policy_evidence":[],'
                    '"clinical_support_points":[],'
                    '"recommended_icd10_codes":[],'
                    '"appeal_arguments":[],'
                    '"documentation_needed":[],'
                    '"summary":"Appeal with evidence.",'
                    '"confidence_score":0.8,'
                    '"appeal_strength":"moderate"}'
                ),
                finish_reason="stop",
            ),
        ]
    )

    async def _fake_run_chat_completions_async(**kwargs):
        return next(responses)

    monkeypatch.setattr(
        executor.generator,
        "run_chat_completions_async",
        _fake_run_chat_completions_async,
    )
    node = agent_module.ServiceLineAgentEnhancedNode()
    monkeypatch.setattr(node, "_executor", executor)

    out = await node.run_async(
        denied_service_line={
            "reference_id": "R1",
            "denial_root_cause": "medical_necessity",
        },
        original_service_line={},
        clinical_context={},
        coverage_line={},
        policy_catalog={"entries": []},
        icd10_analysis={},
    )

    assert out["service_line_recommendation"].reference_id == "R1"
    assert out["service_line_recommendation"].action_path.value == "appeal_admin"


@pytest.mark.asyncio
async def test_service_line_agent_normalizes_unknown_root_cause(monkeypatch):
    """Primary finalization should coerce unknown denial_root_cause values."""
    executor = agent_module.ServiceLineAgentExecutor()
    responses = iter(
        [
            _FakeResponse(tool_calls=[], content="", finish_reason="stop"),
            _FakeResponse(
                tool_calls=[],
                content=(
                    '{"action_path":"appeal_admin",'
                    '"denial_root_cause":"payer_operational_mismatch",'
                    '"reasoning":"Used gathered evidence.",'
                    '"policy_evidence":[],'
                    '"clinical_support_points":[],'
                    '"recommended_icd10_codes":[],'
                    '"appeal_arguments":[],'
                    '"documentation_needed":[],'
                    '"summary":"Appeal with evidence.",'
                    '"confidence_score":0.8,'
                    '"appeal_strength":"moderate"}'
                ),
                finish_reason="stop",
            ),
        ]
    )

    async def _fake_run_chat_completions_async(**kwargs):
        return next(responses)

    monkeypatch.setattr(
        executor.generator,
        "run_chat_completions_async",
        _fake_run_chat_completions_async,
    )

    recommendation = await executor.run_async(
        denied_service_line={
            "reference_id": "R1",
            "denial_root_cause": "medical_necessity",
        },
        original_service_line={},
        clinical_context={},
        coverage_line={},
        policy_catalog={"entries": []},
        icd10_analysis={},
    )

    assert recommendation.denial_root_cause.value == "see_description"


@pytest.mark.asyncio
async def test_service_line_agent_repairs_missing_evidence_fields(monkeypatch):
    """A second final structured pass should fill evidence-backed fields."""
    executor = agent_module.ServiceLineAgentExecutor()
    calls = []
    responses = iter(
        [
            _FakeResponse(tool_calls=[], content="", finish_reason="stop"),
            _FakeResponse(
                tool_calls=[],
                content=(
                    '{"action_path":"appeal_admin",'
                    '"denial_root_cause":"medical_necessity",'
                    '"reasoning":"Policy and clinical evidence support appeal.",'
                    '"policy_evidence":[],'
                    '"clinical_support_points":[],'
                    '"recommended_icd10_codes":[],'
                    '"appeal_arguments":[],'
                    '"documentation_needed":[],'
                    '"summary":"Appeal with evidence.",'
                    '"confidence_score":0.8,'
                    '"appeal_strength":"moderate"}'
                ),
                finish_reason="stop",
            ),
            _FakeResponse(
                tool_calls=[],
                content=(
                    '{"reference_id":"R1",'
                    '"action_path":"appeal_admin",'
                    '"denial_root_cause":"medical_necessity",'
                    '"reasoning":"Policy and clinical evidence support appeal.",'
                    '"policy_evidence":['
                    '"Policy requires documented medical necessity."'
                    "],"
                    '"clinical_support_points":['
                    '"DAP: symptoms persisted despite treatment."'
                    "],"
                    '"recommended_icd10_codes":[],'
                    '"appeal_arguments":['
                    '"Policy language and clinical documentation support '
                    'medical necessity."'
                    "],"
                    '"documentation_needed":['
                    '"Progress notes","Relevant policy excerpt"'
                    "],"
                    '"summary":"Appeal with documented policy and clinical '
                    'support.",'
                    '"confidence_score":0.8,'
                    '"appeal_strength":"moderate"}'
                ),
                finish_reason="stop",
            ),
        ]
    )

    async def _fake_run_chat_completions_async(**kwargs):
        calls.append(kwargs)
        return next(responses)

    monkeypatch.setattr(
        executor.generator,
        "run_chat_completions_async",
        _fake_run_chat_completions_async,
    )

    recommendation = await executor.run_async(
        denied_service_line={
            "reference_id": "R1",
            "denial_root_cause": "medical_necessity",
        },
        original_service_line={},
        clinical_context={
            "overall_clinical_summary": "## DAP\nPersistent symptoms documented."
        },
        coverage_line={"coverage_reason": "Policy denies unless medically necessary."},
        policy_catalog={"entries": []},
        icd10_analysis={},
    )

    assert recommendation.policy_evidence == [
        "Policy requires documented medical necessity."
    ]
    assert recommendation.clinical_support_points == [
        "DAP: symptoms persisted despite treatment."
    ]
    assert recommendation.appeal_arguments == [
        "Policy language and clinical documentation support medical necessity."
    ]
    assert recommendation.documentation_needed == [
        "Progress notes",
        "Relevant policy excerpt",
    ]
    assert len(calls) == 3
    assert (
        calls[2]["messages"][0]["content"]
        == structured_prompt_module.build_repair_system_prompt()
    )
    assert calls[2]["tools"] == []
    assert calls[2]["tool_choice"] == "none"
    assert (
        "Missing fields: clinical_support_points, appeal_arguments, "
        "documentation_needed"
    ) in calls[2]["messages"][1]["content"]


@pytest.mark.asyncio
async def test_service_line_agent_keeps_original_output_when_repair_returns_tool_payload(  # noqa: E501
    monkeypatch,
):
    """Repair should reject faux tool-call JSON and keep the validated first result."""
    executor = agent_module.ServiceLineAgentExecutor()
    calls = []
    responses = iter(
        [
            _FakeResponse(tool_calls=[], content="", finish_reason="stop"),
            _FakeResponse(
                tool_calls=[],
                content=(
                    '{"action_path":"appeal_admin",'
                    '"denial_root_cause":"medical_necessity",'
                    '"reasoning":"Clinical evidence supports appeal.",'
                    '"policy_evidence":[],'
                    '"clinical_support_points":[],'
                    '"recommended_icd10_codes":[],'
                    '"appeal_arguments":[],'
                    '"documentation_needed":[],'
                    '"summary":"Appeal with evidence.",'
                    '"confidence_score":0.8,'
                    '"appeal_strength":"moderate"}'
                ),
                finish_reason="stop",
            ),
            _FakeResponse(
                tool_calls=[],
                content=(
                    '{"name":"check_code_coverage",'
                    '"arguments":{"procedure_code":"99213","diagnosis_codes":["I10"]}}'
                ),
                finish_reason="stop",
            ),
        ]
    )

    async def _fake_run_chat_completions_async(**kwargs):
        calls.append(kwargs)
        return next(responses)

    monkeypatch.setattr(
        executor.generator,
        "run_chat_completions_async",
        _fake_run_chat_completions_async,
    )

    recommendation = await executor.run_async(
        denied_service_line={
            "reference_id": "R1",
            "denial_root_cause": "medical_necessity",
        },
        original_service_line={},
        clinical_context={
            "overall_clinical_summary": "## DAP\nPersistent symptoms documented."
        },
        coverage_line={"coverage_reason": "Policy denies unless medically necessary."},
        policy_catalog={"entries": []},
        icd10_analysis={},
    )

    assert recommendation.reference_id == "R1"
    assert recommendation.summary == "Appeal with evidence."
    assert (
        calls[2]["messages"][0]["content"]
        == structured_prompt_module.build_repair_system_prompt()
    )
    assert calls[2]["tools"] == []
    assert calls[2]["tool_choice"] == "none"


@pytest.mark.asyncio
async def test_service_line_agent_keeps_original_output_when_repair_fails(
    monkeypatch,
):
    """A failed repair pass should not abort the already-valid first result."""
    executor = agent_module.ServiceLineAgentExecutor()
    responses = iter(
        [
            _FakeResponse(tool_calls=[], content="", finish_reason="stop"),
            _FakeResponse(
                tool_calls=[],
                content=(
                    '{"action_path":"appeal_admin",'
                    '"denial_root_cause":"medical_necessity",'
                    '"reasoning":"Clinical evidence supports appeal.",'
                    '"policy_evidence":[],'
                    '"clinical_support_points":[],'
                    '"recommended_icd10_codes":[],'
                    '"appeal_arguments":[],'
                    '"documentation_needed":[],'
                    '"summary":"Appeal with evidence.",'
                    '"confidence_score":0.8,'
                    '"appeal_strength":"moderate"}'
                ),
                finish_reason="stop",
            ),
            _FakeResponse(tool_calls=[], content="", finish_reason="stop"),
        ]
    )

    async def _fake_run_chat_completions_async(**kwargs):
        return next(responses)

    monkeypatch.setattr(
        executor.generator,
        "run_chat_completions_async",
        _fake_run_chat_completions_async,
    )

    recommendation = await executor.run_async(
        denied_service_line={
            "reference_id": "R1",
            "denial_root_cause": "medical_necessity",
        },
        original_service_line={},
        clinical_context={
            "overall_clinical_summary": "## DAP\nPersistent symptoms documented."
        },
        coverage_line={"coverage_reason": "Policy denies unless medically necessary."},
        policy_catalog={"entries": []},
        icd10_analysis={},
    )

    assert recommendation.reference_id == "R1"
    assert recommendation.action_path.value == "appeal_admin"
    assert recommendation.summary == "Appeal with evidence."


@pytest.mark.asyncio
async def test_service_line_agent_uses_ds_style_clinical_context_text(monkeypatch):
    """The prompt should use the merged DS-style clinical-context string."""
    executor = agent_module.ServiceLineAgentExecutor()
    captured = {}

    async def _fake_run_chat_completions_async(**kwargs):
        captured["messages"] = kwargs["messages"]
        return _FakeResponse(
            tool_calls=[],
            content=(
                '{"action_path":"appeal_admin",'
                '"denial_root_cause":"medical_necessity",'
                '"reasoning":"Used clinical context text.",'
                '"policy_evidence":[],'
                '"clinical_support_points":[],'
                '"recommended_icd10_codes":[],'
                '"appeal_arguments":[],'
                '"documentation_needed":[],'
                '"summary":"Appeal with evidence.",'
                '"confidence_score":0.8,'
                '"appeal_strength":"moderate"}'
            ),
        )

    monkeypatch.setattr(
        executor.generator,
        "run_chat_completions_async",
        _fake_run_chat_completions_async,
    )

    await executor.run_async(
        denied_service_line={"reference_id": "R1"},
        original_service_line={},
        clinical_context={
            "overall_clinical_summary": (
                "## DIAGNOSIS / ASSESSMENT / PLAN (DAP)\nDAP text"
            )
        },
        coverage_line={},
        policy_catalog={"entries": []},
        icd10_analysis={},
    )

    user_message = captured["messages"][1]["content"]
    assert "## DIAGNOSIS / ASSESSMENT / PLAN (DAP)\nDAP text" in user_message
    assert '"overall_clinical_summary"' not in user_message


@pytest.mark.asyncio
async def test_service_line_agent_executes_tools_before_finalize(monkeypatch):
    """Executor should append tool results, then request final structured output."""
    executor = agent_module.ServiceLineAgentExecutor()
    responses = iter(
        [
            _FakeResponse(
                [
                    _FakeToolCall(
                        "tool-1",
                        "check_code_coverage",
                        {
                            "procedure_code": "99213",
                            "diagnosis_codes": ["I10"],
                            "policy_id": "",
                        },
                    )
                ]
            ),
            _FakeResponse(
                tool_calls=[],
                content="I have enough evidence.",
                finish_reason="stop",
            ),
            _FakeResponse(
                tool_calls=[],
                content=(
                    '{"action_path":"corrected_claim",'
                    '"denial_root_cause":"coding_error_icd10",'
                    '"reasoning":"Checked code coverage and found supported DX.",'
                    '"policy_evidence":[],'
                    '"clinical_support_points":[],'
                    '"recommended_icd10_codes":["I10"],'
                    '"appeal_arguments":[],'
                    '"documentation_needed":[],'
                    '"summary":"Submit corrected claim with I10.",'
                    '"confidence_score":0.9,'
                    '"icd10_rationale":"I10 is documented."}'
                ),
                finish_reason="stop",
            ),
        ]
    )

    async def _fake_run_chat_completions_async(**kwargs):
        return next(responses)

    monkeypatch.setattr(
        executor.generator,
        "run_chat_completions_async",
        _fake_run_chat_completions_async,
    )

    recommendation = await executor.run_async(
        denied_service_line={"reference_id": "R1"},
        original_service_line={},
        clinical_context={},
        coverage_line={
            "procedure_code": "99213",
            "diagnosis_codes": ["I10"],
            "coverage_outcome": "meets_medical_policy",
            "coverage_reason": "supported",
        },
        policy_catalog={"entries": []},
        icd10_analysis={},
    )

    assert recommendation.action_path.value == "corrected_claim"
    assert recommendation.recommended_icd10_codes == ["I10"]


@pytest.mark.asyncio
async def test_service_line_agent_raises_when_never_finalized(monkeypatch):
    """Executor should fail cleanly when final structured output never validates."""
    executor = agent_module.ServiceLineAgentExecutor()
    responses = iter(
        [
            _FakeResponse(tool_calls=[], content="", finish_reason="stop"),
            _FakeResponse(tool_calls=[], content="", finish_reason="stop"),
            _FakeResponse(tool_calls=[], content="", finish_reason="stop"),
            _FakeResponse(tool_calls=[], content="", finish_reason="stop"),
            _FakeResponse(tool_calls=[], content="", finish_reason="stop"),
        ]
    )

    async def _fake_run_chat_completions_async(**kwargs):
        return next(responses)

    monkeypatch.setattr(
        executor.generator,
        "run_chat_completions_async",
        _fake_run_chat_completions_async,
    )

    with pytest.raises(
        RuntimeError,
        match="Final structured output did not match the required JSON schema",
    ):
        await executor.run_async(
            denied_service_line={"reference_id": "R1"},
            original_service_line={},
            clinical_context={},
            coverage_line={"procedure_code": "99213", "diagnosis_codes": []},
            policy_catalog={"entries": []},
            icd10_analysis={},
        )


@pytest.mark.asyncio
async def test_service_line_agent_logs_context_when_no_tool_calls(monkeypatch, caplog):
    """No-tool turns should be logged before final structured output fails."""
    executor = agent_module.ServiceLineAgentExecutor()
    responses = iter(
        [
            _FakeResponse(
                tool_calls=[],
                content="I think the answer is appeal_admin.",
                finish_reason="stop",
                usage=SimpleNamespace(prompt_tokens=123, completion_tokens=45),
            ),
            _FakeResponse(
                tool_calls=[],
                content="still not json",
                finish_reason="stop",
                usage=SimpleNamespace(prompt_tokens=140, completion_tokens=30),
            ),
            _FakeResponse(
                tool_calls=[],
                content="still not json",
                finish_reason="stop",
                usage=SimpleNamespace(prompt_tokens=150, completion_tokens=30),
            ),
            _FakeResponse(
                tool_calls=[],
                content="still not json",
                finish_reason="stop",
                usage=SimpleNamespace(prompt_tokens=160, completion_tokens=30),
            ),
            _FakeResponse(
                tool_calls=[],
                content="still not json",
                finish_reason="stop",
                usage=SimpleNamespace(prompt_tokens=170, completion_tokens=30),
            ),
        ]
    )

    async def _fake_run_chat_completions_async(**kwargs):
        return next(responses)

    monkeypatch.setattr(
        executor.generator,
        "run_chat_completions_async",
        _fake_run_chat_completions_async,
    )

    caplog.set_level("INFO")
    with pytest.raises(
        RuntimeError,
        match="Final structured output did not match the required JSON schema",
    ):
        await executor.run_async(
            denied_service_line={"reference_id": "R1"},
            original_service_line={},
            clinical_context={},
            coverage_line={"procedure_code": "99213", "diagnosis_codes": []},
            policy_catalog={"entries": []},
            icd10_analysis={},
        )

    assert any(
        "response summary" in record.message
        and "finish_reason=stop" in record.message
        and "prompt_tokens=123" in record.message
        for record in caplog.records
    )
    assert any(
        "returned no tool calls; ending tool loop" in record.message
        for record in caplog.records
    )


def test_validate_final_recommendation_rejects_tool_payload():
    """Non-final tool payloads should fail model validation."""
    with pytest.raises(ValidationError):
        validation_module.validate_final_recommendation(
            {
                "procedure_code": "93228",
                "coverage_outcome": "meets_medical_policy",
            },
            reference_id="R1",
        )


def test_validate_final_recommendation_accepts_medical_necessity():
    """Newly supported denial_root_cause values should validate directly."""
    recommendation = validation_module.validate_final_recommendation(
        {
            "action_path": "appeal_admin",
            "denial_root_cause": "medical_necessity",
            "reasoning": "The denial appears to stem from a payer-side claim issue.",
            "policy_evidence": [],
            "clinical_support_points": [],
            "recommended_icd10_codes": [],
            "appeal_arguments": [],
            "documentation_needed": [],
            "summary": "Appeal based on payer-side claim handling issue.",
            "confidence_score": 0.7,
        },
        reference_id="R1",
    )
    assert recommendation.denial_root_cause.value == "medical_necessity"


def test_validate_final_recommendation_coerces_unknown_root_cause():
    """Unsupported denial_root_cause values should normalize to see_description."""
    recommendation = validation_module.validate_final_recommendation(
        {
            "action_path": "appeal_admin",
            "denial_root_cause": "payer_operational_mismatch",
            "reasoning": "The denial narrative points to a payer-side issue.",
            "policy_evidence": [],
            "clinical_support_points": [],
            "recommended_icd10_codes": [],
            "appeal_arguments": [],
            "documentation_needed": [],
            "summary": "Appeal based on the denial description.",
            "confidence_score": 0.6,
        },
        reference_id="R1",
    )
    assert recommendation.denial_root_cause.value == "see_description"


def test_validate_final_recommendation_accepts_malformed_plural_root_cause_key():
    """Malformed denial_root_causes payloads should still normalize correctly."""
    recommendation = validation_module.validate_final_recommendation(
        {
            "action_path": "appeal_admin",
            "denial_root_causes": ["payer_operational_mismatch"],
            "reasoning": "The denial narrative points to a payer-side issue.",
            "policy_evidence": [],
            "clinical_support_points": [],
            "recommended_icd10_codes": [],
            "appeal_arguments": [],
            "documentation_needed": [],
            "summary": "Appeal based on the denial description.",
            "confidence_score": 0.6,
        },
        reference_id="R1",
    )
    assert recommendation.denial_root_cause.value == "see_description"


def test_helper_formatters():
    """Helper formatters should return JSON payloads and fallback text."""
    denial_info = formatting_module.build_denial_info(
        {
            "denial_category": "medical_necessity",
            "denial_root_cause": "medical_necessity",
            "carc_codes": ["50"],
            "rarc_codes": ["N30"],
            "analysis": "details",
        }
    )
    assert '"denial_category": "medical_necessity"' in denial_info
    assert '"carc_codes": [' in denial_info

    text = formatting_module.format_original_line_info({})
    assert text == "Original service line not found."
    assert (
        formatting_module.format_clinical_context("")
        == "No clinical context available."
    )
    assert (
        formatting_module.format_clinical_context({"other": "value"})
        == '{"other": "value"}'
    )
    assert formatting_module.format_truepay_enrichment(None) == ""
    rendered_truepay = formatting_module.format_truepay_enrichment(
        {
            "contract": {"id": "contract-1", "contract_name": "Contract A"},
            "procedure_code": "99213",
            "standard_charges": [
                {
                    "plan_type": "commercial",
                    "setting": "facility",
                    "methodology": "flat",
                    "standard_charge_dollar": 120,
                    "modifiers": ["25"],
                }
            ],
            "contract_provisions": [
                {
                    "provision_type": "timely_filing",
                    "threshold": "180 days",
                }
            ],
            "general_provisions_analysis": {
                "overall_compliance": "compliant",
                "provision_findings": [
                    {
                        "provision_type": "timely_filing",
                        "compliance_status": "compliant",
                    }
                ],
            },
        }
    )
    assert "Contract ID: contract-1" in rendered_truepay
    assert "# OPTIONAL TRUEPAY CONTRACT STANDARD CHARGE CONTEXT" in rendered_truepay
    assert "Procedure Code: 99213" in rendered_truepay
    assert "standard_charge_dollar=120" in rendered_truepay
    assert "Contract Provisions:" in rendered_truepay
    assert '"provision_type": "timely_filing"' in rendered_truepay
    assert "Deterministic General Provisions Analysis:" in rendered_truepay
    assert not validation_module.has_meaningful_clinical_context(
        "No clinical context available."
    )
    repair_system_prompt = structured_prompt_module.build_repair_system_prompt()
    assert "structured-output repair specialist" in repair_system_prompt
    assert "Tool use is disabled" in repair_system_prompt


def test_message_and_tool_helpers():
    """OpenAI/Haystack helper adapters should preserve tool metadata."""
    message = SimpleNamespace(
        content="assistant",
        tool_calls=[
            SimpleNamespace(
                id="call-1",
                type="function",
                function=SimpleNamespace(
                    name="finalize_service_line_recommendation",
                    arguments='{"summary":"done"}',
                ),
            )
        ],
    )
    assistant_dict = openai_adapter_module.assistant_message_to_openai_dict(message)
    assert assistant_dict["tool_calls"][0]["function"]["name"] == (
        "finalize_service_line_recommendation"
    )

    extracted = openai_adapter_module.extract_tool_calls(message)
    assert extracted == [
        {
            "id": "call-1",
            "name": "finalize_service_line_recommendation",
            "arguments": {"summary": "done"},
        }
    ]

    tool_dict = openai_adapter_module.to_openai_tool(
        SimpleNamespace(tool_spec={"name": "x", "parameters": {}})
    )
    assert tool_dict == {
        "type": "function",
        "function": {"name": "x", "parameters": {}},
    }


def test_tool_message_helper_raises_without_results():
    """Tool message conversion should fail when ToolInvoker returns no results."""
    with pytest.raises(RuntimeError, match="without results"):
        openai_adapter_module.tool_message_to_openai_dict(
            SimpleNamespace(tool_call_results=[])
        )


def test_service_line_node_sync_run_is_unsupported():
    """Sync execution should remain unsupported."""
    node = agent_module.ServiceLineAgentEnhancedNode.__new__(
        agent_module.ServiceLineAgentEnhancedNode
    )

    with pytest.raises(NotImplementedError, match="only supports async execution"):
        node.run(
            denied_service_line={},
            original_service_line={},
            clinical_context={},
            coverage_line={},
            policy_catalog={},
            icd10_analysis={},
        )


@pytest.mark.asyncio
async def test_service_line_node_converts_model_like_inputs(monkeypatch):
    """Node should convert model-like inputs via model_dump before delegation."""
    node = agent_module.ServiceLineAgentEnhancedNode.__new__(
        agent_module.ServiceLineAgentEnhancedNode
    )
    captured = {}

    class _FakeExecutor:
        async def run_async(self, **kwargs):
            captured.update(kwargs)
            return agent_module.ServiceLineRecommendationEnhanced.model_validate(
                {
                    "reference_id": "R1",
                    "action_path": "appeal_admin",
                    "denial_root_cause": "medical_necessity",
                    "reasoning": "ok",
                    "policy_evidence": [],
                    "clinical_support_points": [],
                    "recommended_icd10_codes": [],
                    "appeal_arguments": [],
                    "documentation_needed": [],
                    "summary": "ok",
                    "confidence_score": 0.7,
                    "appeal_strength": "moderate",
                }
            )

    class _ModelLike:
        def __init__(self, payload):
            self.payload = payload

        def model_dump(self):
            return self.payload

    node._executor = _FakeExecutor()
    out = await node.run_async(
        denied_service_line={"reference_id": "R1"},
        original_service_line={},
        clinical_context=_ModelLike({"overall_clinical_summary": "summary"}),
        coverage_line=_ModelLike({"coverage_outcome": "uncertain"}),
        policy_catalog=_ModelLike({"entries": []}),
        icd10_analysis=_ModelLike({"summary": "deterministic"}),
        truepay_enrichment=_ModelLike({"contract": {"id": "contract-1"}}),
    )

    assert captured["clinical_context"] == {"overall_clinical_summary": "summary"}
    assert captured["coverage_line"] == {"coverage_outcome": "uncertain"}
    assert captured["policy_catalog"] == {"entries": []}
    assert captured["icd10_analysis"] == {"summary": "deterministic"}
    assert captured["truepay_enrichment"] == {"contract": {"id": "contract-1"}}
    assert out["service_line_recommendation"].reference_id == "R1"


@pytest.mark.asyncio
async def test_service_line_agent_includes_relevant_icd10_findings_in_prompt(
    monkeypatch,
):
    """The prompt should surface only line-relevant deterministic ICD-10 findings."""
    executor = agent_module.ServiceLineAgentExecutor()
    captured = {}

    async def _fake_run_chat_completions_async(**kwargs):
        captured["messages"] = kwargs["messages"]
        return _FakeResponse(
            tool_calls=[],
            content=(
                '{"action_path":"appeal_admin",'
                '"denial_root_cause":"medical_necessity",'
                '"reasoning":"Used deterministic ICD-10 findings.",'
                '"policy_evidence":[],'
                '"clinical_support_points":[],'
                '"recommended_icd10_codes":[],'
                '"appeal_arguments":[],'
                '"documentation_needed":[],'
                '"summary":"Appeal with evidence.",'
                '"confidence_score":0.8,'
                '"appeal_strength":"moderate"}'
            ),
        )

    monkeypatch.setattr(
        executor.generator,
        "run_chat_completions_async",
        _fake_run_chat_completions_async,
    )

    await executor.run_async(
        denied_service_line={"reference_id": "R1"},
        original_service_line={
            "submission": {
                "diagnosisCodes": [{"code": "S72.401A"}],
            }
        },
        clinical_context={},
        coverage_line={},
        policy_catalog={"entries": []},
        icd10_analysis={
            "fiscal_year": "2026",
            "summary": "One structural issue found.",
            "findings": [
                {
                    "normalized_code": "S72401A",
                    "issue_type": "invalid_7th_character",
                    "severity": "error",
                    "message": "Problem on the denied line.",
                    "related_codes": [],
                },
                {
                    "normalized_code": "I10",
                    "issue_type": "unknown_code",
                    "severity": "error",
                    "message": "Unrelated finding.",
                    "related_codes": [],
                },
            ],
        },
    )

    user_message = captured["messages"][1]["content"]
    assert "# ICD-10 CORPUS ANALYSIS" in user_message
    assert "Problem on the denied line." in user_message
    assert "Unrelated finding." not in user_message


def test_service_line_helper_branches_for_logging_and_tool_results():
    """Small helper branches should handle empty metadata cleanly."""
    assert logging_module.tool_result_name(SimpleNamespace(tool_call_results=[])) == (
        "<unknown>"
    )
    assert (
        logging_module.tool_result_preview(SimpleNamespace(tool_call_results=[]))
        is None
    )
    assert logging_module.truncate_for_log({"a": 1}, 100) == "{'a': 1}"
    summary = logging_module.summarize_chat_completion_response(
        SimpleNamespace(
            choices=[
                SimpleNamespace(
                    message=SimpleNamespace(content="body", tool_calls=[]),
                    finish_reason="stop",
                )
            ],
            usage=None,
        )
    )
    assert summary["prompt_tokens"] is None
    assert summary["completion_tokens"] is None


def test_missing_recommendation_fields_helper():
    """Repair helper should target only evidence-backed empty fields."""
    recommendation = agent_module.ServiceLineRecommendationEnhanced.model_validate(
        {
            "reference_id": "R1",
            "action_path": "appeal_admin",
            "denial_root_cause": "medical_necessity",
            "reasoning": "Need appeal.",
            "policy_evidence": [],
            "clinical_support_points": [],
            "recommended_icd10_codes": [],
            "appeal_arguments": [],
            "documentation_needed": [],
            "summary": "Appeal.",
            "confidence_score": 0.7,
            "appeal_strength": "moderate",
        }
    )

    missing = validation_module.missing_recommendation_fields(
        recommendation=recommendation,
        denied_service_line={"denial_root_cause": "medical_necessity"},
        clinical_context={"overall_clinical_summary": "clinical text"},
        coverage_line={"coverage_reason": "reason"},
        tool_calls_made=[
            {"tool_name": "search_policy_text"},
            {"tool_name": "check_code_coverage"},
        ],
    )

    assert missing == [
        "policy_evidence",
        "clinical_support_points",
        "appeal_arguments",
        "documentation_needed",
    ]


def test_repair_prompt_builder_mentions_missing_fields():
    """Repair prompt builder should include missing fields and gathered context."""
    prompt = repair_module.build_repair_prompt(
        recommendation=agent_module.ServiceLineRecommendationEnhanced(
            reference_id="R1",
            action_path="appeal_admin",
            denial_root_cause="medical_necessity",
            reasoning="reasoning",
            policy_evidence=[],
            clinical_support_points=[],
            recommended_icd10_codes=[],
            appeal_arguments=[],
            documentation_needed=[],
            summary="summary",
            confidence_score=0.8,
        ),
        missing_fields=["policy_evidence", "appeal_arguments"],
        denied_service_line={"denial_root_cause": "medical_necessity"},
        clinical_context={"overall_clinical_summary": "clinical"},
        coverage_line={"coverage_reason": "policy"},
        tool_calls_made=[{"tool_name": "search_policy_text", "result": "tool output"}],
    )
    assert "Missing fields: policy_evidence, appeal_arguments" in prompt


def test_validate_final_recommendation_rejects_corrected_claim_that_keeps_invalid_dx():
    """Corrected claims should not preserve line diagnoses with hard ICD-10 errors."""
    with pytest.raises(ValueError, match="still include line diagnoses flagged"):
        validation_module.validate_final_recommendation(
            {
                "action_path": "corrected_claim",
                "denial_root_cause": "coding_error_icd10",
                "reasoning": "Use original code.",
                "policy_evidence": [],
                "clinical_support_points": [],
                "recommended_icd10_codes": ["S72.401B"],
                "appeal_arguments": [],
                "documentation_needed": [],
                "summary": "Submit corrected claim.",
                "confidence_score": 0.8,
                "icd10_rationale": "Keep submitted code.",
            },
            reference_id="R1",
            denied_service_line={"denial_root_cause": "coding_error_icd10"},
            original_service_line={
                "submission": {
                    "diagnosisCodes": [{"code": "S72.401B"}],
                }
            },
            icd10_analysis={
                "findings": [
                    {
                        "normalized_code": "S72401B",
                        "severity": "error",
                        "issue_type": "invalid_7th_character",
                        "message": "Invalid 7th character.",
                        "related_codes": [],
                    }
                ]
            },
        )


def test_validate_final_recommendation_rejects_appeal_when_coding_error_is_hard():
    """Coding-error denials with hard ICD-10 findings must stay on corrected_claim."""
    with pytest.raises(ValueError, match="did not choose corrected_claim"):
        validation_module.validate_final_recommendation(
            {
                "action_path": "appeal_admin",
                "denial_root_cause": "coding_error_icd10",
                "reasoning": "Appeal anyway.",
                "policy_evidence": [],
                "clinical_support_points": [],
                "recommended_icd10_codes": [],
                "appeal_arguments": [],
                "documentation_needed": [],
                "summary": "Appeal.",
                "confidence_score": 0.6,
                "appeal_strength": "weak",
            },
            reference_id="R1",
            denied_service_line={"denial_root_cause": "coding_error_icd10"},
            original_service_line={
                "submission": {
                    "diagnosisCodes": [{"code": "A00.1"}],
                }
            },
            icd10_analysis={
                "findings": [
                    {
                        "normalized_code": "A001",
                        "severity": "error",
                        "issue_type": "non_billable_code",
                        "message": "Non-billable.",
                        "related_codes": [],
                    }
                ]
            },
        )


def test_validate_final_recommendation_treats_missing_placeholder_x_as_hard_issue():
    """Placeholder-X findings should force corrected-claim handling."""
    with pytest.raises(ValueError, match="did not choose corrected_claim"):
        validation_module.validate_final_recommendation(
            {
                "action_path": "appeal_admin",
                "denial_root_cause": "coding_error_icd10",
                "reasoning": "Appeal anyway.",
                "policy_evidence": [],
                "clinical_support_points": [],
                "recommended_icd10_codes": [],
                "appeal_arguments": [],
                "documentation_needed": [],
                "summary": "Appeal.",
                "confidence_score": 0.6,
                "appeal_strength": "weak",
            },
            reference_id="R1",
            denied_service_line={"denial_root_cause": "coding_error_icd10"},
            original_service_line={
                "submission": {
                    "diagnosisCodes": [{"code": "S43.50A"}],
                }
            },
            icd10_analysis={
                "findings": [
                    {
                        "normalized_code": "S4350A",
                        "severity": "error",
                        "issue_type": "missing_placeholder_x",
                        "message": "Missing placeholder X.",
                        "related_codes": [],
                    }
                ]
            },
        )
