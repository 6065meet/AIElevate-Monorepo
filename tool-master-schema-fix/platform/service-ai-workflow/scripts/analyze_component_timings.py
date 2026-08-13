#!/usr/bin/env python3
"""Analyze timing-bearing execution-step records from Elasticsearch or JSON."""

from __future__ import annotations

import argparse
import asyncio
import json
import math
import os
import statistics
import sys
from base64 import b64encode
from collections import defaultdict
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[2]
WORKFLOW_ROOT = ROOT / "service-ai-workflow"
if str(WORKFLOW_ROOT) not in sys.path:
    sys.path.insert(0, str(WORKFLOW_ROOT))

DEFAULT_INDEX = "execution_steps"
KEYWORD_FIELDS = {
    "execution_id",
    "claim_id",
    "organization_id",
    "pipeline_name",
    "environment",
    "status",
    "timing_scope",
    "component_name",
    "step_uuid",
}

ANSI_RESET = "\033[0m"
ANSI_BOLD = "\033[1m"
ANSI_DIM = "\033[2m"
ANSI_CYAN = "\033[36m"
ANSI_YELLOW = "\033[33m"
ANSI_GREEN = "\033[32m"
ANSI_MAGENTA = "\033[35m"
ANSI_BLUE = "\033[34m"
ANSI_RED = "\033[31m"
ANSI_PINK = "\033[95m"

PIPELINE_COMPONENT_ORDER = [
    "claim_retriever",
    "claim_formatter",
    "denial_synthesizer",
    "clinical_evidence_orchestrator",
    "hopi_agent",
    "pe_agent",
    "dap_agent",
    "orders_agent",
    "cn_agent",
    "evidence_merger",
    "coverage_analysis",
    "icd10_analysis",
    "service_line_orchestrator",
    "service_line_agent",
    "downstream_adapter",
    "final_recommendations_agent",
    "update_837_agent",
    "rec_to_frontend_agent",
    "code_search_validation",
    "frontend_transform",
    "kpi_calculator",
    "save_processed_claim",
]

COMPONENT_ORDER_INDEX = {name: idx for idx, name in enumerate(PIPELINE_COMPONENT_ORDER)}
CLINICAL_SUBCOMPONENTS = {
    "hopi_agent",
    "pe_agent",
    "dap_agent",
    "orders_agent",
    "cn_agent",
}
SERVICE_LINE_SUBCOMPONENT_ORDER = {
    "service_line_agent.tool_runner": 0,
    "service_line_agent.repair_missing_fields_if_needed": 1,
    "service_line_agent.final_validation": 2,
}
COVERAGE_SUBCOMPONENT_ORDER = {
    "coverage_analysis.shortlist_policy_details": 0,
    "coverage_analysis.policy_selection": 1,
    "coverage_analysis.policy_text_fetch": 2,
    "coverage_analysis.deterministic_evaluation": 3,
    "coverage_analysis.policy_text_verification": 4,
}


def _configured_index_name() -> str:
    """Return the configured execution-steps index when imports are available."""
    try:
        from library_ai_executions.core.config import EXECUTION_STEPS_INDEX

        return EXECUTION_STEPS_INDEX
    except Exception:
        return DEFAULT_INDEX


def _keyword_field(field_name: str) -> str:
    """Return the `.keyword` field path for mapped string identifiers."""
    if field_name in KEYWORD_FIELDS:
        return f"{field_name}.keyword"
    return field_name


def _supports_color() -> bool:
    """Return whether ANSI colors should be used for plain-text output."""
    return sys.stdout.isatty() and os.environ.get("NO_COLOR") is None


def _paint(text: str, color: str, *, enabled: bool, bold: bool = False) -> str:
    """Wrap text in ANSI color codes when enabled."""
    if not enabled:
        return text
    prefix = color
    if bold:
        prefix += ANSI_BOLD
    return f"{prefix}{text}{ANSI_RESET}"


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description=(
            "Analyze timing-bearing execution steps from Elasticsearch or a "
            "saved JSON search response."
        )
    )
    parser.add_argument(
        "--index",
        default=_configured_index_name(),
        help="Elasticsearch index name. Defaults to execution_steps.",
    )
    parser.add_argument(
        "--es-url",
        default=(
            os.environ.get("ELASTICSEARCH_URL")
            or os.environ.get("ES_URL")
            or "http://localhost:9200"
        ),
        help="Elasticsearch base URL for direct HTTP fallback.",
    )
    parser.add_argument("--es-user")
    parser.add_argument("--es-pass")
    parser.add_argument(
        "--input-json",
        type=Path,
        help=(
            "Optional saved Elasticsearch search response JSON. When provided, "
            "no live query is made."
        ),
    )
    parser.add_argument("--execution-id")
    parser.add_argument("--claim-id")
    parser.add_argument("--organization-id")
    parser.add_argument("--pipeline-name")
    parser.add_argument("--environment")
    parser.add_argument(
        "--status",
        default="success",
        help="Filter by status. Use 'all' to include every status.",
    )
    parser.add_argument(
        "--timing-scope",
        help="Optional timing_scope filter, e.g. pipeline_component.",
    )
    parser.add_argument(
        "--component",
        action="append",
        dest="components",
        help="Filter to one or more component names. Repeatable.",
    )
    parser.add_argument(
        "--group-by",
        choices=("component", "component_scope"),
        default="component",
        help="Aggregation key. Default: component.",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=10000,
        help="Maximum documents to fetch from Elasticsearch. Default: 10000.",
    )
    parser.add_argument(
        "--show-counts-only",
        action="store_true",
        help="Print only document counts per group.",
    )
    parser.add_argument(
        "--milliseconds",
        action="store_true",
        help="Display duration statistics in raw milliseconds instead of m/s format.",
    )
    parser.add_argument(
        "--markdown",
        action="store_true",
        help="Print the results as a Markdown table.",
    )
    parser.add_argument(
        "--extended-stats",
        action="store_true",
        help="Include stdev, p90, and p95 columns in the output.",
    )
    return parser.parse_args()


