"""Compare version_sprint5 CoverageEvaluator with Haystack-native alternatives.

This script avoids importing package-level version_sprint5 modules that drag unrelated
pipeline dependencies (e.g. Elasticsearch).

Modes:
1) legacy: version_sprint5 CoverageEvaluator as-is (AgentRunner + LLMClientQwen3Azure)
2) haystack-manual: OpenAIChatGenerator + custom loop/tool handling
3) haystack-agent: OpenAIChatGenerator + Haystack Agent abstraction
"""

from __future__ import annotations

import argparse
import contextlib
import gc
import importlib
import json
import logging
import os
import sys
import time
import tracemalloc
import types
from collections import defaultdict
from contextvars import ContextVar
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Sequence, Tuple

from dotenv import load_dotenv

LOGGER = logging.getLogger("coverage_evaluator_haystack_compare")
_MODULE_CACHE: Dict[str, Any] | None = None
_LLM_PHASE: ContextVar[str] = ContextVar("llm_phase", default="unspecified")


@dataclass
class StyleProfile:
    name: str
    counters: Dict[str, int] = field(default_factory=lambda: defaultdict(int))
    llm_calls: List[Dict[str, Any]] = field(default_factory=list)
    tool_calls: List[Dict[str, Any]] = field(default_factory=list)
    llm_summary_calls: int = 0
    started_at: float = 0.0
    ended_at: float = 0.0
    rss_start_bytes: int = 0
    rss_end_bytes: int = 0
    py_heap_peak_bytes: int = 0
    py_heap_end_bytes: int = 0

    def begin(self) -> None:
        gc.collect()
        self.started_at = time.perf_counter()
        self.rss_start_bytes = _get_rss_bytes()
        tracemalloc.start()

    def end(self) -> None:
        self.ended_at = time.perf_counter()
        self.rss_end_bytes = _get_rss_bytes()
        current, peak = tracemalloc.get_traced_memory()
        self.py_heap_end_bytes = current
        self.py_heap_peak_bytes = peak
        tracemalloc.stop()

    def incr(self, key: str, amount: int = 1) -> None:
        self.counters[key] += amount

    def record_llm_call(self, record: Dict[str, Any]) -> None:
        self.llm_calls.append(record)

    def record_tool_call(self, record: Dict[str, Any]) -> None:
        self.tool_calls.append(record)

    def metrics(self) -> Dict[str, Any]:
        return {
            "style": self.name,
            "duration_seconds": round(self.ended_at - self.started_at, 3),
            "memory": {
                "rss_start_bytes": self.rss_start_bytes,
                "rss_end_bytes": self.rss_end_bytes,
                "rss_delta_bytes": self.rss_end_bytes - self.rss_start_bytes,
                "python_heap_peak_bytes": self.py_heap_peak_bytes,
                "python_heap_end_bytes": self.py_heap_end_bytes,
            },
            "llm": {
                "primary_call_count": self.counters.get("llm.primary_calls", 0),
                "summary_call_count_excluded": self.llm_summary_calls,
                "calls_with_response_format": self.counters.get(
                    "llm.calls_with_response_format", 0
                ),
                "calls_without_response_format": self.counters.get(
                    "llm.calls_without_response_format", 0
                ),
                "faulty_output_events": self.counters.get(
                    "llm.faulty_output_events", 0
                ),
                "structured_retry_attempts": self.counters.get(
                    "llm.structured_retry_attempts", 0
                ),
            },
            "tool_call_count": len(self.tool_calls),
            "function_calls": dict(sorted(self.counters.items())),
        }


class Patcher:
    def __init__(self):
        self._patches: List[Tuple[Any, str, Any]] = []

    def patch(self, obj: Any, attr: str, new_value: Any) -> None:
        original = getattr(obj, attr)
        self._patches.append((obj, attr, original))
        setattr(obj, attr, new_value)

    def restore(self) -> None:
        for obj, attr, original in reversed(self._patches):
            setattr(obj, attr, original)
        self._patches.clear()


@contextlib.contextmanager
def _profile_scope(profile: StyleProfile):
    profile.begin()
    try:
        yield
    finally:
        profile.end()


@contextlib.contextmanager
def _llm_phase(phase: str):
    token = _LLM_PHASE.set(phase)
    try:
        yield
    finally:
        _LLM_PHASE.reset(token)


def _truncate(text: Any, n: int = 600) -> str:
    s = str(text) if text is not None else ""
    s = s.replace("\n", " ").strip()
    return s[:n]


def _get_rss_bytes() -> int:
    try:
        import psutil  # type: ignore

        return int(psutil.Process().memory_info().rss)
    except Exception:
        pass

    try:
        import resource

        ru = resource.getrusage(resource.RUSAGE_SELF)
        # Linux: KB, macOS: bytes
        if sys.platform == "darwin":
            return int(ru.ru_maxrss)
        return int(ru.ru_maxrss) * 1024
    except Exception:
        return 0


def _bootstrap_paths() -> Tuple[Path, Path]:
    here = Path(__file__).resolve()
    v2_root = here.parents[1]
    repo_root = here.parents[5]
    return v2_root, repo_root


def _load_env(v2_root: Path, repo_root: Path) -> None:
    load_dotenv(v2_root / ".env", override=False)
    load_dotenv(repo_root / "service-ai-workflow" / ".env", override=False)
    load_dotenv(override=False)

    if not os.getenv("QWEN3_BASE_URL") and os.getenv("LLM_SERVICE_URL"):
        os.environ["QWEN3_BASE_URL"] = os.getenv("LLM_SERVICE_URL", "")
    if not os.getenv("QWEN3_API_KEY") and os.getenv("CHAT_OPENAI_API_KEY"):
        os.environ["QWEN3_API_KEY"] = os.getenv("CHAT_OPENAI_API_KEY", "")


