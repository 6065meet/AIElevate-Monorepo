"""Tests for enhanced service-line tool helper functions."""

import importlib
import json

mod = importlib.import_module(
    "app.pipelines.process_single_claim_enhanced.service_lines.toolset"
)


def test_extract_policy_text_from_dict_payloads():
    """Extract text from direct and structured MCP payload dicts."""
    assert mod._extract_policy_text({"text": "Policy body"}) == "Policy body"
    assert (
        mod._extract_policy_text({"structuredContent": {"text": "Structured body"}})
        == "Structured body"
    )


def test_extract_policy_text_from_json_payload():
    """Extract text when tool output is JSON-encoded string."""
    payload = '{"structuredContent": {"text": "Encoded policy body"}}'
    assert mod._extract_policy_text(payload) == "Encoded policy body"


def test_naive_text_search_returns_ranked_snippets():
    """Score snippets by token overlap and return top_k results."""
    text = (
        "Coverage requires diagnosis I10.\n\n"
        "This section discusses unrelated billing guidance.\n\n"
        "Procedure 99213 is supported when medically necessary."
    )
    snippets = mod._naive_text_search(
        text=text,
        query="99213 medically necessary",
        top_k=2,
    )
    assert len(snippets) >= 1
    if len(snippets) > 1:
        assert snippets[0]["score"] >= snippets[1]["score"]
    assert "text" in snippets[0]


def test_build_toolset_executor_catalog_and_cache(monkeypatch):
    """Executor should support select/search/check flows with cache behavior."""
    monkeypatch.setattr(mod.settings, "MCP_SERVER_URL", "")
    tools, executor = mod.build_service_line_toolset(
        policy_catalog={
            "entries": [
                {
                    "policy_id": "P1",
                    "plan_policy_id": "PP1",
                    "name": "Policy 1",
                    "hcpcs_codes": ["99213"],
                    "icd10_cm_codes": ["I10", "E11.9"],
                    "policy_text": (
                        "99213 is covered when medically necessary and I10 exists."
                    ),
                }
            ]
        },
        coverage_by_line={
            "R1": {
                "procedure_code": "99213",
                "diagnosis_codes": ["I10"],
                "coverage_outcome": "meets_medical_policy",
                "coverage_reason": "matched",
            }
        },
    )
    assert len(tools) == 3

    sel = executor("select_policy", {"procedure_code": "99213", "plan_name": ""})
    assert sel["source"] == "catalog"
    assert sel["candidates"][0]["policy_id"] == "P1"
    assert sel["message"] is None

    sel_cached = executor("select_policy", {"procedure_code": "99213", "plan_name": ""})
    assert "_cache_note" in sel_cached

    search = executor(
        "search_policy_text",
        {"query": "medically necessary", "top_k": 3, "policy_id": "P1"},
    )
    assert "results" in search
    assert search["source"] == "policy_text"

    coverage = executor(
        "check_code_coverage",
        {
            "procedure_code": "99213",
            "diagnosis_codes": ["I10", "Z00.0"],
            "policy_id": "P1",
        },
    )
    assert coverage["coverage_outcome"] == "meets_medical_policy"
    assert coverage["dx_in_policy"] is True

    coverage_missing_policy = executor(
        "check_code_coverage",
        {"procedure_code": "99213", "diagnosis_codes": ["I10"], "policy_id": "BAD"},
    )
    assert "error" in coverage_missing_policy

    coverage_fallback = executor(
        "check_code_coverage",
        {"procedure_code": "99213", "diagnosis_codes": ["I10"], "policy_id": ""},
    )
    assert coverage_fallback["reference_id"] == "R1"
    assert coverage_fallback["coverage_outcome"] == "meets_medical_policy"

    unknown = executor("unknown_tool", {})
    assert unknown["error"].startswith("Unknown tool")


def test_build_toolset_search_policy_text_missing_text(monkeypatch):
    """Missing policy text should return empty results with message."""
    monkeypatch.setattr(mod.settings, "MCP_SERVER_URL", "")
    _tools, executor = mod.build_service_line_toolset(
        policy_catalog={"entries": [{"policy_id": "P2", "policy_text": None}]},
        coverage_by_line={},
    )
    out = executor(
        "search_policy_text",
        {"query": "anything", "top_k": 5, "policy_id": "P2"},
    )
    assert out["results"] == []
    assert "No policy text available" in out["message"]


def test_build_toolset_select_policy_ignores_plan_name_and_stays_catalog(monkeypatch):
    """Enhanced toolset should not rediscover policy candidates outside catalog."""
    monkeypatch.setattr(mod.settings, "MCP_SERVER_URL", "http://mcp.local")

    class _FakeMCPTool:
        def __init__(self, name, server_info, description):
            self.name = name

        def invoke(self, **kwargs):
            if self.name == "query_policy_text":
                return json.dumps({"text": "policy body"})
            raise AssertionError(
                "select_policy should not call MCP candidate discovery"
            )

    monkeypatch.setattr(mod, "MCPTool", _FakeMCPTool)

    _tools, executor = mod.build_service_line_toolset(
        policy_catalog={
            "entries": [
                {
                    "policy_id": "POL-1",
                    "plan_policy_id": "PP-1",
                    "name": "Catalog Policy",
                    "hcpcs_codes": ["99213"],
                    "icd10_cm_codes": ["I10"],
                }
            ]
        },
        coverage_by_line={},
    )
    out = executor(
        "select_policy",
        {
            "procedure_code": "99213",
            "clinical_context": "",
            "plan_name": "Aetna",
        },
    )
    assert out["source"] == "catalog"
    assert out["candidates"][0]["policy_id"] == "POL-1"
    assert "plan_name was ignored" in out["message"]


