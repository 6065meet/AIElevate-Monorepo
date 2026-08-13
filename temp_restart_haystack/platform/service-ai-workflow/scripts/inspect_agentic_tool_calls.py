#!/usr/bin/env python3
"""Inspect agentic tool-calling behavior for enhanced process_single_claim nodes.

This script focuses only on the two agentic nodes:
- coverage_verification
- service_line_agent

It reuses the DS-backed fixtures and environment setup from
`inspect_enhanced_claim_components.py`, but adds tracing around:
- `RetryableChatGenerator.run_chat_completions_async`
- assistant responses and extracted tool calls
- `ToolInvoker.run_async`

The goal is to isolate whether tool calls are:
- being sent to the model correctly
- emitted by the model at all
- reaching ToolInvoker
- producing tool results that re-enter the loop
"""

from __future__ import annotations

import argparse
import asyncio
import json
import time
from dataclasses import dataclass, field
from typing import Any

import inspect_enhanced_claim_components as base

ALL_COMPONENTS = ["coverage_verification", "service_line_agent"]


@dataclass
class ChatRequestTrace:
    """Captured request metadata for one chat-completions iteration."""

    iteration: int
    tool_names: list[str]
    tool_choice: str | dict[str, Any] | None
    temperature: float | None
    max_tokens: int | None
    message_count: int
    last_user_preview: str | None
    last_assistant_preview: str | None
    duration_s: float | None = None


@dataclass
class ChatResponseTrace:
    """Captured response metadata for one chat-completions iteration."""

    iteration: int
    finish_reason: str | None
    content_preview: str | None
    tool_calls: list[dict[str, Any]]
    prompt_tokens: int | None
    completion_tokens: int | None


@dataclass
class ToolInvokerTrace:
    """Captured ToolInvoker request/response details for one iteration."""

    iteration: int
    incoming_tool_calls: list[dict[str, Any]]
    returned_tool_messages: list[dict[str, Any]]
    duration_s: float | None = None


@dataclass
class AgenticRunResult(base.RunResult):
    """Extended result payload with agentic loop trace details."""

    chat_requests: list[ChatRequestTrace] = field(default_factory=list)
    chat_responses: list[ChatResponseTrace] = field(default_factory=list)
    tool_invocations: list[ToolInvokerTrace] = field(default_factory=list)


