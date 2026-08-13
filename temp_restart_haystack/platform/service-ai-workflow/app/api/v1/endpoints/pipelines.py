"""API endpoints for pipelines."""

import asyncio
import json

from fastapi import APIRouter, HTTPException
from library_ai_logging.logging_config import setup_logging

from app.models.denied_claims import DeniedClaimsRemediationRequest
from app.models.pipelines import (
    BuildCorpusRequest,
    PipelineRequest,
    PipelineResponse,
    UnifiedClaimProcessRequest,
)
from app.observability import (
    ExecutionContext,
    execution_context,
)
from app.observability.haystack_tracer import HaystackExecutionTracer
from app.pipelines.chargemaster import ChargemasterPipelineFactory
from app.pipelines.registry import PIPELINE_SEMAPHORE, get_pipeline
from app.utils.file import sanitize_file_path, verify_filename
from app.utils.memory import release_native_memory

logger = setup_logging()

router = APIRouter()


async def run_rag_pipeline(pipeline_name: str, body: PipelineRequest):
    """Run a RAG-style pipeline (e.g. claims_summary) with the given query.

    This endpoint is intended for LLM/RAG pipelines that follow the
    pattern of:
      - components: retriever, prompt, generator
      - output shape: result["generator"]["reply"]
    """
    try:
        pipeline = await get_pipeline(pipeline_name)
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
    async def _run_chargemaster() -> None:
        # debug=None allows reading from environment variable
        try:
            await ChargemasterPipelineFactory(debug=None).run(
                sanitized_file_path,
                contract_id=contract_id,
                payer_id=payer_id,
                payer_name=payer_name,
            )
        finally:
            release_native_memory()

    task = asyncio.create_task(_run_chargemaster())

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


@router.post(
    "/workflows/compute/denied_claims_remediation", response_model=PipelineResponse
)
async def run_denied_claims_remediation(body: DeniedClaimsRemediationRequest):
    """Run the denied claims remediation pipeline (fire-and-forget)."""
    pipeline_name = "denied_claims_remediation"

    try:
        pipeline = await get_pipeline("denied_claims_remediation")
        context = ExecutionContext(
            organization_id=body.org_id,
            pipeline_name=pipeline_name,
            execution_id=body.execution_id,
        )
        if not context.execution_id:
            # Pre-create execution ID for immediate response payload.
            await HaystackExecutionTracer().initialize_execution(context)

        async def _run_pipeline() -> None:
            async with PIPELINE_SEMAPHORE, execution_context(
                context,
                inputs={
                    "connection_id": body.connection_id,
                    "org_id": body.org_id,
                    "run_by_timestamp": body.run_by_timestamp,
                    "is_notes": body.is_notes,
                },
            ):
                try:
                    result = await pipeline.run(
                        connection_id=body.connection_id,
                        org_id=body.org_id,
                        run_by_timestamp=body.run_by_timestamp,
                        is_notes=body.is_notes,
                    )
                    if result.get("status") == "failed":
                        raise RuntimeError(
                            result.get("message", "Denied claims remediation failed")
                        )
                finally:
                    release_native_memory()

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
                    "execution_id": context.execution_id,
                }
            ),
        )

    except Exception as exc:
        logger.error(f"Failed to start denied claims remediation pipeline: {exc}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to start pipeline: {exc}",
        ) from exc


