"""Service for Handling Interactions with Dify using shared API client."""

from io import BytesIO
import json
from typing import TypedDict
from urllib.parse import urlencode

import httpx
from httpx import HTTPStatusError, RequestError, TimeoutException
from library_ai_api_client.api_client import APIClient
from library_ai_api_client.auth import DifyLoginAuth
from library_ai_logging.logging_config import setup_logging  # type: ignore

from library_ai_dify_client.core.config import settings


class DifyServiceClient:
    """Async service for interacting with the Dify API."""

    class RunResult(TypedDict):
        """Result of a Dify workflow run."""

        status_code: int
        workflow_run_id: str

    def __init__(self):
        """Initialize with Dify login auth."""
        self.logger = setup_logging()

        # Create separate auth instances for each base URL
        self.base_auth = DifyLoginAuth(
            username=settings.DIFY_USERNAME,
            password=settings.DIFY_PASSWORD,
            base_url=settings.DIFY_URL,
        )

        self.v1_auth = DifyLoginAuth(
            username=settings.DIFY_USERNAME,
            password=settings.DIFY_PASSWORD,
            base_url=f"{settings.DIFY_URL}/v1",
        )

        # Base clients without /v1 prefix for console APIs
        self.authed_client = APIClient(base_url=settings.DIFY_URL, auth=self.base_auth)
        self.unauthed_client = APIClient(base_url=settings.DIFY_URL)

        # API client with /v1 prefix for workflow run endpoints
        self.api_base_url = f"{settings.DIFY_URL}/v1"
        self.authed_api_client = APIClient(
            base_url=self.api_base_url, auth=self.v1_auth
        )
        self.unauthed_api_client = APIClient(base_url=self.api_base_url)

        self.logger.info(
            "DifyService initialized with separate auth instances for base and /v1 URLs"
        )

    async def run_workflow(
        self,
        api_key: str,
        user_id: str,
        workflow_id: str,
        workflow_name: str,
        org_id: str = None,
    ) -> RunResult:
        """Start in streaming mode, return when workflow_run_id is available."""
        org_prefix = f"[org_id:{org_id}] " if org_id else ""

        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "Accept": "text/event-stream, application/json;q=0.8, */*;q=0.5",
        }
        payload = {
            "inputs": {},
            "response_mode": "streaming",
            "user": user_id,
            "files": [],
        }

        try:
            self.logger.debug(
                f"{org_prefix}Calling Dify /workflows/run for workflow: {workflow_id}"
            )

            # Use the /v1 client for workflow run endpoints
            timeout = httpx.Timeout(connect=30.0, read=60.0, write=30.0, pool=30.0)

            async with self.unauthed_api_client.post_stream(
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
                        self.logger.info(
                            f"{org_prefix}Started Dify workflow (non-SSE): workflow_name:{workflow_name} - workflow_id:{workflow_id} - run_id:{run_id}"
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
                        self.logger.info(
                            f"{org_prefix}Started Dify workflow (SSE): workflow_name:{workflow_name} - workflow_id:{workflow_id} - run_id:{run_id}"
                        )
                        break

                if not run_id:
                    raise ValueError(
                        "Streaming response did not include a workflow_run_id in initial events."
                    )

                return {"status_code": status, "workflow_run_id": run_id}

        except TimeoutException as e:
            self.logger.warning(
                f"{org_prefix}Dify request timed out for workflow: workflow_name:{workflow_name} - workflow_id:{workflow_id}"
            )
            raise e
        except HTTPStatusError as e:
            self.logger.warning(
                f"{org_prefix}Dify HTTP error [{e.response.status_code}]: {e.response.text}"
            )
            raise e
        except Exception as e:
            self.logger.error(
                f"{org_prefix}Unexpected error running Dify workflow: workflow_name:{workflow_name} - workflow_id:{workflow_id}: {e}"
            )
            raise

    async def run_workflow_with_inputs(
        self,
        api_key: str,
        user_id: str,
        workflow_id: str,
        workflow_name: str,
        inputs: dict,
    ) -> RunResult:
        """Start workflow with provided inputs in streaming mode, return when workflow_run_id is available."""
        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "Accept": "text/event-stream, application/json;q=0.8, */*;q=0.5",
        }
        payload = {
            "inputs": inputs,
            "response_mode": "streaming",
            "user": user_id,
            "files": [],
        }

        org_id = inputs.get("org_id") if inputs else None
        org_prefix = f"[org_id:{org_id}] " if org_id else ""

        try:
            self.logger.debug(
                f"{org_prefix}Calling Dify /workflows/run for workflow: "
                f"workflow_name:{workflow_name} - workflow_id:{workflow_id} - "
                f"inputs:{list(inputs.keys())}"
            )

            timeout = httpx.Timeout(connect=30.0, read=60.0, write=30.0, pool=30.0)

            # Use the /v1 client for workflow run endpoints
            async with self.unauthed_api_client.post_stream(
                "workflows/run", data=payload, headers=headers, timeout=timeout
            ) as resp:
                status = resp.status_code
                ctype = resp.headers.get("content-type", "")

                if "text/event-stream" not in ctype.lower():
                    text = (await resp.aread()).decode(errors="ignore")
                    try:
                        data = json.loads(text) if text else {}
                        run_id = data.get("workflow_run_id")
                        if not run_id:
                            raise ValueError(
                                f"Missing workflow_run_id in body: {text[:400]}"
                            )
                        self.logger.info(
                            f"{org_prefix}Started Dify workflow with inputs (non-SSE): "
                            f"workflow_name:{workflow_name} - workflow_id:{workflow_id} -> "
                            f"run_id:{run_id}"
                        )
                        return {"status_code": status, "workflow_run_id": run_id}
                    except json.JSONDecodeError as e:
                        raise ValueError(
                            f"Expected JSON but got {ctype}; body starts: {text[:400]}"
                        ) from e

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
                        self.logger.info(
                            f"{org_prefix}Started Dify workflow with inputs (SSE): "
                            f"workflow_name:{workflow_name} - workflow_id:{workflow_id} -> "
                            f"run_id:{run_id}"
                        )
                        break

                if not run_id:
                    raise ValueError(
                        "Streaming response did not include a workflow_run_id in initial events."
                    )

                return {"status_code": status, "workflow_run_id": run_id}

        except TimeoutException as e:
            self.logger.warning(
                f"{org_prefix}Dify request timed out for workflow: "
                f"workflow_name:{workflow_name} - workflow_id:{workflow_id}"
            )
            raise e
        except HTTPStatusError as e:
            self.logger.warning(
                f"{org_prefix}Dify HTTP error [{e.response.status_code}]: {e.response.text}"
            )
            raise e
        except Exception as e:
            self.logger.error(
                f"{org_prefix}Unexpected error running Dify workflow with inputs: "
                f"workflow_name:{workflow_name} - workflow_id:{workflow_id}: {e}"
            )
            raise

    async def get_workflow_node_executions(self, workflow_id: str, run_id: str) -> dict:
        """Fetch node executions for a specific workflow run with robust error handling."""
        endpoint = (
            f"/console/api/apps/{workflow_id}/workflow-runs/{run_id}/node-executions"
        )

        self.logger.info(f"Calling Dify API: {endpoint}")

        try:
            # Use base client without /v1 for console APIs
            response = await self.authed_client.get(endpoint)
            self.logger.info(f"Dify API response status: {response.status_code}")

            if response.status_code == 200:
                return response.json()
            else:
                self.logger.warning(
                    f"Dify API returned non-200 status: {response.status_code}"
                )
                response.raise_for_status()

        except HTTPStatusError as e:
            self.logger.error(f"Dify API HTTP error: {e.response.status_code} - {e}")

            if e.response.status_code == 401:
                self.logger.warning(
                    "Auth failed for Dify API - DifyLoginAuth should handle refresh automatically"
                )
                raise ConnectionError(
                    "Dify authentication failed even after automatic refresh"
                ) from e
            raise

        except (RequestError, TimeoutException) as e:
            self.logger.error(f"Dify API connection error: {e}")
            if "localhost:9872" in str(e):
                self.logger.error(
                    "Dify service may not be running or URL may be incorrect"
                )
                raise ConnectionError(
                    f"Cannot connect to Dify service at {settings.DIFY_URL}. "
                    "Please check if Dify service is running and the URL is correct."
                ) from e
            raise ConnectionError(f"Failed to connect to Dify service: {e}") from e

        except Exception as e:
            self.logger.error(f"Unexpected error calling Dify API: {e}")
            raise

    async def get_app(self, app_id: str) -> dict:
        """Fetch Dify app by ID."""
        response = await self.authed_client.get(f"/console/api/apps/{app_id}")
        return response.json()

    async def get_apps(
        self,
        page: int = 1,
        limit: int = 100,
        mode: str = "workflow",
        name: str | None = None,
        tag_ids: list[str] | None = None,
    ) -> dict:
        """Fetch Dify apps with full filtering support."""
        params: dict[str, str | int] = {
            "page": page,
            "limit": limit,
            "mode": mode,
        }
        if name:
            params["name"] = name
        if tag_ids:
            params["tag_ids"] = ",".join(tag_ids)

        qs = urlencode(params)
        # Use base client without /v1 for console APIs
        response = await self.authed_client.get(f"/console/api/apps?{qs}")
        return response.json()

    async def delete_app(self, app_id: str):
        """Delete a Dify app by ID."""
        response = await self.authed_client.delete(f"/console/api/apps/{app_id}")
        if response.status_code in (200, 202, 204):
            try:
                return response.json()
            except ValueError:
                return None
        response.raise_for_status()

    async def import_app(self, payload: dict) -> dict:
        """Import an app from YAML or URL."""
        response = await self.authed_client.post(
            "/console/api/apps/imports", data=payload
        )
        return response.json()

    async def confirm_import(self, import_id: str) -> dict:
        """Confirm a previously imported app."""
        response = await self.authed_client.post(
            f"/console/api/apps/imports/{import_id}/confirm"
        )
        return response.json()

    async def publish_workflow(self, app_id: str, payload: dict) -> dict:
        """Publish a workflow with metadata."""
        response = await self.authed_client.post(
            f"/console/api/apps/{app_id}/workflows/publish", data=payload
        )
        return response.json()

    async def close(self):
        """Close the shared API client."""
        try:
            self.logger.debug("Closing Dify API clients...")
            await self.authed_client.close()
            await self.unauthed_client.close()
            await self.authed_api_client.close()
            await self.unauthed_api_client.close()
            self.logger.debug("Dify API clients closed successfully.")
        except Exception as e:
            self.logger.error(f"Failed to close Dify clients: {e}")

    async def install_marketplace_plugin(self, plugin_ids: list[str]) -> dict:
        """Install plugins from the marketplace by unique identifiers."""
        payload = {"plugin_unique_identifiers": plugin_ids}
        response = await self.authed_client.post(
            "/console/api/workspaces/current/plugin/install/marketplace", data=payload
        )
        return response.json()

    async def get_plugin_install_task(self, task_id: str) -> dict:
        """Get the status of a plugin installation task."""
        response = await self.authed_client.get(
            f"/console/api/workspaces/current/plugin/tasks/{task_id}"
        )
        return response.json()

    async def get_installed_plugins(self) -> dict:
        """Get a list of installed plugins."""
        response = await self.authed_client.get(
            "/console/api/workspaces/current/plugin/list"
        )
        return response.json()["plugins"]

    async def upload_plugin_package(
        self, file_bytes: bytes, filename: str = "plugin.pkg"
    ) -> dict:
        """Upload a plugin package file to Dify."""
        # Create a proper files dictionary for httpx
        files = {"pkg": (filename, BytesIO(file_bytes), "application/octet-stream")}

        response = await self.authed_client.post(
            "/console/api/workspaces/current/plugin/upload/pkg", files=files
        )
        response.raise_for_status()
        return response.json()

    async def install_plugin_from_uploaded_pkg(self, plugin_ids: list[str]) -> dict:
        """Install plugins that were previously uploaded as packages."""
        payload = {"plugin_unique_identifiers": plugin_ids}
        response = await self.authed_client.post(
            "/console/api/workspaces/current/plugin/install/pkg", data=payload
        )
        return response.json()

    async def create_api_key(self, app_id: str) -> dict:
        """Create an API key for a specific app."""
        response = await self.authed_client.post(
            f"/console/api/apps/{app_id}/api-keys", data={"name": "API Key"}
        )
        return response.json()

    async def get_api_keys(self, app_id: str) -> dict:
        """Get all API keys for a specific app."""
        response = await self.authed_client.get(f"/console/api/apps/{app_id}/api-keys")
        return response.json()

    async def get_tags(self) -> list:
        """Fetch all app tags from Dify."""
        response = await self.authed_client.get("/console/api/tags?type=app")
        response_json = response.json()
        if isinstance(response_json, list):
            existing_tags = response_json
        else:
            # Fallback for if the response format changes
            existing_tags = response_json.get("data", [])
        return existing_tags

    async def create_tag(self, name: str) -> dict:
        """Create a new tag."""
        payload = {"name": name, "type": "app"}
        response = await self.authed_client.post("/console/api/tags", data=payload)
        return response.json()

    async def search_tags(self, keyword: str, type_: str = "app") -> list:
        """Search tags by keyword (defaults to type='app') via /console/api/tags."""
        # Keep response-shape resilient (list | {"data": [...]})
        response = await self.authed_client.get(
            f"/console/api/tags?{urlencode({'type': type_, 'keyword': keyword})}"
        )
        payload = response.json()
        if isinstance(payload, list):
            return payload
        return payload.get("data", [])

    async def get_tag_by_name(self, name: str, type_: str = "app") -> dict | None:
        """Return a single tag whose name exactly matches `name`."""
        candidates = await self.search_tags(keyword=name, type_=type_)
        self.logger.info(f"Found {len(candidates)} candidates for tag '{name}'")
        name_lower = name.lower()
        for tag in candidates:
            self.logger.info(f"Checking tag: {tag}")
            if isinstance(tag.get("name"), str) and tag["name"].lower() == name_lower:
                return tag
        return None

    async def add_tag_to_app(self, app_id: str, tag_id: str) -> dict:
        """Add a tag to an app."""
        payload = {"tag_ids": [tag_id], "target_id": app_id, "type": "app"}
        response = await self.authed_client.post(
            "/console/api/tag-bindings/create", data=payload
        )
        return response.json()

    async def remove_tag_from_app(self, app_id: str, tag_id: str) -> dict:
        """Remove a tag from an app."""
        payload = {"tag_id": tag_id, "target_id": app_id, "type": "app"}
        response = await self.authed_client.post(
            "/console/api/tag-bindings/remove", data=payload
        )
        return response.json()

    async def delete_tag(self, tag_id: str) -> dict:
        """Delete a tag by its ID."""
        response = await self.authed_client.delete(f"/console/api/tags/{tag_id}")
        return response.json()

    async def get_workflow_status(self, app_id: str, workflow_run_id: str) -> dict:
        """Fetch a specific workflow run by its ID."""
        response = await self.authed_client.get(
            f"/console/api/apps/{app_id}/workflow-runs/{workflow_run_id}"
        )
        return response.json()

    async def post_model_provider_config(
        self, model_provider: str, app_name: str, model_config: dict
    ) -> dict:
        """Post model provider configuration for a specific app."""
        self.logger.debug(f"Posting model provider config for {app_name}")
        self.logger.debug(f"Model config: {model_config}")
        response = await self.authed_client.post(
            f"/console/api/workspaces/current/model-providers/{model_provider}/"
            f"{app_name}/{app_name}/credentials",
            data=model_config,
        )
        return response.json()
