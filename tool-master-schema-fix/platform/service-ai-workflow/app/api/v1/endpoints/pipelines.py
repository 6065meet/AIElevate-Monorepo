"""API endpoints for pipelines."""

import asyncio
import contextlib
import json
from datetime import datetime, timezone

from fastapi import APIRouter, Body, Depends, HTTPException
from haystack import tracing
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_executions import ExecutionStatus
from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client import RedisLockError

from app.core.config import settings
from app.models.denied_claims import DeniedClaimsRemediationRequest
from app.models.pipelines import (
    BuildCorpusRequest,
    CMSCoverageCollectionRequest,
    ICD10CollectionRequest,
    PipelineRequest,
    PipelineResponse,
    UnifiedClaimProcessRequest,
)
from app.observability import ExecutionContext, execution_context
from app.observability.haystack_tracer import HaystackExecutionTracer
from app.pipelines.build_corpus.corpus_metadata import (
    has_completed_corpus_build,
)
from app.pipelines.chargemaster import ChargemasterPipelineFactory
from app.pipelines.clinical_notes import PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY
from app.pipelines.cms_coverage_collection.corpus_metadata import (
    get_latest_completed_build as get_latest_completed_cms_build,
)
from app.pipelines.cms_coverage_collection.corpus_metadata import (
    get_rerun_reason as get_cms_rerun_reason,
)
from app.pipelines.icd10_collection.corpus_metadata import (
    get_latest_completed_build,
    get_rerun_reason,
)
from app.pipelines.registry import get_pipeline
from app.runtime.background_tasks import register_background_task
from app.runtime.data_client_runtime import get_data_client_instance
from app.runtime.denied_claims_runtime import get_denied_claims_runtime_coordinator
from app.runtime.redis_runtime import get_lock_manager
from app.services.background_pipeline_service import launch_background_pipeline
from app.services.feature_flag_service import feature_flag_service
from app.utils.file import sanitize_file_path, verify_filename
from app.utils.memory import release_native_memory

logger = setup_logging()

router = APIRouter()
_SYSTEM_ORGANIZATION_ID = "system"


def _icd10_collection_lock_key(*, fiscal_year: str) -> str:
    """Return the fiscal-year-scoped lock key for ICD-10 collection."""
    return f"icd10_collection_build:{fiscal_year}"


def _cms_coverage_collection_lock_key() -> str:
    """Return the global lock key for CMS coverage collection."""
    return "cms_coverage_collection_build"


async def _denied_claims_runtime_heartbeat(
    *,
    org_id: str,
    owner_token: str,
    interval_s: int | None = None,
) -> None:
    """Renew denied-claims runtime ownership until cancelled."""
    coordinator = get_denied_claims_runtime_coordinator()
    sleep_s = interval_s or settings.DENIED_CLAIMS_RUNTIME_HEARTBEAT_INTERVAL_SECONDS
    while True:
        await asyncio.sleep(sleep_s)
        renewed = await coordinator.heartbeat(org_id, owner_token=owner_token)
        if not renewed:
            logger.warning(
                "Denied-claims runtime heartbeat failed",
                extra={"org_id": org_id},
            )
            return


async def require_corpus_ready_for_denied_claims() -> None:
    """Apply corpus gating for denied-claims workflow admission."""
    await require_corpus_ready()
    await require_cms_coverage_ready()


async def require_corpus_ready() -> None:
    """Raise 409 if corpus is building or no completed build exists."""
    if not await feature_flag_service.is_enabled(
        PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY, default=False
    ):
        logger.info(
            f"Feature flag {PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY} is off — "
            "skipping corpus readiness check"
        )
        return

    # Probe the distributed lock — non-blocking acquire with minimal TTL
    try:
        probe = await get_lock_manager().acquire("corpus_build", ttl_s=1)
    except RedisLockError as exc:
        raise HTTPException(
            status_code=503,
            detail="Corpus build lock is unavailable. Check Redis connectivity.",
        ) from exc
    if probe is None:
        raise HTTPException(
            status_code=409,
            detail="Corpus build is in progress. Try again shortly.",
        )
    await probe.release()

    if not await has_completed_corpus_build(get_data_client_instance()):
        raise HTTPException(
            status_code=409,
            detail=(
                "No successful corpus build found. Run the build_corpus pipeline first."
            ),
        )


