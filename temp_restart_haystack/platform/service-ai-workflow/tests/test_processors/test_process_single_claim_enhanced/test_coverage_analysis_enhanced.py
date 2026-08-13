"""Tests for enhanced coverage helper logic and verification flow."""

import importlib
import json
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

coverage_module = importlib.import_module(
    "app.pipelines.process_single_claim_enhanced.coverage.node"
)
policy_fetch_module = importlib.import_module(
    "app.pipelines.process_single_claim_enhanced.coverage.policy_fetch"
)
selection_module = importlib.import_module(
    "app.pipelines.process_single_claim_enhanced.coverage.selection"
)
transforms_module = importlib.import_module(
    "app.pipelines.process_single_claim_enhanced.coverage.transforms"
)
upstream_module = importlib.import_module(
    "app.pipelines.process_single_claim_enhanced.coverage.upstream"
)
verification_module = importlib.import_module(
    "app.pipelines.process_single_claim_enhanced.coverage.verification"
)
openai_adapter_module = importlib.import_module(
    "app.pipelines.process_single_claim_enhanced.tools.openai_adapter"
)


def test_find_service_line_by_reference_id():
    """Find source line by submission.referenceId."""
    service_lines = [
        {"submission": {"referenceId": "A1"}},
        {"submission": {"referenceId": "B2"}},
    ]
    assert transforms_module.find_service_line(service_lines, "B2") == service_lines[1]
    assert transforms_module.find_service_line(service_lines, "Z9") is None


def test_to_legacy_coverage_line_normalizes_submission_shape():
    """Map source line to coverage analyzer input format."""
    service_line = {
        "submission": {
            "procedureCode": "99213XYZ",
            "diagnosisCodes": [{"code": "I10"}, {"code": "E11.9"}],
        }
    }
    out = transforms_module.to_legacy_coverage_line(service_line)
    assert out["cpt"] == "99213"
    assert out["diagnosis"] == [{"code": "I10"}, {"code": "E11.9"}]


def test_extract_policy_id_prefers_id_then_policy_id():
    """Extract policy ID from either id or policy_id fields."""
    assert (
        policy_fetch_module.extract_policy_id({"id": "abc", "policy_id": "def"})
        == "abc"
    )
    assert policy_fetch_module.extract_policy_id({"policy_id": "def"}) == "def"
    assert policy_fetch_module.extract_policy_id({}) is None


def test_upstream_enrichment_helpers_normalize_candidates():
    """Upstream helpers should index entries and normalize policy metadata."""
    enrichment = [
        {
            "line_reference_id": "R1",
            "cpt": "99213mds",
            "payer": {"id": "PAY-1", "name": "Aetna"},
            "plan": {"id": "PLAN-1", "name": "Aetna PPO"},
            "relevant_policies": [
                {
                    "id": "POL-1",
                    "title": "Policy 1",
                    "score": 70,
                    "type": "PAYMENT_POLICY",
                    "date_active": "2024-01-01",
                    "description": "summary",
                }
            ],
        }
    ]
    lookup = upstream_module.build_enrichment_lookup(enrichment)
    assert lookup["R1"]["plan"]["id"] == "PLAN-1"

    normalized = upstream_module.normalize_relevant_policies(lookup["R1"])
    assert normalized[0]["id"] == "POL-1"
    assert normalized[0]["plan_id"] == "PLAN-1"
    assert normalized[0]["payer_name"] == "Aetna"


def test_upstream_helpers_ignore_invalid_entries_and_handle_empty_context():
    """Upstream helpers should skip malformed entries and handle empty input."""
    enrichment = [
        None,
        "bad",
        {"line_reference_id": "", "relevant_policies": []},
        {
            "line_reference_id": "R2",
            "payer": {"id": "PAY-2"},
            "plan": {"name": "Plan 2"},
            "relevant_policies": [
                "bad-policy",
                {"id": "", "title": "missing id"},
                {"policy_id": "POL-2", "name": "Policy 2"},
            ],
        },
    ]
    lookup = upstream_module.build_enrichment_lookup(enrichment)
    assert list(lookup.keys()) == ["R2"]

    normalized = upstream_module.normalize_relevant_policies(lookup["R2"])
    assert normalized == [
        {
            "id": "POL-2",
            "policy_id": "POL-2",
            "name": "Policy 2",
            "policy_name": "Policy 2",
            "score": None,
            "type": None,
            "description": None,
            "date_effective": None,
            "effective_date": None,
            "date_expiration": None,
            "termination_date": None,
            "plan_id": None,
            "plan_name": "Plan 2",
            "payer_id": "PAY-2",
            "payer_name": None,
        }
    ]
    assert upstream_module.build_line_context(None) == {}


