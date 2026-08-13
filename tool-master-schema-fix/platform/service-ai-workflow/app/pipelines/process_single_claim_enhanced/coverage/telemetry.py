"""Telemetry helpers for enhanced coverage-analysis subcomponents."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from haystack import tracing

from app.observability.context import get_llm_metrics
from app.observability.haystack_tracer import HaystackExecutionTracer


def llm_metrics_snapshot() -> dict[str, float | int]:
    """Return a snapshot of task-local LLM metrics."""
    return get_llm_metrics()


def llm_metrics_delta(
    before: dict[str, float | int],
    after: dict[str, float | int],
) -> dict[str, float | int]:
    """Return non-negative delta between two LLM metric snapshots."""
    return {
        "llm_calls": max(
            0, int(after.get("llm_calls", 0)) - int(before.get("llm_calls", 0))
        ),
        "retry_count": max(
            0,
            int(after.get("retry_count", 0)) - int(before.get("retry_count", 0)),
        ),
        "retry_wait_seconds": max(
            0.0,
            float(after.get("retry_wait_seconds", 0.0))
            - float(before.get("retry_wait_seconds", 0.0)),
        ),
    }


async def record_coverage_subcomponent_timing(
    *,
    component_name: str,
    reference_id: str | None,
    started_at: datetime,
    finished_at: datetime,
    duration_ms: int,
    status: str,
    llm_before: dict[str, float | int] | None = None,
    llm_after: dict[str, float | int] | None = None,
    extra_fields: dict[str, Any] | None = None,
) -> None:
    """Best-effort timing record for coverage-analysis subcomponents."""
    tracer_instance = tracing.tracer.actual_tracer
    if not isinstance(tracer_instance, HaystackExecutionTracer):
        return
    context = HaystackExecutionTracer.get_context()
    if not context:
        return
    before = llm_before or {"llm_calls": 0, "retry_count": 0, "retry_wait_seconds": 0.0}
    after = llm_after or {"llm_calls": 0, "retry_count": 0, "retry_wait_seconds": 0.0}
    llm_delta = llm_metrics_delta(before, after)
    try:
        await tracer_instance.record_component_timing(
            context=context,
            component_name=component_name,
            timing_scope="coverage_subcomponent",
            started_at=started_at,
            finished_at=finished_at,
            duration_ms=duration_ms,
            status=status,
            reference_id=reference_id or None,
            llm=bool(llm_delta["llm_calls"]),
            llm_calls=int(llm_delta["llm_calls"]),
            llm_retry_count=int(llm_delta["retry_count"]),
            llm_retry_wait_seconds=float(llm_delta["retry_wait_seconds"]),
            extra_fields=extra_fields or {},
        )
    except Exception:
        return