def _ensure_pkg(name: str, path: Path) -> None:
    mod = sys.modules.get(name)
    if mod is None:
        pkg = types.ModuleType(name)
        pkg.__path__ = [str(path)]
        pkg.__package__ = name
        sys.modules[name] = pkg
        return
    if not hasattr(mod, "__path__"):
        mod.__path__ = []
    if str(path) not in mod.__path__:
        mod.__path__.append(str(path))


def _load_v2_modules(v2_root: Path) -> Dict[str, Any]:
    global _MODULE_CACHE
    if _MODULE_CACHE is not None:
        return _MODULE_CACHE

    components_root = v2_root / "components"
    cov_root = components_root / "coverage_evaluator"
    utils_root = v2_root / "utils"

    _ensure_pkg("components", components_root)
    _ensure_pkg("components.coverage_evaluator", cov_root)
    _ensure_pkg("utils", utils_root)

    mods = {
        "cov_component": importlib.import_module(
            "components.coverage_evaluator.component"
        ),
        "cov_models": importlib.import_module("components.coverage_evaluator.models"),
        "cov_tools": importlib.import_module("components.coverage_evaluator.tools"),
        "cov_utils": importlib.import_module("components.coverage_evaluator.utils"),
        "bm25": importlib.import_module("utils.bm25"),
    }
    _MODULE_CACHE = mods
    return mods


def _read_fixture(path: Path) -> Tuple[str, Dict[str, Any], Dict[str, Any]]:
    payload = json.loads(path.read_text(encoding="utf-8"))
    return payload["plan_id"], payload["working_memory"], payload["denial_analysis"]


def _extract_first_json_object(raw_text: str) -> str:
    text = (raw_text or "").strip()
    start = text.find("{")
    if start < 0:
        raise ValueError("No JSON object found")

    depth = 0
    in_string = False
    escape = False
    for i in range(start, len(text)):
        ch = text[i]
        if escape:
            escape = False
            continue
        if ch == "\\" and in_string:
            escape = True
            continue
        if ch == '"':
            in_string = not in_string
            continue
        if in_string:
            continue
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return text[start : i + 1]
    raise ValueError("Unbalanced JSON")


def _summarize(style_label: str, bundle: Dict[str, Any]) -> None:
    result = bundle.get("result", {})
    metrics = bundle.get("metrics", {})

    print("\n" + "=" * 88)
    print(style_label)
    print("=" * 88)
    print("error:", result.get("error"))
    pe = result.get("policy_evaluation") or {}
    lines = pe.get("lineResults") or []
    print("planId:", pe.get("planId"))
    print("lineResults:", len(lines))
    print("duration_seconds:", metrics.get("duration_seconds"))
    llm = metrics.get("llm", {})
    print("llm_primary_call_count:", llm.get("primary_call_count"))
    print("llm_summary_call_count_excluded:", llm.get("summary_call_count_excluded"))
    print("llm_calls_with_response_format:", llm.get("calls_with_response_format"))
    print(
        "llm_calls_without_response_format:", llm.get("calls_without_response_format")
    )
    print("llm_faulty_output_events:", llm.get("faulty_output_events"))
    print("llm_structured_retry_attempts:", llm.get("structured_retry_attempts"))
    print("tool_call_count:", metrics.get("tool_call_count"))

    mem = metrics.get("memory", {})
    print(
        "memory_rss_delta_mb:",
        round((mem.get("rss_delta_bytes", 0) or 0) / (1024 * 1024), 3),
    )
    print(
        "memory_py_heap_peak_mb:",
        round((mem.get("python_heap_peak_bytes", 0) or 0) / (1024 * 1024), 3),
    )

    for idx, line in enumerate(lines, start=1):
        print(
            f"{idx}. ref={line.get('referenceId')} cpt={line.get('procedureCode')} "
            f"outcome={line.get('coverageOutcome')} conf={line.get('confidence')}"
        )


def _instrument_policy_api_calls(
    mods: Dict[str, Any], profile: StyleProfile, patcher: Patcher
) -> None:
    cov_utils = mods["cov_utils"]
    cov_component = mods["cov_component"]

    def wrap_fetch_policies(orig: Callable[..., Any]) -> Callable[..., Any]:
        def _wrapped(*args, **kwargs):
            profile.incr("function.fetch_policies_from_api")
            return orig(*args, **kwargs)

        return _wrapped

    def wrap_fetch_policy_text(orig: Callable[..., Any]) -> Callable[..., Any]:
        def _wrapped(*args, **kwargs):
            profile.incr("function.fetch_policy_text")
            return orig(*args, **kwargs)

        return _wrapped

    patcher.patch(
        cov_utils,
        "fetch_policies_from_api",
        wrap_fetch_policies(cov_utils.fetch_policies_from_api),
    )
    patcher.patch(
        cov_utils,
        "fetch_policy_text",
        wrap_fetch_policy_text(cov_utils.fetch_policy_text),
    )

    # component.py imported function symbols directly; patch those refs too.
    patcher.patch(
        cov_component,
        "fetch_policies_from_api",
        wrap_fetch_policies(cov_component.fetch_policies_from_api),
    )
    patcher.patch(
        cov_component,
        "fetch_policy_text",
        wrap_fetch_policy_text(cov_component.fetch_policy_text),
    )


