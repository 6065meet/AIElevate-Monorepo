"""Phase-1 pipeline assembly and execution for denied claims remediation."""

from __future__ import annotations

from typing import Any

from haystack import AsyncPipeline


def build_phase1_pipeline(
    pipeline: AsyncPipeline,
    *,
    denied_claims_retriever_cls: type,
    denied_claims_retriever_adapter_cls: type,
    claims_presence_gate_cls: type,
    claim_processing_filter_cls: type,
    existing_claims_filter_cls: type,
    claim_processing_pusher_cls: type,
    claim_processing_pusher_adapter_cls: type,
    indexing_wait_cls: type,
) -> None:
    """Attach the phase-1 Haystack graph to the provided pipeline."""
    pipeline.add_component(
        "denied_claims_retriever",
        denied_claims_retriever_adapter_cls(retriever=denied_claims_retriever_cls()),
    )
    pipeline.add_component("claims_presence_gate", claims_presence_gate_cls())
    pipeline.add_component(
        "existing_claims_filter",
        existing_claims_filter_cls(filter_node=claim_processing_filter_cls()),
    )
    pipeline.add_component(
        "claim_processing",
        claim_processing_pusher_adapter_cls(storer=claim_processing_pusher_cls()),
    )
    pipeline.add_component("indexing_delay", indexing_wait_cls())

    pipeline.connect(
        "denied_claims_retriever.claims",
        "claims_presence_gate.claims",
    )
    pipeline.connect(
        "denied_claims_retriever.claims",
        "existing_claims_filter.claims",
    )
    pipeline.connect(
        "existing_claims_filter.filtered_claims",
        "claim_processing.claims",
    )
    pipeline.connect(
        "claim_processing.stored_claims",
        "indexing_delay.stored_claims",
    )


async def run_phase1(
    pipeline: AsyncPipeline,
    *,
    connection_id: str,
    org_id: str,
    run_by_timestamp: str | None,
) -> dict[str, Any]:
    """Execute phase 1 and return the raw Haystack output bundle."""
    return await pipeline.run_async(
        data={
            "denied_claims_retriever": {
                "connection_id": connection_id,
                "org_id": org_id,
                "run_by_timestamp": run_by_timestamp,
            },
            "existing_claims_filter": {
                "org_id": org_id,
            },
        },
        include_outputs_from={
            "claim_processing",
            "claims_presence_gate",
            "existing_claims_filter",
        },
    )