def _build_query(args: argparse.Namespace) -> dict[str, Any]:
    filters: list[dict[str, Any]] = [{"exists": {"field": "timing_scope"}}]
    if args.execution_id:
        filters.append({"term": {_keyword_field("execution_id"): args.execution_id}})
    if args.claim_id:
        filters.append({"term": {_keyword_field("claim_id"): args.claim_id}})
    if args.organization_id:
        filters.append(
            {"term": {_keyword_field("organization_id"): args.organization_id}}
        )
    if args.pipeline_name:
        filters.append({"term": {_keyword_field("pipeline_name"): args.pipeline_name}})
    if args.environment:
        filters.append({"term": {_keyword_field("environment"): args.environment}})
    if args.status and args.status.lower() != "all":
        filters.append({"term": {_keyword_field("status"): args.status}})
    if args.timing_scope:
        filters.append({"term": {_keyword_field("timing_scope"): args.timing_scope}})
    if args.components:
        filters.append({"terms": {_keyword_field("component_name"): args.components}})

    query: dict[str, Any] = {
        "size": min(args.limit, 1000),
        "sort": [
            {
                "timestamp": {
                    "order": "asc",
                    "missing": "_last",
                    "unmapped_type": "date",
                }
            },
            {
                _keyword_field("step_uuid"): {
                    "order": "asc",
                    "missing": "_last",
                    "unmapped_type": "keyword",
                }
            },
        ],
    }
    if filters:
        query["query"] = {"bool": {"filter": filters}}
    else:
        query["query"] = {"match_all": {}}
    return query


async def _fetch_documents(args: argparse.Namespace) -> list[dict[str, Any]]:
    if args.input_json:
        payload = json.loads(args.input_json.read_text())
        return [
            hit.get("_source", {})
            for hit in payload.get("hits", {}).get("hits", [])
            if isinstance(hit, dict)
        ]

    try:
        from library_ai_data_client.data_service_client import DataServiceClient

        client = DataServiceClient()
        try:
            docs: list[dict[str, Any]] = []
            query = _build_query(args)
            search_after: list[Any] | None = None

            while len(docs) < args.limit:
                if search_after is not None:
                    query["search_after"] = search_after
                response = await client.search_docs(args.index, query)
                hits = (response or {}).get("hits", {}).get("hits", [])
                if not hits:
                    break

                for hit in hits:
                    source = hit.get("_source", {})
                    if isinstance(source, dict):
                        docs.append(source)
                        if len(docs) >= args.limit:
                            break

                if len(docs) >= args.limit:
                    break
                search_after = hits[-1].get("sort")
                if not search_after:
                    break

            return docs
        finally:
            await client.close()
    except ModuleNotFoundError:
        return _fetch_documents_via_http(args)


def _fetch_documents_via_http(args: argparse.Namespace) -> list[dict[str, Any]]:
    docs: list[dict[str, Any]] = []
    query = _build_query(args)
    search_after: list[Any] | None = None
    headers = {"Content-Type": "application/json"}
    if args.es_user and args.es_pass:
        token = b64encode(f"{args.es_user}:{args.es_pass}".encode()).decode()
        headers["Authorization"] = f"Basic {token}"

    while len(docs) < args.limit:
        if search_after is not None:
            query["search_after"] = search_after
        else:
            query.pop("search_after", None)

        url = f"{args.es_url.rstrip('/')}/{args.index}/_search"
        request = Request(
            url=url,
            data=json.dumps(query).encode(),
            headers=headers,
            method="GET",
        )
        try:
            with urlopen(request) as response:
                payload = json.loads(response.read().decode())
        except HTTPError as exc:
            body = exc.read().decode(errors="replace")
            raise SystemExit(
                f"Elasticsearch query failed with HTTP {exc.code}: {body}"
            ) from exc
        except URLError as exc:
            raise SystemExit(f"Failed to connect to Elasticsearch: {exc}") from exc

        hits = (payload or {}).get("hits", {}).get("hits", [])
        if not hits:
            break

        for hit in hits:
            source = hit.get("_source", {})
            if isinstance(source, dict):
                docs.append(source)
                if len(docs) >= args.limit:
                    break

        if len(docs) >= args.limit:
            break
        search_after = hits[-1].get("sort")
        if not search_after:
            break

    return docs


def _group_key(doc: dict[str, Any], group_by: str) -> str:
    component = str(doc.get("component_name") or "<missing>")
    if group_by == "component_scope":
        scope = str(doc.get("timing_scope") or "<missing>")
        return f"{component} [{scope}]"
    return component


def _component_sort_key(name: str) -> tuple[int, int, str]:
    """Sort components in pipeline execution order with subcomponents under parents."""
    if name in CLINICAL_SUBCOMPONENTS:
        return (
            COMPONENT_ORDER_INDEX.get("clinical_evidence_orchestrator", 10_000),
            1,
            name,
        )
    if name.startswith("coverage_analysis."):
        return (
            COMPONENT_ORDER_INDEX.get("coverage_analysis", 10_000),
            1,
            str(COVERAGE_SUBCOMPONENT_ORDER.get(name, 10_000)).zfill(5),
        )
    if name == "service_line_agent":
        return (
            COMPONENT_ORDER_INDEX.get("service_line_orchestrator", 10_000),
            1,
            name,
        )
    if name.startswith("service_line_agent."):
        return (
            COMPONENT_ORDER_INDEX.get("service_line_orchestrator", 10_000),
            2,
            str(SERVICE_LINE_SUBCOMPONENT_ORDER.get(name, 10_000)).zfill(5),
        )
    return (COMPONENT_ORDER_INDEX.get(name, 10_000), 0, name)


def _ordered_component_names(names: list[str]) -> list[str]:
    """Return component names in explicit pipeline/hierarchy order."""
    present = set(names)
    ordered: list[str] = []
    for component in PIPELINE_COMPONENT_ORDER:
        if component == "service_line_agent":
            continue
        if component in CLINICAL_SUBCOMPONENTS:
            continue
        if component in present:
            ordered.append(component)
        if component == "clinical_evidence_orchestrator":
            for subcomponent in [
                "hopi_agent",
                "pe_agent",
                "dap_agent",
                "orders_agent",
                "cn_agent",
            ]:
                if subcomponent in present:
                    ordered.append(subcomponent)
        if component == "coverage_analysis":
            for subcomponent in [
                "coverage_analysis.shortlist_policy_details",
                "coverage_analysis.policy_selection",
                "coverage_analysis.policy_text_fetch",
                "coverage_analysis.deterministic_evaluation",
                "coverage_analysis.policy_text_verification",
            ]:
                if subcomponent in present:
                    ordered.append(subcomponent)
        if component == "service_line_orchestrator":
            if "service_line_agent" in present:
                ordered.append("service_line_agent")
            for subcomponent in [
                "service_line_agent.tool_runner",
                "service_line_agent.repair_missing_fields_if_needed",
                "service_line_agent.final_validation",
            ]:
                if subcomponent in present:
                    ordered.append(subcomponent)

    for name in sorted(present - set(ordered), key=_component_sort_key):
        ordered.append(name)
    return ordered


def _display_component_name(name: str) -> str:
    """Return display name with indentation for subcomponents."""
    if name in CLINICAL_SUBCOMPONENTS:
        return f"  {name}"
    if name.startswith("coverage_analysis."):
        return f"  {name.split('.', 1)[1]}"
    if name == "service_line_agent":
        return "  service_line_agent"
    if name.startswith("service_line_agent."):
        return f"    {name.split('.', 1)[1]}"
    return name


