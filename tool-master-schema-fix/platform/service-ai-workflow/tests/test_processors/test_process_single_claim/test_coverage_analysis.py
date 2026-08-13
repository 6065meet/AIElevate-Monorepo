"""Tests for coverage analysis components."""

import json
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

import app.pipelines.process_single_claim.processors.coverage_analysis as mod
from app.models.coverage import Coverage, PayerPolicyMapping


def test_get_policy_codes_returns_empty_when_none():
    """Return empty code lists when policies is empty."""
    assert mod._get_policy_codes([]) == {"hcpcs_codes": [], "icd10_cm_codes": []}


def test_get_policy_codes_returns_first_policy_codes():
    """Return code lists from the first policy only."""
    policies = [
        {"hcpcs_codes": ["99214"], "icd10_cm_codes": ["I10"]},
        {"hcpcs_codes": ["99999"], "icd10_cm_codes": ["Z00.0"]},
    ]
    assert mod._get_policy_codes(policies) == {
        "hcpcs_codes": ["99214"],
        "icd10_cm_codes": ["I10"],
    }


def test_normalize_cpt_code_returns_empty_for_none():
    """Treat null CPT values as missing instead of slicing None."""
    assert mod._normalize_cpt_code({"cpt": None}) == ""


def test_extract_diagnosis_codes_skips_missing_and_null_entries():
    """Extract only usable diagnosis codes from heterogeneous payloads."""

    class _Diagnosis:
        def __init__(self, code):
            self.code = code

    diagnosis_codes = mod._extract_diagnosis_codes(
        {
            "diagnosis": [
                {"code": "I10"},
                {"code": None},
                None,
                _Diagnosis("E11.9"),
                _Diagnosis(None),
            ]
        }
    )

    assert diagnosis_codes == ["I10", "E11.9"]


def test_parse_mcp_result_normalizes_structured_content_result():
    """Normalize MCP envelope with structuredContent.result to top-level result."""
    raw = {
        "meta": None,
        "content": [],
        "structuredContent": {
            "result": [{"id": "ea4f4220-7f3c-4a22-ba18-73bbeda5515c"}]
        },
        "isError": False,
    }
    assert mod._parse_mcp_result(raw) == {
        "result": [{"id": "ea4f4220-7f3c-4a22-ba18-73bbeda5515c"}]
    }


def test_parse_mcp_result_normalizes_content_text_json_list():
    """Normalize MCP envelope where content[].text contains JSON list."""
    raw = {
        "content": [
            {
                "type": "text",
                "text": json.dumps([{"id": "ea4f4220-7f3c-4a22-ba18-73bbeda5515c"}]),
            }
        ]
    }
    assert mod._parse_mcp_result(raw) == {
        "result": [{"id": "ea4f4220-7f3c-4a22-ba18-73bbeda5515c"}]
    }


def test_payer_policy_mapper_run_raises_not_implemented(llm_mock):
    """Raise NotImplementedError for sync run."""
    node = mod.PayerPolicyMapperNode(llm_generator=llm_mock)
    with pytest.raises(NotImplementedError):
        node.run(payer_name="UHC")


@pytest.mark.asyncio
async def test_payer_policy_mapper_run_async_calls_llm(llm_mock):
    """Call LLM and return a mapping model."""
    llm_mock.run_async.return_value = {
        "parsed_result": {
            "policy_name": "UHC Commercial",
            "category": "uhc_commercial",
            "reason": "contains UHC",
        }
    }

    node = mod.PayerPolicyMapperNode(llm_generator=llm_mock)
    out = await node.run_async(payer_name="UHC", payer_alias=None, think_budget=9)

    assert isinstance(out["mapping"], PayerPolicyMapping)
    assert out["mapping"].policy_name == "UHC Commercial"

    llm_mock.run_async.assert_awaited_once()
    kwargs = llm_mock.run_async.call_args.kwargs
    assert kwargs["think_budget"] == 9
    assert "messages" in kwargs
    assert "schema" in kwargs


@pytest.mark.asyncio
async def test_payer_policy_mapper_run_async_raises_on_empty_parsed_result(llm_mock):
    """Raise when LLM returns no parsed result."""
    llm_mock.run_async.return_value = {"parsed_result": None}
    node = mod.PayerPolicyMapperNode(llm_generator=llm_mock)

    with pytest.raises(ValueError, match="Payer policy mapper LLM returned no result"):
        await node.run_async(payer_name="UHC")


def test_policy_query_run_raises_not_implemented():
    """Raise NotImplementedError for sync run."""
    node = mod.PolicyQueryNode(
        query_plans_tool=SimpleNamespace(),
        query_policies_tool=SimpleNamespace(),
    )
    with pytest.raises(NotImplementedError):
        node.run(policy_name="x", cpt_code="99214")


