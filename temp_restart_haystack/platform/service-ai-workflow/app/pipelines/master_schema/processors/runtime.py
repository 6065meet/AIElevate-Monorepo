"""Runtime helpers for master schema processor execution.

The master schema super-component always supplies the same initial inputs to the
internal Haystack graph. Keeping that payload assembly here avoids burying a
large literal dict inside the public processor class.
"""


def build_run_inputs(
    *,
    claim_id: str,
    trans_id: str,
    connection_id: str,
    org_id: str,
) -> dict[str, dict[str, str]]:
    """Build the initial input payload for the master schema pipeline."""
    return {
        "encounter_retriever": {
            "claim_id": claim_id,
            "connection_id": connection_id,
            "org_id": org_id,
        },
        "trans_detail_retriever": {
            "trans_id": trans_id,
            "connection_id": connection_id,
        },
        "adjustments_retriever": {
            "trans_id": trans_id,
            "connection_id": connection_id,
        },
        "loop_2300_2000a_retriever": {
            "claim_id": claim_id,
            "connection_id": connection_id,
        },
        "loop_2400_retriever": {
            "claim_id": claim_id,
            "connection_id": connection_id,
        },
        "loop_2000b_retriever": {
            "claim_id": claim_id,
            "connection_id": connection_id,
        },
        "encounter_timestamp_retriever": {
            "connection_id": connection_id,
        },
        "physical_exam_retriever": {
            "connection_id": connection_id,
        },
        "dap_retriever": {
            "connection_id": connection_id,
        },
        "orders_retriever": {
            "connection_id": connection_id,
        },
        "hopi_retriever": {
            "connection_id": connection_id,
        },
        "frontend_encounter_retriever": {
            "connection_id": connection_id,
        },
        "clinical_note_metadata_retriever": {
            "connection_id": connection_id,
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