def _instrument_openai_completions_create(
    profile: StyleProfile,
    patcher: Patcher,
    backend: str,
) -> None:
    try:
        from openai.resources.chat import completions as openai_completions
    except Exception:
        LOGGER.warning("OpenAI completions instrumentation unavailable")
        return

    orig_create = openai_completions.Completions.create

    def _wrapped_create(self, *args, **kwargs):
        phase = _LLM_PHASE.get()
        profile.incr("llm.primary_calls")
        profile.incr("function.openai_chat_completions_create")
        messages = kwargs.get("messages")
        req_preview = _truncate(messages, 1200)
        model = kwargs.get("model")
        response_format_required = bool(kwargs.get("response_format"))
        if response_format_required:
            profile.incr("llm.calls_with_response_format")
        else:
            profile.incr("llm.calls_without_response_format")
        try:
            response = orig_create(self, *args, **kwargs)
            content = None
            tool_names: List[str] = []
            try:
                msg = response.choices[0].message
                content = msg.content
                for tc in msg.tool_calls or []:
                    fn = getattr(tc, "function", None)
                    nm = getattr(fn, "name", None)
                    if nm:
                        tool_names.append(nm)
            except Exception:
                pass

            profile.record_llm_call(
                {
                    "phase": phase,
                    "backend": backend,
                    "model": model,
                    "request_preview": req_preview,
                    "response_preview": _truncate(content, 1200),
                    "response_format_required": response_format_required,
                    "tool_calls_requested": tool_names,
                    "error": None,
                }
            )
            return response
        except Exception as exc:
            profile.record_llm_call(
                {
                    "phase": phase,
                    "backend": backend,
                    "model": model,
                    "request_preview": req_preview,
                    "response_preview": "",
                    "response_format_required": response_format_required,
                    "tool_calls_requested": [],
                    "error": str(exc),
                }
            )
            raise

    patcher.patch(openai_completions.Completions, "create", _wrapped_create)


def _build_haystack_generator() -> Any:
    from haystack.components.generators.chat import OpenAIChatGenerator
    from haystack.utils import Secret

    model_name = os.getenv("GPT_MODEL_NAME") or "inclusionAI/Qwen3-32B-AWorld"
    api_key = (
        os.getenv("CHAT_OPENAI_API_KEY") or os.getenv("QWEN3_API_KEY") or "not-used"
    )
    base_url = os.getenv("LLM_SERVICE_URL") or os.getenv("QWEN3_BASE_URL")

    return OpenAIChatGenerator(
        model=model_name,
        api_key=Secret.from_token(api_key),
        api_base_url=base_url,
    )


def _instrument_haystack_generator_calls(
    generator: Any,
    profile: StyleProfile,
    patcher: Patcher,
    backend: str,
) -> None:
    orig_run = generator.run

    def _wrapped_run(*args, **kwargs):
        phase = _LLM_PHASE.get()
        profile.incr("function.haystack_generator_run")
        messages = kwargs.get("messages")
        generation_kwargs = kwargs.get("generation_kwargs", {}) or {}
        req_preview = _truncate(messages, 1200)
        model = getattr(generator, "model", None)

        try:
            out = orig_run(*args, **kwargs)
            replies = out.get("replies") or []
            reply = replies[0] if replies else None
            reply_text = getattr(reply, "text", None) if reply else None
            tool_names: List[str] = []
            if reply is not None:
                try:
                    for tc in getattr(reply, "tool_calls", None) or []:
                        if isinstance(tc, dict):
                            tool_names.append(
                                tc.get("function", {}).get("name")
                                or tc.get("name")
                                or ""
                            )
                        else:
                            fn = getattr(tc, "function", None)
                            nm = getattr(fn, "name", None) or getattr(tc, "name", None)
                            tool_names.append(nm or "")
                except Exception:
                    pass
            profile.record_llm_call(
                {
                    "phase": phase,
                    "backend": f"{backend}-generator-surface",
                    "model": model,
                    "request_preview": req_preview,
                    "generation_kwargs_preview": _truncate(generation_kwargs, 800),
                    "response_preview": _truncate(reply_text, 1200),
                    "response_format_required": bool(
                        generation_kwargs.get("response_format")
                    ),
                    "tool_calls_requested": [x for x in tool_names if x],
                    "error": None,
                }
            )
            return out
        except Exception as exc:
            profile.record_llm_call(
                {
                    "phase": phase,
                    "backend": backend,
                    "model": model,
                    "request_preview": req_preview,
                    "generation_kwargs_preview": _truncate(generation_kwargs, 800),
                    "response_preview": "",
                    "response_format_required": bool(
                        generation_kwargs.get("response_format")
                    ),
                    "tool_calls_requested": [],
                    "error": str(exc),
                }
            )
            raise

    patcher.patch(generator, "run", _wrapped_run)


def run_legacy(
    v2_root: Path,
    plan_id: str,
    working_memory: Dict[str, Any],
    denial_analysis: Dict[str, Any],
    profile: StyleProfile,
) -> Dict[str, Any]:
    mods = _load_v2_modules(v2_root)
    CoverageEvaluator = mods["cov_component"].CoverageEvaluator

    patcher = Patcher()
    _instrument_policy_api_calls(mods, profile, patcher)
    _instrument_openai_completions_create(profile, patcher, backend="legacy")

    evaluator = CoverageEvaluator(plan_id=plan_id)

    try:
        with _llm_phase("legacy.run"):
            return evaluator.run(
                working_memory=working_memory, denial_analysis=denial_analysis
            )
    finally:
        patcher.restore()


def _to_haystack_messages(messages: Sequence[Dict[str, str]]) -> List[Any]:
    from haystack.dataclasses import ChatMessage

    converted: List[Any] = []
    for m in messages:
        role = m.get("role", "user")
        text = m.get("content", "")
        if role == "system":
            converted.append(ChatMessage.from_system(text))
        elif role == "assistant":
            converted.append(ChatMessage.from_assistant(text))
        else:
            converted.append(ChatMessage.from_user(text))
    return converted


def _extract_reply_text(reply: Any) -> str:
    return (getattr(reply, "text", None) or "").strip()