@pytest.mark.asyncio
async def test_policy_query_run_async_returns_empty_when_no_policy_name():
    """Return None and empty policies when policy name is missing."""
    node = mod.PolicyQueryNode(
        query_plans_tool=SimpleNamespace(ainvoke=AsyncMock()),
        query_policies_tool=SimpleNamespace(ainvoke=AsyncMock()),
    )
    out = await node.run_async(policy_name=None, cpt_code="99214")
    assert out == {"plan_id": None, "policies": []}


@pytest.mark.asyncio
async def test_policy_query_run_async_queries_plans_and_policies():
    """Query plans then policies when MCP tool is present."""
    query_plans_tool = SimpleNamespace(ainvoke=AsyncMock())
    query_plans_tool.ainvoke.side_effect = [
        {"result": [{"id": "plan-1"}]},
    ]
    query_policies_tool = SimpleNamespace(ainvoke=AsyncMock())
    query_policies_tool.ainvoke.side_effect = [
        {"result": [{"id": "pol-1"}]},
    ]

    node = mod.PolicyQueryNode(
        query_plans_tool=query_plans_tool,
        query_policies_tool=query_policies_tool,
    )
    out = await node.run_async(policy_name="Policy", cpt_code="99214")

    assert out == {"plan_id": "plan-1", "policies": [{"id": "pol-1"}]}
    query_plans_tool.ainvoke.assert_awaited_once_with(plan_name="Policy")
    query_policies_tool.ainvoke.assert_awaited_once_with(
        plan_id="plan-1", cpt_code="99214"
    )


@pytest.mark.asyncio
async def test_policy_query_run_async_handles_mcp_envelope_string_responses():
    """Handle string MCP responses that use structuredContent.result."""
    query_plans_response = json.dumps(
        {
            "meta": None,
            "content": [],
            "structuredContent": {
                "result": [{"id": "ea4f4220-7f3c-4a22-ba18-73bbeda5515c"}]
            },
            "isError": False,
        }
    )
    query_policies_response = json.dumps(
        {
            "meta": None,
            "content": [],
            "structuredContent": {
                "result": [{"id": "pol-1", "plan_policy_id": "pp-1"}]
            },
            "isError": False,
        }
    )
    query_plans_tool = SimpleNamespace(
        ainvoke=AsyncMock(return_value=query_plans_response)
    )
    query_policies_tool = SimpleNamespace(
        ainvoke=AsyncMock(return_value=query_policies_response)
    )

    node = mod.PolicyQueryNode(
        query_plans_tool=query_plans_tool,
        query_policies_tool=query_policies_tool,
    )
    out = await node.run_async(policy_name="UHC Medicare Advantage", cpt_code="99457")

    assert out["plan_id"] == "ea4f4220-7f3c-4a22-ba18-73bbeda5515c"
    assert out["policies"] == [{"id": "pol-1", "plan_policy_id": "pp-1"}]


def test_coverage_analysis_run_raises_not_implemented():
    """Raise NotImplementedError for sync run."""
    node = mod.CoverageAnalysisNode()
    with pytest.raises(NotImplementedError):
        node.run(denied_service_line={}, payer_name="UHC")


@pytest.mark.asyncio
async def test_coverage_analysis_run_async_returns_uncertain_when_no_cpt():
    """Return uncertain coverage when CPT is missing."""
    node = mod.CoverageAnalysisNode()
    out = await node.run_async(denied_service_line={}, payer_name="UHC")

    coverage = out["coverage"]
    assert isinstance(coverage, Coverage)
    assert coverage.coverage_outcome == "uncertain"
    assert "No procedure code" in coverage.coverage_reason
    assert coverage.confidence == 0.2


@pytest.mark.asyncio
async def test_coverage_analysis_run_async_returns_uncertain_when_cpt_is_null():
    """Return uncertain coverage when the service line carries a null CPT."""
    node = mod.CoverageAnalysisNode()
    node.payer_mapper = SimpleNamespace(run_async=AsyncMock())
    node.policy_query = SimpleNamespace(run_async=AsyncMock())

    out = await node.run_async(
        denied_service_line={"cpt": None, "diagnosis": [{"code": "I10"}]},
        payer_name="UHC",
    )

    coverage = out["coverage"]
    assert coverage.coverage_outcome == "uncertain"
    assert "No procedure code" in coverage.coverage_reason
    node.payer_mapper.run_async.assert_not_called()
    node.policy_query.run_async.assert_not_called()


