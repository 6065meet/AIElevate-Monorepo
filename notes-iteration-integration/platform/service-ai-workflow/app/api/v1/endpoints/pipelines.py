"""API endpoints for pipelines."""

import asyncio
import json

from fastapi import APIRouter, HTTPException

from app.components.processors.process_single_claim.process_single_claim import (
    ProcessSingleClaimPipeline,
)
from app.models.denied_claims import DeniedClaimsRemediationRequest
from app.models.pipelines import (
    MasterSchemaRequest,
    PipelineRequest,
    PipelineResponse,
    ProcessSingleClaimRequest,
)
from app.observability import (
    ExecutionContext,
    execution_context,
)
from app.pipelines.chargemaster import ChargemasterPipelineFactory
from app.pipelines.denied_claims_remediation import DeniedClaimsRemediationPipeline
from app.pipelines.master_schema import MasterSchemaPipeline
from app.pipelines.registry import get_pipeline
from app.utils.file import sanitize_file_path, verify_filename
from app.utils.logging import logger

router = APIRouter()


async def run_rag_pipeline(pipeline_name: str, body: PipelineRequest):
    """Run a RAG-style pipeline (e.g. claims_summary) with the given query.

    This endpoint is intended for LLM/RAG pipelines that follow the
    pattern of:
      - components: retriever, prompt, generator
      - output shape: result["generator"]["reply"]
    """
    try:
        pipeline = get_pipeline(pipeline_name)
    except KeyError:
        raise HTTPException(status_code=404, detail="Unknown workflow") from KeyError

    result = await pipeline.run(
        data={
            "retriever": {"query": body.query},
            "prompt": {"query": body.query},
        }
    )

    # Match rag_claims_summary output shape
    try:
        answer = result["generator"]["reply"]
    except Exception as exc:  # pragma: no cover - defensive
        raise HTTPException(
            status_code=500,
            detail=f"Pipeline '{pipeline_name}' returned unexpected shape: {exc}",
        ) from exc

    return PipelineResponse(pipeline=pipeline_name, answer=answer)


@router.post("/workflows/compute/chargemaster", response_model=PipelineResponse)
async def run_chargemaster(body: PipelineRequest):
    """Run the chargemaster compute pipeline with a path to a CSV file."""
    pipeline_name = "chargemaster"

    if not isinstance(body.params, dict):
        raise HTTPException(status_code=400, detail="Invalid parameters")

    # Check if all required parameters are present
    required_params = ("csv_filename", "contract_id", "payer_id", "payer_name")
    if not all(key in body.params for key in required_params):
        raise HTTPException(status_code=400, detail="Missing one or more parameters")

    csv_filename = verify_filename(body.params.get("csv_filename"))
    sanitized_file_path = sanitize_file_path(csv_filename)

    contract_id = body.params.get("contract_id")
    payer_id = body.params.get("payer_id")
    payer_name = body.params.get("payer_name")

    if not contract_id:
        raise HTTPException(
            status_code=400, detail="contract_id parameter cannot be null"
        )

    if not payer_id:
        raise HTTPException(status_code=400, detail="payer_id parameter cannot be null")

    if not payer_name:
        raise HTTPException(
            status_code=400, detail="payer_name parameter cannot be null"
        )

    # Start the pipeline in the background without waiting
    task = asyncio.create_task(
        # debug=None allows reading from environment variable
        ChargemasterPipelineFactory(debug=None).run(
            sanitized_file_path,
            contract_id=contract_id,
            payer_id=payer_id,
            payer_name=payer_name,
        )
    )

    task.add_done_callback(
        lambda t: (
            logger.error(f"Chargemaster pipeline failed: {t.exception()}")
            if t.exception()
            else None
        )
    )

    return PipelineResponse(
        pipeline=pipeline_name,
        answer="Chargemaster pipeline started successfully.",
    )