def _extract_reply_tool_calls(reply: Any) -> List[Dict[str, Any]]:
    candidates: Any = getattr(reply, "tool_calls", None)
    if not candidates:
        meta = getattr(reply, "meta", None) or {}
        candidates = meta.get("tool_calls") or meta.get("toolCalls")
    if not candidates:
        return []

    output: List[Dict[str, Any]] = []
    for call in candidates:
        if isinstance(call, dict):
            fn = call.get("function", {})
            name = fn.get("name") or call.get("name")
            args_raw = fn.get("arguments") or call.get("arguments") or "{}"
        else:
            fn = getattr(call, "function", None)
            name = getattr(fn, "name", None) or getattr(call, "name", None)
            args_raw = (
                getattr(fn, "arguments", None)
                or getattr(call, "arguments", None)
                or "{}"
            )

        try:
            args = args_raw if isinstance(args_raw, dict) else json.loads(str(args_raw))
        except Exception:
            args = {}
        output.append({"name": name, "arguments": args})
    return output


def _haystack_chat(
    generator: Any,
    messages: Sequence[Dict[str, str]],
    *,
    temperature: float = 0.0,
    max_tokens: Optional[int] = None,
    tools: Optional[List[Dict[str, Any]]] = None,
    tool_choice: Optional[Any] = None,
    response_schema: Optional[Dict[str, Any]] = None,
    phase: str = "haystack.chat",
) -> Any:
    kwargs: Dict[str, Any] = {"temperature": temperature}
    if max_tokens is not None:
        kwargs["max_tokens"] = max_tokens
    if tools is not None:
        kwargs["tools"] = tools
    if tool_choice is not None:
        kwargs["tool_choice"] = tool_choice
    if response_schema is not None:
        kwargs["response_format"] = {
            "type": "json_schema",
            "json_schema": {
                "name": "response",
                "strict": True,
                "schema": response_schema,
            },
        }

    with _llm_phase(phase):
        resp = generator.run(
            messages=_to_haystack_messages(messages), generation_kwargs=kwargs
        )
    replies = resp.get("replies") or []
    if not replies:
        raise RuntimeError("No reply from Haystack generator")
    return replies[0]


def _select_policy_with_haystack(
    *,
    PolicySelectionOutput: Any,
    prompts: Any,
    denial_context_fn: Callable[[Dict[str, Any], str], str],
    generator: Any,
    catalog: Any,
    denied_line: Dict[str, Any],
    denial_analysis: Dict[str, Any],
) -> Tuple[Optional[Any], str]:
    if not catalog.entries:
        return None, "catalog is empty"

    cpt = (denied_line.get("procedureCode") or "")[:5].upper()
    dx_codes: List[str] = denied_line.get("diagnosisCodes") or []
    ref_id = denied_line.get("referenceId", "unknown")

    candidates = [
        e for e in catalog.entries if cpt in [code.upper() for code in e.hcpcs_codes]
    ]
    if not candidates:
        return None, f"no candidate lists CPT {cpt}"
    if len(candidates) == 1:
        return candidates[0], f"single candidate fast path ({candidates[0].policy_id})"

    policy_lines: List[str] = []
    for idx, ent in enumerate(candidates, start=1):
        dx_match_count = sum(
            1
            for dx in dx_codes
            if dx.upper() in [c.upper() for c in ent.icd10_cm_codes]
        )
        policy_lines.append(
            f"{idx}. policy_id={ent.policy_id!r} name={ent.name or 'N/A'!r} "
            f"plan_policy_id={ent.plan_policy_id!r} effective={ent.date_effective or 'N/A'} "
            f"expiration={ent.date_expiration or 'open'} hcpcs_count={len(ent.hcpcs_codes)} "
            f"icd10_count={len(ent.icd10_cm_codes)} dx_matches={dx_match_count}"
        )

    user_msg = prompts.user_template.format(
        procedure_code=cpt,
        diagnosis_codes=", ".join(dx_codes) if dx_codes else "none",
        date_of_service=catalog.date_of_service or "unknown",
        denial_context=denial_context_fn(denial_analysis, ref_id),
        policies_summary="\n".join(policy_lines),
    )
    messages = [
        {"role": "system", "content": prompts.system},
        {"role": "user", "content": user_msg},
    ]

    try:
        reply = _haystack_chat(
            generator,
            messages,
            temperature=0.0,
            max_tokens=3200,
            response_schema=PolicySelectionOutput.model_json_schema(),
            phase="haystack.policy_selection",
        )
        payload = json.loads(_extract_first_json_object(_extract_reply_text(reply)))
        selected = PolicySelectionOutput.model_validate(payload)
        for ent in candidates:
            if ent.policy_id == selected.selected_policy_id:
                return ent, selected.rationale
        return (
            candidates[0],
            f"unknown selected_policy_id={selected.selected_policy_id}; fallback",
        )
    except Exception as exc:
        return (
            candidates[0],
            f"haystack selection failure ({type(exc).__name__}: {exc}); fallback",
        )


