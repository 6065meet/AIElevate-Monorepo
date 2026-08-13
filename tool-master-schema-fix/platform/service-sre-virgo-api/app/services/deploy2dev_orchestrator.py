"""Deploy2Dev orchestration service.

Coordinates multi-service deployments: validates inputs, persists group + child
rows via VirgoDataClient, triggers the Logic App per service in order, and
performs reverse-order rollback when any service trigger fails.

The Logic App is fire-and-forget for the actual pipeline run, so "success" in
this orchestrator means the Logic App accepted the trigger (HTTP 2xx). A
non-2xx response, timeout, or transport error is treated as a service-level
failure and causes rollback of every previously-triggered service in the group.
"""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from library_ai_logging import setup_logging

from app.clients.deploy2dev_client import Deploy2DevClient
from app.clients.virgo_data_client import VirgoDataClient
from app.core.config import settings
from app.services.slack_service import slack_service

logger = setup_logging(settings.service_name)

GROUP_ENTITY = "deploy2dev_deployment_group"
DEPLOYMENT_ENTITY = "deploy2dev_deployment"

GROUP_STATUS_IN_PROGRESS = "IN_PROGRESS"
GROUP_STATUS_TRIGGERED = "TRIGGERED"
GROUP_STATUS_PARTIAL_ROLLED_BACK = "PARTIAL_FAILURE_ROLLED_BACK"
GROUP_STATUS_FAILED = "FAILED"
GROUP_STATUS_ROLLBACK_FAILED = "ROLLBACK_FAILED"
GROUP_STATUS_EXPIRED = "EXPIRED"

DEPLOY_STATUS_PENDING = "PENDING"
DEPLOY_STATUS_IN_PROGRESS = "IN_PROGRESS"
DEPLOY_STATUS_TRIGGERED = "TRIGGERED"
DEPLOY_STATUS_FAILED = "FAILED"
DEPLOY_STATUS_ROLLED_BACK = "ROLLED_BACK"

KIND_INITIAL = "INITIAL"
KIND_ROLLBACK = "ROLLBACK"


class ActiveDeploymentError(Exception):
    """Raised when a new submission collides with an in-flight group."""


class PrClosedError(Exception):
    """Raised when the requested PR is no longer open."""


class ImpactMismatchError(Exception):
    """Raised when requested services are not actually impacted by the PR."""


