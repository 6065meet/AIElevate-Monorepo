"""Manages Execution of Workflows."""

from datetime import datetime, timedelta, timezone

from library_ai_data_client.data_service_client import (
    DataServiceClient,
)
from library_ai_dify_client.dify_service_client import DifyServiceClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.services.dify_workflow import DifyWorkflowService
from app.utils.retry import build_retry

logger = setup_logging()


class WorkflowExecutor:
    """Coordinates execution of workflows using external services."""

    def __init__(
        self,
        data_service: DataServiceClient,
        dify_service: DifyServiceClient,
        workflow_service: DifyWorkflowService,
    ):
        """Initialize the WorkflowExecutor with services."""
        self.data_service = data_service
        self.dify_service = dify_service
        self.workflow_service = workflow_service

    async def log_execution(
        self,
        workflow_id: str,
        status: str,
        endpoint: str = None,
        response_code: int = None,
        error: str = None,
        doc_id: str = None,
        last_workflow_run_id: str = None,
        org_id: str = None,
    ):
        """Log execution outcome and optionally update last_run_time."""
        now_iso = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
        org_prefix = f"[org_id:{org_id}] " if org_id else ""

        log_data = {
            "workflow_id": workflow_id,
            "status": status,
            "execution_timestamp": now_iso,
        }
        if org_id:
            log_data["org_id"] = org_id
        if endpoint:
            log_data["endpoint"] = endpoint
        if response_code is not None:
            log_data["response_code"] = response_code
        if error:
            log_data["error"] = error

        # Update workflow document (if success)
        if doc_id and status == "success":
            try:
                await self.data_service.update_document(
                    "workflows",
                    doc_id,
                    {
                        "last_run_time": now_iso,
                        "last_workflow_run_id": last_workflow_run_id,
                    },
                )
            except Exception as e:
                logger.error(f"{org_prefix}Failed to update document {doc_id}: {e}")

        # Post execution log as a new document
        try:
            await self.data_service.create_document(settings.ELASTIC_INDEX, log_data)
        except Exception as e:
            logger.error(
                f"{org_prefix}Failed to post execution log for workflow "
                f"{workflow_id}: {e}"
            )

        logger.info(
            f"{org_prefix}Workflow {workflow_id} status: {status} " f"({error or 'OK'})"
        )

    @staticmethod
    def _parse_interval(terminate_after: str) -> timedelta:
        """Parse a terminate_after string like '30m', '2h', '1d' into a timedelta."""
        unit_map = {"s": "seconds", "m": "minutes", "h": "hours", "d": "days"}
        if not terminate_after or terminate_after[-1] not in unit_map:
            raise ValueError(f"Invalid unit in terminate_after: {terminate_after!r}")
        amount = int(terminate_after[:-1])
        return timedelta(**{unit_map[terminate_after[-1]]: amount})

    def _has_elapsed(
        self,
        last_run_time: str,
        terminate_after: str,
    ) -> bool:
        """Return True if now - last_run_time >= (terminate_after - skew).

        Skew defaults to min(terminate_after/4, 60s) to account for clock drift
        and scheduling jitter. You can override `skew` in tests.
        """
        # Normalize last_run_time (convert Z to +00:00 for fromisoformat)
        if last_run_time.endswith("Z"):
            # Handle edge case where both +00:00 and Z exist (malformed)
            if last_run_time.endswith("+00:00Z"):
                last_run_time = last_run_time[:-1]
            else:
                last_run_time = last_run_time[:-1] + "+00:00"

        run_time = datetime.fromisoformat(last_run_time)

        # Ensure timezone-aware (handle legacy data without timezone)
        if run_time.tzinfo is None:
            run_time = run_time.replace(tzinfo=timezone.utc)

        delta = self._parse_interval(terminate_after)

        # skew is min(5% of interval, skew_cap)
        skew = min(delta * 0.05, timedelta(seconds=120))

        # Prevent negative effective interval
        effective = delta - skew
        if effective < timedelta(0):
            effective = timedelta(0)

        now = datetime.now(timezone.utc)
        return (now - run_time) >= effective

    async def execute_workflows(self, workflows: list[dict]):
        """Execute all workflows with per-item retry logic."""
        for workflow in workflows:
            await self._run_single_workflow(workflow)

    async def _run_single_workflow(self, workflow: dict):
        doc_id = workflow.get("_id")
        workflow = workflow["_source"]
        workflow_id = workflow.get("app_id", "unknown")
        workflow_name = workflow.get("app_name", "unknown")
        api_key = workflow.get("api_key")
        max_retries = workflow.get("max_retries", 3)
        last_workflow_run_id = workflow.get("last_workflow_run_id", None)
        last_run_time = workflow.get("last_run_time", None)
        terminate_after = workflow.get("terminate_after", "1h")
        org_id = workflow.get("org_id")  # Optional field

        org_prefix = f"[org_id:{org_id}] " if org_id else ""

        if not api_key:
            logger.error(f"{org_prefix}Missing api_key in workflow: {workflow_id}")
            await self.log_execution(
                workflow_id=workflow_id,
                status="failed",
                error="Missing api_key in workflow definition",
                doc_id=doc_id,
                org_id=org_id,
            )
            return

        @build_retry(max_attempts=max_retries)
        async def check_running():
            logger.info(
                f"{org_prefix}Checking if workflow is already running: "
                f"workflow_name:{workflow_name} - workflow_id:{workflow_id}"
            )
            return await self.workflow_service.is_workflow_running(
                workflow_id, last_workflow_run_id
            )

        @build_retry(max_attempts=max_retries)
        async def run():
            logger.info(
                f"{org_prefix}Executing workflow: workflow_name:{workflow_name} - "
                f"workflow_id:{workflow_id}"
            )
            result = await self.dify_service.run_workflow(
                api_key=api_key,
                user_id=workflow_id,
                workflow_id=workflow_id,
                workflow_name=workflow_name,
                org_id=org_id,
            )

            await self.log_execution(
                workflow_id=workflow_id,
                status="success",
                endpoint="/workflows/run",
                response_code=result["status_code"],
                doc_id=doc_id,
                last_workflow_run_id=result["workflow_run_id"],
                org_id=org_id,
            )

        try:
            if not last_workflow_run_id:
                logger.info(
                    f"{org_prefix}Workflow has no last run ID: "
                    f"workflow_name:{workflow_name} - workflow_id:{workflow_id}"
                )
                await run()
            elif not await check_running():
                logger.info(
                    f"{org_prefix}Workflow has last run ID: {last_workflow_run_id} - "
                    f"workflow_name:{workflow_name} - workflow_id:{workflow_id}"
                )
                await run()
            elif last_run_time and self._has_elapsed(last_run_time, terminate_after):
                logger.info(
                    f"{org_prefix}Workflow last run time exceeded terminate_after: "
                    f"last_run_time:{last_run_time} - "
                    f"terminate_after:{terminate_after} - "
                    f"workflow_name:{workflow_name} - workflow_id:{workflow_id}"
                )
                await run()
            else:
                logger.info(
                    f"{org_prefix}Workflow is already running: "
                    f"workflow_name:{workflow_name} - workflow_id:{workflow_id}"
                )

        except Exception as e:
            logger.error(
                f"{org_prefix}Execution failed for workflow "
                f"workflow_name:{workflow_name} - workflow_id:{workflow_id}: {e}"
            )
            await self.log_execution(
                workflow_id=workflow_id,
                status="failed",
                endpoint="/workflows/run",
                error=str(e),
                doc_id=doc_id,
                org_id=org_id,
            )