def _build_haystack_agent_adapter(
    generator: Any,
    system_prompt: str,
    tool_executor: Callable[[str, Dict[str, Any]], Any],
    profile: StyleProfile,
) -> Callable[[str], str]:
    from haystack.components.agents import Agent
    from haystack.dataclasses import ChatMessage
    from haystack.tools import tool as tool_decorator

    @tool_decorator
    def search_policy_text(query: str, top_k: int = 5) -> str:
        profile.incr("function.tool.search_policy_text")
        result = tool_executor("search_policy_text", {"query": query, "top_k": top_k})
        profile.record_tool_call(
            {
                "source": "haystack-agent",
                "tool_name": "search_policy_text",
                "args": {"query": query, "top_k": top_k},
                "result_preview": _truncate(result, 1200),
            }
        )
        return json.dumps(result, ensure_ascii=False)

    @tool_decorator
    def check_code_coverage(procedure_code: str, diagnosis_codes: list[str]) -> str:
        profile.incr("function.tool.check_code_coverage")
        result = tool_executor(
            "check_code_coverage",
            {"procedure_code": procedure_code, "diagnosis_codes": diagnosis_codes},
        )
        profile.record_tool_call(
            {
                "source": "haystack-agent",
                "tool_name": "check_code_coverage",
                "args": {
                    "procedure_code": procedure_code,
                    "diagnosis_codes": diagnosis_codes,
                },
                "result_preview": _truncate(result, 1200),
            }
        )
        return json.dumps(result, ensure_ascii=False)

    agent = Agent(
        chat_generator=generator,
        tools=[search_policy_text, check_code_coverage],
        system_prompt=system_prompt,
        max_agent_steps=6,
        exit_conditions=["text"],
    )

    def _run_agent(user_prompt: str) -> str:
        profile.incr("function.agent.run")
        with _llm_phase("haystack.agent.run"):
            out = agent.run(messages=[ChatMessage.from_user(user_prompt)])
        if isinstance(out, dict):
            for key in ("messages", "replies", "output", "results", "answer"):
                value = out.get(key)
                if not value:
                    continue
                if isinstance(value, list):
                    last = value[-1]
                    return getattr(last, "text", None) or str(last)
                return str(value)
        return str(out)

    return _run_agent


def _parse_structured_with_retries(
    *,
    profile: StyleProfile,
    call_fn: Callable[[int, Optional[str]], str],
    model_cls: Any,
    max_attempts: int = 3,
) -> Any:
    last_err: Optional[str] = None
    for attempt in range(1, max_attempts + 1):
        raw_text = call_fn(attempt, last_err)
        try:
            payload = json.loads(_extract_first_json_object(raw_text))
            return model_cls.model_validate(payload)
        except Exception as exc:
            last_err = str(exc)
            profile.incr("llm.faulty_output_events")
            if attempt < max_attempts:
                profile.incr("llm.structured_retry_attempts")

    raise RuntimeError(
        f"Structured parse failed after {max_attempts} attempts: {last_err}"
    )


def _verify_with_haystack(
    *,
    CoverageVerificationOutput: Any,
    PolicyTextVerification: Any,
    COVERAGE_VERIFIER_TOOLS: List[Dict[str, Any]],
    build_coverage_verifier_executor: Callable[[Any, Dict[str, Any]], Any],
    PolicyBM25Retriever: Any,
    verification_prompts: Any,
    denial_context_fn: Callable[[Dict[str, Any], str], str],
    generator: Any,
    line: Dict[str, Any],
    selected_entry: Any,
    code_support: Any,
    denial_analysis: Dict[str, Any],
    mode: str,
    profile: StyleProfile,
) -> Any:
    ref_id = line.get("referenceId", "unknown")

    if selected_entry is None or not selected_entry.policy_text:
        return PolicyTextVerification(
            policy_text_available=False, adjusted_outcome=None, adjusted_confidence=None
        )

    try:
        bm25 = PolicyBM25Retriever(selected_entry.policy_text)
    except Exception:
        return PolicyTextVerification(
            policy_text_available=False, adjusted_outcome=None, adjusted_confidence=None
        )

    selected_entry_dict = selected_entry.model_dump(
        include={"policy_id", "name", "plan_policy_id", "hcpcs_codes", "icd10_cm_codes"}
    )
    tool_executor = build_coverage_verifier_executor(bm25, selected_entry_dict)

    cpt_code = (line.get("procedureCode") or "")[:5]
    dx_codes: List[str] = line.get("diagnosisCodes") or []
    denial_context = denial_context_fn(denial_analysis, ref_id)

    if code_support:
        prescreen = (
            f"CPT {cpt_code}: {'found' if code_support.cpt_supported else 'NOT found'} in HCPCS list. "
            f"DX matched: {code_support.matched_dx_codes or 'none'}"
        )
    else:
        prescreen = "Code-list pre-screen: skipped (no policy selected)"

    user_message = verification_prompts.user_template.format(
        procedure_code=cpt_code,
        diagnosis_codes=", ".join(dx_codes),
        policy_name=selected_entry.name or selected_entry.plan_policy_id,
        policy_plan_id=selected_entry.plan_policy_id,
        date_effective=selected_entry.date_effective or "N/A",
        date_expiration=selected_entry.date_expiration or "open",
        denial_context=denial_context,
        prescreen_result=prescreen,
    )

    if mode == "agent":
        try:
            run_agent = _build_haystack_agent_adapter(
                generator=generator,
                system_prompt=verification_prompts.system,
                tool_executor=tool_executor,
                profile=profile,
            )
            base_prompt = (
                user_message
                + "\n\nReturn ONLY one JSON object with fields: reasoning, policy_evidence, "
                "supported_by_policy_text, adjusted_outcome, adjusted_confidence."
            )

            def _agent_structured_call(attempt: int, prev_err: Optional[str]) -> str:
                prompt = base_prompt
                if attempt > 1:
                    prompt += (
                        "\n\nYour previous output failed JSON validation. "
                        f"Error: {prev_err}. "
                        "Retry and return ONLY valid JSON with the required fields."
                    )
                return run_agent(prompt)

            parsed = _parse_structured_with_retries(
                profile=profile,
                call_fn=_agent_structured_call,
                model_cls=CoverageVerificationOutput,
                max_attempts=3,
            )
            return PolicyTextVerification(
                policy_text_available=True,
                reasoning=parsed.reasoning,
                policy_evidence=parsed.policy_evidence,
                adjusted_outcome=parsed.adjusted_outcome,
                adjusted_confidence=parsed.adjusted_confidence,
            )
        except Exception as exc:
            return PolicyTextVerification(
                policy_text_available=True,
                reasoning=f"Haystack Agent verification failed: {exc}",
                adjusted_outcome=None,
                adjusted_confidence=None,
            )

    messages: List[Dict[str, str]] = [
        {"role": "system", "content": verification_prompts.system},
        {"role": "user", "content": user_message},
    ]

    for _ in range(5):
        reply = _haystack_chat(
            generator,
            messages,
            temperature=0.0,
            max_tokens=3200,
            tools=COVERAGE_VERIFIER_TOOLS,
            tool_choice="auto",
            phase="haystack.verification.tool_loop",
        )
        assistant_text = _extract_reply_text(reply)
        tool_calls = _extract_reply_tool_calls(reply)
        if assistant_text:
            messages.append({"role": "assistant", "content": assistant_text})
        if not tool_calls:
            break

        for call in tool_calls:
            tool_name = call.get("name")
            args = call.get("arguments") or {}
            if tool_name == "search_policy_text":
                profile.incr("function.tool.search_policy_text")
            elif tool_name == "check_code_coverage":
                profile.incr("function.tool.check_code_coverage")
            else:
                profile.incr("function.tool.unknown")

            tool_result = tool_executor(tool_name, args)
            profile.record_tool_call(
                {
                    "source": "haystack-manual",
                    "tool_name": tool_name,
                    "args": args,
                    "result_preview": _truncate(tool_result, 1200),
                }
            )
            messages.append(
                {
                    "role": "user",
                    "content": (
                        f"Tool result [{tool_name}] for args={json.dumps(args)}:\n"
                        f"{json.dumps(tool_result, ensure_ascii=False)}\n"
                        "Continue and use this in your final verdict."
                    ),
                }
            )

    messages.append(
        {
            "role": "user",
            "content": (
                "Return ONLY one JSON object with fields: reasoning, policy_evidence, "
                "supported_by_policy_text, adjusted_outcome, adjusted_confidence."
            ),
        }
    )

    try:

        def _manual_structured_call(attempt: int, prev_err: Optional[str]) -> str:
            local_messages = list(messages)
            if attempt > 1:
                local_messages.append(
                    {
                        "role": "user",
                        "content": (
                            "Your previous response failed JSON validation. "
                            f"Error: {prev_err}. "
                            "Return ONLY a valid JSON object that matches the requested fields."
                        ),
                    }
                )
            final_reply = _haystack_chat(
                generator,
                local_messages,
                temperature=0.0,
                max_tokens=3200,
                response_schema=CoverageVerificationOutput.model_json_schema(),
                phase="haystack.verification.final_structured",
            )
            return _extract_reply_text(final_reply)

        parsed = _parse_structured_with_retries(
            profile=profile,
            call_fn=_manual_structured_call,
            model_cls=CoverageVerificationOutput,
            max_attempts=3,
        )
        return PolicyTextVerification(
            policy_text_available=True,
            reasoning=parsed.reasoning,
            policy_evidence=parsed.policy_evidence,
            adjusted_outcome=parsed.adjusted_outcome,
            adjusted_confidence=parsed.adjusted_confidence,
        )
    except Exception as exc:
        return PolicyTextVerification(
            policy_text_available=True,
            reasoning=f"Haystack manual-loop verification failed: {exc}",
            adjusted_outcome=None,
            adjusted_confidence=None,
        )