def test_evaluate_coverage_line_outcomes():
    """Return deterministic outcomes for CPT and DX support combinations."""
    line = {"cpt": "99213", "diagnosis": [{"code": "I10"}]}
    policy = {"hcpcs_codes": ["99213"], "icd10_cm_codes": ["I10"]}
    out = transforms_module.evaluate_coverage_line(line, policy)
    assert out["coverage_outcome"] == "meets_medical_policy"

    policy2 = {"hcpcs_codes": ["99214"], "icd10_cm_codes": ["I10"]}
    out2 = transforms_module.evaluate_coverage_line(line, policy2)
    assert out2["coverage_outcome"] == "not_covered_by_medical_policy"

    policy3 = {"hcpcs_codes": ["99213"], "icd10_cm_codes": ["Z00.0"]}
    out3 = transforms_module.evaluate_coverage_line(line, policy3)
    assert out3["coverage_outcome"] == "dx_not_supported_by_policy"

    out4 = transforms_module.evaluate_coverage_line({"cpt": "", "diagnosis": []}, {})
    assert out4["coverage_outcome"] == "uncertain"


def test_build_policy_summary_and_denial_context():
    """Prompt helper builders should include key fields."""
    summary = transforms_module.build_policy_summary(
        candidates=[
            {
                "id": "P1",
                "name": "Policy 1",
                "plan_policy_id": "PP1",
                "date_effective": "2024-01-01",
                "date_expiration": "2025-01-01",
                "hcpcs_codes": ["99213"],
                "icd10_cm_codes": ["I10"],
            }
        ],
        normalized_line={"diagnosis": [{"code": "I10"}]},
    )
    assert "policy_id='P1'" in summary
    assert "dx_matches=1" in summary

    ctx = transforms_module.build_denial_context(
        {
            "denial_category": "medical_necessity",
            "carc_codes": ["50"],
            "analysis": "Denied due to no supporting medical necessity docs.",
        }
    )
    assert "category=medical_necessity" in ctx
    assert "CARCs=['50']" in ctx


@pytest.mark.asyncio
async def test_fetch_policy_text_branches(monkeypatch):
    """Policy text fetch should handle dict, parsed MCP, raw JSON and failures."""

    class _Tool:
        async def ainvoke(self, **kwargs):
            return {"text": "body"}

    text = await policy_fetch_module.fetch_policy_text(_Tool(), "P1")
    assert text == "body"
    assert await policy_fetch_module.fetch_policy_text(_Tool(), None) is None

    class _ToolParsed:
        async def ainvoke(self, **kwargs):
            return "raw"

    monkeypatch.setattr(
        policy_fetch_module,
        "_parse_mcp_result",
        lambda raw: {"result": [{"text": "parsed body"}]},
    )
    assert (
        await policy_fetch_module.fetch_policy_text(_ToolParsed(), "P1")
        == "parsed body"
    )

    monkeypatch.setattr(policy_fetch_module, "_parse_mcp_result", lambda raw: {})

    class _ToolJson:
        async def ainvoke(self, **kwargs):
            return '{"structuredContent": {"text":"json body"}}'

    assert await policy_fetch_module.fetch_policy_text(_ToolJson(), "P1") == "json body"

    class _ToolContentTextObject:
        async def ainvoke(self, **kwargs):
            return json.dumps(
                {
                    "content": [
                        {
                            "type": "text",
                            "text": json.dumps(
                                {"policy_id": "P1", "text": "content text body"}
                            ),
                        }
                    ]
                }
            )

    assert (
        await policy_fetch_module.fetch_policy_text(_ToolContentTextObject(), "P1")
        == "content text body"
    )

    class _ToolDictStructured:
        async def ainvoke(self, **kwargs):
            return {"structuredContent": {"text": "dict structured body"}}

    assert (
        await policy_fetch_module.fetch_policy_text(_ToolDictStructured(), "P1")
        == "dict structured body"
    )

    class _ToolErr:
        async def ainvoke(self, **kwargs):
            raise RuntimeError("boom")

    assert await policy_fetch_module.fetch_policy_text(_ToolErr(), "P1") is None


def test_extract_policy_text_from_mcp_payload_guards():
    """Text extractor should tolerate malformed and partial payloads."""
    assert policy_fetch_module._extract_policy_text_from_mcp_payload({}) is None
    assert policy_fetch_module._extract_policy_text_from_mcp_payload([]) is None
    assert (
        policy_fetch_module._extract_policy_text_from_mcp_payload(
            {
                "result": ["bad"],
                "content": [
                    {"type": "binary", "text": "ignored"},
                    {"type": "text", "text": "not-json"},
                ],
            }
        )
        is None
    )


