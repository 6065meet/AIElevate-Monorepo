"""Haystack pipeline for computing write-off ratios on claims."""

from typing import Any

from haystack import Pipeline
from haystack_integrations.document_stores.elasticsearch import (
    ElasticsearchDocumentStore,
)

from app.components.writeoff_ratio import (
    WriteoffComputeNode,
    WriteoffRetrieverNode,
    WriteoffWriterNode,
)
from app.retrieval.document_store import get_es_document_store_for_index

DEFAULT_WRITEOFF_INDEX = "claims"


def build_writeoff_ratio_pipeline(
    document_store: ElasticsearchDocumentStore,
    index_name: str,
    *,
    size: int = 100,
    writeoff_field: str = "write_off_ratio",
) -> Pipeline:
    """Construct a Haystack Pipeline for write-off ratio computation.

    Components:
      - writeoff_retriever: pulls claims missing write_off_ratio
      - writeoff_compute:  computes ratios per claim
      - writeoff_writer:   writes ratios back to Elasticsearch

    The pipeline's `run()` result is expected to include:
        result["writeoff_writer"]["write_results"] -> {documents_written, doc_ids}
    """
    retriever = WriteoffRetrieverNode(
        document_store=document_store,
        index=index_name,
        size=size,
        writeoff_field=writeoff_field,
    )
    compute = WriteoffComputeNode()
    writer = WriteoffWriterNode(
        document_store=document_store,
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
) -> Pipeline:
    """Get a factory used by the compute endpoint.

    This is the one place where we decide:
      - which ES index to target
      - how to obtain the ElasticsearchDocumentStore for that index
      - how many docs to process at a time

    Args:
        index_name: Optional override for the ES index. If omitted, uses
                    DEFAULT_WRITEOFF_INDEX.
        size:       How many claims to fetch in one run of the retriever node.

    """
    index = index_name or DEFAULT_WRITEOFF_INDEX
    document_store = get_es_document_store_for_index(index)

    return build_writeoff_ratio_pipeline(
        document_store=document_store,
        index_name=index,
        size=size,
    )


def run_writeoff_ratio_pipeline(
    document_store: ElasticsearchDocumentStore,
    index_name: str,
    *,
    size: int = 100,
    extra_filters: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Run a convenience helper for ad-hoc use outside the HTTP API.

    This is a synchronous-style wrapper around the pipeline for scripts,
    CLIs, or debugging sessions.

    It:
      - builds the pipeline
      - optionally applies extra filters to the retriever
      - executes retrieval, computation, and writing in sequence
      - returns results including document counts and IDs written

    Returns:
        Dictionary with write_results containing documents_written and doc_ids

    """
    pipeline = build_writeoff_ratio_pipeline(
        document_store=document_store,
        index_name=index_name,
        size=size,
    )

    filters = extra_filters or {}

    result = pipeline.run(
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

    node_output = result.get("writeoff_writer", {})
    write_results = node_output.get("write_results", {})

    return write_results