def _run_haystack_path(
    *,
    v2_root: Path,
    plan_id: str,
    working_memory: Dict[str, Any],
    denial_analysis: Dict[str, Any],
    verification_mode: str,
    profile: StyleProfile,
) -> Dict[str, Any]:
    mods = _load_v2_modules(v2_root)
    cov_component = mods["cov_component"]
    cov_models = mods["cov_models"]
    cov_tools = mods["cov_tools"]
    cov_utils = mods["cov_utils"]
    bm25_mod = mods["bm25"]

    CoverageEvaluator = cov_component.CoverageEvaluator
    extract_denied_lines_from_analysis = cov_utils.extract_denied_lines_from_analysis
    MedicalPolicyAgentOutput = cov_models.MedicalPolicyAgentOutput
    PolicyCatalog = cov_models.PolicyCatalog
    CoverageVerificationOutput = cov_models.CoverageVerificationOutput
    PolicyTextVerification = cov_models.PolicyTextVerification
    PolicySelectionOutput = cov_models.PolicySelectionOutput
    COVERAGE_VERIFIER_TOOLS = cov_tools.COVERAGE_VERIFIER_TOOLS
    build_coverage_verifier_executor = cov_tools.build_coverage_verifier_executor
    PolicyBM25Retriever = bm25_mod.PolicyBM25Retriever

    patcher = Patcher()
    _instrument_policy_api_calls(mods, profile, patcher)
    _instrument_openai_completions_create(
        profile,
        patcher,
        backend=f"haystack-{verification_mode}",
    )

    evaluator = CoverageEvaluator(plan_id=plan_id)
    generator = _build_haystack_generator()
    _instrument_haystack_generator_calls(
        generator=generator,
        profile=profile,
        patcher=patcher,
        backend=f"haystack-{verification_mode}",
    )

    try:
        denied_lines = extract_denied_lines_from_analysis(
            working_memory, denial_analysis
        )
        empty_catalog = PolicyCatalog(
            plan_id=plan_id,
            date_of_service=working_memory.get("service_date"),
            entries=[],
        )
        if not denied_lines:
            return {
                "policy_evaluation": {"planId": plan_id, "lineResults": []},
                "policy_catalog": empty_catalog.model_dump(),
                "policy_text": None,
                "error": "No denied service lines to evaluate",
            }

        date_of_service = working_memory.get("service_date")
        cpt_codes = list(
            {
                (line.get("procedureCode") or "")[:5]
                for line in denied_lines
                if (line.get("procedureCode") or "").strip()
            }
        )
        catalog = evaluator._fetch_all_policies_with_texts(cpt_codes, date_of_service)

        line_results: List[Any] = []
        for line in denied_lines:
            selected_entry, rationale = _select_policy_with_haystack(
                PolicySelectionOutput=PolicySelectionOutput,
                prompts=evaluator.prompts,
                denial_context_fn=evaluator._denial_context,
                generator=generator,
                catalog=catalog,
                denied_line=line,
                denial_analysis=denial_analysis,
            )

            cpt = (line.get("procedureCode") or "")[:5].upper()
            candidate_count = sum(
                1
                for e in catalog.entries
                if cpt in [code.upper() for code in e.hcpcs_codes]
            )

            result = evaluator._evaluate_line(
                line,
                selected_entry,
                rationale=rationale,
                candidate_count=candidate_count,
            )

            verification = _verify_with_haystack(
                CoverageVerificationOutput=CoverageVerificationOutput,
                PolicyTextVerification=PolicyTextVerification,
                COVERAGE_VERIFIER_TOOLS=COVERAGE_VERIFIER_TOOLS,
                build_coverage_verifier_executor=build_coverage_verifier_executor,
                PolicyBM25Retriever=PolicyBM25Retriever,
                verification_prompts=evaluator.verification_prompts,
                denial_context_fn=evaluator._denial_context,
                generator=generator,
                line=line,
                selected_entry=selected_entry,
                code_support=result.policyCodeSupport,
                denial_analysis=denial_analysis,
                mode=verification_mode,
                profile=profile,
            )

            update: Dict[str, Any] = {"policyTextVerification": verification}
            if verification.adjusted_outcome:
                update["coverageOutcome"] = verification.adjusted_outcome
                if verification.adjusted_confidence is not None:
                    update["confidence"] = verification.adjusted_confidence

            line_results.append(result.model_copy(update=update))

        output = MedicalPolicyAgentOutput(planId=plan_id, lineResults=line_results)
        policy_texts = [e.policy_text for e in catalog.entries if e.policy_text]
        combined_policy_text = (
            ("\n\n" + "=" * 80 + "\n\n").join(policy_texts) if policy_texts else None
        )

        return {
            "policy_evaluation": output.model_dump(),
            "policy_catalog": catalog.model_dump(),
            "policy_text": combined_policy_text,
            "error": None,
        }
    finally:
        patcher.restore()


