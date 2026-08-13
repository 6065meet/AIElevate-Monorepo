"""Manager for app startup tasks, including index creation and data seeding."""

import asyncio
import json
from pathlib import Path
from typing import Any

from elasticsearch import BadRequestError
from library_ai_logging.logging_config import setup_logging

from app.core.bootstrap_state import (
    mark_bootstrap_ready,
    set_status_complete,
    set_status_error,
    set_status_in_progress,
)
from app.core.config import settings
from app.managers.data_manager import DataManager
from app.managers.reindex_manager import ReindexManager
from app.services.elastic_service import ElasticService


class StartupManager:
    """Manages the startup process for the application."""

    def __init__(self, elastic_service: ElasticService, resources_root: Path):
        """Initialize the StartupManager with the given resources root."""
        self.logger = setup_logging()

        self.root = resources_root
        self.mappings_dir = self.root / "mappings"
        self.seed_dir = self.root / "seed_data"

        self.logger.debug(f"Using seed data path: {self.seed_dir}")

        self.data_manager = DataManager(elastic_service)

    async def run(self) -> None:
        """Run the startup tasks."""
        await set_status_in_progress()
        self.logger.debug("Starting bootstrap (data)")
        try:
            await self._setup_indices()
            await self._seed_data()
            await self._apply_defaults_to_all_indices()
        except Exception as e:
            msg = f"{type(e).__name__}: {e}"
            await set_status_error(msg)
            self.logger.error(f"Bootstrap failed: {msg}", exc_info=True)
            raise
        else:
            await set_status_complete()
            await mark_bootstrap_ready()
            self.logger.debug("Bootstrap completed successfully")

    async def _setup_indices(self) -> None:
        """Create/reindex indices from resources/mappings (idempotent, no retries)."""
        if not self.mappings_dir.exists():
            self.logger.warning(f"No mappings directory found: {self.mappings_dir}")
            return

        # Scan both dynamic and static subdirectories for mapping files
        mapping_files = []
        dynamic_dir = self.mappings_dir / "dynamic"
        static_dir = self.mappings_dir / "static"

        if dynamic_dir.exists():
            mapping_files.extend(sorted(dynamic_dir.glob("*.json")))
        if static_dir.exists():
            mapping_files.extend(sorted(static_dir.glob("*.json")))

        if not mapping_files:
            self.logger.warning(
                f"No mapping files found in {dynamic_dir} or {static_dir}"
            )
            return

        allowed_keys = {"mappings", "settings"}

        for mapping_path in mapping_files:
            index = mapping_path.stem

            try:
                text = await asyncio.to_thread(mapping_path.read_text, encoding="utf-8")
                body = json.loads(text)
            except json.JSONDecodeError as e:
                self.logger.error(f"Invalid JSON in '{mapping_path.name}': {e}")
                continue

            unknown_keys = set(body.keys()) - allowed_keys
            if unknown_keys:
                msg = (
                    f"Unsupported keys in {mapping_path.name}: "
                    f"{sorted(unknown_keys)}. Expected only {sorted(allowed_keys)}."
                )
                self.logger.error(msg)
                continue

            mappings = body.get("mappings")
            settings_cfg = body.get("settings")

            # STEP 1: Run ReindexManager (will only act if mappings changed)
            try:
                self.logger.info(f"Checking {index} for new mappings")
                reindexer = ReindexManager(
                    self.data_manager.elastic_service,
                    index,
                    self.mappings_dir,
                    self.data_manager,
                    environment=settings.AILEVATE_CUSTOMER_ENVIRONMENT,
                )
                await reindexer.run()
            except Exception as e:
                self.logger.error(f"Reindex failed for index '{index}': {e}")
                continue

            # STEP 2: Ensure index exists (create if not)
            try:
                exists = await self.data_manager.elastic_service.index_exists(index)
                if not exists:
                    await self.data_manager.elastic_service.create_index(
                        index=f"main_{index}",
                        mappings=mappings,
                        settings_config=settings_cfg,
                    )
                    await self.data_manager.elastic_service.update_aliases(
                        index, f"main_{index}"
                    )
                self.logger.info(
                    f"""Index '{index}'
                                 ensured (created or already existed)."""
                )
            except BadRequestError as e:
                err_type = (getattr(e, "body", {}) or {}).get("error", {}).get("type")
                if err_type == "resource_already_exists_exception":
                    self.logger.info(f"Index '{index}' already exists. Skipping.")
                    continue
                else:
                    raise e
            except Exception as e:
                self.logger.error(
                    f"Unexpected error ensuring index '{index}': {e}",
                    exc_info=True,
                    extra={"index": index},
                )
                continue

    async def _seed_data(self) -> None:
        """Bulk upsert documents from resources/seed_data, idempotently, with ret."""
        if not self.seed_dir.exists():
            self.logger.info(f"No seed_data directory found: {self.seed_dir}")
            raise Exception(f"Seed data directory does not exist: {self.seed_dir}")

        jobs: list[tuple[str, Path]] = []

        # 1) files in seed_data/ (index is the basename)
        for json_file in sorted(self.seed_dir.glob("*.json")):
            self.logger.debug(f"Found seed file: {json_file}")
            if json_file.is_file():
                jobs.append((json_file.stem, json_file))

        # 2) subfolders: seed_data/<index>/*.json
        for dir_path in sorted(p for p in self.seed_dir.iterdir() if p.is_dir()):
            self.logger.debug(f"Found seed directory: {dir_path}")
            for json_file in sorted(dir_path.glob("*.json")):
                jobs.append((dir_path.name, json_file))

        if not jobs:
            self.logger.info(f"No JSON files found in {self.seed_dir} or subfolders.")
            return

        for index, file_path in jobs:
            try:
                await self._ingest_file_to_index(index, file_path)
            except Exception as e:
                self.logger.error(f"Failed to process seed file '{file_path}': {e}")
                raise e
        self.logger.info("All seed documents processed.")

    async def _ingest_file_to_index(self, index: str, file_path: Path) -> None:
        """Ingest a single JSON file into the given index.

        Uses `settings.BOOTSTRAP_INSERT_ONLY_INDICES` to decide whether to perform
        create-only (`bulk_create_documents`) or upsert (`bulk_update_documents`).
        Create-only errors for already-existing records are safely ignored.
        """
        self.logger.info(f"Processing file '{file_path}' for index '{index}'...")

        try:
            payload = await asyncio.to_thread(self._load_json_file, file_path)
        except Exception as e:
            self.logger.error(f"Failed to read seed file '{file_path}': {e}")
            return

        # Accept {"docs": [...]} or a raw list
        if isinstance(payload, dict) and "docs" in payload:
            docs_raw = payload["docs"]
        elif isinstance(payload, list):
            docs_raw = payload
        else:
            self.logger.error(
                f"Seed file '{file_path}' has unexpected shape. "
                "Expected an object with 'docs' or a list."
            )
            return

        if not isinstance(docs_raw, list):
            self.logger.error(f"'docs' in '{file_path}' is not a list. Skipping.")
            return

        # Reshape to DataManager bulk input
        documents: list[dict[str, Any]] = []
        missing_id = 0
        skipped_bad = 0

        for d in docs_raw:
            if not isinstance(d, dict):
                skipped_bad += 1
                continue
            doc_id = d.pop("id", None)
            if doc_id is None:
                missing_id += 1
                continue
            documents.append({"doc_id": str(doc_id), "body": d})

        if missing_id:
            self.logger.warning(
                f"{missing_id} doc(s) in '{file_path.name}' missing 'id' were skipped."
            )
        if skipped_bad:
            self.logger.warning(
                f"{skipped_bad} non-dict doc(s) in '{file_path.name}' were skipped."
            )
        if not documents:
            self.logger.info(
                f"No valid docs to ingest for '{file_path.name}'. Skipping."
            )
            return

        # Choose operation based on settings; insert-only indices perform create
        insert_only = index in (settings.BOOTSTRAP_INSERT_ONLY_INDICES or [])
        self.logger.info(f"Index '{index}' is insert_only={insert_only}.")

        try:
            if insert_only:
                # Use explicit bulk create so ES will return errors for existing docs
                summary = await self.data_manager.bulk_create_documents(
                    index, documents
                )
                self.logger.info(f"Bulk create summary: {summary}")

                created = summary.get("created", 0)
                errors = summary.get("errors", []) or []

                if errors:
                    # If all errors are 'already exists' style, log info and continue;
                    # otherwise log as error so operators can investigate.
                    non_already = [
                        e
                        for e in errors
                        if not (
                            (e.get("message") or "").lower().find("already exists") >= 0
                        )
                    ]
                    if non_already:
                        self.logger.error(
                            f"Bulk create into '{index}' had failures: {non_already}"
                        )
                    else:
                        self.logger.info(
                            f"Some documents already existed in '{index}' and were skipped."  # noqa
                        )

                self.logger.info(
                    f"Successfully created {created} documents into '{index}' from file {file_path.name}."  # noqa
                )
            else:
                # Upsert (update with doc_as_upsert)
                await self.data_manager.bulk_update_documents(
                    index, documents, upsert=True
                )
                self.logger.info(
                    f"Successfully upserted {len(documents)} documents into '{index}' from file {file_path.name}."  # noqa
                )
        except BadRequestError as e:
            reason = (getattr(e, "body", {}) or {}).get("error", {}).get(
                "reason"
            ) or str(e)
            self.logger.error(f"BadRequest during bulk ingest into '{index}': {reason}")
        except Exception as e:
            self.logger.error(f"Bulk ingest into '{index}' failed: {e}")

    def _load_json_file(self, path: Path) -> Any:
        with path.open("r", encoding="utf-8") as f:
            return json.load(f)

    async def _apply_defaults_to_all_indices(self) -> None:
        """Iterate mapping files and apply meta.default via update_by_query."""
        if not self.mappings_dir.exists():
            self.logger.info("No mappings directory; skip defaults hydration.")
            return

        # Scan both dynamic and static subdirectories for mapping files
        mapping_files = []
        dynamic_dir = self.mappings_dir / "dynamic"
        static_dir = self.mappings_dir / "static"

        if dynamic_dir.exists():
            mapping_files.extend(sorted(dynamic_dir.glob("*.json")))
        if static_dir.exists():
            mapping_files.extend(sorted(static_dir.glob("*.json")))

        if not mapping_files:
            self.logger.info("No mapping files found; skip defaults hydration.")
            return

        for mapping_path in mapping_files:
            index_alias = mapping_path.stem
            try:
                self.logger.info(f"Hydrating defaults for '{index_alias}'...")
                summary = await self.data_manager.apply_schema_defaults(index_alias)
                self.logger.info(
                    f"Defaults hydration for '{index_alias}': "
                    f"updated={summary.get('updated', 0)}, "
                    f"total={summary.get('total', 0)}, "
                    f"attempts={summary.get('attempt_count', 1)}, "
                    f"conflicts={summary.get('version_conflicts', 0)}, "
                    f"timed_out={summary.get('timed_out', False)}"
                )
            except Exception as e:
                # Log and continue; lack of defaults or mapping issues shouldn't fail
                self.logger.error(
                    f"Failed applying defaults for '{index_alias}': {e}",
                    exc_info=True,
                )


def get_resource_root_dir() -> Path:
    """Return the root directory for bootstrap resources."""
    if settings.BOOTSTRAP_SEED_DIR:
        root_dir = Path(__file__).resolve().parents[2]
        resources_dir = Path(root_dir / settings.BOOTSTRAP_SEED_DIR)
        return resources_dir

    # Go up from app/managers to app/, then into resources/
    resources_dir = Path(__file__).resolve().parents[1] / "resources"
    return resources_dir