def test_tool_wrappers_return_json_strings(monkeypatch):
    """Haystack tool wrappers should return JSON-encoded strings."""
    monkeypatch.setattr(mod.settings, "MCP_SERVER_URL", "")
    tools, _executor = mod.build_service_line_toolset(
        policy_catalog={"entries": []},
        coverage_by_line={},
    )

    select_policy_tool = tools[0]
    out = select_policy_tool.invoke(
        procedure_code="99213", clinical_context="", plan_name=""
    )
    parsed = json.loads(out)
    assert parsed["source"] == "catalog"

    search_policy_text_tool = tools[1]
    out = search_policy_text_tool.invoke(
        query="anything",
        top_k=5,
        policy_id="",
    )
    parsed = json.loads(out)
    assert "results" in parsed

    check_code_coverage_tool = tools[2]
    out = check_code_coverage_tool.invoke(
        procedure_code="99213",
        diagnosis_codes=["I10"],
        policy_id="",
    )
    parsed = json.loads(out)
    assert "error" in parsed


def test_build_toolset_error_and_alternate_coverage_paths(monkeypatch):
    """Cover toolset branches for validation, zero-hit search, and alternate outcomes."""  # noqa: E501
    monkeypatch.setattr(mod.settings, "MCP_SERVER_URL", "")
    _tools, executor = mod.build_service_line_toolset(
        policy_catalog={
            "entries": [
                {
                    "policy_id": "P_DX_MISS",
                    "plan_policy_id": None,
                    "name": "DX Miss Policy",
                    "hcpcs_codes": ["99213"],
                    "icd10_cm_codes": ["E11.9"],
                    "policy_text": "Completely unrelated language",
                },
                {
                    "policy_id": "P_CPT_MISS",
                    "plan_policy_id": None,
                    "name": "CPT Miss Policy",
                    "hcpcs_codes": ["99214"],
                    "icd10_cm_codes": ["I10"],
                    "policy_text": "Also unrelated",
                },
            ]
        },
        coverage_by_line={},
    )

    assert executor("select_policy", {"procedure_code": "", "plan_name": ""}) == {
        "error": "procedure_code is required."
    }

    search_error = executor(
        "search_policy_text",
        {"query": "", "top_k": 5, "policy_id": "P_DX_MISS"},
    )
    assert search_error == {"error": "query is required."}

    zero_hits = executor(
        "search_policy_text",
        {"query": "totally absent tokens", "top_k": 3, "policy_id": "P_DX_MISS"},
    )
    assert zero_hits["results"] == []
    assert "BM25 score = 0.0" in zero_hits["message"]

    dx_miss = executor(
        "check_code_coverage",
        {
            "procedure_code": "99213",
            "diagnosis_codes": ["I10"],
            "policy_id": "P_DX_MISS",
        },
    )
    assert dx_miss["coverage_outcome"] == "dx_not_supported_by_policy"
    assert dx_miss["cpt_in_policy"] is True
    assert dx_miss["dx_in_policy"] is False

    cpt_miss = executor(
        "check_code_coverage",
        {
            "procedure_code": "99213",
            "diagnosis_codes": ["I10"],
            "policy_id": "P_CPT_MISS",
        },
    )
    assert cpt_miss["coverage_outcome"] == "not_covered_by_medical_policy"
    assert cpt_miss["cpt_in_policy"] is False

    fallback_error = executor(
        "check_code_coverage",
        {"procedure_code": "77777", "diagnosis_codes": ["I10"], "policy_id": ""},
    )
    assert "not found in coverage context" in fallback_error["error"]


def test_build_toolset_search_policy_text_uses_mcp_when_available(monkeypatch):
    """Search should use MCP text fetch for policy_id when MCP is configured."""
    monkeypatch.setattr(mod.settings, "MCP_SERVER_URL", "http://mcp.local")

    class _FakeMCPTool:
        def __init__(self, name, server_info, description):
            self.name = name

        def invoke(self, **kwargs):
            if self.name == "query_policy_text":
                return {"structuredContent": {"text": "needle term appears here"}}
            raise AssertionError("Only query_policy_text should be called")

    monkeypatch.setattr(mod, "MCPTool", _FakeMCPTool)

    _tools, executor = mod.build_service_line_toolset(
        policy_catalog={"entries": [{"policy_id": "P1", "policy_text": None}]},
        coverage_by_line={},
    )
    out = executor(
        "search_policy_text",
        {"query": "needle", "top_k": 2, "policy_id": "P1"},
    )
    assert out["source"] == "policy_text"
    assert out["results"][0]["text"]
