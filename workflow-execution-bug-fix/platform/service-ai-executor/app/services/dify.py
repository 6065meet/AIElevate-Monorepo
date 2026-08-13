"""Service for interacting with the Dify API."""

import json
from typing import TypedDict

import httpx
from httpx import HTTPStatusError, TimeoutException
from library_ai_api_client.api_client import APIClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings

logger = setup_logging("service-ai-executor")


class RunResult(TypedDict):
    """Result of a Dify workflow run."""

    status_code: int
    workflow_run_id: str


class DifyService:
    """Service for interacting with the Dify API."""

    def __init__(self):
        """Initialize the DifyService API Client."""
        self.client = APIClient(base_url=settings.DIFY_URL)

    async def run_workflow(
        self, api_key: str, user_id: str, workflow_id: str, workflow_name: str
    ) -> RunResult:
        """Start in streaming mode, return when workflow_run_id is available."""
        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            # prefer SSE, but accept JSON if server decides to send it
            "Accept": "text/event-stream, application/json;q=0.8, */*;q=0.5",
        }
        payload = {
            "inputs": {},
            "response_mode": "streaming",
            "user": user_id,
            "files": [],
        }

        try:
            logger.debug(f"Calling Dify /workflows/run for workflow: {workflow_id}")

            # Tight connect/write, modest read: we only need the first event quickly
            timeout = httpx.Timeout(connect=5.0, read=20.0, write=10.0, pool=5.0)

            async with self.client.post_stream(
                "workflows/run", data=payload, headers=headers, timeout=timeout
            ) as resp:
                status = resp.status_code
                ctype = resp.headers.get("content-type", "")

                # Non-SSE fallback: try to read a small JSON body
                if "text/event-stream" not in ctype.lower():
                    text = (await resp.aread()).decode(errors="ignore")
                    try:
                        data = json.loads(text) if text else {}
                        run_id = data.get("workflow_run_id")
                        if not run_id:
                            raise ValueError(
                                f"Missing workflow_run_id in body: {text[:400]}"
                            )
                        logger.info(
                            f"Started Dify workflow (non-SSE): {workflow_name} - {workflow_id} -> {run_id}"  # noqa
                        )
                        return {"status_code": status, "workflow_run_id": run_id}
                    except json.JSONDecodeError as e:
                        raise ValueError(
                            f"Expected JSON but got {ctype}; body starts: {text[:400]}"
                        ) from e

                # SSE path: read lines until we find an event carrying the id
                run_id: str | None = None
                async for line in resp.aiter_lines():
                    if not line:
                        continue
                    if not line.startswith("data:"):
                        continue
                    payload_str = line[len("data:") :].strip()
                    if not payload_str or payload_str == "[DONE]":
                        continue
                    try:
                        event_obj = json.loads(payload_str)
                    except json.JSONDecodeError:
                        continue
                    run_id = event_obj.get("workflow_run_id") or event_obj.get("id")
                    if run_id:
                        logger.info(
                            f"Started Dify workflow (SSE): {workflow_name} - {workflow_id} -> {run_id}"  # noqa
                        )
                        break

                if not run_id:
                    raise ValueError(
                        "Streaming response did not include a workflow_run_id in initial events."  # noqa
                    )

                return {"status_code": status, "workflow_run_id": run_id}

        except TimeoutException as e:
            logger.warning(
                f"Dify request timed out for workflow: {workflow_name} - {workflow_id}"
            )
            raise e
        except HTTPStatusError as e:
            logger.warning(
                f"Dify HTTP error [{e.response.status_code}]: {e.response.text}"
            )
            raise e
        except Exception as e:
            logger.error(
                f"Unexpected error running Dify workflow: {workflow_name} - {workflow_id}: {e}"  # noqa
            )
            raise

    async def close(self):
        """Close the Dify API client."""
        try:
            await self.client.close()
            logger.debug("Closed Dify API client.")
        except Exception as e:
            logger.error(f"Failed to close Dify client: {e}")
