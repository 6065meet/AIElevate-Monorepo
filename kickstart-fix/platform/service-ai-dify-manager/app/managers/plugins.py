"""Manages installation and status tracking of plugins via Dify."""

import asyncio

from httpx import HTTPStatusError
from library_ai_dify_client.dify_service_client import DifyServiceClient
from library_ai_logging.logging_config import setup_logging


class PluginManager:
    """Handles plugin marketplace operations via Dify."""

    def __init__(self):
        """Initialize PluginManager with DifyService and logger."""
        self.client = DifyServiceClient(service_name="service-ai-dify-manager")
        self.logger = setup_logging("service-ai-dify-manager")

    async def install_plugin(self, plugin_ids: list[str]) -> str:
        """Trigger installation of marketplace plugins and return task ID."""
        self.logger.info(f"Installing plugins: {plugin_ids}")
        response = await self.client.install_marketplace_plugin(plugin_ids)
        task_id = response.get("task_id")

        if not task_id:
            raise ValueError("Failed to initiate plugin installation task.")

        return task_id

    async def check_plugin_install_status(self, task_id: str) -> dict:
        """Check the installation task status for a given task_id."""
        self.logger.debug(f"Checking status for plugin task {task_id}")
        return await self.client.get_plugin_install_task(task_id)

    async def wait_for_install_completion(
        self, task_id: str, timeout: int = 30
    ) -> dict:
        """Poll installation task until it completes or times out."""
        for attempt in range(timeout):
            status_response = await self.check_plugin_install_status(task_id)
            task_status = status_response.get("task", {}).get("status", "unknown")

            # Some Dify versions report "success", others "succeeded"
            if task_status in {"succeeded", "success", "failed"}:
                self.logger.info(
                    f"Plugin task {task_id} completed with status: {task_status}"
                )
                return status_response

            self.logger.debug(
                f"Task {task_id} still running (attempt {attempt + 1})..."
            )
            await asyncio.sleep(2)

        raise TimeoutError(
            f"Plugin installation did not complete in {timeout} seconds."
        )

    async def check_plugins_installed(self, plugin_ids: list[str]) -> dict[str, bool]:
        """Check if each plugin in the list is installed."""
        installed_plugins = await self.client.get_installed_plugins()
        installed_set = {
            plugin.get("plugin_unique_identifier") for plugin in installed_plugins
        }

        return {plugin_id: plugin_id in installed_set for plugin_id in plugin_ids}

    async def upload_plugin_package(
        self, file_bytes: bytes, filename: str = "plugin.pkg"
    ) -> dict:
        """Upload a plugin package to Dify."""
        self.logger.info(f"Uploading plugin package: {filename}")
        try:
            response = await self.client.upload_plugin_package(file_bytes, filename)
            self.logger.info(f"Plugin package uploaded successfully.: {str(response)}")
            return {"unique_identifier": response["unique_identifier"]}
        except Exception as e:
            # Log more detailed error information
            error_msg = f"Plugin package upload failed: {type(e).__name__}: {e}"
            if hasattr(e, "response") and e.response is not None:
                try:
                    error_details = e.response.json()
                    error_msg += f" | Response: {error_details}"
                except Exception:
                    response_text = getattr(e.response, "text", "N/A")
                    status_code = getattr(e.response, "status_code", "N/A")
                    error_msg += f" | Response text: {response_text}"
                    error_msg += f" | Status code: {status_code}"
            self.logger.error(error_msg)
            raise

    async def install_plugin_from_uploaded_pkg(self, plugin_ids: list[str]) -> str:
        """Install uploaded plugin packages (returns task_id)."""
        self.logger.info(f"Installing uploaded plugins: {plugin_ids}")
        response = await self.client.install_plugin_from_uploaded_pkg(plugin_ids)
        task_id = response.get("task_id")

        if not task_id:
            raise ValueError("Failed to initiate uploaded plugin installation task.")

        return task_id

    def _is_already_installed_error(self, e: Exception) -> bool:
        """Return True if the httpx error body indicates the plugin is installed."""
        if not isinstance(e, HTTPStatusError) or e.response is None:
            return False
        try:
            j = e.response.json()
            msg = j.get("message") or ""
        except Exception:
            msg = e.response.text or ""
        return "already installed" in msg.lower()

    async def install_uploaded_with_retry(
        self, plugin_id: str, *, timeout: int = 90
    ) -> str | None:
        """Install an uploaded plugin by unique identifier.

        Retries while Dify is still indexing the upload.
        Returns a task_id string, or None if it's already installed.
        """
        delay = 3
        attempts = max(1, timeout // delay)
        last_exc: Exception | None = None

        for attempt in range(1, attempts + 1):
            try:
                task_id = await self.install_plugin_from_uploaded_pkg([plugin_id])
                return task_id
            except Exception as e:
                if self._is_already_installed_error(e):
                    self.logger.info(
                        f"Uploaded plugin already installed:\
                            {plugin_id} — skipping install"
                    )
                    return None

                status = getattr(getattr(e, "response", None), "status_code", None)
                # Immediately-after-upload race: Dify may return 400/404 until indexed
                if status in (400, 404):
                    self.logger.info(
                        f"Uploaded plugin not ready yet\
                            (id={plugin_id}, status={status}, "
                        f"attempt={attempt}/{attempts}); retrying in {delay}s"
                    )
                    await asyncio.sleep(delay)
                    last_exc = e
                    continue

                last_exc = e
                break

        if last_exc:
            raise last_exc
        return None

    async def configure_plugin(
        self, model_provider: str, app_name: str, model_config: dict
    ) -> None:
        """Configure a plugin by posting its configuration."""
        self.logger.info("Configuring plugin...")
        result = await self.client.post_model_provider_config(
            model_provider, app_name, model_config
        )
        if result.get("result") == "success":
            self.logger.info("Plugin configured successfully.")
        else:
            self.logger.error(f"Failed to configure plugin: {result.get('error', '')}")
            raise ValueError("Plugin configuration failed.")