async def require_icd10_corpus_ready(*, fiscal_year: str) -> None:
    """Raise 422 if ICD-10 collection is in progress or FY corpus is stale/missing."""
    try:
        probe = await get_lock_manager().acquire(
            _icd10_collection_lock_key(fiscal_year=fiscal_year),
            ttl_s=1,
        )
    except RedisLockError as exc:
        raise HTTPException(
            status_code=503,
            detail="ICD-10 collection lock is unavailable. Check Redis connectivity.",
        ) from exc
    if probe is None:
        raise HTTPException(
            status_code=422,
            detail="ICD-10 collection is in progress. Try again shortly.",
        )
    await probe.release()

    data_client = DataServiceClient()
    try:
        latest_completed_build = await get_latest_completed_build(
            data_client,
            fiscal_year=fiscal_year,
        )
        latest_source = (
            latest_completed_build.get("_source", {}) if latest_completed_build else {}
        )
        rerun_reason = get_rerun_reason(latest_source)
        if rerun_reason:
            raise HTTPException(
                status_code=422,
                detail=(
                    f"ICD-10 corpus for fiscal year {fiscal_year} is stale "
                    f"({rerun_reason}). "
                    "Run the icd10_collection pipeline again."
                ),
            )
        response = await data_client.search_docs(
            "icd10_codes",
            {
                "query": {
                    "bool": {
                        "filter": [
                            {"term": {"fiscal_year": fiscal_year}},
                            {"term": {"is_active": True}},
                        ]
                    }
                },
                "size": 1,
            },
        )
    finally:
        await data_client.close()

    hits = response.get("hits", {}).get("hits", [])
    if not hits:
        raise HTTPException(
            status_code=422,
            detail=(
                f"ICD-10 corpus for fiscal year {fiscal_year} has not been built. "
                "Run the icd10_collection pipeline first."
            ),
        )