@router.post(
    "/workflows/compute/unified_claim_process", response_model=PipelineResponse
)
async def run_unified_claim_process(body: UnifiedClaimProcessRequest):
    """Run the unified claim processor for a single claim.

    This endpoint processes a single claim through the unified pipeline,
    which combines master schema generation, single claim analysis, and
    status updates in a coordinated flow.

    Note for QA:
        This endpoint is for dev testing only. No need to validate anything here.

    Required fields:
        - claim_id: Claim identifier
        - org_id: Organization ID for multi-tenant isolation
        - trans_id: Transaction identifier for remittance data

    Optional fields:
        - connection_id: Database connection identifier (defaults to None)
        - is_notes: Flag for notes processing (default: "false")

    Example request:
        POST /api/v1/workflows/compute/unified_claim_process
        {
            "claim_id": "12345",
            "org_id": "org-xyz",
            "trans_id": "67890",
            "connection_id": "conn-abc",
            "is_notes": "false"
        }

    Returns:
        PipelineResponse with processing result including status and document IDs.

    """
    from datetime import datetime

    from app.models.denied_claims import StoredClaim

    pipeline_name = "unified_claim_process"
    claim_id = body.claim_id
    org_id = body.org_id
    trans_id = body.trans_id
    connection_id = body.connection_id or ""
    is_notes = body.is_notes

    try:
        # Create execution context for this request
        context = ExecutionContext(
            organization_id=org_id,
            pipeline_name=pipeline_name,
            claim_id=claim_id,
        )

        # Create a StoredClaim object from the request parameters
        stored_claim = StoredClaim(
            claim_id=claim_id,
            org_id=org_id,
            trans_id=trans_id,
            claim_create_timestamp=datetime.now(),
            denial_timestamp=datetime.now(),
            status="processing",
            stored_at=datetime.now(),
        )

        # Use execution_context manager - sets context for global tracer
        async with execution_context(context):
            from app.pipelines.denied_claims_remediation.processors.unified_claim_processor import (  # noqa E501
                UnifiedClaimProcessor,
            )

            processor = UnifiedClaimProcessor()
            try:
                result = await processor.run_async(
                    claim=stored_claim,
                    connection_id=connection_id,
                    is_notes=is_notes,
                )
            finally:
                release_native_memory()

            return PipelineResponse(
                pipeline=pipeline_name,
                answer=json.dumps(
                    {
                        "status": "success",
                        "claim_id": result.get("claim_id", claim_id),
                        "final_status": result.get("status", "failed"),
                        "master_schema_success": result.get(
                            "master_schema_success", False
                        ),
                        "single_claim_success": result.get(
                            "single_claim_success", False
                        ),
                        "es_doc_id": result.get("es_doc_id"),
                        "claim_doc_id": result.get("claim_doc_id"),
                    }
                ),
            )

    except Exception as exc:
        # Extract the actual error message
        error_message = str(exc)
        error_type = type(exc).__name__

        logger.error(
            f"Unified claim processing failed: {error_type}: {error_message}",
            extra={"claim_id": claim_id, "org_id": org_id},
            exc_info=True,
        )
        raise HTTPException(
            status_code=500,
            detail=f"{error_type}: {error_message}",
        ) from exc


@router.post("/workflows/compute/build_corpus", response_model=PipelineResponse)
async def run_build_corpus(body: BuildCorpusRequest | None = None):
    """Run the build corpus pipeline (fire-and-forget).

    Fetches plans from PolicyBot, augments them with LLM-generated
    semantic metadata, and indexes the result into Elasticsearch.

    This is a long-running operation that runs in the background.

    Returns:
        PipelineResponse acknowledging the pipeline has started.

    """
    pipeline_name = "build_corpus"
    fetch_limit = body.fetch_limit if body else None

    try:
        pipeline = await get_pipeline(pipeline_name)

        async def _run_pipeline() -> None:
            try:
                result = await pipeline.run(fetch_limit=fetch_limit)
                logger.info(
                    "Build corpus pipeline finished",
                    indexed=result.indexed_count,
                    failed=result.failed_count,
                    status=result.status,
                )
            finally:
                release_native_memory()

        task = asyncio.create_task(_run_pipeline())
        task.add_done_callback(
            lambda t: (
                logger.error(
                    "Build corpus pipeline task failed", error=str(t.exception())
                )
                if t.exception()
                else None
            )
        )

        return PipelineResponse(
            pipeline=pipeline_name,
            answer=json.dumps(
                {
                    "status": "accepted",
                    "message": "Build corpus pipeline started",
                }
            ),
        )

    except Exception as exc:
        logger.error(f"Failed to start build corpus pipeline: {exc}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to start pipeline: {exc}",
        ) from exc
