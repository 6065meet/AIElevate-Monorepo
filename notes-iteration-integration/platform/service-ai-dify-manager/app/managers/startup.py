"""Manager for app startup tasks, including plugin install and workflow import."""

import asyncio
import datetime
import json
from pathlib import Path

from httpx import HTTPError
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.managers.plugins import PluginManager
from app.managers.workflows import WorkflowManager
from app.services.feature_flag import feature_flag_service


class StartupManager:
    """Manages the startup process for the application."""

    def __init__(self, resources_root: Path | None = None):
        """Initialize the StartupManager with the given resources root."""
        self.logger = setup_logging("service-ai-dify-manager")

        root = resources_root or Path(__file__).resolve().parents[1] / "resources"
        self.plugins_dir = root / "plugins"
        self.plugins_configuration = root / "plugins" / "configurations.json"
        self.workflows_dir = root / "workflows"
        self.skip_startup = False
        self.workflow_termination_minutes = settings.WORKFLOW_STALE_MINUTES

        self.plugin_manager = PluginManager()
        self.workflow_manager = WorkflowManager()
        self.is_bypass_enabled = self._get_bypass_value()

    def _get_bypass_value(self) -> False:
        try:
            flag_key = "release-plat-ai-10590-bypass-last-claim-activity"

            # Service provides its context when evaluating flags
            flag_detail = feature_flag_service.get_variation_detail(
                flag_key,
                default=False,
                service_name="service-ai-dify-manager",
                environment=settings.AILEVATE_CUSTOMER_ENVIRONMENT,
                feature_area="bypass-claim-activity",
            )
            result = flag_detail["value"]

            self.logger.info(f"Retrieved FF for Bypassing Activity, value: {result}")
            return result
        except Exception as e:
            self.logger.warning(f"Error fetching FF for Bypassing Activity. {e}")

    async def run(self) -> None:
        """Run the startup process."""
        self.logger.info("Starting bootstrap.")
        self.logger.info(
            f"plugins_dir={self.plugins_dir} exists={self.plugins_dir.exists()}"
        )
        self.logger.info(
            f"workflows_dir={self.workflows_dir} exists={self.workflows_dir.exists()}"
        )
        try:
            self.logger.info("Checking For Running Workflows")
            await self._check_running_workflows()
            self.logger.info("Finished Checking For Running Workflows")
        except Exception as e:
            self.logger.exception(f"Checking For Running Workflows failed: {e}")
            raise e

        if not self.skip_startup:
            try:
                self.logger.info("Installing Plugins")
                await self._install_plugins()
                self.logger.info("Finished Installing Plugins")
            except Exception as e:
                self.logger.exception(f"Installing Plugins failed: {e}")
                raise e

            try:
                self.logger.info("Importing Workflows")
                await self._import_workflows()
                self.logger.info("Finished Importing Workflows")
            except Exception as e:
                self.logger.exception(f"Importing Workflows failed: {e}")
                raise e

            try:
                self.logger.info("Configuring Plugins")
                await self._configure_plugins()
                self.logger.info("Finished Configuring Plugins")
            except Exception as e:
                self.logger.exception(f"Configuring Plugins failed: {e}")
                raise e

        self.logger.info("Bootstrap completed successfully")

    async def _install_plugins(self) -> None:
        """Install plugins from the plugins directory."""
        if not self.plugins_dir.exists():
            self.logger.info("No plugins directory found; skipping plugins")
            return

        # 1) uploaded packages (*.difypkg) - compare with installed plugins
        # and upload only missing ones
        local_file = self.plugins_dir / "local.json"
        if local_file.exists():
            raw = json.loads(local_file.read_text())

            # Get unique identifiers from local.json (values are the IDs)
            local_ids = [
                uid for uid in raw.values() if isinstance(uid, str) and uid.strip()
            ]
            self.logger.debug(f"Local plugins to check: {local_ids}")

            # Get currently installed plugins from Dify
            installed_plugins = await self.plugin_manager.client.get_installed_plugins()
            installed_ids = {
                plugin.get("plugin_unique_identifier")
                for plugin in installed_plugins
                if plugin.get("plugin_unique_identifier")
            }
            self.logger.debug(
                f"Currently installed plugin IDs: {sorted(installed_ids)}"
            )

            # Find missing plugins
            missing_ids = [uid for uid in local_ids if uid not in installed_ids]
            self.logger.debug(f"Missing plugin IDs to install: {missing_ids}")

            if not missing_ids:
                self.logger.info(
                    "All local plugins already installed; skipping local installs"
                )
            else:
                # Map back to package names for the missing ones
                missing_packages = {
                    name: uid for name, uid in raw.items() if uid in missing_ids
                }
                self.logger.info(
                    f"Installing {len(missing_packages)} missing local plugins: "
                    f"{list(missing_packages.keys())}"
                )

                pkg_dir = self.plugins_dir / "packages"
                if pkg_dir.is_dir():
                    # Process packages in sorted order for deterministic behavior
                    for pkg_name in sorted(missing_packages.keys()):
                        expected_uid = missing_packages[pkg_name]
                        pkg_file = pkg_dir / f"{pkg_name}.difypkg"

                        if not pkg_file.exists():
                            self.logger.warning(
                                f"Package file not found: {pkg_file.name}"
                            )
                            continue

                        self.logger.info(
                            f"Uploading + installing local plugin: {pkg_file.name}"
                        )
                        resp = await self.plugin_manager.upload_plugin_package(
                            pkg_file.read_bytes(), pkg_file.name
                        )
                        unique_id = resp["unique_identifier"]

                        # Verify the unique_id matches expected
                        if unique_id != expected_uid:
                            self.logger.warning(
                                f"Uploaded plugin ID mismatch: expected "
                                f"{expected_uid}, got {unique_id}"
                            )

                        # Install the uploaded plugin
                        task_id = await self.plugin_manager.install_uploaded_with_retry(
                            unique_id, timeout=90
                        )
                        if task_id:
                            await self.plugin_manager.wait_for_install_completion(
                                task_id, timeout=60
                            )
                else:
                    self.logger.warning(
                        "packages directory not found; cannot install local plugins"
                    )

        # 2) marketplace.json (dict or array of plugin IDs), install one-by-one
        mp_file = self.plugins_dir / "marketplace.json"
        if mp_file.exists():
            try:
                raw = json.loads(mp_file.read_text())
                if isinstance(raw, dict):
                    # Deterministic order by key for stable logs
                    ids = [raw[k] for k in sorted(raw.keys())]
                elif isinstance(raw, list):
                    ids = raw
                else:
                    raise ValueError("marketplace.json must be a JSON object or array")
                # sanitize
                ids = [s for s in ids if isinstance(s, str) and s.strip()]
                if not ids:
                    self.logger.info(
                        "marketplace.json contains no plugin IDs;\
                            skipping marketplace installs"
                    )
                    return
            except Exception as e:
                self.logger.error(f"Invalid marketplace.json: {e}")
                raise

            # Check what's already installed, then install the missing ones
            installed_map = await self.plugin_manager.check_plugins_installed(ids)
            missing = [pid for pid, ok in installed_map.items() if not ok]

            for pid in missing:
                self.logger.info(f"Installing marketplace plugin: {pid}")
                task_id = await self.plugin_manager.install_plugin(
                    [pid]
                )  # single ID per call
                await self.plugin_manager.wait_for_install_completion(
                    task_id, timeout=60
                )

    async def _check_running_workflows(self) -> None:
        """Check for any running workflows and log their status.

        WARN if a workflow is running AND it's been <= 1 hour since the most recent
        claim change (created_at or updated_at). Then skip the rest of startup.
        """
        self.logger.info("Checking for running workflows...")

        # retry every 5 seconds, up to 15 minutes
        # 5*180 = 900 seconds = 15 minutes
        max_attempts = 180
        delay_seconds = 5

        for attempt in range(1, max_attempts + 1):
            try:
                resp = await self.workflow_manager.get_all_workflows(size=1000)
                break
            except HTTPError as e:
                if getattr(e, "response", None) and e.response.status_code == 503:
                    self.logger.warning(
                        f"Failed to get workflows (attempt {attempt}/{max_attempts}): {e}, "  # noqa
                        f"trying again in {delay_seconds} seconds..."
                    )
                    await asyncio.sleep(delay_seconds)
                else:
                    raise
        else:
            self.logger.error(
                "Exceeded maximum attempts to get workflows; aborting startup."
            )
            raise TimeoutError(f"Failed to get workflows after {max_attempts} attempts")

        # Determine the most recent claim activity across the system
        last_claim_activity = await self._get_last_claim_activity_at()
        now_utc = datetime.datetime.now(datetime.timezone.utc)

        for wf in resp.workflows:
            run_id = wf.last_workflow_run_id
            if not run_id:
                continue  # nothing to check

            try:
                is_running = await self.workflow_manager.is_workflow_running(
                    wf.app_id, run_id
                )
            except HTTPError as e:
                self.logger.warning(
                    f"HTTP error checking workflow status for {wf.doc_id}: {e}"
                )
                if getattr(e, "response", None) and e.response.status_code == 404:
                    self.logger.info(
                        f"Workflow {wf.doc_id} or run {run_id} not found; assuming not running."  # noqa
                    )
                    is_running = False
                else:
                    self.skip_startup = True
                    return
            except Exception as e:
                self.logger.warning(
                    f"Unable to check workflow status for {wf.doc_id}: {e}, skipping startup procedure."  # noqa
                )
                self.skip_startup = True
                return
            if is_running and not self.is_bypass_enabled:
                if last_claim_activity is not None:
                    elapsed = now_utc - last_claim_activity
                    self.logger.debug(
                        f"Workflow {wf.doc_id} running; "
                        f"last_claim_activity={last_claim_activity.isoformat()} "
                        f"elapsed_seconds={elapsed.total_seconds():.0f}"
                    )
                    if elapsed >= datetime.timedelta(
                        minutes=self.workflow_termination_minutes):
                        self.logger.info(
                            "A workflow is running and claims have been stale for "
                            f"{elapsed}. Continuing startup."
                        )
                    else:
                        self.logger.warning(
                            f"Workflow {wf.doc_id} is running; "
                            f"last_claim_activity={last_claim_activity.isoformat()}"
                            f" elapsed_seconds={elapsed.total_seconds():.0f}"
                        )
                        self.skip_startup = True
                        return

                else:
                    # No claims found; treat as not stale,allow startup to proceed.
                    self.logger.info(
                        f"Workflow {wf.doc_id} is running, "
                        "but no claims exist yet; continuing."
                    )

    async def _import_workflows(self) -> None:
        """Import workflows from the workflows directory."""
        if not self.workflows_dir.exists():
            self.logger.info("No workflows directory found; skipping workflows")
            return
        self.logger.debug(f"Importing workflows YAML files from {self.workflows_dir}")

        # delete all 'main' tag workflows from dify
        self.logger.info("Deleting all 'main' workflows from Dify")
        try:
            await self.workflow_manager.delete_all_apps_by_tag_name("main")
        except ValueError as e:
            if "Tag not found" in str(e):
                self.logger.info("No 'main' tag found in Dify; skipping deletion")
            else:
                raise

        # delete all existing elastic workflows
        self.logger.info("Deleting all existing elastic workflows.")
        await self.workflow_manager.delete_all_workflows()

        # numbered subfolders first (00, 01, 02...), then root files
        ordered_dirs = sorted(
            path for path in self.workflows_dir.glob("[0-9][0-9]") if path.is_dir()
        )
        self.logger.debug(f"Found numbered workflow subdirectories: {ordered_dirs}")

        files: list[Path] = []
        for directory in ordered_dirs:
            files.extend(sorted(directory.glob("*.y*ml")))
        self.logger.debug(f"Found workflow YAML files: {files}")

        manifest = await self._get_workflow_manifest()

        for yaml_file in files:
            self.logger.info(f"Importing workflow: {yaml_file.name}")
            try:
                manifest_data = (
                    manifest.get(yaml_file.name.split(".")[0], {}) if manifest else {}
                )

                # KPI workflows run more frequently
                term_after = (
                    "20m"
                    if "-kpi-" in yaml_file.name
                    else manifest_data.get("terminate_after", "1h")
                )

                await self.workflow_manager.import_workflow(
                    {
                        "mode": "yaml-content",
                        "yaml_content": yaml_file.read_text(encoding="utf-8"),
                        "interval": manifest_data.get("interval", "1h"),
                        "max_retries": manifest_data.get("max_retries", 3),
                        "terminate_after": term_after,
                    }
                )
            except Exception as e:
                self.logger.error(f"Failed to import {yaml_file.name}: {e}")
                raise e

    async def _get_workflow_manifest(self) -> dict:
        """Get the workflow manifest from the workflows directory."""
        manifest_file = self.workflows_dir / "manifest.json"
        if not manifest_file.exists():
            self.logger.info("No manifest.json found; skipping manifest")
            return {}
        try:
            manifest = json.loads(manifest_file.read_text(encoding="utf-8"))
            if not isinstance(manifest, dict):
                self.logger.error("manifest.json must be a JSON object")
                return {}
            return manifest
        except Exception as e:
            self.logger.error(f"Invalid manifest.json: {e}")
            return {}

    async def _configure_plugins(self) -> None:
        """Configure plugins by importing their configurations file."""
        if not self.plugins_configuration.exists():
            self.logger.info(
                "No plugins configuration found; skipping plugins initialization"
            )
            return
        self.logger.debug(
            f"Importing plugins configuration from {self.plugins_configuration}"
        )
        configurations = json.loads(self.plugins_configuration.read_text())
        if not isinstance(configurations, list):
            raise ValueError("configurations.json must be a JSON array")

        for config in configurations:
            model_provider = config.get("model_provider")
            app_name = config.get("app_name")
            model_config = config.get("model_config")

            for key, value in model_config.get("credentials", {}).items():
                env_val = getattr(settings, value, None)
                if env_val is not None:
                    model_config["credentials"][key] = str(env_val)

            if not model_provider or not app_name or not model_config:
                self.logger.error(f"Invalid plugin configuration: {config}")
                raise ValueError(
                    "Each plugin configuration must include model_provider, app_name, and model_config"  # noqa
                )
            self.logger.info(f"Configuring plugin for app: {app_name}")
            await self.plugin_manager.configure_plugin(
                model_provider, app_name, model_config
            )

    async def _get_last_claim_activity_at(self) -> datetime.datetime | None:
        try:
            latest_updated = await self.workflow_manager.get_latest_claim(by="updated")
            latest_created = await self.workflow_manager.get_latest_claim(by="created")
        except Exception as e:
            self.logger.error(f"Failed to query latest claim timestamps: {e}")
            raise

        def _get(obj, key):
            if obj is None:
                return None
            return obj.get(key) if isinstance(obj, dict) else getattr(obj, key, None)

        def _parse_iso_utc(val: str) -> datetime.datetime | None:
            try:
                dt = datetime.datetime.fromisoformat(str(val).replace("Z", "+00:00"))
                if dt.tzinfo is None:
                    dt = dt.replace(tzinfo=datetime.timezone.utc)
                else:
                    dt = dt.astimezone(datetime.timezone.utc)
                return dt
            except Exception:
                return None

        candidates = []
        updated_at = _parse_iso_utc(_get(latest_updated, "updated_at"))
        created_at = _parse_iso_utc(_get(latest_created, "created_at"))
        if updated_at:
            candidates.append(updated_at)
        if created_at:
            candidates.append(created_at)

        return max(candidates) if candidates else None
