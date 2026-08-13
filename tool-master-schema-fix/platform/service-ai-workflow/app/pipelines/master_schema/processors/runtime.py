"""Runtime helpers for master schema processor execution.

The master schema super-component always supplies the same initial inputs to the
internal Haystack graph. Keeping that payload assembly here avoids burying a
large literal dict inside the public processor class.
"""

from typing import Any

from app.utils.source_lookup_cache import SourceLookupCache


def build_run_inputs(
    *,
    claim_id: str,
    trans_id: str | None,
    connection_id: str,
    org_id: str,
) -> dict[str, dict[str, Any]]:
    """Build the initial input payload for the master schema pipeline."""
    source_cache = SourceLookupCache()
    return {
        "encounter_retriever": {
            "claim_id": claim_id,
            "connection_id": connection_id,
            "org_id": org_id,
            "source_cache": source_cache,
        },
        "trans_detail_retriever": {
            "claim_id": claim_id,
            "trans_id": trans_id,
            "connection_id": connection_id,
            "org_id": org_id,
            "source_cache": source_cache,
        },
        "adjustments_retriever": {
            "claim_id": claim_id,
            "trans_id": trans_id,
            "connection_id": connection_id,
            "org_id": org_id,
            "source_cache": source_cache,
        },
        "loop_2300_2000a_retriever": {
            "claim_id": claim_id,
            "connection_id": connection_id,
            "org_id": org_id,
            "source_cache": source_cache,
        },
        "loop_2400_retriever": {
            "claim_id": claim_id,
            "connection_id": connection_id,
            "org_id": org_id,
            "source_cache": source_cache,
        },
        "loop_2000b_retriever": {
            "claim_id": claim_id,
            "connection_id": connection_id,
            "org_id": org_id,
            "source_cache": source_cache,
        },
        "encounter_timestamp_retriever": {
            "claim_id": claim_id,
            "connection_id": connection_id,
            "org_id": org_id,
            "source_cache": source_cache,
        },
        "physical_exam_retriever": {
            "connection_id": connection_id,
            "org_id": org_id,
            "source_cache": source_cache,
        },
        "dap_retriever": {
            "connection_id": connection_id,
            "org_id": org_id,
            "source_cache": source_cache,
        },
        "orders_retriever": {
            "connection_id": connection_id,
            "org_id": org_id,
            "source_cache": source_cache,
        },
        "hopi_retriever": {
            "connection_id": connection_id,
            "org_id": org_id,
            "source_cache": source_cache,
        },
        "frontend_encounter_retriever": {
            "claim_id": claim_id,
            "connection_id": connection_id,
            "org_id": org_id,
            "source_cache": source_cache,
        },
        "clinical_note_metadata_retriever": {
            "claim_id": claim_id,
            "connection_id": connection_id,
            "org_id": org_id,
            "source_cache": source_cache,
        },
        "clinical_note_content_retriever": {
            "org_id": org_id,
        },
        "master_schema_assembler": {
            "claim_id": claim_id,
            "trans_id": trans_id,
            "org_id": org_id,
        },
    }