@router.post("/workflows/compute/master_schema", response_model=PipelineResponse)
async def run_master_schema(body: MasterSchemaRequest):
    """Run the master schema generation pipeline.

    This endpoint generates a complete master schema document for a claim,
    combining financial data (837/835), clinical data (DAP, Physical Exam,
    HOPI, Orders), and frontend data (original 837 reconstruction).

    The generated master schema is persisted to Elasticsearch and the
    document ID is returned.

    Required fields:
        - claim_id: Claim identifier
        - trans_id: Transaction identifier for remittance (835) data
        - connection_id: MCP database connection identifier
        - org_id: Organization ID for multi-tenant isolation

    Example request:
        POST /api/v1/workflows/compute/master_schema
        {
            "claim_id": "12345",
            "trans_id": "67890",
            "connection_id": "conn-abc",
            "org_id": "org-xyz"
        }

    Returns:
        PipelineResponse with Elasticsearch indexing result as JSON.

    """
    pipeline_name = "master_schema"

    claim_id = body.claim_id
    trans_id = body.trans_id
    connection_id = body.connection_id
    org_id = body.org_id

    try:
        pipeline = MasterSchemaPipeline()
        result = await pipeline.run(
            claim_id=claim_id,
            trans_id=trans_id,
            connection_id=connection_id,
            org_id=org_id,
        )

        # Extract the Elasticsearch save result
        result = result.get("output_formatter", {})

        es_result = result.get("elastic_write_result", {})

        # Data service returns: {doc_id, index, version, result}
        document_id = es_result.get("doc_id")
        index_name = es_result.get("index")

        return PipelineResponse(
            pipeline=pipeline_name,
            answer=json.dumps(
                {
                    "status": "success",
                    "claim_id": result.get("claim_id"),
                    "document_id": document_id,
                    "index": index_name,
                    "result": es_result.get("result"),
                }
            ),
        )

    except Exception as exc:
        logger.error(f"Master schema pipeline failed: {exc}")
        raise HTTPException(
            status_code=500,
            detail=f"Master schema pipeline failed: {exc}",
        ) from exc


@router.post(
    "/workflows/compute/denied_claims_remediation", response_model=PipelineResponse
)
async def run_denied_claims_remediation(body: DeniedClaimsRemediationRequest):
    """Run the denied claims remediation pipeline (fire-and-forget)."""
    pipeline_name = "denied_claims_remediation"

    try:
        pipeline = DeniedClaimsRemediationPipeline()
        context = ExecutionContext(
            organization_id=body.org_id,
            pipeline_name=pipeline_name,
        )

        async def _run_pipeline() -> None:
            async with execution_context(context):
                await pipeline.run(
                    connection_id=body.connection_id,
                    org_id=body.org_id,
                    run_by_timestamp=body.run_by_timestamp,
                    is_notes=body.is_notes,
                )

        # Run in background (fire-and-forget)
        task = asyncio.create_task(_run_pipeline())

        task.add_done_callback(
            lambda t: (
                logger.error(
                    f"Denied claims remediation pipeline failed: {t.exception()}"
                )
                if t.exception()
                else None
            )
        )

        # Return immediate acknowledgement
        return PipelineResponse(
            pipeline=pipeline_name,
            answer=json.dumps(
                {
                    "status": "accepted",
                    "message": "Denied claims remediation pipeline started",
                    "org_id": body.org_id,
                }
            ),
        )

    except Exception as exc:
        logger.error(f"Failed to start denied claims remediation pipeline: {exc}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to start pipeline: {exc}",
        ) from exc


@router.post("/workflows/compute/process_single_claim", response_model=PipelineResponse)
async def run_process_single_claim(body: ProcessSingleClaimRequest):
    """Run the process single claim pipeline.

    This endpoint processes a single claim end-to-end, running denial analysis,
    clinical evidence synthesis, service line remediation, and persistence.

    Required fields:
        - claim_id: Claim identifier
        - organization_id: Organization ID for multi-tenant isolation

    Optional fields:
        - execution_id: Pre-defined execution ID to use as document ID. If not
          provided, Elasticsearch will auto-generate one.

    Example request:
        POST /api/v1/workflows/compute/process_single_claim
        {
            "claim_id": "12345",
            "organization_id": "org-xyz",
            "execution_id": "my-custom-exec-id"
        }

    Returns:
        PipelineResponse with data service save result as JSON.

    """
    pipeline_name = "process_single_claim"

    claim_id = body.claim_id
    organization_id = body.organization_id

    # Create execution context for this request
    context = ExecutionContext(
        organization_id=organization_id,
        pipeline_name=pipeline_name,
        execution_id=body.execution_id,  # Optional: pre-created by executor service
    )

    try:
        # Use execution_context manager - sets context for global tracer
        async with execution_context(context):
            pipeline = ProcessSingleClaimPipeline()
            result = await pipeline.run_async(
                claim_id=claim_id,
                organization_id=organization_id,
            )

            save_result = result.get("save_processed_claim", {}).get("save_result", {})
            document_id = save_result.get("doc_id") or save_result.get("_id")
            index_name = save_result.get("index")

            return PipelineResponse(
                pipeline=pipeline_name,
                answer=json.dumps(
                    {
                        "status": "success",
                        "claim_id": claim_id,
                        "document_id": document_id,
                        "index": index_name,
                        "result": save_result.get("result"),
                    }
                ),
            )

    except Exception as exc:
        # Extract the actual error message, handling nested Haystack exceptions
        error_message = str(exc)
        error_type = type(exc).__name__

        logger.error(
            f"Process single claim pipeline failed: {error_type}: {error_message}",
            extra={"execution_id": context.execution_id},
        )
        raise HTTPException(
            status_code=500,
            detail=f"{error_type}: {error_message}",
        ) from exc
