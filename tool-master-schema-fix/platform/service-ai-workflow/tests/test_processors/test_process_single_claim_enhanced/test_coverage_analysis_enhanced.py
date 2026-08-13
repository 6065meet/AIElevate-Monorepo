"""Tests for enhanced coverage helper logic and verification flow."""

import importlib
import json
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

coverage_module = importlib.import_module(
    "app.pipelines.process_single_claim_enhanced.coverage.node"
)
medicare_analysis_module = importlib.import_module(
    "app.pipelines.process_single_claim_enhanced.coverage.medicare_analysis"
)
medicare_collection_module = importlib.import_module(
    "app.pipelines.process_single_claim_enhanced.coverage.medicare_collection"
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


def test_coverage_verification_contract_limits_final_output_size():
    """Verification finalization should stay compact and schema-bounded."""
    executor = coverage_module.CoverageVerificationExecutor()
    schema = verification_module.CoverageVerificationOutput.model_json_schema()
    properties = schema["properties"]

    assert executor.max_tokens == 1200
    assert properties["reasoning"]["minLength"] == 1
    assert properties["reasoning"]["maxLength"] == 700
    assert properties["policy_evidence"]["maxItems"] == 5
    assert properties["policy_evidence"]["items"]["minLength"] == 1
    assert properties["policy_evidence"]["items"]["maxLength"] == 280
    assert "max 700 characters" in executor.prompts.user_template
    assert "each max 280 characters" in executor.prompts.user_template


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


def test_medicare_collection_service_date_filters():
    """CMS helpers should respect effective and retirement dates."""
    assert medicare_collection_module.is_service_date_applicable(
        {"effective_date": "01/01/2024", "retirement_date": "12/31/2024"},
        "2024-06-01",
        start_fields=("effective_date",),
        end_fields=("retirement_date",),
    )
    assert not medicare_collection_module.is_service_date_applicable(
        {"effective_date": "01/01/2025"},
        "2024-06-01",
        start_fields=("effective_date",),
        end_fields=("retirement_date",),
    )
    assert not medicare_collection_module.is_service_date_applicable(
        {"retirement_date": "05/31/2024"},
        "2024-06-01",
        start_fields=("effective_date",),
        end_fields=("retirement_date",),
    )


@pytest.mark.parametrize(
    "category",
    [
        "medical_necessity",
        "clinical/medical-necessity",
        "Medical Necessity/Coverage",
        "Coverage/Medical Necessity",
    ],
)
def test_medicare_collection_recognizes_policy_denial_category_aliases(category):
    """CMS policy gate should accept real enhanced denial category wording."""
    assert medicare_collection_module.is_policy_denial(
        {"reference_id": "R1", "denial_category": category}
    )


@pytest.mark.parametrize(
    "category",
    ["Coding/Documentation", "Bundling/Incidental", "Coding/Billing Error"],
)
def test_medicare_collection_keeps_non_policy_denials_out_of_cms(category):
    """Coding and bundling denials should still skip CMS policy collection."""
    assert not medicare_collection_module.is_policy_denial(
        {"reference_id": "R1", "denial_category": category}
    )


def test_medicare_collection_recognizes_medicare_claim_type():
    """X12 Medicare claim filing indicators should qualify Medicare context."""
    assert medicare_collection_module.is_medicare_context(
        payer_name="BSW SeniorCare Adv HMO-POS",
        payer_claim_type="MB",
    )


class _FakeCMSCorpusReader:
    def __init__(self, *, fail_lookup=False, noncovered=False, multiple=False):
        self.fail_lookup = fail_lookup
        self.noncovered = noncovered
        self.multiple = multiple
        self.calls = []

    async def search_article_code_rows(
        self,
        *,
        state_abbrev,
        procedure_code,
        service_date,
    ):
        self.calls.append(
            (
                "search_article_code_rows",
                {
                    "state_abbrev": state_abbrev,
                    "procedure_code": procedure_code,
                    "service_date": service_date,
                },
            )
        )
        if self.fail_lookup:
            raise RuntimeError("corpus lookup down")
        if state_abbrev != "TX" or procedure_code != "93284":
            return []

        rows = [
            {
                "article_id": "56602",
                "article_version": "39",
                "display_id": "A56602",
                "title": "Billing and Coding Article",
                "status": "A",
                "effective_start": "2024-01-01",
                "effective_end": None,
                "covered_icd10_codes": [] if self.noncovered else ["Z45.02"],
                "noncovered_icd10_codes": ["Z45.02"] if self.noncovered else [],
                "related_local_documents": [
                    {"r_lcd_id": "34833", "r_lcd_version": "94"}
                ],
                "related_ncd_documents": [
                    {"r_ncd_id": "160.18", "r_ncd_version": "1"}
                ],
            }
        ]
        if self.multiple:
            rows.extend(
                [
                    {
                        "article_id": "56603",
                        "article_version": "40",
                        "display_id": "A56603",
                        "title": "Second Billing Article",
                        "status": "A",
                        "effective_start": "2024-01-01",
                        "effective_end": None,
                        "covered_icd10_codes": ["Z45.02"],
                        "noncovered_icd10_codes": [],
                        "related_local_documents": [
                            {"r_lcd_id": "34834", "r_lcd_version": "95"}
                        ],
                        "related_ncd_documents": [
                            {"r_ncd_id": "330.1", "r_ncd_version": "1"}
                        ],
                    },
                    {
                        "article_id": "99999",
                        "article_version": "1",
                        "display_id": "A99999",
                        "title": "Future Article",
                        "status": "A",
                        "effective_start": "2025-01-01",
                        "effective_end": None,
                        "covered_icd10_codes": ["Z45.02"],
                        "noncovered_icd10_codes": [],
                        "related_local_documents": [
                            {"r_lcd_id": "39999", "r_lcd_version": "1"}
                        ],
                        "related_ncd_documents": [],
                    },
                ]
            )
        return rows

    async def search_documents(self, *, document_keys, service_date):
        self.calls.append(
            (
                "search_documents",
                {
                    "document_keys": list(document_keys),
                    "service_date": service_date,
                },
            )
        )
        docs = {
            ("article", "56602", "39"): {
                "document_type": "article",
                "document_id": "56602",
                "document_version": "39",
                "title": "Billing and Coding Article",
                "text": "Article text",
            },
            ("article", "56603", "40"): {
                "document_type": "article",
                "document_id": "56603",
                "document_version": "40",
                "title": "Second Billing Article",
                "text": "Second article text",
            },
            ("lcd", "34833", "94"): {
                "document_type": "lcd",
                "document_id": "34833",
                "document_version": "94",
                "title": "Cardiac LCD",
                "text": "LCD text",
                "_cms_related_ncd_documents": [
                    {"r_ncd_id": "160.18", "r_ncd_version": "1"},
                    {"r_ncd_id": "220.2", "r_ncd_version": "2"},
                ],
            },
            ("lcd", "34834", "95"): {
                "document_type": "lcd",
                "document_id": "34834",
                "document_version": "95",
                "title": "Second Cardiac LCD",
                "text": "Second LCD text",
                "_cms_related_ncd_documents": [
                    {"r_ncd_id": "330.1", "r_ncd_version": "1"}
                ],
            },
            ("ncd", "160.18", "1"): {
                "document_type": "ncd",
                "document_id": "160.18",
                "document_version": "1",
                "title": "NCD 160.18",
                "text": "NCD text",
            },
            ("ncd", "220.2", "2"): {
                "document_type": "ncd",
                "document_id": "220.2",
                "document_version": "2",
                "title": "NCD 220.2",
                "text": "Second NCD text",
            },
            ("ncd", "330.1", "1"): {
                "document_type": "ncd",
                "document_id": "330.1",
                "document_version": "1",
                "title": "NCD 330.1",
                "text": "Third NCD text",
            },
        }
        return {
            (str(kind), str(document_id), str(version or "")): docs[
                (str(kind), str(document_id), str(version or ""))
            ]
            for kind, document_id, version in document_keys
            if (str(kind), str(document_id), str(version or "")) in docs
        }


@pytest.mark.asyncio
async def test_medicare_collection_matches_covered_dx_and_documents():
    """Collection should keep matching article, LCD, and NCD documents."""
    node = medicare_collection_module.MedicareCoverageCollectionNode(
        corpus_reader=_FakeCMSCorpusReader()
    )

    out = await node.run_async(
        denial={
            "denied_service_lines": [
                {"reference_id": "R1", "denial_category": "medical_necessity"}
            ]
        },
        service_lines=[
            {
                "submission": {
                    "referenceId": "R1",
                    "serviceDate": "2024-02-01",
                    "procedureCode": "93284",
                    "diagnosisCodes": [{"code": "Z45.02"}],
                }
            }
        ],
        coverage_state="TX",
        service_date="2024-02-01",
        payer_name="Medicare - CMS",
    )

    line = out["medicare_coverage_by_line"]["R1"]
    assert line["collection_errors"] == []
    assert line["article_candidates"][0]["diagnosis_match"] == {"Z45.02": "covered"}
    assert line["lcd_detail"]["document_id"] == "34833"
    assert len(line["article_documents"]) == 1
    assert len(line["lcd_documents"]) == 1
    assert sorted(doc["document_id"] for doc in line["related_ncd_documents"]) == [
        "160.18",
        "220.2",
    ]
    assert line["ncd_documents"] == line["related_ncd_documents"]


@pytest.mark.asyncio
async def test_medicare_collection_reuses_cms_calls_within_claim():
    """Repeated eligible lines should reuse corpus lookups within the claim."""
    fake_reader = _FakeCMSCorpusReader()
    node = medicare_collection_module.MedicareCoverageCollectionNode(
        corpus_reader=fake_reader
    )

    out = await node.run_async(
        denial={
            "denied_service_lines": [
                {"reference_id": "R1", "denial_category": "medical_necessity"},
                {"reference_id": "R2", "denial_category": "medical_necessity"},
            ]
        },
        service_lines=[
            {
                "submission": {
                    "referenceId": "R1",
                    "serviceDate": "2024-02-01",
                    "procedureCode": "93284",
                    "diagnosisCodes": [{"code": "Z45.02"}],
                }
            },
            {
                "submission": {
                    "referenceId": "R2",
                    "serviceDate": "2024-02-01",
                    "procedureCode": "93284",
                    "diagnosisCodes": [{"code": "Z45.02"}],
                }
            },
        ],
        coverage_state="TX",
        service_date="2024-02-01",
        payer_name="Medicare - CMS",
    )

    assert set(out["medicare_coverage_by_line"]) == {"R1", "R2"}
    call_names = [call[0] for call in fake_reader.calls]
    assert call_names.count("search_article_code_rows") == 1
    assert call_names.count("search_documents") == 2


@pytest.mark.asyncio
async def test_medicare_collection_evaluates_all_service_date_applicable_matches():
    """Collection should evaluate all matching CMS article and LCD paths."""
    fake_reader = _FakeCMSCorpusReader(multiple=True)
    node = medicare_collection_module.MedicareCoverageCollectionNode(
        corpus_reader=fake_reader
    )

    out = await node.run_async(
        denial={
            "denied_service_lines": [
                {"reference_id": "R1", "denial_category": "medical_necessity"}
            ]
        },
        service_lines=[
            {
                "submission": {
                    "referenceId": "R1",
                    "serviceDate": "2024-02-01",
                    "procedureCode": "93284",
                    "diagnosisCodes": [{"code": "Z45.02"}],
                }
            }
        ],
        coverage_state="TX",
        service_date="2024-02-01",
        payer_name="Medicare - CMS",
    )

    line = out["medicare_coverage_by_line"]["R1"]
    assert [doc["document_id"] for doc in line["article_documents"]] == [
        "56602",
        "56603",
    ]
    assert sorted(doc["document_id"] for doc in line["lcd_documents"]) == [
        "34833",
        "34834",
    ]
    assert sorted(doc["document_id"] for doc in line["ncd_documents"]) == [
        "160.18",
        "220.2",
        "330.1",
    ]
    assert not any(
        ("article", "99999", "1") in call[1].get("document_keys", [])
        for call in fake_reader.calls
    )


@pytest.mark.asyncio
async def test_medicare_collection_matches_noncovered_dx():
    """Noncovered ICD rows should also retain the matching CMS article path."""
    node = medicare_collection_module.MedicareCoverageCollectionNode(
        corpus_reader=_FakeCMSCorpusReader(noncovered=True)
    )

    out = await node.run_async(
        denial={
            "denied_service_lines": [
                {"reference_id": "R1", "denial_category": "medical_necessity"}
            ]
        },
        service_lines=[
            {
                "submission": {
                    "referenceId": "R1",
                    "serviceDate": "2024-02-01",
                    "procedureCode": "93284",
                    "diagnosisCodes": [{"code": "Z45.02"}],
                }
            }
        ],
        coverage_state="TX",
        service_date="2024-02-01",
        payer_name="Medicare - CMS",
    )

    line = out["medicare_coverage_by_line"]["R1"]
    assert line["article_candidates"][0]["diagnosis_match"] == {
        "Z45.02": "noncovered"
    }


@pytest.mark.asyncio
async def test_medicare_collection_records_line_errors_without_failing_claim():
    """Corpus lookup failures should be returned as line-level collection errors."""
    node = medicare_collection_module.MedicareCoverageCollectionNode(
        corpus_reader=_FakeCMSCorpusReader(fail_lookup=True)
    )

    out = await node.run_async(
        denial={
            "denied_service_lines": [
                {"reference_id": "R1", "denial_category": "medical_necessity"}
            ]
        },
        service_lines=[
            {
                "submission": {
                    "referenceId": "R1",
                    "serviceDate": "2024-02-01",
                    "procedureCode": "93284",
                    "diagnosisCodes": [{"code": "Z45.02"}],
                }
            }
        ],
        coverage_state="TX",
        service_date="2024-02-01",
        payer_name="Medicare - CMS",
    )

    line = out["medicare_coverage_by_line"]["R1"]
    assert line["article_documents"] == []
    assert line["collection_errors"][0]["source"] == "cms_coverage_es"


@pytest.mark.asyncio
async def test_medicare_collection_skips_non_medicare_context():
    """Commercial claims should not call CMS corpus lookup."""
    fake_reader = _FakeCMSCorpusReader()
    node = medicare_collection_module.MedicareCoverageCollectionNode(
        corpus_reader=fake_reader
    )

    out = await node.run_async(
        denial={
            "denied_service_lines": [
                {
                    "reference_id": "R1",
                    "denial_category": "clinical/medical-necessity",
                }
            ]
        },
        service_lines=[
            {
                "submission": {
                    "referenceId": "R1",
                    "serviceDate": "2024-02-01",
                    "procedureCode": "93284",
                    "diagnosisCodes": [{"code": "Z45.02"}],
                }
            }
        ],
        coverage_state="TX",
        service_date="2024-02-01",
        payer_name="Aetna",
    )

    line = out["medicare_coverage_by_line"]["R1"]
    assert line["skipped"] is True
    assert line["skip_reason"] == "Claim context is not Medicare."
    assert fake_reader.calls == []


@pytest.mark.asyncio
async def test_medicare_collection_skips_cms_calls_without_diagnosis_codes():
    """CMS article matching requires submitted diagnosis codes."""
    fake_reader = _FakeCMSCorpusReader()
    node = medicare_collection_module.MedicareCoverageCollectionNode(
        corpus_reader=fake_reader
    )

    out = await node.run_async(
        denial={
            "denied_service_lines": [
                {
                    "reference_id": "R1",
                    "denial_category": "clinical/medical-necessity",
                }
            ]
        },
        service_lines=[
            {
                "submission": {
                    "referenceId": "R1",
                    "serviceDate": "2024-02-01",
                    "procedureCode": "93284",
                    "diagnosisCodes": [],
                }
            }
        ],
        coverage_state="TX",
        service_date="2024-02-01",
        payer_name="Medicare - CMS",
    )

    line = out["medicare_coverage_by_line"]["R1"]
    assert line["article_candidates"] == []
    assert fake_reader.calls == []


@pytest.mark.asyncio
async def test_medicare_analysis_routes_non_policy_denials_without_llm():
    """Non-policy denials should route away before CMS document analysis."""
    node = medicare_analysis_module.MedicarePolicyAnalysisNode(
        llm_generator=SimpleNamespace()
    )

    result = await node._analyze_line(
        denied_line={"reference_id": "R1", "denial_category": "coding"},
        coverage_data={"ncd_documents": [{"document_id": "1"}]},
        temperature=0.0,
    )

    assert result.final_decision == "route_to_other_agents"
    assert result.route == "other_agents"


@pytest.mark.asyncio
async def test_medicare_analysis_decisive_ncd_skips_lcd_article(monkeypatch):
    """A decisive NCD result should route deterministically without LCD analysis."""
    node = medicare_analysis_module.MedicarePolicyAnalysisNode(
        llm_generator=SimpleNamespace()
    )
    ncd_result = medicare_analysis_module.NCDAnalysisResult(
        matched="yes",
        document_id="160.18",
        document_title="Implantable Defibrillators",
        coverage_effect="non_covered",
        decisive=True,
        need_lcd_article=False,
        need_payer_policy=False,
        missing_facts=[],
        evidence=["NCD excludes the service."],
        rationale="NCD is decisive.",
    )
    monkeypatch.setattr(node, "_analyze_ncds", AsyncMock(return_value=ncd_result))
    monkeypatch.setattr(node, "_analyze_lcd_articles", AsyncMock())

    result = await node._analyze_line(
        denied_line={
            "reference_id": "R1",
            "denial_category": "clinical/medical-necessity",
        },
        coverage_data={
            "service_line": {"procedureCode": "93284"},
            "ncd_documents": [{"document_id": "160.18"}],
            "lcd_documents": [{"lcd_id": "34833"}],
            "article_documents": [{"article_id": "56602"}],
        },
        temperature=0.0,
    )

    assert result.final_decision == "medicare_rule_supports_denial"
    assert result.route == "ncd"
    assert result.rationale == "NCD is decisive."
    node._analyze_lcd_articles.assert_not_awaited()


@pytest.mark.asyncio
async def test_medicare_analysis_no_docs_falls_through_without_llm(monkeypatch):
    """No collected CMS docs should route to payer without LLM calls."""
    node = medicare_analysis_module.MedicarePolicyAnalysisNode(
        llm_generator=SimpleNamespace()
    )
    monkeypatch.setattr(node, "_analyze_ncds", AsyncMock())
    monkeypatch.setattr(node, "_analyze_lcd_articles", AsyncMock())

    result = await node._analyze_line(
        denied_line={
            "reference_id": "R1",
            "denial_category": "clinical/medical-necessity",
        },
        coverage_data={"service_line": {"procedureCode": "93284"}},
        temperature=0.0,
    )

    assert result.final_decision == "need_payer_policy"
    assert result.route == "payer_policy"
    node._analyze_ncds.assert_not_awaited()
    node._analyze_lcd_articles.assert_not_awaited()
    assert result.ncd_result is not None
    assert result.ncd_result.coverage_effect == "not_addressed"


@pytest.mark.asyncio
async def test_medicare_analysis_skipped_collection_routes_without_llm(monkeypatch):
    """Skipped CMS collection should not invoke Medicare policy LLM analysis."""
    node = medicare_analysis_module.MedicarePolicyAnalysisNode(
        llm_generator=SimpleNamespace()
    )
    monkeypatch.setattr(node, "_analyze_ncds", AsyncMock())
    monkeypatch.setattr(node, "_analyze_lcd_articles", AsyncMock())

    result = await node._analyze_line(
        denied_line={
            "reference_id": "R1",
            "denial_category": "clinical/medical-necessity",
        },
        coverage_data={
            "skipped": True,
            "skip_reason": "Claim context is not Medicare.",
        },
        temperature=0.0,
    )

    assert result.final_decision == "route_to_other_agents"
    assert result.route == "other_agents"
    node._analyze_ncds.assert_not_awaited()
    node._analyze_lcd_articles.assert_not_awaited()


@pytest.mark.asyncio
async def test_medicare_analysis_ambiguous_ncd_triggers_lcd_article(monkeypatch):
    """Conditional NCD output should continue to LCD/article analysis."""
    node = medicare_analysis_module.MedicarePolicyAnalysisNode(
        llm_generator=SimpleNamespace()
    )
    ncd_result = medicare_analysis_module.NCDAnalysisResult(
        matched="ambiguous",
        document_id="160.18",
        document_title="Implantable Defibrillators",
        coverage_effect="conditional",
        decisive=False,
        need_lcd_article=True,
        need_payer_policy=True,
        missing_facts=["implementation detail"],
        evidence=["NCD delegates details."],
        rationale="NCD is conditional.",
    )
    lcd_result = medicare_analysis_module.LCDArticleAnalysisResult(
        matched="yes",
        document_id="L34833",
        document_title="Cardiac LCD",
        coverage_effect="covered",
        decisive=True,
        need_payer_policy=False,
        missing_facts=[],
        evidence=["LCD supports the diagnosis."],
        rationale="LCD is decisive.",
    )
    monkeypatch.setattr(node, "_analyze_ncds", AsyncMock(return_value=ncd_result))
    monkeypatch.setattr(
        node,
        "_analyze_lcd_articles",
        AsyncMock(return_value=lcd_result),
    )

    result = await node._analyze_line(
        denied_line={
            "reference_id": "R1",
            "denial_category": "clinical/medical-necessity",
        },
        coverage_data={
            "service_line": {"procedureCode": "93284"},
            "ncd_documents": [{"document_id": "160.18"}],
            "lcd_documents": [{"lcd_id": "34833"}],
        },
        temperature=0.0,
    )

    assert result.final_decision == "medicare_rule_supports_appeal"
    assert result.route == "lcd_article"
    assert result.rationale == "LCD is decisive."
    node._analyze_lcd_articles.assert_awaited_once()


@pytest.mark.asyncio
async def test_medicare_analysis_no_ncd_uses_lcd_article_without_ncd_llm(monkeypatch):
    """Local docs can be analyzed without an NCD LLM call when NCDs are absent."""
    node = medicare_analysis_module.MedicarePolicyAnalysisNode(
        llm_generator=SimpleNamespace()
    )
    lcd_result = medicare_analysis_module.LCDArticleAnalysisResult(
        matched="yes",
        document_id="L34833",
        document_title="Cardiac LCD",
        coverage_effect="non_covered",
        decisive=True,
        need_payer_policy=False,
        missing_facts=[],
        evidence=["LCD excludes the submitted diagnosis."],
        rationale="LCD is decisive.",
    )
    monkeypatch.setattr(node, "_analyze_ncds", AsyncMock())
    monkeypatch.setattr(
        node,
        "_analyze_lcd_articles",
        AsyncMock(return_value=lcd_result),
    )

    result = await node._analyze_line(
        denied_line={
            "reference_id": "R1",
            "denial_category": "clinical/medical-necessity",
        },
        coverage_data={
            "service_line": {"procedureCode": "93284"},
            "lcd_documents": [{"lcd_id": "34833"}],
        },
        temperature=0.0,
    )

    assert result.final_decision == "medicare_rule_supports_denial"
    assert result.route == "lcd_article"
    node._analyze_ncds.assert_not_awaited()
    node._analyze_lcd_articles.assert_awaited_once()


def test_medicare_analysis_compacts_cms_documents():
    """CMS prompt documents should be plain text, date-aware, and bounded."""
    compact = medicare_analysis_module.compact_cms_doc(
        {
            "document_display_id": "L34833",
            "title": "Cardiac LCD",
            "status": "A",
            "orig_det_eff_date": "2024-01-01",
            "date_retired": "2024-12-31",
            "text": "<p>Covered&nbsp;service<br/>with conditions</p>",
        },
        "LCD",
        max_chars=24,
    )
    fallback = medicare_analysis_module.compact_cms_doc(
        {
            "article_id": "56602",
            "title": "<b>Billing Article</b>",
            "description": "Diagnosis&nbsp;support",
            "non_string": ["ignored"],
        },
        "Article",
    )

    assert compact == {
        "kind": "LCD",
        "id": "L34833",
        "title": "Cardiac LCD",
        "status": "A",
        "effective_date": "2024-01-01",
        "end_date": "2024-12-31",
        "text": "Covered service with con",
    }
    assert fallback["id"] == "56602"
    assert "title: Billing Article" in fallback["text"]
    assert "description: Diagnosis support" in fallback["text"]
    assert medicare_analysis_module.clean_cms_text(None) == ""


@pytest.mark.asyncio
async def test_medicare_analysis_builds_structured_llm_payloads(monkeypatch):
    """NCD and LCD/article analysis should call the structured helper with prompts."""
    node = medicare_analysis_module.MedicarePolicyAnalysisNode(
        llm_generator=SimpleNamespace()
    )
    calls = []

    async def _fake_structured_chat(
        *,
        generator,
        messages,
        output_model,
        temperature,
        max_tokens,
    ):
        calls.append(
            {
                "generator": generator,
                "messages": messages,
                "output_model": output_model,
                "temperature": temperature,
                "max_tokens": max_tokens,
            }
        )
        if output_model is medicare_analysis_module.NCDAnalysisResult:
            return output_model(
                matched="yes",
                document_id="160.18",
                document_title="Implantable Defibrillators",
                coverage_effect="conditional",
                decisive=False,
                need_lcd_article=True,
                need_payer_policy=True,
                missing_facts=["local implementation"],
                evidence=["NCD delegates implementation."],
                rationale="Need local policy.",
            )
        return output_model(
            matched="yes",
            document_id="A56602",
            document_title="Billing Article",
            coverage_effect="covered",
            decisive=True,
            need_payer_policy=False,
            missing_facts=[],
            evidence=["Article supports the diagnosis."],
            rationale="Local policy is decisive.",
        )

    monkeypatch.setattr(
        medicare_analysis_module,
        "run_pydantic_chat_async",
        _fake_structured_chat,
    )

    ncd_result = await node._analyze_ncds(
        service_line={"procedureCode": "93284"},
        denied_line={"reference_id": "R1"},
        ncd_docs=[
            {
                "document_id": "160.18",
                "title": "Implantable Defibrillators",
                "text": "<p>NCD text</p>",
            }
        ],
        temperature=0.2,
    )
    lcd_result = await node._analyze_lcd_articles(
        service_line={"procedureCode": "93284"},
        denied_line={"reference_id": "R1"},
        lcd_docs=[{"document_display_id": "L34833", "text": "LCD text"}],
        article_docs=[{"document_display_id": "A56602", "text": "Article text"}],
        temperature=0.1,
    )

    assert ncd_result.need_lcd_article is True
    assert lcd_result.coverage_effect == "covered"
    assert calls[0]["output_model"] is medicare_analysis_module.NCDAnalysisResult
    assert calls[0]["temperature"] == 0.2
    assert calls[0]["max_tokens"] == node.max_tokens
    assert "NCD documents" in calls[0]["messages"][0].text
    assert '"ncd_documents"' in calls[0]["messages"][1].text
    assert calls[1]["output_model"] is medicare_analysis_module.LCDArticleAnalysisResult
    assert "LCD and Article documents" in calls[1]["messages"][0].text
    assert '"lcd_article_documents"' in calls[1]["messages"][1].text


@pytest.mark.asyncio
async def test_medicare_analysis_runs_over_model_dump_denial(monkeypatch):
    """run_async should accept model-like denial objects and serialize line results."""
    node = medicare_analysis_module.MedicarePolicyAnalysisNode(
        llm_generator=SimpleNamespace()
    )
    monkeypatch.setattr(
        node,
        "_analyze_line",
        AsyncMock(
            return_value=medicare_analysis_module.MedicarePolicyLineResult(
                final_decision="need_payer_policy",
                route="payer_policy",
                rationale="No decisive Medicare policy.",
                evidence=[],
                missing_facts=[],
            )
        ),
    )

    class _ModelLikeDenial:
        def model_dump(self):
            return {"denied_service_lines": [{"reference_id": "R1"}]}

    result = await node.run_async(
        denial=_ModelLikeDenial(),
        medicare_coverage_by_line={"R1": {"ncd_documents": []}},
    )

    assert result["medicare_policy_by_line"]["R1"]["final_decision"] == (
        "need_payer_policy"
    )
    node._analyze_line.assert_awaited_once()


def test_medicare_analysis_sync_run_is_not_supported():
    """The component intentionally exposes only async execution."""
    node = medicare_analysis_module.MedicarePolicyAnalysisNode(
        llm_generator=SimpleNamespace()
    )

    with pytest.raises(NotImplementedError):
        node.run(denial={}, medicare_coverage_by_line={})


@pytest.mark.asyncio
async def test_medicare_analysis_ncd_requires_missing_local_docs(monkeypatch):
    """If NCD says local review is needed but no local docs exist, use payer policy."""
    node = medicare_analysis_module.MedicarePolicyAnalysisNode(
        llm_generator=SimpleNamespace()
    )
    monkeypatch.setattr(
        node,
        "_analyze_ncds",
        AsyncMock(
            return_value=medicare_analysis_module.NCDAnalysisResult(
                matched="ambiguous",
                document_id="160.18",
                document_title="Implantable Defibrillators",
                coverage_effect="conditional",
                decisive=False,
                need_lcd_article=True,
                need_payer_policy=True,
                missing_facts=["local coverage details"],
                evidence=["NCD delegates details."],
                rationale="NCD needs local implementation.",
            )
        ),
    )
    monkeypatch.setattr(node, "_analyze_lcd_articles", AsyncMock())

    result = await node._analyze_line(
        denied_line={
            "reference_id": "R1",
            "denial_category": "clinical/medical-necessity",
        },
        coverage_data={
            "service_line": {"procedureCode": "93284"},
            "ncd_documents": [{"document_id": "160.18"}],
            "collection_errors": [{"endpoint": "cms"}],
        },
        temperature=0.0,
    )

    assert result.final_decision == "need_payer_policy"
    assert result.lcd_article_result is not None
    assert result.lcd_article_result.coverage_effect == "not_addressed"
    assert result.collection_errors == [{"endpoint": "cms"}]
    node._analyze_lcd_articles.assert_not_awaited()


def test_medicare_analysis_final_decision_needs_lcd_or_human_review():
    """Deterministic final routing should cover unresolved non-payer branches."""
    node = medicare_analysis_module.MedicarePolicyAnalysisNode(
        llm_generator=SimpleNamespace()
    )
    ncd_needs_lcd = medicare_analysis_module.NCDAnalysisResult(
        matched="ambiguous",
        document_id="160.18",
        document_title="Implantable Defibrillators",
        coverage_effect="conditional",
        decisive=False,
        need_lcd_article=True,
        need_payer_policy=False,
        missing_facts=["LCD implementation"],
        evidence=["NCD refers to local policy."],
        rationale="Need LCD/article review.",
    )
    need_lcd_result = node._make_final_decision(
        denied_line={"reference_id": "R1"},
        ncd_result=ncd_needs_lcd,
        lcd_article_result=None,
        collection_errors=[],
        document_counts={"ncd": 1, "lcd": 0, "article": 0},
    )

    ncd_ambiguous = ncd_needs_lcd.model_copy(
        update={"need_lcd_article": False, "evidence": [f"e{i}" for i in range(10)]}
    )
    lcd_ambiguous = medicare_analysis_module.LCDArticleAnalysisResult(
        matched="ambiguous",
        document_id="L34833",
        document_title="Cardiac LCD",
        coverage_effect="ambiguous",
        decisive=False,
        need_payer_policy=False,
        missing_facts=["frequency history"],
        evidence=["LCD requires frequency facts."],
        rationale="Missing facts remain.",
    )
    human_review_result = node._make_final_decision(
        denied_line={"reference_id": "R1"},
        ncd_result=ncd_ambiguous,
        lcd_article_result=lcd_ambiguous,
        collection_errors=[],
        document_counts={"ncd": 1, "lcd": 1, "article": 1},
    )

    assert need_lcd_result.final_decision == "need_lcd_article_analysis"
    assert need_lcd_result.route == "lcd_article"
    assert human_review_result.final_decision == "ambiguous_human_review"
    assert human_review_result.evidence == [f"e{i}" for i in range(8)]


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
async def test_run_async_prefers_decisive_medicare_result_and_keeps_payer_catalog(
    monkeypatch,
):
    """Decisive Medicare routing should win while payer policy context survives."""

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

    node = coverage_module.CoverageAnalysisEnhancedNode()
    node._verification_executor = SimpleNamespace(
        run_async=AsyncMock(
            return_value=verification_module.CoverageVerificationOutput(
                reasoning="Payer would support appeal",
                policy_evidence=["payer evidence"],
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
                "relevant_policies": [{"id": "POL-1", "title": "Policy 1"}],
            }
        ],
        medicare_policy_by_line={
            "R1": {
                "final_decision": "medicare_rule_supports_denial",
                "route": "ncd",
                "rationale": "NCD excludes this service.",
                "evidence": ["NCD exclusion"],
            }
        },
        service_date="2024-02-01",
    )

    line = out["coverage_by_line"]["R1"]
    assert line.coverage_outcome == "not_covered_by_medical_policy"
    assert line.coverage_authority == "medicare"
    assert line.policy_evidence == ["NCD exclusion"]
    assert line.medicare_policy_result["final_decision"] == (
        "medicare_rule_supports_denial"
    )
    assert line.payer_policy_result["coverage_outcome"] == "meets_medical_policy"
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