def _llm_marker(llm_enabled: bool) -> str:
    """Return one-character marker for LLM-capable groups."""
    return "Y" if llm_enabled else ""


def _claim_bucket_key(doc: dict[str, Any]) -> str:
    """Bucket one document into a claim-level analysis key."""
    claim_id = str(doc.get("claim_id") or "")
    if claim_id:
        return claim_id
    reference_id = str(doc.get("reference_id") or "")
    if reference_id:
        return reference_id
    return str(doc.get("execution_id") or "")


def _timing_color_for_mean(mean_ms: float) -> str:
    """Return ANSI color based on mean duration thresholds."""
    seconds = mean_ms / 1000.0
    if seconds < 1:
        return ANSI_BLUE
    if seconds < 20:
        return ANSI_GREEN
    if seconds < 40:
        return ANSI_YELLOW
    if seconds < 60:
        return ANSI_RED
    if seconds < 90:
        return ANSI_MAGENTA
    return ANSI_PINK


def _percentile(sorted_values: list[float], pct: float) -> float:
    if not sorted_values:
        return 0.0
    if len(sorted_values) == 1:
        return sorted_values[0]
    rank = (len(sorted_values) - 1) * pct
    lower = math.floor(rank)
    upper = math.ceil(rank)
    if lower == upper:
        return sorted_values[lower]
    lower_value = sorted_values[lower]
    upper_value = sorted_values[upper]
    weight = rank - lower
    return lower_value + (upper_value - lower_value) * weight


def _compute_stats(values: list[float]) -> dict[str, float]:
    sorted_values = sorted(values)
    return {
        "count": float(len(sorted_values)),
        "min_ms": min(sorted_values),
        "max_ms": max(sorted_values),
        "mean_ms": statistics.fmean(sorted_values),
        "median_ms": statistics.median(sorted_values),
        "stdev_ms": (
            statistics.stdev(sorted_values) if len(sorted_values) > 1 else 0.0
        ),
        "p90_ms": _percentile(sorted_values, 0.90),
        "p95_ms": _percentile(sorted_values, 0.95),
        "total_ms": sum(sorted_values),
    }


def _format_number(value: float, *, integer: bool = False) -> str:
    if integer:
        return str(int(value))
    return f"{value:,.2f}"


