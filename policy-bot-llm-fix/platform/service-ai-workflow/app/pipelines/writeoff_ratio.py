"""Haystack pipeline for computing write-off ratios on claims using Data Service."""

import asyncio
from typing import Any

from haystack import Pipeline
from library_ai_data_client.data_service_client import DataServiceClient

from app.components.gateways.writeoff_ratio import (
    WriteoffRetrieverNode,
    WriteoffWriterNode,
)
from app.components.processors.writeoff_ratio import WriteoffComputeNode

DEFAULT_WRITEOFF_INDEX = "claims"


def build_writeoff_ratio_pipeline(
    data_client: DataServiceClient | None,
    index_name: str,
    *,
    size: int = 100,
    writeoff_field: str = "write_off_ratio",
) -> Pipeline:
    """Construct a Haystack Pipeline for write-off ratio computation.

    Components:
      - writeoff_retriever: pulls claims missing write_off_ratio
      - writeoff_compute:  computes ratios per claim
      - writeoff_writer:   writes ratios back via the Data Service

    The pipeline's `run_async()` result is expected to include:
        result["writeoff_writer"]["write_results"] -> {documents_written, doc_ids}
    """
    # Use a shared client instance for retriever and writer if provided,
    # or create a new one here.
    client = data_client or DataServiceClient()

    retriever = WriteoffRetrieverNode(
        data_client=client,
        index=index_name,
        size=size,
        writeoff_field=writeoff_field,
    )
    compute = WriteoffComputeNode()
    writer = WriteoffWriterNode(
        data_client=client,
        index=index_name,
        writeoff_field=writeoff_field,
    )

    pipeline = Pipeline()
    pipeline.add_component("writeoff_retriever", retriever)
    pipeline.add_component("writeoff_compute", compute)
    pipeline.add_component("writeoff_writer", writer)

    pipeline.connect("writeoff_retriever", "writeoff_compute")
    pipeline.connect(
        "writeoff_compute.writeoff_ratios", "writeoff_writer.writeoff_ratios"
    )
    pipeline.connect("writeoff_retriever.es_response", "writeoff_writer.es_response")

    return pipeline


def get_writeoff_ratio_pipeline(
    index_name: str | None = None,
    *,
    size: int = 100,
    data_client: DataServiceClient | None = None,
) -> Pipeline:
    """Get a pipeline factory used by the compute endpoint.

    This is the one place where we decide:
      - which index to target
      - how to obtain the DataServiceClient
      - how many docs to process at a time

    Args:
        index_name: Optional override for the index. If omitted, uses
                    DEFAULT_WRITEOFF_INDEX.
        size:       How many claims to fetch in one run of the retriever node.
        data_client: Optional shared DataServiceClient instance.

    """
    index = index_name or DEFAULT_WRITEOFF_INDEX

    return build_writeoff_ratio_pipeline(
        data_client=data_client,
        index_name=index,
        size=size,
    )


def run_writeoff_ratio_pipeline(
    index_name: str,
    *,
    size: int = 100,
    extra_filters: dict[str, Any] | None = None,
    data_client: DataServiceClient | None = None,
) -> dict[str, Any]:
    """Run a convenience helper for ad-hoc use outside the HTTP API.

    This is a synchronous-style wrapper around the (async) pipeline for scripts,
    CLIs, or debugging sessions.

    It:
      - builds the pipeline
      - optionally applies extra filters to the retriever (currently unused)
      - executes retrieval, computation, and writing in sequence
      - returns results including document counts and IDs written

    Returns:
        Dictionary with write_results containing documents_written and doc_ids

    """
    pipeline = build_writeoff_ratio_pipeline(
        data_client=data_client,
        index_name=index_name,
        size=size,
    )

    filters = extra_filters or {}

    # NOTE:
    #   - Components are async, so we use `run_async`.
    #   - This helper is designed for synchronous contexts (scripts/CLIs), so
    #     we wrap it in `asyncio.run`. Avoid using this inside an already
    #     running event loop (e.g. inside an async web handler).
    async def _run() -> dict[str, Any]:
        return await pipeline.run_async(
            data={
                "writeoff_retriever": {
                    # `query` is unused by the custom retriever node but some parts
                    # of Haystack expect it to exist in the input payload.
                    "query": "*",
                    "filters": filters or None,
                    "top_k": size,
                }
            }
        )

    result = asyncio.run(_run())

    node_output = result.get("writeoff_writer", {})
    write_results = node_output.get("write_results", {})

    return write_results