@pytest.mark.asyncio
async def test_fetch_policy_detail_helpers_paths(monkeypatch):
    """Detail fetch helpers should handle missing args, failures, and filtering."""

    class _Tool:
        async def ainvoke(self, **kwargs):
            return "raw"

    assert (
        await policy_fetch_module.fetch_policy_details(
            _Tool(),
            plan_id=None,
            cpt_code="99213",
            policy_id="P1",
        )
        == {}
    )
    assert (
        await policy_fetch_module.fetch_shortlist_policy_details(
            _Tool(),
            plan_id="PLAN-1",
            cpt_code=None,
            policy_ids=["P1"],
        )
        == []
    )

    monkeypatch.setattr(
        policy_fetch_module,
        "_parse_mcp_result",
        lambda raw: {
            "result": [
                {"id": "P1", "name": "Policy 1"},
                "bad",
                {"policy_id": "P2", "name": "Policy 2"},
            ]
        },
    )

    detail = await policy_fetch_module.fetch_policy_details(
        _Tool(),
        plan_id="PLAN-1",
        cpt_code="99213",
        policy_id="P2",
    )
    assert detail["name"] == "Policy 2"

    shortlist = await policy_fetch_module.fetch_shortlist_policy_details(
        _Tool(),
        plan_id="PLAN-1",
        cpt_code="99213",
        policy_ids=["P2", "P3"],
    )
    assert shortlist == [{"policy_id": "P2", "name": "Policy 2"}]

    class _ErrTool:
        async def ainvoke(self, **kwargs):
            raise RuntimeError("boom")

    assert (
        await policy_fetch_module.fetch_policy_details(
            _ErrTool(),
            plan_id="PLAN-1",
            cpt_code="99213",
            policy_id="P1",
        )
        == {}
    )
    assert (
        await policy_fetch_module.fetch_shortlist_policy_details(
            _ErrTool(),
            plan_id="PLAN-1",
            cpt_code="99213",
            policy_ids=["P1"],
        )
        == []
    )


def test_parse_mcp_result_handles_content_text_dict_with_result_list():
    """Shared MCP parser should unwrap content text that contains a JSON object."""
    raw = json.dumps(
        {
            "content": [
                {
                    "type": "text",
                    "text": json.dumps(
                        {
                            "result": [
                                {"id": "POL-1", "name": "Policy 1"},
                                {"id": "POL-2", "name": "Policy 2"},
                            ]
                        }
                    ),
                }
            ]
        }
    )
    parsed = policy_fetch_module._parse_mcp_result(raw)
    assert parsed["result"][0]["id"] == "POL-1"
    assert parsed["result"][1]["id"] == "POL-2"


def test_parse_mcp_result_handles_content_text_dict_with_structured_result():
    """Shared MCP parser should unwrap structuredContent.result inside text blocks."""
    raw = json.dumps(
        {
            "content": [
                {
                    "type": "text",
                    "text": json.dumps(
                        {
                            "structuredContent": {
                                "result": [{"id": "POL-9", "name": "Policy 9"}]
                            }
                        }
                    ),
                }
            ]
        }
    )
    parsed = policy_fetch_module._parse_mcp_result(raw)
    assert parsed["result"] == [{"id": "POL-9", "name": "Policy 9"}]


@pytest.mark.asyncio
async def test_select_policy_paths():
    """Policy selection should handle no candidates, single, LLM and fallback."""
    generator = SimpleNamespace(
        run_async=AsyncMock(
            return_value={
                "replies": [
                    selection_module.ChatMessage.from_assistant(
                        '{"selected_policy_id":"P2","rationale":"best fit"}'
                    )
                ]
            }
        )
    )
    prompts = coverage_module.PolicySelectionEnhancedPrompts()

    none_selected = await selection_module.select_policy(
        generator=generator,
        prompts=prompts,
        max_tokens=3200,
        denied_line={},
        policies=[],
        normalized_line={"cpt": "99213", "diagnosis": []},
        service_date="2024-01-01",
        temperature=0.0,
    )
    assert none_selected[0] == {}
    assert "No candidate policy found" in none_selected[1]

    one_selected = await selection_module.select_policy(
        generator=generator,
        prompts=prompts,
        max_tokens=3200,
        denied_line={},
        policies=[{"id": "P1", "name": "Policy 1", "hcpcs_codes": ["99213"]}],
        normalized_line={"cpt": "99213", "diagnosis": []},
        service_date="2024-01-01",
        temperature=0.0,
    )
    assert one_selected[0]["id"] == "P1"

    multi_selected = await selection_module.select_policy(
        generator=generator,
        prompts=prompts,
        max_tokens=3200,
        denied_line={"analysis": "x"},
        policies=[
            {"id": "P1", "name": "Policy 1", "hcpcs_codes": ["99213"]},
            {"id": "P2", "name": "Policy 2", "hcpcs_codes": ["99213"]},
        ],
        normalized_line={"cpt": "99213", "diagnosis": [{"code": "I10"}]},
        service_date="2024-01-01",
        temperature=0.0,
    )
    assert multi_selected[0]["id"] == "P2"
    assert multi_selected[1] == "best fit"

    generator = SimpleNamespace(
        run_async=AsyncMock(side_effect=RuntimeError("llm down"))
    )
    fallback_selected = await selection_module.select_policy(
        generator=generator,
        prompts=prompts,
        max_tokens=3200,
        denied_line={"analysis": "x"},
        policies=[
            {"id": "P9", "name": "Policy 9", "hcpcs_codes": ["99213"]},
            {"id": "P8", "name": "Policy 8", "hcpcs_codes": ["99213"]},
        ],
        normalized_line={"cpt": "99213", "diagnosis": []},
        service_date="2024-01-01",
        temperature=0.0,
    )
    assert fallback_selected[0]["id"] == "P9"
    assert "Fallback to first candidate policy" in fallback_selected[1]