class Deploy2DevOrchestrator:
    """Submit and run Deploy2Dev groups."""

    def __init__(
        self,
        data_client: VirgoDataClient,
        deploy_client: Deploy2DevClient,
    ) -> None:
        self.data = data_client
        self.deploy = deploy_client

    # ------------------------------------------------------------------
    # Submission
    # ------------------------------------------------------------------

    async def get_active_group(self) -> dict[str, Any] | None:
        """Return the in-progress group, if any.

        Deploy2Dev is restricted by design to a single tenant (the one whose
        ``platform_id`` matches ``settings.deploy2dev_allowed_platform_id``),
        so "in-progress" is effectively global for this feature: there is at
        most one Deploy2Dev group running at any time.
        """
        result = await self.data.list_entities(
            GROUP_ENTITY,
            filters={"status": f"eq:{GROUP_STATUS_IN_PROGRESS}"},
            page_size=1,
        )
        items = result.get("items") or []
        return items[0] if items else None

    async def submit_group(
        self,
        *,
        tenant_id: UUID,
        requester_user_id: UUID,
        requester_email: str,
        pr_number: str,
        services: list[str],
    ) -> dict[str, Any]:
        """Validate inputs and persist a new group plus its child PENDING rows."""
        if not services:
            raise ValueError("At least one service is required")

        active = await self.get_active_group()
        if active is not None:
            raise ActiveDeploymentError(
                f"A Deploy2Dev group is already running (id={active.get('id')})"
            )

        if not await self.deploy.is_pr_open(pr_number):
            raise PrClosedError(f"PR #{pr_number} is not open")

        # Verify the requested services match what's actually impacted
        if pr_number == "main":
            branch_name = "main"
            impacted_services: list[str] = []  # main: any selection allowed
        else:
            branch_name = (await self.deploy.get_pr_branch(pr_number)) or (
                f"PR-{pr_number}"
            )
            pr_files = await self.deploy.get_pr_files(pr_number)
            trigger_map = await self.deploy.discover_services_with_triggers()
            from app.clients.deploy2dev_client import compute_impacted_services

            impacted_services = compute_impacted_services(pr_files, trigger_map)
            unknown = sorted(set(services) - set(impacted_services))
            if unknown:
                raise ImpactMismatchError(
                    f"Services not impacted by PR #{pr_number}: {', '.join(unknown)}"
                )

        group = await self.data.create_entity(
            GROUP_ENTITY,
            {
                "tenant_id": str(tenant_id),
                "requester_user_id": str(requester_user_id),
                "requester_email": requester_email,
                "pr_number": pr_number,
                "branch_name": branch_name,
                "services": services,
                "status": GROUP_STATUS_IN_PROGRESS,
                "is_rollback": False,
            },
        )
        group_id = group["id"]

        for service in services:
            await self.data.create_entity(
                DEPLOYMENT_ENTITY,
                {
                    "group_id": group_id,
                    "tenant_id": str(tenant_id),
                    "service": service,
                    "pr_number": pr_number,
                    "branch_name": branch_name,
                    "status": DEPLOY_STATUS_PENDING,
                    "kind": KIND_INITIAL,
                },
            )

        logger.info(
            "Deploy2Dev group submitted",
            group_id=group_id,
            services=services,
            pr_number=pr_number,
        )
        return group

    # ------------------------------------------------------------------
    # Execution
    # ------------------------------------------------------------------

    async def run_group(self, group_id: str) -> None:
        """Trigger Logic App for each service in order; rollback on first failure."""
        try:
            await self._run_group_inner(group_id)
        except Exception:
            logger.error(
                "Deploy2Dev group run crashed", group_id=group_id, exc_info=True
            )
            await self._patch_group(
                group_id,
                {
                    "status": GROUP_STATUS_ROLLBACK_FAILED,
                    "error_message": (
                        "Orchestration crashed; manual intervention required"
                    ),
                },
            )

    async def _run_group_inner(self, group_id: str) -> None:
        group = await self.data.get_entity(GROUP_ENTITY, UUID(group_id))
        services: list[str] = list(group.get("services") or [])
        pr_number: str = group.get("pr_number", "main")

        # Load PENDING child rows (kind=INITIAL) for this group, indexed by service
        children = await self._list_initial_children(group_id)
        triggered: list[dict[str, Any]] = []

        for service in services:
            child = children.get(service)
            if child is None:
                logger.warning(
                    "Missing INITIAL child row for service",
                    group_id=group_id,
                    service=service,
                )
                continue

            await self._patch_deployment(
                child["id"], {"status": DEPLOY_STATUS_IN_PROGRESS}
            )

            build_info = await self.deploy.fetch_build_info(service, pr_number)
            payload = {
                "service": service,
                "prNumber": pr_number,
                "who": group.get("requester_email", ""),
                "buildId": build_info["build_id"],
                "commitSha": build_info["commit_sha"],
                "branchName": build_info["branch_name"],
            }

            status_code, body, error = await self.deploy.trigger_logic_app(payload)

            update: dict[str, Any] = {
                "build_id": build_info["build_id"],
                "commit_sha": build_info["commit_sha"],
                "branch_name": build_info["branch_name"],
                "pipeline_run_url": build_info.get("pipeline_run_url", ""),
                "used_build_fallback": bool(build_info.get("used_fallback")),
                "logic_app_status_code": status_code,
                "logic_app_response": body,
            }

            success = error is None and 200 <= status_code < 300
            if success:
                update["status"] = DEPLOY_STATUS_TRIGGERED
                await self._patch_deployment(child["id"], update)
                triggered.append({**child, **update, "service": service})
                logger.info(
                    "Deploy2Dev service triggered",
                    group_id=group_id,
                    service=service,
                    status_code=status_code,
                )
                continue

            update["status"] = DEPLOY_STATUS_FAILED
            update["error_message"] = (
                error or f"Logic App returned status {status_code}"
            )
            await self._patch_deployment(child["id"], update)
            logger.warning(
                "Deploy2Dev service failed; initiating rollback",
                group_id=group_id,
                service=service,
                status_code=status_code,
                error=error,
            )
            # Roll back everything that was already triggered
            await self._rollback_group(
                group_id=group_id,
                triggered=triggered,
                initial_failure_service=service,
                initial_failure_message=update["error_message"],
            )
            return

        # All services triggered successfully
        await self._patch_group(group_id, {"status": GROUP_STATUS_TRIGGERED})
        _safe_slack(
            title="✅ Deploy2Dev: deployment triggered",
            services=services,
            pr_number=pr_number,
            requester=group.get("requester_email", ""),
        )

    async def _rollback_group(
        self,
        *,
        group_id: str,
        triggered: list[dict[str, Any]],
        initial_failure_service: str,
        initial_failure_message: str,
    ) -> None:
        """Reverse-order rollback for every previously-triggered service."""
        if not triggered:
            # The first (and possibly only) service failed; nothing was ever
            # successfully triggered, so there is nothing to roll back. This is
            # a complete failure of the group, not a partial one.
            await self._patch_group(
                group_id,
                {
                    "status": GROUP_STATUS_FAILED,
                    "error_message": (
                        f"Service '{initial_failure_service}' failed: "
                        f"{initial_failure_message}"
                    ),
                },
            )
            return

        rollback_failed = False
        rollback_errors: list[str] = []

        for child in reversed(triggered):
            service = child["service"]
            target = await self._lookup_rollback_target(
                group_id=group_id, service=service
            )

            payload = {
                "service": service,
                "prNumber": target["pr_number"],
                "who": "deploy2dev-rollback@virgo",
                "buildId": target["build_id"],
                "commitSha": target["commit_sha"],
                "branchName": target["branch_name"],
            }

            status_code, body, error = await self.deploy.trigger_logic_app(payload)
            success = error is None and 200 <= status_code < 300

            rollback_row = await self.data.create_entity(
                DEPLOYMENT_ENTITY,
                {
                    "group_id": group_id,
                    "tenant_id": child.get("tenant_id"),
                    "service": service,
                    "pr_number": target["pr_number"],
                    "branch_name": target["branch_name"],
                    "build_id": target["build_id"],
                    "commit_sha": target["commit_sha"],
                    "status": (
                        DEPLOY_STATUS_TRIGGERED if success else DEPLOY_STATUS_FAILED
                    ),
                    "kind": KIND_ROLLBACK,
                    "rollback_to_build_id": target["build_id"],
                    "rollback_to_commit_sha": target["commit_sha"],
                    "rollback_to_branch_name": target["branch_name"],
                    "rollback_to_pr_number": target["pr_number"],
                    "logic_app_status_code": status_code,
                    "logic_app_response": body,
                    "error_message": (
                        None
                        if success
                        else (error or f"Rollback returned status {status_code}")
                    ),
                },
            )

            if success:
                # Mark the original triggered row as ROLLED_BACK
                await self._patch_deployment(
                    child["id"], {"status": DEPLOY_STATUS_ROLLED_BACK}
                )
            else:
                rollback_failed = True
                rollback_errors.append(f"{service}: {error or f'status {status_code}'}")
                logger.error(
                    "Rollback failed for service",
                    group_id=group_id,
                    service=service,
                    rollback_id=rollback_row.get("id"),
                )

        final_status = (
            GROUP_STATUS_ROLLBACK_FAILED
            if rollback_failed
            else GROUP_STATUS_PARTIAL_ROLLED_BACK
        )
        message = (
            f"Service '{initial_failure_service}' failed: {initial_failure_message}"
        )
        if rollback_errors:
            message += " | Rollback failures: " + "; ".join(rollback_errors)

        await self._patch_group(
            group_id,
            {"status": final_status, "error_message": message},
        )
        _safe_slack(
            title=(
                "⚠️ Deploy2Dev: rollback FAILED"
                if rollback_failed
                else "⚠️ Deploy2Dev: rolled back after failure"
            ),
            services=[child["service"] for child in triggered]
            + [initial_failure_service],
            pr_number="",
            requester="",
            details=message,
        )

    async def _lookup_rollback_target(
        self, *, group_id: str, service: str
    ) -> dict[str, str]:
        """Find the most recent prior good deployment for `service` to roll back to.

        Falls back to `(buildId="1", commit=main HEAD, branch="main", pr="main")`.
        """
        # Search for the most recent TRIGGERED deployment of this service from
        # any previous group (exclude the current group).
        result = await self.data.list_entities(
            DEPLOYMENT_ENTITY,
            filters={
                "service": f"eq:{service}",
                "status": f"eq:{DEPLOY_STATUS_TRIGGERED}",
                "kind": f"eq:{KIND_INITIAL}",
            },
            sort_by="created_at",
            sort_order="desc",
            page_size=10,
        )
        for item in result.get("items") or []:
            if str(item.get("group_id")) != str(group_id):
                return {
                    "build_id": item.get("build_id") or "1",
                    "commit_sha": item.get("commit_sha") or "1",
                    "branch_name": item.get("branch_name") or "main",
                    "pr_number": item.get("pr_number") or "main",
                }

        # Fallback to live main HEAD
        main_sha = await self.deploy.get_main_head_sha()
        return {
            "build_id": "1",
            "commit_sha": main_sha,
            "branch_name": "main",
            "pr_number": "main",
        }

    # ------------------------------------------------------------------
    # Persistence helpers
    # ------------------------------------------------------------------

    async def _list_initial_children(self, group_id: str) -> dict[str, dict[str, Any]]:
        result = await self.data.list_entities(
            DEPLOYMENT_ENTITY,
            filters={
                "group_id": f"eq:{group_id}",
                "kind": f"eq:{KIND_INITIAL}",
            },
            page_size=100,
        )
        return {item["service"]: item for item in (result.get("items") or [])}

    async def _patch_group(self, group_id: str, data: dict[str, Any]) -> None:
        data = {**data, "updated_at": _utcnow_iso()}
        await self.data.patch_entity(GROUP_ENTITY, UUID(group_id), data)

    async def _patch_deployment(self, deployment_id: str, data: dict[str, Any]) -> None:
        data = {**data, "updated_at": _utcnow_iso()}
        await self.data.patch_entity(DEPLOYMENT_ENTITY, UUID(deployment_id), data)


def _utcnow_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _safe_slack(**kwargs: Any) -> None:
    """Fire-and-forget Slack notification; never raises."""
    try:
        slack_service.send_deploy2dev_notification(**kwargs)
    except Exception:
        logger.warning("Deploy2Dev Slack notification failed", exc_info=True)


# ----------------------------------------------------------------------
# Background trigger helper
# ----------------------------------------------------------------------


def schedule_run_group(
    orchestrator: Deploy2DevOrchestrator, group_id: str
) -> asyncio.Task:
    """Fire-and-forget run_group as an asyncio task. Returns the task handle."""
    return asyncio.create_task(
        orchestrator.run_group(group_id), name=f"deploy2dev-run-{group_id}"
    )