def _format_duration_ms(value: float, *, milliseconds: bool) -> str:
    """Format milliseconds either as raw ms or a human-readable duration."""
    if milliseconds:
        return f"{value:,.2f} ms"

    total_seconds = value / 1000.0
    hours = int(total_seconds // 3600)
    minutes = int(total_seconds // 60)
    if hours:
        remaining_seconds = total_seconds - (hours * 3600)
        remaining_minutes = int(remaining_seconds // 60)
        seconds = remaining_seconds - (remaining_minutes * 60)
        return f"{hours}h {remaining_minutes}m {seconds:05.2f}s"
    seconds = total_seconds - (minutes * 60)
    if minutes:
        return f"{minutes}m {seconds:05.2f}s"
    return f"{seconds:.2f}s"


def _compute_claim_summary_row(docs: list[dict[str, Any]]) -> dict[str, Any] | None:
    """Aggregate one bottom-row summary from total timing per claim."""
    per_claim_totals: dict[str, float] = defaultdict(float)
    for doc in docs:
        if str(doc.get("timing_scope") or "") != "pipeline_component":
            continue
        if str(doc.get("component_name") or "") in CLINICAL_SUBCOMPONENTS:
            continue
        claim_id = doc.get("claim_id")
        duration_ms = doc.get("duration_ms")
        if not claim_id or duration_ms is None:
            continue
        try:
            per_claim_totals[str(claim_id)] += float(duration_ms)
        except (TypeError, ValueError):
            continue

    if not per_claim_totals:
        return None

    stats = _compute_stats(list(per_claim_totals.values()))
    return {
        "component": "per_claim_total",
        "stats": stats,
        "scopes_statuses": (f"{len(per_claim_totals)} claims / top-level-only"),
    }


def _int_value(value: Any) -> int:
    """Parse one integer-like value defensively."""
    try:
        return int(value or 0)
    except (TypeError, ValueError):
        return 0


def _float_value(value: Any) -> float:
    """Parse one float-like value defensively."""
    try:
        return float(value or 0.0)
    except (TypeError, ValueError):
        return 0.0


def _mean(values: list[int | float]) -> float:
    """Return arithmetic mean or 0.0 for an empty list."""
    if not values:
        return 0.0
    return statistics.fmean(values)


def _print_llm_summary(
    docs: list[dict[str, Any]],
    *,
    markdown: bool,
    color_enabled: bool,
) -> None:
    """Print retry-focused LLM stats grouped by component."""
    llm_docs = [doc for doc in docs if bool(doc.get("llm"))]
    if not llm_docs:
        return

    grouped: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for doc in llm_docs:
        grouped[str(doc.get("component_name") or "<missing>")].append(doc)

    rows: list[dict[str, Any]] = []
    for component, entries in grouped.items():
        retry_counts: list[int] = []
        retry_waits: list[float] = []
        retry_docs = 0
        for entry in entries:
            retry_count = _int_value(entry.get("llm_retry_count"))
            retry_wait = _float_value(entry.get("llm_retry_wait_seconds"))
            retry_counts.append(retry_count)
            retry_waits.append(retry_wait)
            if retry_count > 0 or retry_wait > 0:
                retry_docs += 1

        rows.append(
            {
                "component": component,
                "llm_docs": len(entries),
                "retry_docs": retry_docs,
                "total_retries": sum(retry_counts),
                "mean_retries": _mean(retry_counts),
                "max_retries": max(retry_counts),
                "total_wait_s": sum(retry_waits),
                "mean_wait_s": _mean(retry_waits),
                "max_wait_s": max(retry_waits),
            }
        )

    rows.sort(key=lambda row: row["total_wait_s"], reverse=True)

    print()
    title = "LLM 429 Retry Summary"
    if markdown:
        print(f"## {title}")
        print()
        print(
            "| component | llm_docs | retry_docs | total_retries | mean_retries | "
            "max_retries | total_wait_s | mean_wait_s | max_wait_s |"
        )
        print("|---|---:|---:|---:|---:|---:|---:|---:|---:|")
        for row in rows:
            print(
                f"| {row['component']} | {row['llm_docs']} | {row['retry_docs']} | "
                f"{row['total_retries']} | "
                f"{row['mean_retries']:.2f} | {row['max_retries']} | "
                f"{row['total_wait_s']:.2f} | {row['mean_wait_s']:.2f} | "
                f"{row['max_wait_s']:.2f} |"
            )
        return

    component_width = max(len("component"), *(len(row["component"]) for row in rows))
    llm_docs_width = max(len("llm_docs"), *(len(str(row["llm_docs"])) for row in rows))
    retry_docs_width = max(
        len("retry_docs"), *(len(str(row["retry_docs"])) for row in rows)
    )
    total_retries_width = max(
        len("total_retries"), *(len(str(row["total_retries"])) for row in rows)
    )
    mean_retries_width = max(
        len("mean_retries"), *(len(f"{row['mean_retries']:.2f}") for row in rows)
    )
    max_retries_width = max(
        len("max_retries"), *(len(str(row["max_retries"])) for row in rows)
    )
    total_wait_width = max(
        len("total_wait_s"), *(len(f"{row['total_wait_s']:.2f}") for row in rows)
    )
    mean_wait_width = max(
        len("mean_wait_s"), *(len(f"{row['mean_wait_s']:.2f}") for row in rows)
    )
    max_wait_width = max(
        len("max_wait_s"), *(len(f"{row['max_wait_s']:.2f}") for row in rows)
    )

    header_parts = [
        _paint(title, ANSI_CYAN, enabled=color_enabled, bold=True),
    ]
    print("".join(header_parts))
    header = "  ".join(
        [
            _paint(
                "component".ljust(component_width),
                ANSI_CYAN,
                enabled=color_enabled,
                bold=True,
            ),
            _paint(
                f"{'llm_docs':>{llm_docs_width}}",
                ANSI_CYAN,
                enabled=color_enabled,
                bold=True,
            ),
            _paint(
                f"{'retry_docs':>{retry_docs_width}}",
                ANSI_CYAN,
                enabled=color_enabled,
                bold=True,
            ),
            _paint(
                f"{'total_retries':>{total_retries_width}}",
                ANSI_CYAN,
                enabled=color_enabled,
                bold=True,
            ),
            _paint(
                f"{'mean_retries':>{mean_retries_width}}",
                ANSI_CYAN,
                enabled=color_enabled,
                bold=True,
            ),
            _paint(
                f"{'max_retries':>{max_retries_width}}",
                ANSI_CYAN,
                enabled=color_enabled,
                bold=True,
            ),
            _paint(
                f"{'total_wait_s':>{total_wait_width}}",
                ANSI_CYAN,
                enabled=color_enabled,
                bold=True,
            ),
            _paint(
                f"{'mean_wait_s':>{mean_wait_width}}",
                ANSI_CYAN,
                enabled=color_enabled,
                bold=True,
            ),
            _paint(
                f"{'max_wait_s':>{max_wait_width}}",
                ANSI_CYAN,
                enabled=color_enabled,
                bold=True,
            ),
        ]
    )
    visible_header = "  ".join(
        [
            "component".ljust(component_width),
            f"{'llm_docs':>{llm_docs_width}}",
            f"{'retry_docs':>{retry_docs_width}}",
            f"{'total_retries':>{total_retries_width}}",
            f"{'mean_retries':>{mean_retries_width}}",
            f"{'max_retries':>{max_retries_width}}",
            f"{'total_wait_s':>{total_wait_width}}",
            f"{'mean_wait_s':>{mean_wait_width}}",
            f"{'max_wait_s':>{max_wait_width}}",
        ]
    )
    print(header)
    print(_paint("-" * len(visible_header), ANSI_DIM, enabled=color_enabled))
    for index, row in enumerate(rows):
        component_color = ANSI_YELLOW if index < 3 else ANSI_GREEN
        metric_color = ANSI_MAGENTA if index < 3 else ANSI_BLUE
        print(
            "  ".join(
                [
                    _paint(
                        row["component"].ljust(component_width),
                        component_color,
                        enabled=color_enabled,
                        bold=index < 3,
                    ),
                    _paint(
                        f"{row['llm_docs']:>{llm_docs_width}}",
                        ANSI_YELLOW,
                        enabled=color_enabled,
                    ),
                    _paint(
                        f"{row['retry_docs']:>{retry_docs_width}}",
                        ANSI_YELLOW,
                        enabled=color_enabled,
                    ),
                    _paint(
                        f"{row['total_retries']:>{total_retries_width}}",
                        metric_color,
                        enabled=color_enabled,
                    ),
                    _paint(
                        f"{row['mean_retries']:.2f}".rjust(mean_retries_width),
                        metric_color,
                        enabled=color_enabled,
                    ),
                    _paint(
                        f"{row['max_retries']:>{max_retries_width}}",
                        metric_color,
                        enabled=color_enabled,
                    ),
                    _paint(
                        f"{row['total_wait_s']:.2f}".rjust(total_wait_width),
                        metric_color,
                        enabled=color_enabled,
                    ),
                    _paint(
                        f"{row['mean_wait_s']:.2f}".rjust(mean_wait_width),
                        metric_color,
                        enabled=color_enabled,
                    ),
                    _paint(
                        f"{row['max_wait_s']:.2f}".rjust(max_wait_width),
                        metric_color,
                        enabled=color_enabled,
                    ),
                ]
            )
        )


def _print_llm_call_summary(
    docs: list[dict[str, Any]],
    *,
    markdown: bool,
    color_enabled: bool,
) -> None:
    """Print per-claim LLM call-count stats grouped by component."""
    llm_docs = [
        doc
        for doc in docs
        if bool(doc.get("llm")) or _int_value(doc.get("llm_calls")) > 0
    ]
    if not llm_docs:
        return

    grouped: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for doc in llm_docs:
        grouped[str(doc.get("component_name") or "<missing>")].append(doc)

    rows: list[dict[str, Any]] = []
    for component, entries in grouped.items():
        per_claim_calls: dict[str, int] = defaultdict(int)
        for entry in entries:
            claim_key = _claim_bucket_key(entry)
            if not claim_key:
                continue
            per_claim_calls[claim_key] += _int_value(entry.get("llm_calls"))
        if not per_claim_calls:
            continue
        claim_call_values = list(per_claim_calls.values())
        rows.append(
            {
                "component": component,
                "claims": len(per_claim_calls),
                "total_llm_calls": sum(claim_call_values),
                "min_llm_calls": min(claim_call_values),
                "mean_llm_calls": _mean(claim_call_values),
                "median_llm_calls": statistics.median(claim_call_values),
                "max_llm_calls": max(claim_call_values),
            }
        )

    rows.sort(key=lambda row: row["total_llm_calls"], reverse=True)

    print()
    title = "LLM Call Summary"
    if markdown:
        print(f"## {title}")
        print()
        print(
            "| component | claims | total_llm_calls | min_llm_calls | "
            "mean_llm_calls | median_llm_calls | max_llm_calls |"
        )
        print("|---|---:|---:|---:|---:|---:|---:|")
        for row in rows:
            print(
                f"| {row['component']} | {row['claims']} | {row['total_llm_calls']} | "
                f"{row['min_llm_calls']} | {row['mean_llm_calls']:.2f} | "
                f"{row['median_llm_calls']:.2f} | {row['max_llm_calls']} |"
            )
        return

    component_width = max(len("component"), *(len(row["component"]) for row in rows))
    claims_width = max(len("claims"), *(len(str(row["claims"])) for row in rows))
    total_calls_width = max(
        len("total_llm_calls"), *(len(str(row["total_llm_calls"])) for row in rows)
    )
    min_calls_width = max(
        len("min_llm_calls"), *(len(str(row["min_llm_calls"])) for row in rows)
    )
    mean_calls_width = max(
        len("mean_llm_calls"), *(len(f"{row['mean_llm_calls']:.2f}") for row in rows)
    )
    median_calls_width = max(
        len("median_llm_calls"),
        *(len(f"{row['median_llm_calls']:.2f}") for row in rows),
    )
    max_calls_width = max(
        len("max_llm_calls"), *(len(str(row["max_llm_calls"])) for row in rows)
    )

    print(_paint(title, ANSI_CYAN, enabled=color_enabled, bold=True))
    visible_header = "  ".join(
        [
            "component".ljust(component_width),
            f"{'claims':>{claims_width}}",
            f"{'total_llm_calls':>{total_calls_width}}",
            f"{'min_llm_calls':>{min_calls_width}}",
            f"{'mean_llm_calls':>{mean_calls_width}}",
            f"{'median_llm_calls':>{median_calls_width}}",
            f"{'max_llm_calls':>{max_calls_width}}",
        ]
    )
    header = "  ".join(
        [
            _paint(
                "component".ljust(component_width),
                ANSI_CYAN,
                enabled=color_enabled,
                bold=True,
            ),
            _paint(
                f"{'claims':>{claims_width}}",
                ANSI_CYAN,
                enabled=color_enabled,
                bold=True,
            ),
            _paint(
                f"{'total_llm_calls':>{total_calls_width}}",
                ANSI_CYAN,
                enabled=color_enabled,
                bold=True,
            ),
            _paint(
                f"{'min_llm_calls':>{min_calls_width}}",
                ANSI_CYAN,
                enabled=color_enabled,
                bold=True,
            ),
            _paint(
                f"{'mean_llm_calls':>{mean_calls_width}}",
                ANSI_CYAN,
                enabled=color_enabled,
                bold=True,
            ),
            _paint(
                f"{'median_llm_calls':>{median_calls_width}}",
                ANSI_CYAN,
                enabled=color_enabled,
                bold=True,
            ),
            _paint(
                f"{'max_llm_calls':>{max_calls_width}}",
                ANSI_CYAN,
                enabled=color_enabled,
                bold=True,
            ),
        ]
    )
    print(header)
    print(_paint("-" * len(visible_header), ANSI_DIM, enabled=color_enabled))
    for index, row in enumerate(rows):
        component_color = ANSI_YELLOW if index < 3 else ANSI_GREEN
        metric_color = ANSI_MAGENTA if index < 3 else ANSI_BLUE
        print(
            "  ".join(
                [
                    _paint(
                        row["component"].ljust(component_width),
                        component_color,
                        enabled=color_enabled,
                        bold=index < 3,
                    ),
                    _paint(
                        f"{row['claims']:>{claims_width}}",
                        ANSI_YELLOW,
                        enabled=color_enabled,
                    ),
                    _paint(
                        f"{row['total_llm_calls']:>{total_calls_width}}",
                        metric_color,
                        enabled=color_enabled,
                    ),
                    _paint(
                        f"{row['min_llm_calls']:>{min_calls_width}}",
                        metric_color,
                        enabled=color_enabled,
                    ),
                    _paint(
                        f"{row['mean_llm_calls']:.2f}".rjust(mean_calls_width),
                        metric_color,
                        enabled=color_enabled,
                    ),
                    _paint(
                        f"{row['median_llm_calls']:.2f}".rjust(median_calls_width),
                        metric_color,
                        enabled=color_enabled,
                    ),
                    _paint(
                        f"{row['max_llm_calls']:>{max_calls_width}}",
                        metric_color,
                        enabled=color_enabled,
                    ),
                ]
            )
        )


def _print_service_line_detail_summary(
    docs: list[dict[str, Any]],
    *,
    markdown: bool,
    milliseconds: bool,
    color_enabled: bool,
) -> None:
    """Print compact service-line repair telemetry."""
    detail_docs = [
        doc
        for doc in docs
        if str(doc.get("component_name") or "").startswith("service_line_agent.")
    ]
    if not detail_docs:
        return

    grouped: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for doc in detail_docs:
        grouped[str(doc.get("component_name") or "<missing>")].append(doc)

    repair_rows: list[dict[str, Any]] = []
    processed_by_service_line_agent = sum(
        1
        for doc in docs
        if str(doc.get("component_name") or "") == "service_line_agent"
    )
    for component, entries in grouped.items():
        if any("repair_attempted" in entry for entry in entries):
            repair_attempts = sum(
                1 for entry in entries if bool(entry.get("repair_attempted"))
            )
            repair_successes = sum(
                1
                for entry in entries
                if bool(entry.get("repair_attempted"))
                and bool(entry.get("repair_succeeded"))
            )
            repair_rows.append(
                {
                    "component": component,
                    "docs": len(entries),
                    "processed": processed_by_service_line_agent,
                    "repair_attempts": repair_attempts,
                    "repair_successes": repair_successes,
                    "repair_failures": repair_attempts - repair_successes,
                    "missing_fields_total": sum(
                        _int_value(entry.get("repair_missing_fields_count"))
                        for entry in entries
                    ),
                }
            )

    repair_rows.sort(key=lambda row: row["repair_attempts"], reverse=True)

    if repair_rows:
        print()
        title = "Service Line Repair Telemetry"
        if markdown:
            print(f"## {title}")
            print()
            print(
                "| component | lines_needing_repairs | service_line_runs | "
                "repair_successes | "
                "repair_failures | missing_fields_total |"
            )
            print("|---|---:|---:|---:|---:|---:|")
            for row in repair_rows:
                print(
                    f"| {row['component']} | {row['repair_attempts']} | "
                    f"{row['processed']} | "
                    f"{row['repair_successes']} | {row['repair_failures']} | "
                    f"{row['missing_fields_total']} |"
                )
            return

        component_width = max(
            len("component"), *(len(row["component"]) for row in repair_rows)
        )
        attempts_width = max(
            len("lines_needing_repairs"),
            *(len(str(row["repair_attempts"])) for row in repair_rows),
        )
        processed_width = max(
            len("service_line_runs"),
            *(len(str(row["processed"])) for row in repair_rows),
        )
        successes_width = max(
            len("repair_successes"),
            *(len(str(row["repair_successes"])) for row in repair_rows),
        )
        failures_width = max(
            len("repair_failures"),
            *(len(str(row["repair_failures"])) for row in repair_rows),
        )
        missing_width = max(
            len("missing_fields"),
            *(len(str(row["missing_fields_total"])) for row in repair_rows),
        )
        print(_paint(title, ANSI_CYAN, enabled=color_enabled, bold=True))
        visible_header = "  ".join(
            [
                "component".ljust(component_width),
                f"{'lines_needing_repairs':>{attempts_width}}",
                f"{'service_line_runs':>{processed_width}}",
                f"{'repair_successes':>{successes_width}}",
                f"{'repair_failures':>{failures_width}}",
                f"{'missing_fields':>{missing_width}}",
            ]
        )
        header = "  ".join(
            [
                _paint(
                    "component".ljust(component_width),
                    ANSI_CYAN,
                    enabled=color_enabled,
                    bold=True,
                ),
                _paint(
                    f"{'lines_needing_repairs':>{attempts_width}}",
                    ANSI_CYAN,
                    enabled=color_enabled,
                    bold=True,
                ),
                _paint(
                    f"{'service_line_runs':>{processed_width}}",
                    ANSI_CYAN,
                    enabled=color_enabled,
                    bold=True,
                ),
                _paint(
                    f"{'repair_successes':>{successes_width}}",
                    ANSI_CYAN,
                    enabled=color_enabled,
                    bold=True,
                ),
                _paint(
                    f"{'repair_failures':>{failures_width}}",
                    ANSI_CYAN,
                    enabled=color_enabled,
                    bold=True,
                ),
                _paint(
                    f"{'missing_fields':>{missing_width}}",
                    ANSI_CYAN,
                    enabled=color_enabled,
                    bold=True,
                ),
            ]
        )
        print(header)
        print(_paint("-" * len(visible_header), ANSI_DIM, enabled=color_enabled))
        for index, row in enumerate(repair_rows):
            component_color = ANSI_YELLOW if index < 3 else ANSI_GREEN
            metric_color = ANSI_MAGENTA if index < 3 else ANSI_BLUE
            print(
                "  ".join(
                    [
                        _paint(
                            row["component"].ljust(component_width),
                            component_color,
                            enabled=color_enabled,
                            bold=index < 3,
                        ),
                        _paint(
                            f"{row['repair_attempts']:>{attempts_width}}",
                            metric_color,
                            enabled=color_enabled,
                        ),
                        _paint(
                            f"{row['processed']:>{processed_width}}",
                            ANSI_YELLOW,
                            enabled=color_enabled,
                        ),
                        _paint(
                            f"{row['repair_successes']:>{successes_width}}",
                            metric_color,
                            enabled=color_enabled,
                        ),
                        _paint(
                            f"{row['repair_failures']:>{failures_width}}",
                            metric_color,
                            enabled=color_enabled,
                        ),
                        _paint(
                            f"{row['missing_fields_total']:>{missing_width}}",
                            metric_color,
                            enabled=color_enabled,
                        ),
                    ]
                )
            )


def _print_summary(
    docs: list[dict[str, Any]],
    *,
    group_by: str,
    show_counts_only: bool,
    milliseconds: bool,
    markdown: bool,
    extended_stats: bool,
) -> None:
    if not docs:
        print("No timing documents matched the requested filters.")
        return

    grouped: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for doc in docs:
        duration_ms = doc.get("duration_ms")
        if duration_ms is None:
            continue
        try:
            float(duration_ms)
        except (TypeError, ValueError):
            continue
        grouped[_group_key(doc, group_by)].append(doc)

    if not grouped:
        print("No documents with numeric duration_ms were found.")
        return

    print(f"Documents analyzed: {len(docs)}")
    print(f"Groups: {len(grouped)}")
    print()

    if show_counts_only:
        if markdown:
            print("| group | count |")
            print("|---|---:|")
            for name, entries in sorted(grouped.items()):
                print(f"| {name} | {len(entries)} |")
        else:
            width = max(len(name) for name in grouped) + 2
            print(f"{'group'.ljust(width)}count")
            print(f"{'-' * width}{'-' * 8}")
            for name, entries in sorted(grouped.items()):
                print(f"{name.ljust(width)}{len(entries)}")
        return

    grouped_stats: dict[str, tuple[dict[str, float], bool]] = {}
    for name, entries in grouped.items():
        values = [float(entry["duration_ms"]) for entry in entries]
        llm_enabled = any(
            bool(entry.get("llm")) or _int_value(entry.get("llm_calls")) > 0
            for entry in entries
        )
        grouped_stats[name] = (_compute_stats(values), llm_enabled)

    rows = [
        (name, grouped_stats[name][0], grouped_stats[name][1])
        for name in _ordered_component_names(list(grouped_stats))
    ]
    claim_summary = _compute_claim_summary_row(docs)
    display_names = [_display_component_name(name) for name, *_ in rows]
    name_width = max(len("component"), max(len(name) for name in display_names))
    if claim_summary is not None:
        name_width = max(name_width, len(claim_summary["component"]))
    duration_label = "ms" if milliseconds else "time"
    color_enabled = _supports_color() and not markdown
    if markdown:
        headers = [
            "component",
            "llm",
            "count",
            f"min_{duration_label}",
            f"mean_{duration_label}",
            f"median_{duration_label}",
            f"max_{duration_label}",
        ]
        if extended_stats:
            headers.extend(
                [
                    f"stdev_{duration_label}",
                    f"p90_{duration_label}",
                    f"p95_{duration_label}",
                ]
            )
        headers.extend([f"cumulative_{duration_label}"])
        print("| " + " | ".join(headers) + " |")
        print(
            "|"
            + "|".join(
                "---:" if header != "component" and header != "llm" else "---"
                for header in headers
            )
            + "|"
        )
        for name, stats, llm_enabled in rows:
            cells = [
                _display_component_name(name),
                _llm_marker(llm_enabled),
                _format_number(stats["count"], integer=True),
                _format_duration_ms(stats["min_ms"], milliseconds=milliseconds),
                _format_duration_ms(stats["mean_ms"], milliseconds=milliseconds),
                _format_duration_ms(stats["median_ms"], milliseconds=milliseconds),
                _format_duration_ms(stats["max_ms"], milliseconds=milliseconds),
            ]
            if extended_stats:
                cells.extend(
                    [
                        _format_duration_ms(
                            stats["stdev_ms"], milliseconds=milliseconds
                        ),
                        _format_duration_ms(stats["p90_ms"], milliseconds=milliseconds),
                        _format_duration_ms(stats["p95_ms"], milliseconds=milliseconds),
                    ]
                )
            cells.extend(
                [
                    _format_duration_ms(stats["total_ms"], milliseconds=milliseconds),
                ]
            )
            print("| " + " | ".join(cells) + " |")
        if claim_summary is not None:
            stats = claim_summary["stats"]
            cells = [
                claim_summary["component"],
                "",
                _format_number(stats["count"], integer=True),
                _format_duration_ms(stats["min_ms"], milliseconds=milliseconds),
                _format_duration_ms(stats["mean_ms"], milliseconds=milliseconds),
                _format_duration_ms(stats["median_ms"], milliseconds=milliseconds),
                _format_duration_ms(stats["max_ms"], milliseconds=milliseconds),
            ]
            if extended_stats:
                cells.extend(
                    [
                        _format_duration_ms(
                            stats["stdev_ms"], milliseconds=milliseconds
                        ),
                        _format_duration_ms(stats["p90_ms"], milliseconds=milliseconds),
                        _format_duration_ms(stats["p95_ms"], milliseconds=milliseconds),
                    ]
                )
            cells.extend(
                [
                    _format_duration_ms(stats["total_ms"], milliseconds=milliseconds),
                ]
            )
            print("| " + " | ".join(["---"] * len(cells)) + " |")
            print("| " + " | ".join(cells) + " |")
    else:
        rendered_rows: list[dict[str, str]] = []
        for name, stats, llm_enabled in rows:
            rendered = {
                "component": _display_component_name(name),
                "llm": _llm_marker(llm_enabled),
                "count": _format_number(stats["count"], integer=True),
                "min": _format_duration_ms(stats["min_ms"], milliseconds=milliseconds),
                "mean": _format_duration_ms(
                    stats["mean_ms"], milliseconds=milliseconds
                ),
                "median": _format_duration_ms(
                    stats["median_ms"], milliseconds=milliseconds
                ),
                "max": _format_duration_ms(stats["max_ms"], milliseconds=milliseconds),
                "total": _format_duration_ms(
                    stats["total_ms"], milliseconds=milliseconds
                ),
            }
            if extended_stats:
                rendered["stdev"] = _format_duration_ms(
                    stats["stdev_ms"], milliseconds=milliseconds
                )
                rendered["p90"] = _format_duration_ms(
                    stats["p90_ms"], milliseconds=milliseconds
                )
                rendered["p95"] = _format_duration_ms(
                    stats["p95_ms"], milliseconds=milliseconds
                )
            rendered_rows.append(rendered)
        summary_rendered: dict[str, str] | None = None
        if claim_summary is not None:
            stats = claim_summary["stats"]
            summary_rendered = {
                "component": claim_summary["component"],
                "llm": "",
                "count": _format_number(stats["count"], integer=True),
                "min": _format_duration_ms(stats["min_ms"], milliseconds=milliseconds),
                "mean": _format_duration_ms(
                    stats["mean_ms"], milliseconds=milliseconds
                ),
                "median": _format_duration_ms(
                    stats["median_ms"], milliseconds=milliseconds
                ),
                "max": _format_duration_ms(stats["max_ms"], milliseconds=milliseconds),
                "total": _format_duration_ms(
                    stats["total_ms"], milliseconds=milliseconds
                ),
            }
            if extended_stats:
                summary_rendered["stdev"] = _format_duration_ms(
                    stats["stdev_ms"], milliseconds=milliseconds
                )
                summary_rendered["p90"] = _format_duration_ms(
                    stats["p90_ms"], milliseconds=milliseconds
                )
                summary_rendered["p95"] = _format_duration_ms(
                    stats["p95_ms"], milliseconds=milliseconds
                )

        llm_width = max(len("llm"), *(len(row["llm"]) for row in rendered_rows))
        count_width = max(len("count"), *(len(row["count"]) for row in rendered_rows))
        min_width = max(
            len("min_" + duration_label), *(len(row["min"]) for row in rendered_rows)
        )
        mean_width = max(
            len("mean_" + duration_label), *(len(row["mean"]) for row in rendered_rows)
        )
        median_width = max(
            len("median_" + duration_label),
            *(len(row["median"]) for row in rendered_rows),
        )
        max_width = max(
            len("max_" + duration_label), *(len(row["max"]) for row in rendered_rows)
        )
        total_width = max(
            len("cumulative_" + duration_label),
            *(len(row["total"]) for row in rendered_rows),
        )
        stdev_width = p90_width = p95_width = 0
        if summary_rendered is not None:
            llm_width = max(llm_width, len(summary_rendered["llm"]))
            count_width = max(count_width, len(summary_rendered["count"]))
            min_width = max(min_width, len(summary_rendered["min"]))
            mean_width = max(mean_width, len(summary_rendered["mean"]))
            median_width = max(median_width, len(summary_rendered["median"]))
            max_width = max(max_width, len(summary_rendered["max"]))
            total_width = max(total_width, len(summary_rendered["total"]))
        if extended_stats:
            stdev_width = max(
                len("stdev_" + duration_label),
                *(len(row["stdev"]) for row in rendered_rows),
            )
            p90_width = max(
                len("p90_" + duration_label),
                *(len(row["p90"]) for row in rendered_rows),
            )
            p95_width = max(
                len("p95_" + duration_label),
                *(len(row["p95"]) for row in rendered_rows),
            )
            if summary_rendered is not None:
                stdev_width = max(stdev_width, len(summary_rendered["stdev"]))
                p90_width = max(p90_width, len(summary_rendered["p90"]))
                p95_width = max(p95_width, len(summary_rendered["p95"]))

        header_parts = [
            _paint(
                "component".ljust(name_width),
                ANSI_CYAN,
                enabled=color_enabled,
                bold=True,
            ),
            _paint(
                f"{'llm':>{llm_width}}", ANSI_CYAN, enabled=color_enabled, bold=True
            ),
            _paint(
                f"{'count':>{count_width}}", ANSI_CYAN, enabled=color_enabled, bold=True
            ),
            _paint(
                f"{('min_' + duration_label):>{min_width}}",
                ANSI_CYAN,
                enabled=color_enabled,
                bold=True,
            ),
            _paint(
                f"{('mean_' + duration_label):>{mean_width}}",
                ANSI_CYAN,
                enabled=color_enabled,
                bold=True,
            ),
            _paint(
                f"{('median_' + duration_label):>{median_width}}",
                ANSI_CYAN,
                enabled=color_enabled,
                bold=True,
            ),
            _paint(
                f"{('max_' + duration_label):>{max_width}}",
                ANSI_CYAN,
                enabled=color_enabled,
                bold=True,
            ),
        ]
        if extended_stats:
            header_parts.extend(
                [
                    _paint(
                        f"{('stdev_' + duration_label):>{stdev_width}}",
                        ANSI_CYAN,
                        enabled=color_enabled,
                        bold=True,
                    ),
                    _paint(
                        f"{('p90_' + duration_label):>{p90_width}}",
                        ANSI_CYAN,
                        enabled=color_enabled,
                        bold=True,
                    ),
                    _paint(
                        f"{('p95_' + duration_label):>{p95_width}}",
                        ANSI_CYAN,
                        enabled=color_enabled,
                        bold=True,
                    ),
                ]
            )
        header_parts.extend(
            [
                _paint(
                    f"{('cumulative_' + duration_label):>{total_width}}",
                    ANSI_CYAN,
                    enabled=color_enabled,
                    bold=True,
                ),
            ]
        )
        visible_header_parts = [
            "component".ljust(name_width),
            f"{'llm':>{llm_width}}",
            f"{'count':>{count_width}}",
            f"{('min_' + duration_label):>{min_width}}",
            f"{('mean_' + duration_label):>{mean_width}}",
            f"{('median_' + duration_label):>{median_width}}",
            f"{('max_' + duration_label):>{max_width}}",
        ]
        if extended_stats:
            visible_header_parts.extend(
                [
                    f"{('stdev_' + duration_label):>{stdev_width}}",
                    f"{('p90_' + duration_label):>{p90_width}}",
                    f"{('p95_' + duration_label):>{p95_width}}",
                ]
            )
        visible_header_parts.extend(
            [
                f"{('cumulative_' + duration_label):>{total_width}}",
            ]
        )
        header = "  ".join(header_parts)
        separator = "-" * len("  ".join(visible_header_parts))
        print(header)
        print(_paint(separator, ANSI_DIM, enabled=color_enabled))
        for index, row in enumerate(rendered_rows):
            mean_color = _timing_color_for_mean(
                next(
                    stats["mean_ms"]
                    for original_name, stats, _ in rows
                    if _display_component_name(original_name) == row["component"]
                )
            )
            row_parts = [
                _paint(
                    row["component"].ljust(name_width),
                    mean_color,
                    enabled=color_enabled,
                    bold=index < 3,
                ),
                _paint(
                    f"{row['llm']:>{llm_width}}",
                    mean_color,
                    enabled=color_enabled,
                    bold=bool(row["llm"]),
                ),
                _paint(
                    f"{row['count']:>{count_width}}",
                    mean_color,
                    enabled=color_enabled,
                ),
                _paint(
                    f"{row['min']:>{min_width}}",
                    mean_color,
                    enabled=color_enabled,
                ),
                _paint(
                    f"{row['mean']:>{mean_width}}",
                    mean_color,
                    enabled=color_enabled,
                    bold=True,
                ),
                _paint(
                    f"{row['median']:>{median_width}}",
                    mean_color,
                    enabled=color_enabled,
                ),
                _paint(
                    f"{row['max']:>{max_width}}",
                    mean_color,
                    enabled=color_enabled,
                ),
            ]
            if extended_stats:
                row_parts.extend(
                    [
                        _paint(
                            f"{row['stdev']:>{stdev_width}}",
                            mean_color,
                            enabled=color_enabled,
                        ),
                        _paint(
                            f"{row['p90']:>{p90_width}}",
                            mean_color,
                            enabled=color_enabled,
                        ),
                        _paint(
                            f"{row['p95']:>{p95_width}}",
                            mean_color,
                            enabled=color_enabled,
                        ),
                    ]
                )
            row_parts.extend(
                [
                    _paint(
                        f"{row['total']:>{total_width}}",
                        mean_color,
                        enabled=color_enabled,
                        bold=True,
                    ),
                ]
            )
            print("  ".join(row_parts))
        if summary_rendered is not None:
            print(_paint(separator, ANSI_DIM, enabled=color_enabled))
            row_parts = [
                _paint(
                    summary_rendered["component"].ljust(name_width),
                    ANSI_CYAN,
                    enabled=color_enabled,
                    bold=True,
                ),
                _paint(
                    f"{summary_rendered['llm']:>{llm_width}}",
                    ANSI_CYAN,
                    enabled=color_enabled,
                    bold=True,
                ),
                _paint(
                    f"{summary_rendered['count']:>{count_width}}",
                    ANSI_CYAN,
                    enabled=color_enabled,
                    bold=True,
                ),
                _paint(
                    f"{summary_rendered['min']:>{min_width}}",
                    ANSI_CYAN,
                    enabled=color_enabled,
                    bold=True,
                ),
                _paint(
                    f"{summary_rendered['mean']:>{mean_width}}",
                    ANSI_CYAN,
                    enabled=color_enabled,
                    bold=True,
                ),
                _paint(
                    f"{summary_rendered['median']:>{median_width}}",
                    ANSI_CYAN,
                    enabled=color_enabled,
                    bold=True,
                ),
                _paint(
                    f"{summary_rendered['max']:>{max_width}}",
                    ANSI_CYAN,
                    enabled=color_enabled,
                    bold=True,
                ),
            ]
            if extended_stats:
                row_parts.extend(
                    [
                        _paint(
                            f"{summary_rendered['stdev']:>{stdev_width}}",
                            ANSI_CYAN,
                            enabled=color_enabled,
                            bold=True,
                        ),
                        _paint(
                            f"{summary_rendered['p90']:>{p90_width}}",
                            ANSI_CYAN,
                            enabled=color_enabled,
                            bold=True,
                        ),
                        _paint(
                            f"{summary_rendered['p95']:>{p95_width}}",
                            ANSI_CYAN,
                            enabled=color_enabled,
                            bold=True,
                        ),
                    ]
                )
            row_parts.extend(
                [
                    _paint(
                        f"{summary_rendered['total']:>{total_width}}",
                        ANSI_CYAN,
                        enabled=color_enabled,
                        bold=True,
                    ),
                ]
            )
            print("  ".join(row_parts))

    _print_llm_summary(docs, markdown=markdown, color_enabled=color_enabled)
    _print_llm_call_summary(
        docs,
        markdown=markdown,
        color_enabled=color_enabled,
    )
    _print_service_line_detail_summary(
        docs,
        markdown=markdown,
        milliseconds=milliseconds,
        color_enabled=color_enabled,
    )


async def _main_async(args: argparse.Namespace) -> None:
    docs = await _fetch_documents(args)
    _print_summary(
        docs,
        group_by=args.group_by,
        show_counts_only=args.show_counts_only,
        milliseconds=args.milliseconds,
        markdown=args.markdown,
        extended_stats=args.extended_stats,
    )


def main() -> None:
    """Run the component timing analysis CLI."""
    args = _parse_args()
    if args.input_json and not args.input_json.exists():
        raise SystemExit(f"Input JSON does not exist: {args.input_json}")
    asyncio.run(_main_async(args))


if __name__ == "__main__":
    main()
