"""API endpoints for pipelines."""

import asyncio
import json

from app.pipelines.denial_processing import DenialProcessingPipeline
from app.pipelines.denied_claims_remediation import DeniedClaimsRemediationPipeline
from fastapi import APIRouter, HTTPException
from library_ai_logging.logging_config import setup_logging

from app.models.pipelines import MasterSchemaRequest, DenialProcessingRequest, PipelineRequest, PipelineResponse
from app.models.denied_claims import DeniedClaimsRemediationRequest
from app.pipelines.chargemaster import ChargemasterPipelineFactory
from app.pipelines.master_schema import MasterSchemaPipeline
from app.pipelines.registry import get_pipeline
from app.pipelines.writeoff_ratio import get_writeoff_ratio_pipeline
from app.utils.file import sanitize_file_path, verify_filename

router = APIRouter()

logger = setup_logging("service-ai-workflow")


@router.post("/workflows/{pipeline_name}", response_model=PipelineResponse)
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


@router.post("/workflows/compute/writeoff_ratio", response_model=PipelineResponse)
def run_writeoff_workflow():
    """Run the compute-style write-off ratio workflow.

    This endpoint is explicitly for non-RAG, compute-only workflows
    that still use Haystack Pipelines under the hood. For the POC, we
    assume the write-off pipeline:

      - Uses a retriever node to pull candidate claims from ES
      - Uses a compute node to emit:
          {"writeoff_ratios": {claim_id: ratio, ...}}

    We return that map JSON-encoded in `PipelineResponse.answer`.
    """
    pipeline_name = "writeoff_ratio"

    # Build the pipeline. Internally this uses AKV-backed ES connection
    # details via ElasticAKVConnectionManager + get_es_document_store_for_index.
    pipeline = get_writeoff_ratio_pipeline()

    # The write-off pipeline does not require a user query; it knows how
    # to fetch the right documents itself (filters, scripts, etc.).
    result = pipeline.run(data={})

    # Expect the compute node to be registered as "writeoff_compute"
    # and to return {"writeoff_ratios": {...}}.
    node_output = result.get("writeoff_compute")
    if not isinstance(node_output, dict):
        # Fallback for unexpected shapes
        return PipelineResponse(
            pipeline=pipeline_name,
            answer=json.dumps(result),
        )

    ratios = node_output.get("writeoff_ratios", {})
    # For this endpoint, we expose the ratios as JSON text.
    return PipelineResponse(
        pipeline=pipeline_name,
        answer=json.dumps(ratios),
    )


@router.post("/workflows/compute/chargemaster", response_model=PipelineResponse)
async def run_chargemaster(body: PipelineRequest):
    """Run the chargemaster compute pipeline with a path to a CSV file."""
    pipeline_name = "chargemaster"

    if not isinstance(body.params, dict):
        raise HTTPException(status_code=400, detail="Invalid parameters")

    # Check if all required parameters are present
    required_params = ("csv_filename", "contract_id", "payer_id")
    if not all(key in body.params for key in required_params):
        raise HTTPException(status_code=400, detail="Missing one or more parameters")

    csv_filename = verify_filename(body.params.get("csv_filename"))
    sanitized_file_path = sanitize_file_path(csv_filename)

    contract_id = body.params.get("contract_id")
    payer_id = body.params.get("payer_id")

    if not contract_id:
        raise HTTPException(
            status_code=400, detail="contract_id parameter cannot be null"
        )

    if not payer_id:
        raise HTTPException(status_code=400, detail="payer_id parameter cannot be null")

    # Start the pipeline in the background without waiting
    task = asyncio.create_task(
        ChargemasterPipelineFactory().run(
            sanitized_file_path,
            contract_id=contract_id,
            payer_id=payer_id,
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
        es_result = result.get("elasticsearch_pusher", {}).get("save_result", {})

        # Data service returns: {doc_id, index, version, result}
        document_id = es_result.get("doc_id")
        index_name = es_result.get("index")

        return PipelineResponse(
            pipeline=pipeline_name,
            answer=json.dumps(
                {
                    "status": "success",
                    "claim_id": claim_id,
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

@router.post("/workflows/compute/denied_claims_remediation", response_model=PipelineResponse)
async def run_denied_claims_remediation(body: DeniedClaimsRemediationRequest):
    """Run the denied claims remediation pipeline (fire-and-forget)."""
    pipeline_name = "denied_claims_remediation"
    
    try:
        pipeline = DeniedClaimsRemediationPipeline()
        
        # Run in background (fire-and-forget)
        asyncio.create_task(
            pipeline.run(
                connection_id=body.connection_id,
                org_id=body.org_id,
                run_by_timestamp=body.run_by_timestamp,
                is_notes=body.is_notes
            )
        )
        
        # Return immediate acknowledgement
        return PipelineResponse(
            pipeline=pipeline_name,
            answer=json.dumps({
                "status": "accepted",
                "message": "Denied claims remediation pipeline started",
                "org_id": body.org_id
            }),
        )
        
    except Exception as exc:
        logger.error(f"Failed to start denied claims remediation pipeline: {exc}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to start pipeline: {exc}",
        ) from exc


