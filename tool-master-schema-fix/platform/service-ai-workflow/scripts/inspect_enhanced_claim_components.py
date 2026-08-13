#!/usr/bin/env python3
"""Inspect enhanced process_single_claim components with DS-backed fixtures.

This script can run any subset of:
- denial
- hopi
- physical_exam
- dap
- orders
- coverage_verification
- service_line_agent

The non-agentic analyzers are fed the DS notebook raw note fixtures.
The agentic nodes are fed DS-derived denial/coverage/policy fixtures so their
behavior can be tested repeatedly without running the whole pipeline.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import sys
import time
import types
from dataclasses import dataclass
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
WORKFLOW_ROOT = ROOT / "service-ai-workflow"
NB_DIR = ROOT / "resource-ds/pipelines/claim_analysis/v2_1/nb"
NOTEBOOK_CLINICAL = NB_DIR / "04_clinical_hopi.ipynb"
NOTEBOOK_COVERAGE = NB_DIR / "03_coverage_evaluator.ipynb"
NOTEBOOK_SERVICE_LINE = NB_DIR / "08_service_line_recommender.ipynb"
DEFAULT_COVERAGE_JSON = (
    ROOT
    / "resource-ds/pipelines/claim_analysis/v2_1/output"
    / "coverage_result_2387888_20260222_154014.json"
)

ALL_COMPONENTS = [
    "denial",
    "hopi",
    "physical_exam",
    "dap",
    "orders",
    "coverage_verification",
    "service_line_agent",
]

ANSI_RESET = "\033[0m"
ANSI_BOLD = "\033[1m"
ANSI_DIM = "\033[2m"
ANSI_RED = "\033[31m"
ANSI_GREEN = "\033[32m"
ANSI_YELLOW = "\033[33m"
ANSI_BLUE = "\033[34m"
ANSI_MAGENTA = "\033[35m"
ANSI_CYAN = "\033[36m"


@dataclass
class RunResult:
    """CLI-friendly representation of one component execution result."""

    name: str
    ok: bool
    duration_s: float
    raw_text: str | list[str] | None = None
    expected_shape: dict[str, Any] | None = None
    parsed: Any = None
    error: str | None = None
    system_prompt: str | None = None
    user_prompt: str | None = None


@dataclass(frozen=True)
class AnalyzerSpec:
    """Configuration for one clinical analyzer test run."""

    name: str
    source_key: str
    prompt_attr: str
    template_var: str
    node_attr: str
    temperature: float = 0.3


ANALYZER_SPECS = [
    AnalyzerSpec(
        name="hopi",
        source_key="hopi",
        prompt_attr="HopiEnhancedPrompts",
        template_var="hopi",
        node_attr="HopiEnhancedAgentNode",
    ),
    AnalyzerSpec(
        name="physical_exam",
        source_key="phys_ex",
        prompt_attr="PhysicalExamEnhancedPrompts",
        template_var="phys_ex",
        node_attr="PhysicalExamEnhancedAgentNode",
    ),
    AnalyzerSpec(
        name="dap",
        source_key="dap",
        prompt_attr="DapEnhancedPrompts",
        template_var="dap",
        node_attr="DapEnhancedAgentNode",
    ),
    AnalyzerSpec(
        name="orders",
        source_key="orders",
        prompt_attr="OrdersEnhancedPrompts",
        template_var="orders",
        node_attr="OrdersEnhancedAgentNode",
    ),
]


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Inspect enhanced process_single_claim components with DS fixtures."
    )
    parser.add_argument("--base-url", required=True)
    parser.add_argument("--api-key", required=True)
    parser.add_argument(
        "--model",
        default="inclusionAI/Qwen3-32B-AWorld",
    )
    parser.add_argument("--timeout", type=float, default=90.0)
    parser.add_argument(
        "--components",
        default="all",
        help=(
            "Comma-separated list from: " + ", ".join(ALL_COMPONENTS) + ". Default: all"
        ),
    )
    parser.add_argument(
        "--coverage-json",
        type=Path,
        default=DEFAULT_COVERAGE_JSON,
        help="Saved DS coverage evaluator output JSON.",
    )
    return parser.parse_args()


def _selected_components(raw: str) -> list[str]:
    if raw.strip().lower() == "all":
        return ALL_COMPONENTS
    selected = [part.strip() for part in raw.split(",") if part.strip()]
    unknown = sorted(set(selected) - set(ALL_COMPONENTS))
    if unknown:
        raise SystemExit(f"Unknown components: {', '.join(unknown)}")
    return selected


def _configure_env(args: argparse.Namespace) -> None:
    os.environ.setdefault("DEBUG", "false")
    os.environ["CHAT_OPENAI_API_KEY"] = args.api_key
    os.environ["LLM_SERVICE_URL"] = args.base_url
    os.environ["GPT_MODEL_NAME"] = args.model
    os.environ.setdefault("MCP_SERVER_URL", "http://localhost:7000/mcp")
    if str(WORKFLOW_ROOT) not in sys.path:
        sys.path.insert(0, str(WORKFLOW_ROOT))
    _install_observability_stub()
    _patch_workflow_settings(args)


def _install_observability_stub() -> None:
    if "app.observability" in sys.modules:
        return
    from haystack import component as haystack_component

    observability = types.ModuleType("app.observability")
    observability.described_component = haystack_component
    sys.modules["app.observability"] = observability


def _patch_workflow_settings(args: argparse.Namespace) -> None:
    """Patch the live workflow settings object for standalone debug runs."""
    from app.core.config import settings

    overrides = {
        "CHAT_OPENAI_API_KEY": args.api_key,
        "LLM_SERVICE_URL": args.base_url,
        "GPT_MODEL_NAME": args.model,
        "MCP_SERVER_URL": os.environ.get("MCP_SERVER_URL", "http://localhost:7000/mcp"),
        "LLM_TIMEOUT": int(args.timeout),
        "LLM_MAX_RETRIES": 0,
        "LLM_RETRY_WAIT_START": 1,
        "LLM_RETRY_WAIT_MULTIPLIER": 2,
        "LLM_RETRY_MAX_WAIT": 8,
        "SERVICE_LINE_AGENT_MAX_CONCURRENCY": 1,
    }
    for key, value in overrides.items():
        object.__setattr__(settings, key, value)


def _load_notebook_context(path: Path, cells: list[int]) -> dict[str, Any]:
    notebook = json.loads(path.read_text())
    context: dict[str, Any] = {}
    exec_globals: dict[str, Any] = {"ROOT": ROOT}
    for idx in cells:
        exec("".join(notebook["cells"][idx]["source"]), exec_globals, context)
    return context


def _load_working_memory_and_denial() -> tuple[dict[str, Any], dict[str, Any]]:
    context = _load_notebook_context(NOTEBOOK_COVERAGE, [4, 5])
    return context["MOCK_WORKING_MEMORY"], context["MOCK_DENIAL_ANALYSIS"]


def _load_service_line_notebook_context() -> dict[str, Any]:
    # Cell 5 loads a saved coverage JSON from the notebook's original output path.
    # We already accept that file explicitly via --coverage-json, so skip notebook
    # cells 5 and 6 and use only the inline DS fixtures.
    return _load_notebook_context(NOTEBOOK_SERVICE_LINE, [3, 4, 7])


def _claim_context(
    working_memory: dict[str, Any],
    denial_analysis: dict[str, Any],
) -> tuple[str, str, str]:
    claim_id = str(working_memory.get("claim_id_nbr") or "2387888")
    service_date = (
        working_memory.get("service_date")
        or working_memory["service_lines"][0]["submission"]["serviceDate"]
    )
    denial_summary = str(denial_analysis.get("claims_info", "") or "")[:500]
    return claim_id, str(service_date), denial_summary


def _render_user_template(template: str, variables: dict[str, str]) -> str:
    rendered = template
    for key, value in variables.items():
        rendered = rendered.replace(f"{{{{ {key} }}}}", value)
        rendered = rendered.replace(f"{{{key}}}", value)
    return rendered


def _print_header(title: str) -> None:
    line = "=" * 88
    print()
    print(f"{ANSI_CYAN}{line}{ANSI_RESET}")
    print(f"{ANSI_BOLD}{ANSI_BLUE}{title}{ANSI_RESET}")
    print(f"{ANSI_CYAN}{line}{ANSI_RESET}")


def _print_subheader(title: str) -> None:
    line = "-" * 48
    print(f"{ANSI_MAGENTA}{line}{ANSI_RESET}")
    print(f"{ANSI_BOLD}{title}{ANSI_RESET}")
    print(f"{ANSI_MAGENTA}{line}{ANSI_RESET}")


def _status_text(ok: bool) -> str:
    if ok:
        return f"{ANSI_GREEN}{ANSI_BOLD}PASS{ANSI_RESET}"
    return f"{ANSI_RED}{ANSI_BOLD}FAIL{ANSI_RESET}"


def _dump_result(result: RunResult) -> None:
    print(f"{ANSI_BOLD}name{ANSI_RESET}: {result.name}")
    print(f"{ANSI_BOLD}status{ANSI_RESET}: {_status_text(result.ok)}")
    print(f"{ANSI_BOLD}duration_s{ANSI_RESET}: {result.duration_s:.2f}")
    if result.expected_shape is not None:
        _print_subheader("Expected Output Shape")
        print(json.dumps(result.expected_shape, indent=2, ensure_ascii=False))
    if result.error:
        _print_subheader("Error")
        print(f"{ANSI_RED}{result.error}{ANSI_RESET}")
    if result.raw_text:
        _print_subheader("Raw Text Prefix")
        if isinstance(result.raw_text, list):
            for idx, raw in enumerate(result.raw_text, start=1):
                print(f"{ANSI_YELLOW}[{idx}]{ANSI_RESET} {raw[:4000]}")
        else:
            print(result.raw_text[:4000])
    if result.parsed is not None:
        _print_subheader("Parsed Output")
        print(json.dumps(result.parsed, indent=2, ensure_ascii=False, default=str))
    if result.system_prompt:
        _print_subheader("System Prompt")
        print(result.system_prompt)
    if result.user_prompt:
        _print_subheader("User Prompt Prefix")
        print(result.user_prompt[:4000])


class _CapturingRetryableGenerator:
    """Wrap RetryableChatGenerator to capture raw replies and completions."""

    def __init__(self, wrapped: Any) -> None:
        self._wrapped = wrapped
        self.generator = getattr(wrapped, "generator", None)
        self.last_result: dict[str, Any] | None = None
        self.chat_responses: list[Any] = []

    async def run_async(self, **kwargs: Any) -> dict[str, Any]:
        result = await self._wrapped.run_async(**kwargs)
        self.last_result = result
        return result

    async def run_chat_completions_async(self, **kwargs: Any) -> Any:
        response = await self._wrapped.run_chat_completions_async(**kwargs)
        self.chat_responses.append(response)
        return response


def _capture_raw_reply_texts(
    capturing_generator: _CapturingRetryableGenerator,
) -> list[str]:
    texts: list[str] = []
    replies = (capturing_generator.last_result or {}).get("replies") or []
    for reply in replies:
        text = getattr(reply, "text", None)
        if text:
            texts.append(text)
    for response in capturing_generator.chat_responses:
        try:
            message = response.choices[0].message
        except Exception:
            continue
        content = getattr(message, "content", None)
        if content:
            texts.append(content)
    return texts


async def _build_base_generator(
    args: argparse.Namespace,
) -> _CapturingRetryableGenerator:
    from haystack.utils import Secret

    from app.components.llm.retry_chat_generator import RetryableChatGenerator

    base = RetryableChatGenerator(
        model=args.model,
        api_key=Secret.from_token(args.api_key),
        api_base_url=args.base_url,
        timeout=args.timeout,
        max_retries=0,
    )
    return _CapturingRetryableGenerator(base)


def _normalize_denial_for_workflow(denial_analysis: dict[str, Any]) -> dict[str, Any]:
    denied_lines = []
    for line in denial_analysis.get("denied_service_lines", []):
        carc_codes = line.get("carc_codes") or []
        rarc_codes = line.get("rarc_codes") or []
        denied_lines.append(
            {
                "reference_id": line.get("referenceId") or line.get("reference_id"),
                "denial_category": line.get("denial_category"),
                "denial_root_cause": _infer_denial_root_cause(
                    line.get("denial_category"),
                    carc_codes,
                    rarc_codes,
                ),
                "carc_codes": carc_codes,
                "rarc_codes": rarc_codes,
                "analysis": line.get("analysis", ""),
            }
        )
    return {
        "claim_id": str(denial_analysis.get("claim_id") or "2387888"),
        "claims_info": denial_analysis.get("claims_info", ""),
        "denied_service_lines": denied_lines,
    }


def _infer_denial_root_cause(
    denial_category: str | None,
    carc_codes: list[str],
    rarc_codes: list[str],
) -> str:
    text = " ".join([denial_category or "", *carc_codes, *rarc_codes]).lower()
    if "frequency" in text or "n640" in text:
        return "frequency_limit"
    if "benefit maximum" in text or "co119" in text:
        return "benefit_maximum"
    if "prior auth" in text:
        return "prior_auth_missing"
    if "medical necessity" in text:
        return "medical_necessity"
    return "unclear"


def _build_prompt_context(
    spec: AnalyzerSpec,
    working_memory: dict[str, Any],
    denial_analysis: dict[str, Any],
) -> dict[str, str]:
    from app.pipelines.process_single_claim_enhanced.prompts import (
        clinical_evidence_enhanced as prompts_mod,
    )

    prompts_cls = getattr(prompts_mod, spec.prompt_attr)
    prompts = prompts_cls()
    claim_id, service_date, denial_summary = _claim_context(
        working_memory,
        denial_analysis,
    )
    section_payload = json.dumps(
        working_memory.get(spec.source_key) or [],
        ensure_ascii=False,
        indent=2,
    )
    user_prompt = _render_user_template(
        prompts.user_template,
        {
            "claim_id": claim_id,
            "service_date": service_date,
            "denial_summary": denial_summary,
            spec.template_var: section_payload,
            "hopi_data": section_payload,
            "physical_exam_data": section_payload,
            "dap_data": section_payload,
            "orders_data": section_payload,
        },
    )
    return {
        "claim_id": claim_id,
        "service_date": service_date,
        "denial_summary": denial_summary,
        "section_payload": section_payload,
        "system_prompt": prompts.system,
        "user_prompt": user_prompt,
    }


async def _run_clinical_analyzer(
    args: argparse.Namespace,
    spec: AnalyzerSpec,
    working_memory: dict[str, Any],
    denial_analysis: dict[str, Any],
) -> RunResult:
    from app.pipelines.process_single_claim_enhanced.clinical import (
        analyzers as analyzers_mod,
    )

    generator = await _build_base_generator(args)
    node_cls = getattr(analyzers_mod, spec.node_attr)
    output_model = analyzers_mod._ClinicalNarrativeOutput
    node = node_cls(llm_generator=generator)
    prompt_context = _build_prompt_context(spec, working_memory, denial_analysis)
    start = time.perf_counter()
    kwargs = {
        "service_date": prompt_context["service_date"],
        spec.template_var: prompt_context["section_payload"],
        "denial": {
            "claim_id": prompt_context["claim_id"],
            "claims_info": denial_analysis.get("claims_info", ""),
            "denied_service_lines": [],
        },
        "temperature": spec.temperature,
    }
    try:
        result = await node.run_async(**kwargs)
        return RunResult(
            name=f"{spec.name}.component.run_async",
            ok=True,
            duration_s=time.perf_counter() - start,
            raw_text=_capture_raw_reply_texts(generator),
            expected_shape=output_model.model_json_schema(),
            parsed=result["clinical_evidence"],
            system_prompt=prompt_context["system_prompt"],
            user_prompt=prompt_context["user_prompt"],
        )
    except Exception as exc:
        return RunResult(
            name=f"{spec.name}.component.run_async",
            ok=False,
            duration_s=time.perf_counter() - start,
            raw_text=_capture_raw_reply_texts(generator),
            expected_shape=output_model.model_json_schema(),
            error=repr(exc),
            system_prompt=prompt_context["system_prompt"],
            user_prompt=prompt_context["user_prompt"],
        )


async def _run_denial_synthesizer(
    args: argparse.Namespace,
    working_memory: dict[str, Any],
) -> RunResult:
    from app.pipelines.process_single_claim_enhanced import (
        denial_synthesizer_enhanced as denial_mod,
    )

    generator = await _build_base_generator(args)
    node = denial_mod.DenialSynthesizerEnhancedNode(llm_generator=generator)
    claim_id = str(working_memory.get("claim_id_nbr") or "2387888")
    service_lines = working_memory.get("service_lines") or []
    service_lines_json = json.dumps(service_lines, ensure_ascii=False)
    user_prompt = node.prompt_builder.run(
        claim_id=claim_id,
        service_lines_json=service_lines_json,
    )["prompt"]
    start = time.perf_counter()
    try:
        result = await node.run_async(
            claim_id=claim_id,
            service_lines=service_lines,
            temperature=0.0,
        )
        return RunResult(
            name="denial.component.run_async",
            ok=True,
            duration_s=time.perf_counter() - start,
            raw_text=_capture_raw_reply_texts(generator),
            expected_shape=denial_mod.DenialEnhanced.model_json_schema(),
            parsed=result["denial"].model_dump(),
            system_prompt=node.prompts.system,
            user_prompt=user_prompt,
        )
    except Exception as exc:
        return RunResult(
            name="denial.component.run_async",
            ok=False,
            duration_s=time.perf_counter() - start,
            raw_text=_capture_raw_reply_texts(generator),
            expected_shape=denial_mod.DenialEnhanced.model_json_schema(),
            error=repr(exc),
            system_prompt=node.prompts.system,
            user_prompt=user_prompt,
        )


def _load_coverage_json(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text())


def _build_ds_clinical_context_string(service_line_ctx: dict[str, Any]) -> str:
    parts = [
        (
            "## DIAGNOSIS / ASSESSMENT / PLAN (DAP)",
            service_line_ctx["MOCK_DAP_ANALYSIS"],
        ),
        ("## PHYSICAL EXAM", service_line_ctx["MOCK_PHYSICAL_EXAM_ANALYSIS"]),
        (
            "## HISTORY OF PRESENT ILLNESS (HOPI)",
            service_line_ctx["MOCK_HOPI_ANALYSIS"],
        ),
        ("## CLINICAL ORDERS", service_line_ctx["MOCK_ORDERS_ANALYSIS"]),
    ]
    sections = [
        f"{header}\n{src['analysis']}"
        for header, src in parts
        if src and src.get("analysis")
    ]
    return "\n\n".join(sections) if sections else "No clinical context available."


def _pick_selected_policy(
    coverage_json: dict[str, Any],
    reference_id: str,
) -> tuple[dict[str, Any], dict[str, Any]]:
    line_results = (
        coverage_json.get("policy_evaluation", {}).get("lineResults")
        or coverage_json.get("policy_evaluation", {}).get("line_results")
        or []
    )
    line_result = next(
        (r for r in line_results if r.get("referenceId") == reference_id),
        line_results[0] if line_results else {},
    )
    entries = coverage_json.get("policy_catalog", {}).get("entries", [])
    selected_policy_id = line_result.get("selectedPolicyId")
    selected_policy = next(
        (
            entry
            for entry in entries
            if entry.get("policy_id") == selected_policy_id
            or entry.get("id") == selected_policy_id
        ),
        entries[0] if entries else {},
    )
    return line_result, selected_policy


async def _run_coverage_verification(
    args: argparse.Namespace,
    working_memory: dict[str, Any],
    denial_analysis: dict[str, Any],
    coverage_json: dict[str, Any],
) -> RunResult:
    from app.pipelines.process_single_claim_enhanced import (
        coverage as coverage_pkg,
    )
    from app.pipelines.process_single_claim_enhanced.coverage import (
        node as cov_mod,
    )
    from app.pipelines.process_single_claim_enhanced.prompts import (
        coverage_analysis_enhanced as coverage_prompts_mod,
    )

    generator = await _build_base_generator(args)
    executor = cov_mod.CoverageVerificationExecutor()
    executor.generator = generator
    denied_line = _normalize_denial_for_workflow(denial_analysis)[
        "denied_service_lines"
    ][0]
    matched_service_line = coverage_pkg.find_service_line(
        working_memory["service_lines"], denied_line["reference_id"]
    )
    normalized_line = coverage_pkg.to_legacy_coverage_line(matched_service_line)
    _line_result, selected_policy = _pick_selected_policy(
        coverage_json,
        denied_line["reference_id"],
    )
    pre_screen = coverage_pkg.evaluate_coverage_line(normalized_line, selected_policy)
    prompts = coverage_prompts_mod.CoverageVerificationEnhancedPrompts()
    user_prompt = prompts.user_template.format(
        policy_name=selected_policy.get("name")
        or selected_policy.get("policy_name")
        or "N/A",
        policy_plan_id=selected_policy.get("plan_policy_id")
        or selected_policy.get("id")
        or "N/A",
        date_effective=selected_policy.get("date_effective")
        or selected_policy.get("effective_date")
        or "N/A",
        date_expiration=selected_policy.get("date_expiration")
        or selected_policy.get("termination_date")
        or "open",
        procedure_code=(normalized_line.get("cpt") or "").upper(),
        diagnosis_codes=", ".join(
            d.get("code", "").upper() for d in normalized_line.get("diagnosis", [])
        )
        or "none",
        denial_context=coverage_pkg.build_denial_context(denied_line),
        prescreen_result=json.dumps(pre_screen, ensure_ascii=False),
    )
    start = time.perf_counter()
    try:
        parsed = await executor.run_async(
            denied_line=denied_line,
            normalized_line=normalized_line,
            selected_policy=selected_policy,
            policy_text=selected_policy.get("policy_text") or "",
            pre_screen=pre_screen,
            temperature=0.0,
        )
        return RunResult(
            name="coverage_verification.executor.run_async",
            ok=True,
            duration_s=time.perf_counter() - start,
            raw_text=_capture_raw_reply_texts(generator),
            expected_shape=coverage_pkg.CoverageVerificationOutput.model_json_schema(),
            parsed=parsed.model_dump(),
            system_prompt=prompts.system,
            user_prompt=user_prompt,
        )
    except Exception as exc:
        return RunResult(
            name="coverage_verification.executor.run_async",
            ok=False,
            duration_s=time.perf_counter() - start,
            raw_text=_capture_raw_reply_texts(generator),
            expected_shape=coverage_pkg.CoverageVerificationOutput.model_json_schema(),
            error=repr(exc),
            system_prompt=prompts.system,
            user_prompt=user_prompt,
        )


async def _run_service_line_agent(
    args: argparse.Namespace,
    service_line_ctx: dict[str, Any],
    coverage_json: dict[str, Any],
) -> RunResult:
    from app.pipelines.process_single_claim_enhanced import (
        service_lines as service_lines_pkg,
    )
    from app.pipelines.process_single_claim_enhanced.prompts import (
        service_line_enhanced as service_line_prompts_mod,
    )
    from app.pipelines.process_single_claim_enhanced.service_lines import (
        agent as sl_mod,
    )

    generator = await _build_base_generator(args)
    executor = sl_mod.ServiceLineAgentExecutor()
    executor.generator = generator

    working_memory = service_line_ctx["MOCK_WORKING_MEMORY"]
    denial_analysis = service_line_ctx["MOCK_DENIAL_ANALYSIS"]
    denial = _normalize_denial_for_workflow(denial_analysis)
    denied_line = denial["denied_service_lines"][0]
    original_service_line = next(
        (
            line
            for line in working_memory["service_lines"]
            if line.get("submission", {}).get("referenceId")
            == denied_line["reference_id"]
        ),
        {},
    )
    line_result, _selected_policy = _pick_selected_policy(
        coverage_json,
        denied_line["reference_id"],
    )
    coverage_line = {
        "reference_id": denied_line["reference_id"],
        "procedure_code": line_result.get("procedureCode"),
        "diagnosis_codes": line_result.get("diagnosisCodes", []),
        "selected_policy_id": line_result.get("selectedPolicyId"),
        "selected_policy_name": line_result.get("selectedPolicyName"),
        "policy_selection_rationale": line_result.get("policySelectionRationale"),
        "coverage_outcome": line_result.get("coverageOutcome"),
        "coverage_reason": line_result.get("coverageReason"),
        "policy_evidence": (
            (line_result.get("policyTextVerification") or {}).get("policy_evidence")
            or []
        ),
        "confidence": line_result.get("confidence"),
    }
    policy_catalog = coverage_json.get("policy_catalog", {})
    clinical_context = {
        "overall_clinical_summary": _build_ds_clinical_context_string(service_line_ctx)
    }
    prompts = service_line_prompts_mod.ServiceLineEnhancedPrompts()
    user_prompt = prompts.user_template.format(
        denial_info=service_lines_pkg.build_denial_info(denied_line),
        denied_service_line=json.dumps(denied_line, ensure_ascii=False),
        original_service_line=service_lines_pkg.format_original_line_info(
            original_service_line
        ),
        clinical_context=service_lines_pkg.format_clinical_context(clinical_context),
        policy_eval=json.dumps(coverage_line, ensure_ascii=False),
        policy_available=("Yes" if (policy_catalog or {}).get("entries") else "No"),
    )
    start = time.perf_counter()
    try:
        parsed = await executor.run_async(
            denied_service_line=denied_line,
            original_service_line=original_service_line,
            clinical_context=clinical_context,
            coverage_line=coverage_line,
            policy_catalog=policy_catalog,
            temperature=0.3,
        )
        return RunResult(
            name="service_line_agent.executor.run_async",
            ok=True,
            duration_s=time.perf_counter() - start,
            raw_text=_capture_raw_reply_texts(generator),
            expected_shape=sl_mod.ServiceLineRecommendationEnhanced.model_json_schema(),
            parsed=parsed.model_dump(),
            system_prompt=prompts.system,
            user_prompt=user_prompt,
        )
    except Exception as exc:
        return RunResult(
            name="service_line_agent.executor.run_async",
            ok=False,
            duration_s=time.perf_counter() - start,
            raw_text=_capture_raw_reply_texts(generator),
            expected_shape=sl_mod.ServiceLineRecommendationEnhanced.model_json_schema(),
            error=repr(exc),
            system_prompt=prompts.system,
            user_prompt=user_prompt,
        )


async def _main_async(args: argparse.Namespace) -> None:
    selected = _selected_components(args.components)
    working_memory, denial_analysis = _load_working_memory_and_denial()
    service_line_ctx = _load_service_line_notebook_context()
    coverage_json = _load_coverage_json(args.coverage_json)

    claim_id, service_date, denial_summary = _claim_context(
        working_memory,
        denial_analysis,
    )
    print("Base URL:", args.base_url)
    print("Model:", args.model)
    print("Claim ID:", claim_id)
    print("Service date:", service_date)
    print("Coverage JSON:", args.coverage_json)
    print("Components:", ", ".join(selected))
    print("Denial summary chars:", len(denial_summary))

    for component_name in selected:
        if component_name == "denial":
            result = await _run_denial_synthesizer(args, working_memory)
        elif component_name in {spec.name for spec in ANALYZER_SPECS}:
            spec = next(spec for spec in ANALYZER_SPECS if spec.name == component_name)
            result = await _run_clinical_analyzer(
                args,
                spec,
                working_memory,
                denial_analysis,
            )
        elif component_name == "coverage_verification":
            result = await _run_coverage_verification(
                args,
                working_memory,
                denial_analysis,
                coverage_json,
            )
        elif component_name == "service_line_agent":
            result = await _run_service_line_agent(
                args,
                service_line_ctx,
                coverage_json,
            )
        else:
            raise AssertionError(component_name)
        _print_header(result.name)
        _dump_result(result)


def main() -> None:
    """Run the clinical component inspection CLI."""
    args = _parse_args()
    _configure_env(args)
    asyncio.run(_main_async(args))


if __name__ == "__main__":
    main()