@pytest.mark.asyncio
async def test_coverage_verification_executor_finalizes_from_tool_call(monkeypatch):
    """Verification should return the final structured payload."""
    executor = coverage_module.CoverageVerificationExecutor()
    responses = iter(
        [
            SimpleNamespace(
                choices=[
                    SimpleNamespace(message=SimpleNamespace(content="", tool_calls=[]))
                ]
            ),
            SimpleNamespace(
                choices=[
                    SimpleNamespace(
                        message=SimpleNamespace(
                            content=(
                                '{"reasoning":"ok","policy_evidence":["quote"],'
                                '"supported_by_policy_text":true,'
                                '"adjusted_outcome":"meets_medical_policy",'
                                '"adjusted_confidence":0.9}'
                            ),
                            tool_calls=[],
                        )
                    )
                ]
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

    out = await executor.run_async(
        denied_line={"analysis": "x"},
        normalized_line={"cpt": "99213", "diagnosis": [{"code": "I10"}]},
        selected_policy={
            "name": "P",
            "id": "P1",
            "hcpcs_codes": ["99213"],
            "icd10_cm_codes": ["I10"],
        },
        policy_text="Policy text body",
        pre_screen={"coverage_outcome": "meets_medical_policy"},
        temperature=0.0,
    )
    assert out.adjusted_outcome == "meets_medical_policy"
    assert out.policy_evidence == ["quote"]


@pytest.mark.asyncio
async def test_coverage_verification_executor_fails_without_finalize(monkeypatch):
    """Verification should fail when final structured output never validates."""
    executor = coverage_module.CoverageVerificationExecutor()
    responses = iter(
        [
            SimpleNamespace(
                choices=[
                    SimpleNamespace(message=SimpleNamespace(content="", tool_calls=[]))
                ]
            ),
            SimpleNamespace(
                choices=[
                    SimpleNamespace(message=SimpleNamespace(content="", tool_calls=[]))
                ]
            ),
            SimpleNamespace(
                choices=[
                    SimpleNamespace(message=SimpleNamespace(content="", tool_calls=[]))
                ]
            ),
            SimpleNamespace(
                choices=[
                    SimpleNamespace(message=SimpleNamespace(content="", tool_calls=[]))
                ]
            ),
            SimpleNamespace(
                choices=[
                    SimpleNamespace(message=SimpleNamespace(content="", tool_calls=[]))
                ]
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

    with pytest.raises(
        RuntimeError,
        match="Final structured output did not match the required JSON schema",
    ):
        await executor.run_async(
            denied_line={"analysis": "x"},
            normalized_line={"cpt": "99213", "diagnosis": [{"code": "I10"}]},
            selected_policy={
                "name": "P",
                "id": "P1",
                "hcpcs_codes": ["99213"],
                "icd10_cm_codes": ["I10"],
            },
            policy_text="Policy text body",
            pre_screen={"coverage_outcome": "meets_medical_policy"},
            temperature=0.0,
        )


@pytest.mark.asyncio
async def test_coverage_verification_executor_requests_final_json_after_no_tool_stop(
    monkeypatch,
):
    """A no-tool stop should lead into a separate final structured JSON call."""
    executor = coverage_module.CoverageVerificationExecutor()
    captured_messages = []
    responses = iter(
        [
            SimpleNamespace(
                choices=[
                    SimpleNamespace(message=SimpleNamespace(content="", tool_calls=[]))
                ]
            ),
            SimpleNamespace(
                choices=[
                    SimpleNamespace(
                        message=SimpleNamespace(
                            content=(
                                '{"reasoning":"verified after stop",'
                                '"policy_evidence":["match"],'
                                '"supported_by_policy_text":true,'
                                '"adjusted_outcome":"meets_medical_policy",'
                                '"adjusted_confidence":0.88}'
                            ),
                            tool_calls=[],
                        )
                    )
                ]
            ),
        ]
    )

    async def _fake_run_chat_completions_async(**kwargs):
        captured_messages.append(kwargs["messages"])
        return next(responses)

    monkeypatch.setattr(
        executor.generator,
        "run_chat_completions_async",
        _fake_run_chat_completions_async,
    )

    out = await executor.run_async(
        denied_line={"analysis": "x"},
        normalized_line={"cpt": "99213", "diagnosis": [{"code": "I10"}]},
        selected_policy={
            "name": "P",
            "id": "P1",
            "hcpcs_codes": ["99213"],
            "icd10_cm_codes": ["I10"],
        },
        policy_text="Policy text body",
        pre_screen={"coverage_outcome": "meets_medical_policy"},
        temperature=0.0,
    )

    assert out.adjusted_outcome == "meets_medical_policy"
    assert any(
        any(
            entry["role"] == "user"
            and "return ONLY a single raw JSON object" in entry["content"]
            for entry in message
        )
        for message in captured_messages[1:]
    )


@pytest.mark.asyncio
async def test_coverage_verification_executor_executes_tool_before_finalize(
    monkeypatch,
):
    """Verification should run intermediate tools before final structured output."""
    executor = coverage_module.CoverageVerificationExecutor()
    responses = iter(
        [
            SimpleNamespace(
                choices=[
                    SimpleNamespace(
                        message=SimpleNamespace(
                            content="",
                            tool_calls=[
                                SimpleNamespace(
                                    id="tool-1",
                                    function=SimpleNamespace(
                                        name="check_code_coverage",
                                        arguments=(
                                            '{"procedure_code":"99213",'
                                            '"diagnosis_codes":["I10"]}'
                                        ),
                                    ),
                                )
                            ],
                        )
                    )
                ]
            ),
            SimpleNamespace(
                choices=[
                    SimpleNamespace(
                        message=SimpleNamespace(
                            content="I have enough evidence.",
                            tool_calls=[],
                        )
                    )
                ]
            ),
            SimpleNamespace(
                choices=[
                    SimpleNamespace(
                        message=SimpleNamespace(
                            content=(
                                '{"reasoning":"verified",'
                                '"policy_evidence":["match"],'
                                '"supported_by_policy_text":true,'
                                '"adjusted_outcome":"meets_medical_policy",'
                                '"adjusted_confidence":0.88}'
                            ),
                            tool_calls=[],
                        )
                    )
                ]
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

    out = await executor.run_async(
        denied_line={"analysis": "x"},
        normalized_line={"cpt": "99213", "diagnosis": [{"code": "I10"}]},
        selected_policy={
            "name": "P",
            "id": "P1",
            "hcpcs_codes": ["99213"],
            "icd10_cm_codes": ["I10"],
        },
        policy_text="Policy text body",
        pre_screen={"coverage_outcome": "meets_medical_policy"},
        temperature=0.0,
    )
    assert out.adjusted_outcome == "meets_medical_policy"
    assert out.adjusted_confidence == 0.88


def test_coverage_helper_message_adapters():
    """Helper adapters should convert assistant and tool payloads correctly."""
    message = SimpleNamespace(
        content="assistant",
        tool_calls=[
            SimpleNamespace(
                id="call-1",
                type="function",
                function=SimpleNamespace(
                    name="finalize_coverage_verification",
                    arguments='{"reasoning":"ok"}',
                ),
            )
        ],
    )
    assistant_dict = openai_adapter_module.assistant_message_to_openai_dict(message)
    assert assistant_dict["tool_calls"][0]["function"]["name"] == (
        "finalize_coverage_verification"
    )

    extracted = openai_adapter_module.extract_tool_calls(message)
    assert extracted == [
        {
            "id": "call-1",
            "name": "finalize_coverage_verification",
            "arguments": {"reasoning": "ok"},
        }
    ]

    tool_dict = openai_adapter_module.to_openai_tool(
        SimpleNamespace(tool_spec={"name": "search_policy_text", "parameters": {}})
    )
    assert tool_dict["function"]["name"] == "search_policy_text"


def test_coverage_tool_message_helper_raises_without_results():
    """Tool message conversion should fail when no tool results are present."""
    with pytest.raises(RuntimeError, match="without results"):
        openai_adapter_module.tool_message_to_openai_dict(
            SimpleNamespace(tool_call_results=[])
        )


def test_coverage_analysis_sync_run_is_unsupported():
    """Sync execution should remain unsupported."""
    node = coverage_module.CoverageAnalysisEnhancedNode.__new__(
        coverage_module.CoverageAnalysisEnhancedNode
    )

    with pytest.raises(NotImplementedError, match="only supports async execution"):
        node.run(
            denial={},
            service_lines=[],
            policy_bot_enrichment=[],
        )


def test_coverage_helper_adapters_cover_small_branches():
    """Exercise helper branches for empty metadata and no-hit search output."""
    executor = coverage_module.CoverageVerificationExecutor.__new__(
        coverage_module.CoverageVerificationExecutor
    )
    runtime_tools = executor._build_runtime_tools(
        normalized_line={"cpt": "99213", "diagnosis": [{"code": "I10"}]},
        selected_policy={"hcpcs_codes": ["99213"], "icd10_cm_codes": []},
        policy_text="unrelated text only",
    )
    search_result = json.loads(runtime_tools[0].invoke(query="missing", top_k=1))
    assert search_result["results"] == []
    assert "Proceed to check_code_coverage" in search_result["message"]

    empty_choice_summary = transforms_module.build_denial_context({})
    assert "category=unknown" in empty_choice_summary


@pytest.mark.asyncio
async def test_run_async_happy_path_with_verification_adjustments(monkeypatch):
    """Main run_async should produce coverage_by_line and policy_catalog outputs."""

    class _FakeMCPTool:
        def __init__(self, name=None, *args, **kwargs):
            self.name = name

        async def ainvoke(self, **kwargs):
            if self.name == "query_policy_text":
                return {"text": "Full policy text"}
            return {
                "result": [
                    {
                        "id": "POL-1",
                        "name": "Policy 1",
                        "plan_policy_id": "PP-1",
                        "date_effective": "2024-01-01",
                        "date_expiration": "2025-01-01",
                        "hcpcs_codes": ["99213"],
                        "icd10_cm_codes": ["I10"],
                    }
                ]
            }

    monkeypatch.setattr(coverage_module.settings, "MCP_SERVER_URL", "http://mcp.local")
    monkeypatch.setattr(coverage_module, "MCPTool", _FakeMCPTool)

    node = coverage_module.CoverageAnalysisEnhancedNode()
    monkeypatch.setattr(
        coverage_module,
        "select_policy",
        AsyncMock(
            return_value=(
                {
                    "id": "POL-1",
                    "name": "Policy 1",
                    "plan_policy_id": "PP-1",
                    "date_effective": "2024-01-01",
                    "date_expiration": "2025-01-01",
                    "hcpcs_codes": ["99213"],
                    "icd10_cm_codes": ["I10"],
                },
                "best policy",
            )
        ),
    )
    node._verification_executor = SimpleNamespace(
        run_async=AsyncMock(
            return_value=verification_module.CoverageVerificationOutput(
                reasoning="Adjusted by text",
                policy_evidence=["quoted passage"],
                supported_by_policy_text=True,
                adjusted_outcome="meets_medical_policy",
                adjusted_confidence=0.95,
            )
        )
    )

    out = await node.run_async(
        denial={
            "claim_id": "C1",
            "denied_service_lines": [
                {
                    "reference_id": "R1",
                    "denial_category": "medical_necessity",
                    "carc_codes": ["50"],
                    "analysis": "details",
                }
            ],
        },
        service_lines=[
            {
                "submission": {
                    "referenceId": "R1",
                    "procedureCode": "99213",
                    "diagnosisCodes": [{"code": "I10"}],
                }
            }
        ],
        policy_bot_enrichment=[
            {
                "line_reference_id": "R1",
                "cpt": "99213mds",
                "payer": {"id": "PAY-1", "name": "Aetna"},
                "plan": {"id": "PLAN-1", "name": "Aetna"},
                "relevant_policies": [
                    {
                        "id": "POL-1",
                        "title": "Policy 1",
                        "score": 70,
                        "type": "PAYMENT_POLICY",
                        "date_active": "2024-01-01",
                        "description": "",
                    }
                ],
            }
        ],
        service_date="2024-02-01",
    )

    line = out["coverage_by_line"]["R1"]
    assert line.coverage_outcome == "meets_medical_policy"
    assert line.policy_evidence == ["quoted passage"]
    assert line.confidence == 0.95
    assert out["policy_catalog"].plan_id == "PLAN-1"
    assert out["policy_catalog"].entries[0].policy_id == "POL-1"


@pytest.mark.asyncio
async def test_run_async_preserves_resolved_shortlist_in_policy_catalog(monkeypatch):
    """Catalog should keep all resolved upstream shortlist candidates, not just chosen."""  # noqa: E501

    class _FakeMCPTool:
        def __init__(self, name=None, *args, **kwargs):
            self.name = name

        async def ainvoke(self, **kwargs):
            if self.name == "query_policy_text":
                return {"text": "Full policy text"}
            return {
                "result": [
                    {
                        "id": "POL-1",
                        "name": "Policy 1",
                        "plan_policy_id": "PP-1",
                        "date_effective": "2024-01-01",
                        "date_expiration": "2025-01-01",
                        "hcpcs_codes": ["99213"],
                        "icd10_cm_codes": ["I10"],
                    },
                    {
                        "id": "POL-2",
                        "name": "Policy 2",
                        "plan_policy_id": "PP-2",
                        "date_effective": "2024-01-01",
                        "date_expiration": "2025-01-01",
                        "hcpcs_codes": ["99213"],
                        "icd10_cm_codes": ["E11.9"],
                    },
                ]
            }

    monkeypatch.setattr(coverage_module.settings, "MCP_SERVER_URL", "http://mcp.local")
    monkeypatch.setattr(coverage_module, "MCPTool", _FakeMCPTool)

    node = coverage_module.CoverageAnalysisEnhancedNode()
    monkeypatch.setattr(
        coverage_module,
        "select_policy",
        AsyncMock(
            return_value=(
                {
                    "id": "POL-1",
                    "name": "Policy 1",
                    "plan_policy_id": "PP-1",
                    "date_effective": "2024-01-01",
                    "date_expiration": "2025-01-01",
                    "hcpcs_codes": ["99213"],
                    "icd10_cm_codes": ["I10"],
                },
                "best policy",
            )
        ),
    )
    node._verification_executor = SimpleNamespace(
        run_async=AsyncMock(
            return_value=verification_module.CoverageVerificationOutput(
                reasoning="Adjusted by text",
                policy_evidence=["quoted passage"],
                supported_by_policy_text=True,
                adjusted_outcome="meets_medical_policy",
                adjusted_confidence=0.95,
            )
        )
    )

    out = await node.run_async(
        denial={
            "claim_id": "C1",
            "denied_service_lines": [
                {
                    "reference_id": "R1",
                    "denial_category": "medical_necessity",
                    "carc_codes": ["50"],
                    "analysis": "details",
                }
            ],
        },
        service_lines=[
            {
                "submission": {
                    "referenceId": "R1",
                    "procedureCode": "99213",
                    "diagnosisCodes": [{"code": "I10"}],
                }
            }
        ],
        policy_bot_enrichment=[
            {
                "line_reference_id": "R1",
                "cpt": "99213mds",
                "payer": {"id": "PAY-1", "name": "Aetna"},
                "plan": {"id": "PLAN-1", "name": "Aetna"},
                "relevant_policies": [
                    {"id": "POL-1", "title": "Policy 1", "score": 70},
                    {"id": "POL-2", "title": "Policy 2", "score": 68},
                ],
            }
        ],
        service_date="2024-02-01",
    )

    policy_ids = sorted(entry.policy_id for entry in out["policy_catalog"].entries)
    assert policy_ids == ["POL-1", "POL-2"]
    assert {
        entry.policy_id: entry.plan_policy_id for entry in out["policy_catalog"].entries
    } == {
        "POL-1": "PP-1",
        "POL-2": "PP-2",
    }


@pytest.mark.asyncio
async def test_run_async_keeps_plan_policy_id_none_when_detail_unresolved(monkeypatch):
    """Unresolved shortlist entries should not synthesize a fake plan_policy_id."""

    class _FakeMCPTool:
        def __init__(self, name=None, *args, **kwargs):
            self.name = name

        async def ainvoke(self, **kwargs):
            if self.name == "query_policy_text":
                return {"text": "Full policy text"}
            return {"result": []}

    monkeypatch.setattr(coverage_module.settings, "MCP_SERVER_URL", "http://mcp.local")
    monkeypatch.setattr(coverage_module, "MCPTool", _FakeMCPTool)

    node = coverage_module.CoverageAnalysisEnhancedNode()
    monkeypatch.setattr(
        coverage_module,
        "select_policy",
        AsyncMock(
            return_value=(
                {
                    "id": "POL-1",
                    "name": "Policy 1",
                    "type": "PAYMENT_POLICY",
                },
                "best policy",
            )
        ),
    )
    node._verification_executor = SimpleNamespace(run_async=AsyncMock())

    out = await node.run_async(
        denial={
            "claim_id": "C1",
            "denied_service_lines": [
                {
                    "reference_id": "R1",
                    "denial_category": "medical_necessity",
                    "carc_codes": ["50"],
                    "analysis": "details",
                }
            ],
        },
        service_lines=[
            {
                "submission": {
                    "referenceId": "R1",
                    "procedureCode": "99213",
                    "diagnosisCodes": [{"code": "I10"}],
                }
            }
        ],
        policy_bot_enrichment=[
            {
                "line_reference_id": "R1",
                "cpt": "99213mds",
                "payer": {"id": "PAY-1", "name": "Aetna"},
                "plan": {"id": "PLAN-1", "name": "Aetna"},
                "relevant_policies": [
                    {"id": "POL-1", "title": "Policy 1", "score": 70}
                ],
            }
        ],
        service_date="2024-02-01",
    )

    assert out["policy_catalog"].entries[0].policy_id == "POL-1"
    assert out["policy_catalog"].entries[0].plan_policy_id is None


@pytest.mark.asyncio
async def test_run_async_handles_missing_service_line(monkeypatch):
    """Denied lines with no source service line should return uncertain outcome."""

    class _FakeMCPTool:
        def __init__(self, *args, **kwargs):
            pass

    monkeypatch.setattr(coverage_module.settings, "MCP_SERVER_URL", "http://mcp.local")
    monkeypatch.setattr(coverage_module, "MCPTool", _FakeMCPTool)

    node = coverage_module.CoverageAnalysisEnhancedNode()
    out = await node.run_async(
        denial={
            "claim_id": "C1",
            "denied_service_lines": [{"reference_id": "MISSING"}],
        },
        service_lines=[],
        policy_bot_enrichment=[],
    )
    line = out["coverage_by_line"]["MISSING"]
    assert line.coverage_outcome == "uncertain"
    assert "No matching service line found" in line.coverage_reason


@pytest.mark.asyncio
async def test_run_async_returns_uncertain_when_upstream_has_no_candidate_policies(
    monkeypatch,
):
    """Enrichment entries with empty relevant_policies should not fail coverage."""

    class _FakeMCPTool:
        def __init__(self, *args, **kwargs):
            pass

    monkeypatch.setattr(coverage_module.settings, "MCP_SERVER_URL", "http://mcp.local")
    monkeypatch.setattr(coverage_module, "MCPTool", _FakeMCPTool)

    node = coverage_module.CoverageAnalysisEnhancedNode()
    out = await node.run_async(
        denial={
            "claim_id": "C1",
            "denied_service_lines": [{"reference_id": "R1"}],
        },
        service_lines=[
            {
                "submission": {
                    "referenceId": "R1",
                    "procedureCode": "99213",
                    "diagnosisCodes": [{"code": "I10"}],
                }
            }
        ],
        policy_bot_enrichment=[
            {
                "line_reference_id": "R1",
                "payer": {"id": "PAY-1", "name": "Aetna"},
                "plan": {"id": "PLAN-1", "name": "Aetna"},
                "relevant_policies": [],
            }
        ],
    )
    line = out["coverage_by_line"]["R1"]
    assert line.coverage_outcome == "uncertain"
    assert "No candidate policies were available" in line.coverage_reason


@pytest.mark.asyncio
async def test_run_async_returns_uncertain_when_upstream_enrichment_missing(
    monkeypatch,
):
    """Missing upstream enrichment should not fail enhanced coverage."""

    class _FakeMCPTool:
        def __init__(self, *args, **kwargs):
            pass

    monkeypatch.setattr(coverage_module.settings, "MCP_SERVER_URL", "http://mcp.local")
    monkeypatch.setattr(coverage_module, "MCPTool", _FakeMCPTool)

    node = coverage_module.CoverageAnalysisEnhancedNode()
    out = await node.run_async(
        denial={
            "claim_id": "C1",
            "denied_service_lines": [{"reference_id": "R1", "analysis": "details"}],
        },
        service_lines=[
            {
                "submission": {
                    "referenceId": "R1",
                    "procedureCode": "99213",
                    "diagnosisCodes": [{"code": "I10"}],
                }
            }
        ],
        policy_bot_enrichment=[],
        service_date="2024-02-01",
    )
    line = out["coverage_by_line"]["R1"]
    assert line.coverage_outcome == "uncertain"
    assert "No upstream policy enrichment" in line.coverage_reason


@pytest.mark.asyncio
async def test_run_async_returns_uncertain_when_selected_policy_detail_missing(
    monkeypatch,
):
    """Selected upstream policy without resolved structured detail should stay uncertain."""  # noqa: E501

    class _FakeMCPTool:
        def __init__(self, name=None, *args, **kwargs):
            self.name = name

        async def ainvoke(self, **kwargs):
            if self.name == "query_policy_text":
                return {"text": "Full policy text"}
            return {"result": []}

    monkeypatch.setattr(coverage_module.settings, "MCP_SERVER_URL", "http://mcp.local")
    monkeypatch.setattr(coverage_module, "MCPTool", _FakeMCPTool)

    node = coverage_module.CoverageAnalysisEnhancedNode()
    node._verification_executor = SimpleNamespace(run_async=AsyncMock())
    out = await node.run_async(
        denial={
            "claim_id": "C1",
            "denied_service_lines": [
                {
                    "reference_id": "R1",
                    "denial_category": "medical_necessity",
                    "carc_codes": ["50"],
                    "analysis": "details",
                }
            ],
        },
        service_lines=[
            {
                "submission": {
                    "referenceId": "R1",
                    "procedureCode": "99213",
                    "diagnosisCodes": [{"code": "I10"}],
                }
            }
        ],
        policy_bot_enrichment=[
            {
                "line_reference_id": "R1",
                "cpt": "99213mds",
                "payer": {"id": "PAY-1", "name": "Aetna"},
                "plan": {"id": "PLAN-1", "name": "Aetna"},
                "relevant_policies": [
                    {"id": "POL-1", "title": "Policy 1", "score": 70}
                ],
            }
        ],
        service_date="2024-02-01",
    )
    line = out["coverage_by_line"]["R1"]
    assert line.selected_policy_id == "POL-1"
    assert line.coverage_outcome == "uncertain"
    assert "structured code lists were unavailable" in line.coverage_reason
    node._verification_executor.run_async.assert_not_awaited()