def run_haystack_manual(
    v2_root: Path,
    plan_id: str,
    working_memory: Dict[str, Any],
    denial_analysis: Dict[str, Any],
    profile: StyleProfile,
) -> Dict[str, Any]:
    return _run_haystack_path(
        v2_root=v2_root,
        plan_id=plan_id,
        working_memory=working_memory,
        denial_analysis=denial_analysis,
        verification_mode="manual",
        profile=profile,
    )


def run_haystack_agent(
    v2_root: Path,
    plan_id: str,
    working_memory: Dict[str, Any],
    denial_analysis: Dict[str, Any],
    profile: StyleProfile,
) -> Dict[str, Any]:
    return _run_haystack_path(
        v2_root=v2_root,
        plan_id=plan_id,
        working_memory=working_memory,
        denial_analysis=denial_analysis,
        verification_mode="agent",
        profile=profile,
    )


def _llm_generate_call_summaries(
    call_records: List[Dict[str, Any]],
    *,
    max_calls: int,
    enabled: bool,
) -> Tuple[List[Dict[str, Any]], int]:
    if not enabled or not call_records:
        return call_records, 0

    summarizer = _build_haystack_generator()
    summarized: List[Dict[str, Any]] = []
    summary_calls = 0

    for idx, rec in enumerate(call_records):
        if idx >= max_calls:
            rec_copy = dict(rec)
            rec_copy["llm_call_summary"] = (
                "Skipped: max summarized calls limit reached."
            )
            summarized.append(rec_copy)
            continue

        summary_prompt = (
            "You are summarizing one LLM call for engineering diagnostics. "
            "Write 3 concise bullets: (1) probable intent, (2) notable output behavior, "
            "(3) potential risk/failure mode.\n\n"
            f"Phase: {rec.get('phase')}\n"
            f"Backend: {rec.get('backend')}\n"
            f"Request: {rec.get('request_preview')}\n"
            f"Response: {rec.get('response_preview')}\n"
            f"Error: {rec.get('error')}\n"
        )

        try:
            response = summarizer.run(
                messages=_to_haystack_messages(
                    [
                        {
                            "role": "system",
                            "content": "Return plain text bullets only.",
                        },
                        {"role": "user", "content": summary_prompt},
                    ]
                ),
                generation_kwargs={"temperature": 0.0, "max_tokens": 220},
            )
            replies = response.get("replies") or []
            text = getattr(replies[0], "text", "") if replies else ""
            summary_calls += 1
            rec_copy = dict(rec)
            rec_copy["llm_call_summary"] = _truncate(text, 1200)
            summarized.append(rec_copy)
        except Exception as exc:
            rec_copy = dict(rec)
            rec_copy["llm_call_summary"] = f"Summary generation failed: {exc}"
            summarized.append(rec_copy)

    return summarized, summary_calls


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--mode",
        choices=["legacy", "haystack-manual", "haystack-agent", "both"],
        default="both",
    )
    parser.add_argument(
        "--fixture",
        default="",
        help="Path to fixture JSON (defaults to experiments/mock_coverage_input.json)",
    )
    parser.add_argument("--plan-id", default="", help="Override plan ID from fixture")
    parser.add_argument(
        "--output-json", default="", help="Optional output path for result payload"
    )
    parser.add_argument(
        "--log-level", default="INFO", choices=["DEBUG", "INFO", "WARNING", "ERROR"]
    )
    parser.add_argument(
        "--disable-llm-call-summaries",
        action="store_true",
        help="Disable secondary LLM-generated summaries of each primary LLM call.",
    )
    parser.add_argument(
        "--max-summarized-calls",
        type=int,
        default=50,
        help="Maximum number of primary calls to summarize via LLM per style.",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    logging.basicConfig(
        level=getattr(logging, args.log_level),
        format="%(levelname)s:%(name)s:%(message)s",
    )
    for noisy in ("httpx", "openai", "urllib3", "httpcore"):
        logging.getLogger(noisy).setLevel(logging.WARNING)

    v2_root, repo_root = _bootstrap_paths()
    _load_env(v2_root, repo_root)

    fixture_path = (
        Path(args.fixture).resolve()
        if args.fixture
        else v2_root / "experiments" / "mock_coverage_input.json"
    )
    plan_id, working_memory, denial_analysis = _read_fixture(fixture_path)
    if args.plan_id:
        plan_id = args.plan_id

    results: Dict[str, Any] = {
        "metadata": {
            "mode": args.mode,
            "fixture": str(fixture_path),
            "plan_id": plan_id,
            "claim_id": working_memory.get("claim_id_nbr"),
            "notes": [
                "primary LLM call counts exclude LLM call-summary post-processing",
                "llm_call_details include request/response previews and LLM-generated summaries",
                "function_calls tracks key functions, tools, and LLM client invocations",
                "tool_call_details capture tool args/results previews per style",
                "response_format and structured-retry stats are included in llm metrics",
            ],
        }
    }

    enable_llm_call_summaries = not args.disable_llm_call_summaries

    if args.mode in {"legacy", "both"}:
        try:
            profile = StyleProfile(name="legacy")
            with _profile_scope(profile):
                result = run_legacy(
                    v2_root, plan_id, working_memory, denial_analysis, profile
                )
            llm_calls_with_summaries, summary_calls = _llm_generate_call_summaries(
                profile.llm_calls,
                max_calls=args.max_summarized_calls,
                enabled=enable_llm_call_summaries,
            )
            profile.llm_summary_calls = summary_calls
            bundle = {
                "result": result,
                "metrics": profile.metrics(),
                "llm_call_details": llm_calls_with_summaries,
                "tool_call_details": profile.tool_calls,
            }
            results["legacy"] = bundle
            _summarize("LEGACY: CoverageEvaluator (existing version_sprint5)", bundle)
        except Exception as exc:
            results["legacy"] = {
                "result": {"error": str(exc)},
                "metrics": {},
                "llm_call_details": [],
                "tool_call_details": [],
            }
            LOGGER.error("Legacy path failed: %s", exc)

    if args.mode in {"haystack-manual", "both"}:
        try:
            profile = StyleProfile(name="haystack-manual")
            with _profile_scope(profile):
                result = run_haystack_manual(
                    v2_root, plan_id, working_memory, denial_analysis, profile
                )
            llm_calls_with_summaries, summary_calls = _llm_generate_call_summaries(
                profile.llm_calls,
                max_calls=args.max_summarized_calls,
                enabled=enable_llm_call_summaries,
            )
            profile.llm_summary_calls = summary_calls
            bundle = {
                "result": result,
                "metrics": profile.metrics(),
                "llm_call_details": llm_calls_with_summaries,
                "tool_call_details": profile.tool_calls,
            }
            results["haystack_manual"] = bundle
            _summarize(
                "HAYSTACK MANUAL LOOP: OpenAIChatGenerator + custom loop", bundle
            )
        except Exception as exc:
            results["haystack_manual"] = {
                "result": {"error": str(exc)},
                "metrics": {},
                "llm_call_details": [],
                "tool_call_details": [],
            }
            LOGGER.error("Haystack manual path failed: %s", exc)

    if args.mode in {"haystack-agent", "both"}:
        try:
            profile = StyleProfile(name="haystack-agent")
            with _profile_scope(profile):
                result = run_haystack_agent(
                    v2_root, plan_id, working_memory, denial_analysis, profile
                )
            llm_calls_with_summaries, summary_calls = _llm_generate_call_summaries(
                profile.llm_calls,
                max_calls=args.max_summarized_calls,
                enabled=enable_llm_call_summaries,
            )
            profile.llm_summary_calls = summary_calls
            bundle = {
                "result": result,
                "metrics": profile.metrics(),
                "llm_call_details": llm_calls_with_summaries,
                "tool_call_details": profile.tool_calls,
            }
            results["haystack_agent"] = bundle
            _summarize(
                "HAYSTACK AGENT: OpenAIChatGenerator + Agent abstraction", bundle
            )
        except Exception as exc:
            results["haystack_agent"] = {
                "result": {"error": str(exc)},
                "metrics": {},
                "llm_call_details": [],
                "tool_call_details": [],
            }
            LOGGER.error("Haystack agent path failed: %s", exc)

    if args.mode == "both":
        legacy_lines = (
            (results.get("legacy") or {})
            .get("result", {})
            .get("policy_evaluation", {})
            .get("lineResults", [])
        )
        manual_lines = (
            (results.get("haystack_manual") or {})
            .get("result", {})
            .get("policy_evaluation", {})
            .get("lineResults", [])
        )
        agent_lines = (
            (results.get("haystack_agent") or {})
            .get("result", {})
            .get("policy_evaluation", {})
            .get("lineResults", [])
        )

        print("\n" + "=" * 88)
        print("OUTCOME COMPARISON")
        print("=" * 88)
        print("legacy lines:", len(legacy_lines))
        print("haystack-manual lines:", len(manual_lines))
        print("haystack-agent lines:", len(agent_lines))

        n = min(len(legacy_lines), len(manual_lines), len(agent_lines))
        for idx in range(n):
            l = legacy_lines[idx]
            m = manual_lines[idx]
            a = agent_lines[idx]
            print(
                f"line {idx + 1}: legacy={l.get('coverageOutcome')} | "
                f"manual={m.get('coverageOutcome')} | agent={a.get('coverageOutcome')}"
            )

    if args.output_json:
        out_path = Path(args.output_json).resolve()
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(
            json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8"
        )
        print(f"\nWrote result JSON: {out_path}")


if __name__ == "__main__":
    main()