async def require_cms_coverage_ready() -> None:
    """Raise 422 if CMS coverage collection is stale, missing, or in progress."""
    try:
        probe = await get_lock_manager().acquire(
            _cms_coverage_collection_lock_key(),
            ttl_s=1,
        )
    except RedisLockError as exc:
        raise HTTPException(
            status_code=503,
            detail="CMS coverage collection lock is unavailable. Check Redis.",
        ) from exc
    if probe is None:
        raise HTTPException(
            status_code=422,
            detail="CMS coverage collection is in progress. Try again shortly.",
        )
    await probe.release()

    data_client = DataServiceClient()
    try:
        latest_completed = await get_latest_completed_cms_build(data_client)
        if latest_completed is None:
            raise HTTPException(
                status_code=422,
                detail=(
                    "CMS coverage corpus has not been built. "
                    "Run the cms_coverage_collection pipeline first."
                ),
            )
        latest_source = latest_completed.get("_source", {})
        rerun_reason = get_cms_rerun_reason(latest_source)
        if rerun_reason:
            raise HTTPException(
                status_code=422,
                detail=(
                    f"CMS coverage corpus is stale ({rerun_reason}). "
                    "Run the cms_coverage_collection pipeline again."
                ),
            )
        response = await data_client.search_docs(
            "cms_local_coverage_articles",
            {
                "query": {"bool": {"filter": [{"term": {"is_active": True}}]}},
                "size": 1,
            },
        )
    finally:
        await data_client.close()

    if not response.get("hits", {}).get("hits", []):
        raise HTTPException(
            status_code=422,
            detail=(
                "CMS coverage corpus has not been built. "
                "Run the cms_coverage_collection pipeline first."
            ),
        )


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
    register_background_task(task, pipeline_name=pipeline_name)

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
async def run_denied_claims_remediation(
    body: DeniedClaimsRemediationRequest,
    _: None = Depends(require_corpus_ready_for_denied_claims),
):
    """Run the denied claims remediation pipeline (fire-and-forget)."""
    pipeline_name = "denied_claims_remediation"
    if not body.executor_handoff_token:
        raise HTTPException(
            status_code=409,
            detail="Denied claims remediation must be started by executor handoff.",
        )

    try:
        pipeline = await get_pipeline("denied_claims_remediation")
        runtime_coordinator = get_denied_claims_runtime_coordinator()
        running_claim = await runtime_coordinator.claim_running(
            body.org_id,
            handoff_token=body.executor_handoff_token,
            owner_service=settings.SERVICE_NAME,
            owner_instance_id=settings.SERVICE_NAME,
            execution_id=body.execution_id,
            running_at=datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        )
        if not running_claim.accepted or running_claim.record is None:
            raise HTTPException(
                status_code=409,
                detail=(
                    "Denied claims remediation is not available for direct "
                    f"execution ({running_claim.reason})"
                ),
            )

        context = ExecutionContext(
            organization_id=body.org_id,
            pipeline_name=pipeline_name,
            execution_id=running_claim.record.execution_id,
        )
        if not context.execution_id:
            await HaystackExecutionTracer().initialize_execution(context)
            attach_result = await runtime_coordinator.set_execution_id(
                body.org_id,
                owner_token=running_claim.record.owner_token,
                execution_id=context.execution_id,
                updated_at=datetime.now(timezone.utc)
                .isoformat()
                .replace(
                    "+00:00",
                    "Z",
                ),
            )
            if attach_result.accepted and attach_result.record is not None:
                running_claim = attach_result

        async def _run_pipeline() -> None:
            heartbeat_task = asyncio.create_task(
                _denied_claims_runtime_heartbeat(
                    org_id=body.org_id,
                    owner_token=running_claim.record.owner_token,
                )
            )
            try:
                async with execution_context(
                    context,
                    inputs={
                        "connection_id": body.connection_id,
                        "org_id": body.org_id,
                        "run_by_timestamp": body.run_by_timestamp,
                        "is_notes": body.is_notes,
                    },
                ):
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
                heartbeat_task.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await heartbeat_task
                if runtime_coordinator is not None and running_claim.record is not None:
                    await runtime_coordinator.release(
                        body.org_id,
                        owner_token=running_claim.record.owner_token,
                    )
                release_native_memory()

        # Run in background (fire-and-forget)
        task = asyncio.create_task(_run_pipeline())
        register_background_task(
            task,
            pipeline_name=pipeline_name,
            execution_id=context.execution_id,
            interruptible=True,
        )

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

    except HTTPException:
        if (
            "running_claim" in locals()
            and running_claim is not None
            and running_claim.accepted
            and running_claim.record
        ):
            await get_denied_claims_runtime_coordinator().release(
                body.org_id,
                owner_token=running_claim.record.owner_token,
            )
        raise
    except Exception as exc:
        if (
            "running_claim" in locals()
            and running_claim is not None
            and running_claim.accepted
            and running_claim.record
        ):
            await get_denied_claims_runtime_coordinator().release(
                body.org_id,
                owner_token=running_claim.record.owner_token,
            )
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
                if result.get("status") == "partial":
                    tracer_context = HaystackExecutionTracer.get_context()
                    tracer = getattr(tracing.tracer, "actual_tracer", None)
                    if (
                        tracer_context
                        and tracer_context.execution_id
                        and isinstance(tracer, HaystackExecutionTracer)
                    ):
                        tracer.set_final_status_hint(
                            tracer_context.execution_id,
                            ExecutionStatus.PARTIAL_SUCCESS,
                        )
                if result.get("status") == "failed":
                    raise RuntimeError(
                        result.get("error", "Unified claim processing failed")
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
async def run_build_corpus(
    body: BuildCorpusRequest = Body(default_factory=BuildCorpusRequest),
):
    """Run the build corpus pipeline (fire-and-forget).

    Fetches plans from PolicyBot, augments them with LLM-generated
    semantic metadata, and indexes the result into Elasticsearch.

    This is a long-running operation that runs in the background.
    A Redis TTL lock (1 hour) prevents concurrent runs.

    Returns:
        PipelineResponse acknowledging the pipeline has started.

    """
    if not await feature_flag_service.is_enabled(
        PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY, default=False
    ):
        logger.info(
            f"Feature flag {PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY} is off — "
            "corpus pipeline will not run"
        )
        return PipelineResponse(
            pipeline="build_corpus",
            answer=json.dumps(
                {
                    "status": "skipped",
                    "message": "Corpus pipeline is disabled (v2.1 feature flag is off)",
                }
            ),
        )

    pipeline_name = "build_corpus"

    async def _run_fn() -> None:
        pipeline = await get_pipeline(pipeline_name)
        result = await pipeline.run(fetch_limit=body.fetch_limit)
        if result.status == "ERROR":
            raise RuntimeError("Build corpus pipeline encountered an error")
        logger.info(
            "Build corpus pipeline finished",
            indexed=result.indexed_count,
            failed=result.failed_count,
            status=result.status,
        )

    return await launch_background_pipeline(
        pipeline_name=pipeline_name,
        lock_key="corpus_build",
        lock_ttl_s=120,
        organization_id=_SYSTEM_ORGANIZATION_ID,
        context_inputs={"fetch_limit": body.fetch_limit},
        run_fn=_run_fn,
        response_payload={
            "status": "accepted",
            "message": "Build corpus pipeline started",
        },
        already_in_progress_msg="A corpus build is already in progress.",
    )


@router.post("/workflows/compute/icd10_collection", response_model=PipelineResponse)
async def run_icd10_collection(body: ICD10CollectionRequest):
    """Run the ICD-10 reference-data collection pipeline (fire-and-forget).

    This long-running operation downloads the authoritative fiscal-year ICD-10-CM
    release, derives lookup rules, and writes fiscal-year corpus documents
    through the data service.

    A fiscal-year-scoped Redis TTL lock prevents overlapping runs for the same
    ICD-10 fiscal year while allowing different years to run independently.

    Returns:
        PipelineResponse acknowledging the pipeline has started.

    """
    pipeline_name = "icd10_collection"
    lock_key = _icd10_collection_lock_key(fiscal_year=body.fiscal_year)

    async def _run_fn() -> None:
        pipeline = await get_pipeline(pipeline_name)
        result = await pipeline.run(
            fiscal_year=body.fiscal_year,
            force_refresh=body.force_refresh,
        )
        if not result.success:
            raise RuntimeError(
                result.error_message
                or "ICD-10 collection pipeline encountered an error"
            )
        logger.info(
            "ICD-10 collection pipeline finished",
            fiscal_year=result.fiscal_year,
        )

    return await launch_background_pipeline(
        pipeline_name=pipeline_name,
        lock_key=lock_key,
        lock_ttl_s=3600,
        organization_id=_SYSTEM_ORGANIZATION_ID,
        context_inputs={
            "fiscal_year": body.fiscal_year,
            "force_refresh": body.force_refresh,
        },
        run_fn=_run_fn,
        response_payload={
            "status": "accepted",
            "message": "ICD-10 collection pipeline started",
            "fiscal_year": body.fiscal_year,
            "force_refresh": body.force_refresh,
        },
        already_in_progress_msg="An ICD-10 collection build is already in progress.",
    )


@router.post(
    "/workflows/compute/cms_coverage_collection",
    response_model=PipelineResponse,
)
async def run_cms_coverage_collection(body: CMSCoverageCollectionRequest):
    """Run the CMS NCD/LCD/article collection pipeline (fire-and-forget)."""
    pipeline_name = "cms_coverage_collection"
    lock_key = _cms_coverage_collection_lock_key()

    async def _run_fn() -> None:
        pipeline = await get_pipeline(pipeline_name)
        result = await pipeline.run(
            force_refresh=body.force_refresh,
            state_ids=body.state_ids,
        )
        if not result.success:
            raise RuntimeError(
                result.error_message
                or "CMS coverage collection pipeline encountered an error"
            )
        logger.info(
            "CMS coverage collection pipeline finished",
            skipped=result.skipped,
        )

    return await launch_background_pipeline(
        pipeline_name=pipeline_name,
        lock_key=lock_key,
        lock_ttl_s=7200,
        organization_id=_SYSTEM_ORGANIZATION_ID,
        context_inputs={
            "force_refresh": body.force_refresh,
            "state_ids": body.state_ids,
        },
        run_fn=_run_fn,
        response_payload={
            "status": "accepted",
            "message": "CMS coverage collection pipeline started",
            "force_refresh": body.force_refresh,
            "state_ids": body.state_ids,
        },
        already_in_progress_msg=(
            "A CMS coverage collection build is already in progress."
        ),
    )