@pytest.mark.asyncio
async def test_coverage_analysis_run_async_returns_uncertain_when_no_policy_found():
    """Return uncertain when no plan or policies are found."""
    node = mod.CoverageAnalysisNode()
    node.payer_mapper = SimpleNamespace(
        run_async=AsyncMock(
            return_value={
                "mapping": PayerPolicyMapping(
                    policy_name="UHC Commercial",
                    category="uhc_commercial",
                    reason="match",
                )
            }
        )
    )
    node.policy_query = SimpleNamespace(
        run_async=AsyncMock(return_value={"plan_id": None, "policies": []})
    )

    denied_line = {"cpt": "99214", "diagnosis": []}
    out = await node.run_async(denied_service_line=denied_line, payer_name="UHC")

    coverage = out["coverage"]
    assert coverage.coverage_outcome == "uncertain"
    assert coverage.policy_plan_id is None
    assert coverage.confidence == 0.4


@pytest.mark.asyncio
async def test_coverage_analysis_run_async_cpt_not_supported():
    """Return not_covered_by_medical_policy when CPT is missing from policy."""
    node = mod.CoverageAnalysisNode()
    node.payer_mapper = SimpleNamespace(
        run_async=AsyncMock(
            return_value={
                "mapping": PayerPolicyMapping(
                    policy_name="Policy",
                    category="medicare_cms",
                    reason="match",
                )
            }
        )
    )
    node.policy_query = SimpleNamespace(
        run_async=AsyncMock(
            return_value={
                "plan_id": "plan-1",
                "policies": [
                    {
                        "plan_policy_id": "pp-1",
                        "hcpcs_codes": ["93000"],
                        "icd10_cm_codes": ["I10"],
                    }
                ],
            }
        )
    )

    denied_line = {
        "cpt": "99214",
        "diagnosis": [{"code": "I10"}],
    }
    out = await node.run_async(denied_service_line=denied_line, payer_name="Payer")
    coverage = out["coverage"]

    assert coverage.coverage_outcome == "not_covered_by_medical_policy"
    assert coverage.policy_plan_id == "pp-1"
    assert coverage.code_support.cpt_supported is False


@pytest.mark.asyncio
async def test_coverage_analysis_run_async_dx_not_supported_adds_suggestions():
    """Return dx_not_supported_by_policy when CPT is supported but DX is not."""
    node = mod.CoverageAnalysisNode()
    node.payer_mapper = SimpleNamespace(
        run_async=AsyncMock(
            return_value={
                "mapping": PayerPolicyMapping(
                    policy_name="Policy",
                    category="medicare_cms",
                    reason="match",
                )
            }
        )
    )
    node.policy_query = SimpleNamespace(
        run_async=AsyncMock(
            return_value={
                "plan_id": "plan-1",
                "policies": [
                    {
                        "plan_policy_id": "pp-2",
                        "hcpcs_codes": ["99214"],
                        "icd10_cm_codes": ["Z00.0", "E11.9"],
                    }
                ],
            }
        )
    )

    denied_line = {
        "cpt": "99214",
        "diagnosis": [{"code": "I10"}],
    }
    out = await node.run_async(denied_service_line=denied_line, payer_name="Payer")
    coverage = out["coverage"]

    assert coverage.coverage_outcome == "dx_not_supported_by_policy"
    assert coverage.code_support.cpt_supported is True
    assert coverage.code_support.dx_supported_any is False
    assert coverage.code_support.dx_suggestions == ["Z00.0", "E11.9"]


@pytest.mark.asyncio
async def test_coverage_analysis_run_async_meets_medical_policy_with_model_input():
    """Support model-like denied_service_line and return meets_medical_policy."""
    node = mod.CoverageAnalysisNode()
    node.payer_mapper = SimpleNamespace(
        run_async=AsyncMock(
            return_value={
                "mapping": PayerPolicyMapping(
                    policy_name="Policy",
                    category="medicare_cms",
                    reason="match",
                )
            }
        )
    )
    node.policy_query = SimpleNamespace(
        run_async=AsyncMock(
            return_value={
                "plan_id": "plan-1",
                "policies": [
                    {
                        "id": "pol-1",
                        "hcpcs_codes": ["99214"],
                        "icd10_cm_codes": ["I10"],
                    }
                ],
            }
        )
    )

    class _ModelLine:
        def model_dump(self):
            return {
                "cpt": "99214",
                "diagnosis": [{"code": "I10"}],
            }

    out = await node.run_async(denied_service_line=_ModelLine(), payer_name="Payer")
    coverage = out["coverage"]

    assert coverage.coverage_outcome == "meets_medical_policy"
    assert coverage.policy_plan_id == "pol-1"
    assert coverage.code_support.matched_dx_codes == ["I10"]