class _TracingRetryableGenerator(base._CapturingRetryableGenerator):
    """Capture full chat-completion request/response details."""

    def __init__(self, wrapped: Any) -> None:
        super().__init__(wrapped)
        self.request_traces: list[ChatRequestTrace] = []
        self.response_traces: list[ChatResponseTrace] = []

    async def run_chat_completions_async(self, **kwargs: Any) -> Any:
        messages = kwargs.get("messages") or []
        iteration = len(self.request_traces) + 1
        trace = ChatRequestTrace(
            iteration=iteration,
            tool_names=[
                tool.get("function", {}).get("name", "<unknown>")
                for tool in (kwargs.get("tools") or [])
            ],
            tool_choice=kwargs.get("tool_choice"),
            temperature=kwargs.get("temperature"),
            max_tokens=kwargs.get("max_tokens"),
            message_count=len(messages),
            last_user_preview=_latest_message_preview(messages, "user"),
            last_assistant_preview=_latest_message_preview(messages, "assistant"),
        )
        self.request_traces.append(trace)
        started = time.perf_counter()
        response = await super().run_chat_completions_async(**kwargs)
        trace.duration_s = time.perf_counter() - started
        message = response.choices[0].message
        self.response_traces.append(
            ChatResponseTrace(
                iteration=iteration,
                finish_reason=getattr(response.choices[0], "finish_reason", None),
                content_preview=_truncate(getattr(message, "content", None), 1800),
                tool_calls=_summarize_openai_tool_calls(
                    getattr(message, "tool_calls", None) or []
                ),
                prompt_tokens=getattr(
                    getattr(response, "usage", None), "prompt_tokens", None
                ),
                completion_tokens=getattr(
                    getattr(response, "usage", None), "completion_tokens", None
                ),
            )
        )
        return response


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Inspect agentic tool-calling behavior with DS fixtures."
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
        type=base.Path,
        default=base.DEFAULT_COVERAGE_JSON,
        help="Saved DS coverage evaluator output JSON.",
    )
    parser.add_argument(
        "--repeats",
        type=int,
        default=1,
        help="Run each selected component this many times.",
    )
    parser.add_argument(
        "--show-prompts",
        action="store_true",
        help="Print system and user prompts.",
    )
    parser.add_argument(
        "--show-expected-shape",
        action="store_true",
        help="Print expected output schema.",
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


async def _build_base_generator(args: argparse.Namespace) -> _TracingRetryableGenerator:
    from haystack.utils import Secret

    from app.components.llm.retry_chat_generator import RetryableChatGenerator

    base_generator = RetryableChatGenerator(
        model=args.model,
        api_key=Secret.from_token(args.api_key),
        api_base_url=args.base_url,
        timeout=args.timeout,
        max_retries=0,
    )
    return _TracingRetryableGenerator(base_generator)


def _latest_message_preview(messages: list[dict[str, Any]], role: str) -> str | None:
    for message in reversed(messages):
        if message.get("role") == role:
            return _truncate(_message_content_to_text(message.get("content")), 1000)
    return None


def _message_content_to_text(content: Any) -> str:
    if content is None:
        return ""
    if isinstance(content, str):
        return content
    return json.dumps(content, ensure_ascii=False, default=str)


def _truncate(value: Any, length: int = 500) -> str | None:
    if value is None:
        return None
    text = str(value)
    if len(text) <= length:
        return text
    return text[:length] + "..."


def _summarize_openai_tool_calls(tool_calls: list[Any]) -> list[dict[str, Any]]:
    summarized: list[dict[str, Any]] = []
    for call in tool_calls:
        summarized.append(
            {
                "id": getattr(call, "id", None),
                "name": getattr(getattr(call, "function", None), "name", None),
                "arguments_preview": _truncate(
                    getattr(getattr(call, "function", None), "arguments", None),
                    1200,
                ),
            }
        )
    return summarized


def _summarize_haystack_tool_calls(messages: list[Any]) -> list[dict[str, Any]]:
    summarized: list[dict[str, Any]] = []
    for message in messages or []:
        for tool_call in getattr(message, "tool_calls", None) or []:
            summarized.append(
                {
                    "id": getattr(tool_call, "id", None),
                    "name": getattr(tool_call, "tool_name", None),
                    "arguments": getattr(tool_call, "arguments", None),
                }
            )
    return summarized


def _summarize_tool_messages(tool_messages: list[Any]) -> list[dict[str, Any]]:
    summarized: list[dict[str, Any]] = []
    for message in tool_messages or []:
        tool_call_result = (getattr(message, "tool_call_results", None) or [None])[0]
        origin = getattr(tool_call_result, "origin", None)
        summarized.append(
            {
                "origin": getattr(message, "name", None),
                "result_name": _stringify_tool_origin(origin),
                "result_preview": _truncate(
                    getattr(tool_call_result, "result", None),
                    1600,
                ),
            }
        )
    return summarized


def _stringify_tool_origin(origin: Any) -> Any:
    if origin is None:
        return None
    if isinstance(origin, (str, int, float, bool)):
        return origin
    return {
        "id": getattr(origin, "id", None),
        "tool_name": getattr(origin, "tool_name", None),
        "arguments": getattr(origin, "arguments", None),
    }


def _make_tracing_tool_invoker(
    original_tool_invoker: type[Any],
    traces: list[ToolInvokerTrace],
) -> type[Any]:
    class _TracingToolInvoker:
        def __init__(self, *args: Any, **kwargs: Any) -> None:
            self._wrapped = original_tool_invoker(*args, **kwargs)

        async def run_async(self, **kwargs: Any) -> dict[str, Any]:
            iteration = len(traces) + 1
            messages = kwargs.get("messages") or []
            incoming_calls = _summarize_haystack_tool_calls(messages)
            started = time.perf_counter()
            result = await self._wrapped.run_async(**kwargs)
            traces.append(
                ToolInvokerTrace(
                    iteration=iteration,
                    incoming_tool_calls=incoming_calls,
                    returned_tool_messages=_summarize_tool_messages(
                        result.get("tool_messages") or []
                    ),
                    duration_s=time.perf_counter() - started,
                )
            )
            return result

        def __getattr__(self, item: str) -> Any:
            return getattr(self._wrapped, item)

    return _TracingToolInvoker


def _dump_agentic_result(
    result: AgenticRunResult,
    *,
    show_prompts: bool,
    show_expected_shape: bool,
) -> None:
    print(f"{base.ANSI_BOLD}name{base.ANSI_RESET}: {result.name}")
    print(f"{base.ANSI_BOLD}status{base.ANSI_RESET}: {base._status_text(result.ok)}")
    print(f"{base.ANSI_BOLD}duration_s{base.ANSI_RESET}: {result.duration_s:.2f}")
    if show_expected_shape and result.expected_shape is not None:
        base._print_subheader("Expected Output Shape")
        print(json.dumps(result.expected_shape, indent=2, ensure_ascii=False))
    if result.error:
        base._print_subheader("Error")
        print(f"{base.ANSI_RED}{result.error}{base.ANSI_RESET}")
    if result.raw_text:
        base._print_subheader("Raw Text Prefix")
        if isinstance(result.raw_text, list):
            for idx, raw in enumerate(result.raw_text, start=1):
                print(f"{base.ANSI_YELLOW}[{idx}]{base.ANSI_RESET} {raw[:4000]}")
        else:
            print(result.raw_text[:4000])
    if result.parsed is not None:
        base._print_subheader("Parsed Output")
        print(json.dumps(result.parsed, indent=2, ensure_ascii=False, default=str))
    if show_prompts and result.system_prompt:
        base._print_subheader("System Prompt")
        print(result.system_prompt)
    if show_prompts and result.user_prompt:
        base._print_subheader("User Prompt Prefix")
        print(result.user_prompt[:4000])

    request_by_iteration = {trace.iteration: trace for trace in result.chat_requests}
    response_by_iteration = {trace.iteration: trace for trace in result.chat_responses}
    tool_by_iteration = {trace.iteration: trace for trace in result.tool_invocations}
    all_iterations = sorted(
        set(request_by_iteration) | set(response_by_iteration) | set(tool_by_iteration)
    )
    if not all_iterations:
        return

    base._print_subheader("Iteration Trace")
    for iteration in all_iterations:
        req = request_by_iteration.get(iteration)
        resp = response_by_iteration.get(iteration)
        tool = tool_by_iteration.get(iteration)
        print(
            f"{base.ANSI_CYAN}{base.ANSI_BOLD}"
            f"Iteration {iteration}"
            f"{base.ANSI_RESET}"
        )
        if req is not None:
            print(f"{base.ANSI_DIM}request{base.ANSI_RESET}")
            print("tool_names:", ", ".join(req.tool_names) or "<none>")
            print("tool_choice:", req.tool_choice)
            print("temperature:", req.temperature)
            print("max_tokens:", req.max_tokens)
            print("message_count:", req.message_count)
            print("chat_duration_s:", f"{(req.duration_s or 0.0):.2f}")
            if req.last_user_preview:
                print("last_user_preview:", req.last_user_preview)
            if req.last_assistant_preview:
                print("last_assistant_preview:", req.last_assistant_preview)
        if resp is not None:
            print(f"{base.ANSI_DIM}response{base.ANSI_RESET}")
            print("finish_reason:", resp.finish_reason)
            print("prompt_tokens:", resp.prompt_tokens)
            print("completion_tokens:", resp.completion_tokens)
            print("content_preview:", resp.content_preview)
            print(
                "tool_calls:",
                (
                    json.dumps(resp.tool_calls, indent=2, ensure_ascii=False)
                    if resp.tool_calls
                    else "<none>"
                ),
            )
        if tool is not None:
            print(f"{base.ANSI_DIM}tool_invoker{base.ANSI_RESET}")
            print(
                "incoming_tool_calls:",
                (
                    json.dumps(tool.incoming_tool_calls, indent=2, ensure_ascii=False)
                    if tool.incoming_tool_calls
                    else "<none>"
                ),
            )
            print(
                "returned_tool_messages:",
                (
                    json.dumps(
                        tool.returned_tool_messages, indent=2, ensure_ascii=False
                    )
                    if tool.returned_tool_messages
                    else "<none>"
                ),
            )
            print("tool_invoker_duration_s:", f"{(tool.duration_s or 0.0):.2f}")
        print()


async def _run_coverage_verification(
    args: argparse.Namespace,
    working_memory: dict[str, Any],
    denial_analysis: dict[str, Any],
    coverage_json: dict[str, Any],
) -> AgenticRunResult:
    from app.pipelines.process_single_claim_enhanced import (
        coverage as coverage_pkg,
    )
    from app.pipelines.process_single_claim_enhanced.coverage import (
        node as cov_mod,
    )
    from app.pipelines.process_single_claim_enhanced.prompts import (
        coverage_analysis_enhanced as coverage_prompts_mod,
    )
    from app.pipelines.process_single_claim_enhanced.tools import (
        runner as runner_mod,
    )

    generator = await _build_base_generator(args)
    executor = cov_mod.CoverageVerificationExecutor()
    executor.generator = generator
    executor.runner.generator = generator
    tool_traces: list[ToolInvokerTrace] = []
    original_tool_invoker = runner_mod.ToolInvoker
    runner_mod.ToolInvoker = _make_tracing_tool_invoker(
        original_tool_invoker, tool_traces
    )
    denied_line = base._normalize_denial_for_workflow(denial_analysis)[
        "denied_service_lines"
    ][0]
    matched_service_line = coverage_pkg.find_service_line(
        working_memory["service_lines"], denied_line["reference_id"]
    )
    normalized_line = coverage_pkg.to_legacy_coverage_line(matched_service_line)
    _line_result, selected_policy = base._pick_selected_policy(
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
        return AgenticRunResult(
            name="coverage_verification.executor.run_async",
            ok=True,
            duration_s=time.perf_counter() - start,
            raw_text=base._capture_raw_reply_texts(generator),
            expected_shape=coverage_pkg.CoverageVerificationOutput.model_json_schema(),
            parsed=parsed.model_dump(),
            system_prompt=prompts.system,
            user_prompt=user_prompt,
            chat_requests=generator.request_traces,
            chat_responses=generator.response_traces,
            tool_invocations=tool_traces,
        )
    except Exception as exc:
        return AgenticRunResult(
            name="coverage_verification.executor.run_async",
            ok=False,
            duration_s=time.perf_counter() - start,
            raw_text=base._capture_raw_reply_texts(generator),
            expected_shape=coverage_pkg.CoverageVerificationOutput.model_json_schema(),
            error=repr(exc),
            system_prompt=prompts.system,
            user_prompt=user_prompt,
            chat_requests=generator.request_traces,
            chat_responses=generator.response_traces,
            tool_invocations=tool_traces,
        )
    finally:
        runner_mod.ToolInvoker = original_tool_invoker


async def _run_service_line_agent(
    args: argparse.Namespace,
    service_line_ctx: dict[str, Any],
    coverage_json: dict[str, Any],
) -> AgenticRunResult:
    from app.pipelines.process_single_claim_enhanced import (
        service_lines as service_lines_pkg,
    )
    from app.pipelines.process_single_claim_enhanced.prompts import (
        service_line_enhanced as service_line_prompts_mod,
    )
    from app.pipelines.process_single_claim_enhanced.service_lines import (
        agent as sl_mod,
    )
    from app.pipelines.process_single_claim_enhanced.tools import (
        runner as runner_mod,
    )

    generator = await _build_base_generator(args)
    executor = sl_mod.ServiceLineAgentExecutor()
    executor.generator = generator
    executor.runner.generator = generator
    tool_traces: list[ToolInvokerTrace] = []
    original_tool_invoker = runner_mod.ToolInvoker
    runner_mod.ToolInvoker = _make_tracing_tool_invoker(
        original_tool_invoker, tool_traces
    )

    working_memory = service_line_ctx["MOCK_WORKING_MEMORY"]
    denial_analysis = service_line_ctx["MOCK_DENIAL_ANALYSIS"]
    denial = base._normalize_denial_for_workflow(denial_analysis)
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
    line_result, _selected_policy = base._pick_selected_policy(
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
        "overall_clinical_summary": base._build_ds_clinical_context_string(
            service_line_ctx
        )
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
        return AgenticRunResult(
            name="service_line_agent.executor.run_async",
            ok=True,
            duration_s=time.perf_counter() - start,
            raw_text=base._capture_raw_reply_texts(generator),
            expected_shape=sl_mod.ServiceLineRecommendationEnhanced.model_json_schema(),
            parsed=parsed.model_dump(),
            system_prompt=prompts.system,
            user_prompt=user_prompt,
            chat_requests=generator.request_traces,
            chat_responses=generator.response_traces,
            tool_invocations=tool_traces,
        )
    except Exception as exc:
        return AgenticRunResult(
            name="service_line_agent.executor.run_async",
            ok=False,
            duration_s=time.perf_counter() - start,
            raw_text=base._capture_raw_reply_texts(generator),
            expected_shape=sl_mod.ServiceLineRecommendationEnhanced.model_json_schema(),
            error=repr(exc),
            system_prompt=prompts.system,
            user_prompt=user_prompt,
            chat_requests=generator.request_traces,
            chat_responses=generator.response_traces,
            tool_invocations=tool_traces,
        )
    finally:
        runner_mod.ToolInvoker = original_tool_invoker


async def _main_async(args: argparse.Namespace) -> None:
    selected = _selected_components(args.components)
    working_memory, denial_analysis = base._load_working_memory_and_denial()
    service_line_ctx = base._load_service_line_notebook_context()
    coverage_json = base._load_coverage_json(args.coverage_json)

    claim_id, service_date, denial_summary = base._claim_context(
        working_memory,
        denial_analysis,
    )
    print("Base URL:", args.base_url)
    print("Model:", args.model)
    print("Claim ID:", claim_id)
    print("Service date:", service_date)
    print("Coverage JSON:", args.coverage_json)
    print("Components:", ", ".join(selected))
    print("Repeats:", args.repeats)
    print("Denial summary chars:", len(denial_summary))

    for run_idx in range(1, args.repeats + 1):
        for component_name in selected:
            if component_name == "coverage_verification":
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
            base._print_header(f"{result.name} [run {run_idx}/{args.repeats}]")
            _dump_agentic_result(
                result,
                show_prompts=args.show_prompts,
                show_expected_shape=args.show_expected_shape,
            )


def main() -> None:
    """Run the agentic inspection CLI."""
    args = _parse_args()
    base._configure_env(args)
    asyncio.run(_main_async(args))


if __name__ == "__main__":
    main()
