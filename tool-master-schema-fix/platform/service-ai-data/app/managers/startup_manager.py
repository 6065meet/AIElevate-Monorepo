"""Manager for app startup tasks, including index creation and data seeding."""

import asyncio
import contextlib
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
    touch_bootstrap_in_progress_lease,
)
from app.core.config import settings
from app.managers.data_manager import DataManager
from app.managers.reindex_manager import ReindexManager
from app.services.elastic_service import ElasticService


class StartupManager:
    """Manages the startup process for the application."""

    _INGEST_BULK_CHUNK_SIZE = 500

    def __init__(self, elastic_service: ElasticService, resources_root: Path):
        """Initialize the StartupManager with the given resources root."""
        self.logger = setup_logging().bind(
            metadata={"bootstrap_source": "startup_manager"}
        )

        self.root = resources_root
        self.mappings_dir = self.root / "mappings"
        self.seed_dir = self.root / "seed_data"

        self.logger.debug(
            "StartupManager initialized.",
            metadata={
                "stage": "startup_manager.__init__",
                "seed_dir": str(self.seed_dir),
                "mappings_dir": str(self.mappings_dir),
            },
        )

        self.data_manager = DataManager(elastic_service)

    async def run(self) -> None:
        """Run the startup tasks."""
        await set_status_in_progress()
        status_heartbeat = asyncio.create_task(self._bootstrap_status_heartbeat_loop())
        self.logger.info(
            "Starting bootstrap data execution.",
            metadata={
                "bootstrap_source": "startup_manager",
                "stage": "startup_manager.run",
            },
        )
        try:
            await self._setup_indices()
            await self._seed_data()
            await self._apply_defaults_to_all_indices()
        except Exception as e:
            msg = f"{type(e).__name__}: {e}"
            await set_status_error(msg)
            self.logger.error(
                f"Bootstrap failed: {msg}",
                exc_info=True,
                metadata={
                    "bootstrap_source": "startup_manager",
                    "stage": "startup_manager.run",
                    "result": "error",
                },
            )
            raise
        else:
            await set_status_complete()
            await mark_bootstrap_ready()
            self.logger.info(
                "Bootstrap completed successfully.",
                metadata={
                    "bootstrap_source": "startup_manager",
                    "stage": "startup_manager.run",
                    "result": "success",
                },
            )
        finally:
            status_heartbeat.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await status_heartbeat

    async def _bootstrap_status_heartbeat_loop(self) -> None:
        """Refresh in-progress lease periodically while bootstrap is running."""
        interval = max(1.0, float(settings.BOOTSTRAP_LOCK_HEARTBEAT_INTERVAL_S))
        while True:
            await asyncio.sleep(interval)
            with contextlib.suppress(Exception):
                await touch_bootstrap_in_progress_lease()

    async def _setup_indices(self) -> None:
        """Create/reindex indices from resources/mappings (idempotent, no retries)."""
        if not self.mappings_dir.exists():
            self.logger.warning(
                "No mappings directory found; skipping index setup.",
                metadata={
                    "stage": "startup_manager.setup_indices",
                    "reason": "mappings_dir_missing",
                    "mappings_dir": str(self.mappings_dir),
                },
            )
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
                "No mapping files found; skipping index setup.",
                metadata={
                    "stage": "startup_manager.setup_indices",
                    "reason": "no_mapping_files",
                    "dynamic_dir": str(dynamic_dir),
                    "static_dir": str(static_dir),
                },
            )
            return

        allowed_keys = {"mappings", "settings"}

        for mapping_path in mapping_files:
            index = mapping_path.stem

            try:
                text = await asyncio.to_thread(mapping_path.read_text, encoding="utf-8")
                body = json.loads(text)
            except json.JSONDecodeError as e:
                self.logger.error(
                    f"Invalid JSON in '{mapping_path.name}': {e}",
                    metadata={
                        "stage": "startup_manager.setup_indices",
                        "reason": "invalid_mapping_json",
                        "mapping_file": mapping_path.name,
                    },
                )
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
                self.logger.info(
                    f"Checking {index} for new mappings",
                    metadata={
                        "stage": "startup_manager.setup_indices",
                        "action": "reindex_check",
                        "index": index,
                        "mapping_file": mapping_path.name,
                    },
                )
                reindexer = ReindexManager(
                    self.data_manager.elastic_service,
                    index,
                    self.mappings_dir,
                    self.data_manager,
                    environment=settings.AILEVATE_CUSTOMER_ENVIRONMENT,
                )
                await reindexer.run()
            except Exception as e:
                self.logger.error(
                    f"Reindex failed for index '{index}': {e}",
                    metadata={
                        "stage": "startup_manager.setup_indices",
                        "action": "reindex",
                        "result": "error",
                        "index": index,
                        "mapping_file": mapping_path.name,
                    },
                )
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
                    f"Index '{index}' ensured (created or already existed).",
                    metadata={
                        "stage": "startup_manager.setup_indices",
                        "action": "ensure_index",
                        "index": index,
                        "created": not exists,
                    },
                )
            except BadRequestError as e:
                err_type = (getattr(e, "body", {}) or {}).get("error", {}).get("type")
                if err_type == "resource_already_exists_exception":
                    self.logger.info(
                        f"Index '{index}' already exists. Skipping.",
                        metadata={
                            "stage": "startup_manager.setup_indices",
                            "action": "ensure_index",
                            "result": "skip",
                            "reason": "resource_already_exists",
                            "index": index,
                        },
                    )
                    continue
                else:
                    raise e
            except Exception as e:
                self.logger.error(
                    f"Unexpected error ensuring index '{index}': {e}",
                    exc_info=True,
                    metadata={
                        "stage": "startup_manager.setup_indices",
                        "action": "ensure_index",
                        "result": "error",
                        "index": index,
                    },
                )
                continue

    async def _seed_data(self) -> None:
        """Bulk upsert documents from resources/seed_data, idempotently, with ret."""
        if not self.seed_dir.exists():
            self.logger.error(
                "Seed data directory is missing; bootstrap cannot continue.",
                metadata={
                    "stage": "startup_manager.seed_data",
                    "reason": "seed_dir_missing",
                    "seed_dir": str(self.seed_dir),
                },
            )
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
            self.logger.info(
                "No seed JSON files found; skipping seed ingest.",
                metadata={
                    "stage": "startup_manager.seed_data",
                    "reason": "no_seed_jobs",
                    "seed_dir": str(self.seed_dir),
                },
            )
            return

        for index, file_path in jobs:
            try:
                await self._ingest_file_to_index(index, file_path)
            except Exception as e:
                self.logger.error(
                    f"Failed to process seed file '{file_path}': {e}",
                    metadata={
                        "stage": "startup_manager.seed_data",
                        "result": "error",
                        "index": index,
                        "file": file_path.name,
                    },
                )
                raise e
        self.logger.info(
            "All seed documents processed.",
            metadata={
                "stage": "startup_manager.seed_data",
                "result": "success",
                "seed_jobs": len(jobs),
            },
        )

    async def _ingest_file_to_index(self, index: str, file_path: Path) -> None:
        """Ingest a single JSON file into the given index.

        Uses `settings.BOOTSTRAP_INSERT_ONLY_INDICES` to decide whether to perform
        create-only (`bulk_create_documents`) or upsert (`bulk_update_documents`).
        Create-only errors for already-existing records are safely ignored.
        """
        self.logger.info(
            f"Processing file '{file_path}' for index '{index}'...",
            metadata={
                "stage": "startup_manager.ingest_file",
                "index": index,
                "file": file_path.name,
            },
        )

        try:
            payload = await asyncio.to_thread(self._load_json_file, file_path)
        except Exception as e:
            self.logger.error(
                f"Failed to read seed file '{file_path}': {e}",
                metadata={
                    "stage": "startup_manager.ingest_file",
                    "result": "error",
                    "reason": "seed_file_read_failed",
                    "index": index,
                    "file": file_path.name,
                },
            )
            return

        # Accept {"docs": [...]} or a raw list
        if isinstance(payload, dict) and "docs" in payload:
            docs_raw = payload["docs"]
        elif isinstance(payload, list):
            docs_raw = payload
        else:
            self.logger.error(
                f"Seed file '{file_path}' has unexpected shape. "
                "Expected an object with 'docs' or a list.",
                metadata={
                    "stage": "startup_manager.ingest_file",
                    "result": "error",
                    "reason": "seed_payload_shape_invalid",
                    "index": index,
                    "file": file_path.name,
                    "payload_type": type(payload).__name__,
                },
            )
            return

        if not isinstance(docs_raw, list):
            self.logger.error(
                f"'docs' in '{file_path}' is not a list. Skipping.",
                metadata={
                    "stage": "startup_manager.ingest_file",
                    "result": "error",
                    "reason": "seed_docs_not_list",
                    "index": index,
                    "file": file_path.name,
                    "docs_type": type(docs_raw).__name__,
                },
            )
            return

        try:
            documents, missing_id, skipped_bad = await asyncio.to_thread(
                self._normalize_seed_documents, docs_raw
            )
        except Exception as e:
            self.logger.error(
                f"Failed to normalize seed file '{file_path}': {e}",
                metadata={
                    "stage": "startup_manager.ingest_file",
                    "result": "error",
                    "reason": "seed_normalization_failed",
                    "index": index,
                    "file": file_path.name,
                },
            )
            return

        if missing_id:
            self.logger.warning(
                f"{missing_id} doc(s) in '{file_path.name}' missing 'id' were skipped.",
                metadata={
                    "stage": "startup_manager.ingest_file",
                    "index": index,
                    "file": file_path.name,
                    "reason": "missing_id",
                    "missing_id_count": missing_id,
                },
            )
        if skipped_bad:
            self.logger.warning(
                f"{skipped_bad} non-dict doc(s) in '{file_path.name}' were skipped.",
                metadata={
                    "stage": "startup_manager.ingest_file",
                    "index": index,
                    "file": file_path.name,
                    "reason": "non_dict_docs",
                    "non_dict_count": skipped_bad,
                },
            )
        if not documents:
            self.logger.info(
                f"No valid docs to ingest for '{file_path.name}'. Skipping.",
                metadata={
                    "stage": "startup_manager.ingest_file",
                    "index": index,
                    "file": file_path.name,
                    "result": "skip",
                    "reason": "no_valid_documents",
                },
            )
            return

        # Choose operation based on settings; insert-only indices perform create
        insert_only = index in (settings.BOOTSTRAP_INSERT_ONLY_INDICES or [])
        self.logger.info(
            f"Index '{index}' is insert_only={insert_only}.",
            metadata={
                "stage": "startup_manager.ingest_file",
                "index": index,
                "file": file_path.name,
                "insert_only": insert_only,
                "document_count": len(documents),
                "chunk_size": self._INGEST_BULK_CHUNK_SIZE,
            },
        )

        try:
            if insert_only:
                await self._bulk_create_seed_documents(index, file_path, documents)
            else:
                await self._bulk_upsert_seed_documents(index, file_path, documents)
        except BadRequestError as e:
            reason = (getattr(e, "body", {}) or {}).get("error", {}).get(
                "reason"
            ) or str(e)
            self.logger.error(
                f"BadRequest during bulk ingest into '{index}': {reason}",
                metadata={
                    "stage": "startup_manager.ingest_file",
                    "result": "error",
                    "action": "bulk_ingest",
                    "reason": "bad_request",
                    "index": index,
                    "file": file_path.name,
                },
            )
        except Exception as e:
            self.logger.error(
                f"Bulk ingest into '{index}' failed: {e}",
                metadata={
                    "stage": "startup_manager.ingest_file",
                    "result": "error",
                    "action": "bulk_ingest",
                    "reason": "exception",
                    "index": index,
                    "file": file_path.name,
                },
            )

    def _load_json_file(self, path: Path) -> Any:
        with path.open("r", encoding="utf-8") as f:
            return json.load(f)

    def _normalize_seed_documents(
        self, docs_raw: list[Any]
    ) -> tuple[list[dict[str, Any]], int, int]:
        """Normalize seed docs into DataManager bulk input off the event loop."""
        documents: list[dict[str, Any]] = []
        missing_id = 0
        skipped_bad = 0

        for doc in docs_raw:
            if not isinstance(doc, dict):
                skipped_bad += 1
                continue

            doc_id = doc.get("id")
            if doc_id is None:
                missing_id += 1
                continue

            body = {key: value for key, value in doc.items() if key != "id"}
            documents.append({"doc_id": str(doc_id), "body": body})

        return documents, missing_id, skipped_bad

    @staticmethod
    def _iter_document_chunks(documents: list[dict[str, Any]], chunk_size: int):
        """Yield fixed-size document chunks for cooperative bulk ingest."""
        if chunk_size <= 0:
            raise ValueError("chunk_size must be positive")
        for idx in range(0, len(documents), chunk_size):
            yield documents[idx : idx + chunk_size]

    async def _bulk_create_seed_documents(
        self, index: str, file_path: Path, documents: list[dict[str, Any]]
    ) -> None:
        """Create seed documents in smaller batches to avoid long event-loop stalls."""
        created = 0
        all_errors: list[dict[str, Any]] = []
        refreshed_needed = False
        chunk_count = (len(documents) + self._INGEST_BULK_CHUNK_SIZE - 1) // (
            self._INGEST_BULK_CHUNK_SIZE
        )

        try:
            for chunk_num, chunk in enumerate(
                self._iter_document_chunks(documents, self._INGEST_BULK_CHUNK_SIZE),
                start=1,
            ):
                actions = await asyncio.to_thread(
                    self.data_manager._build_bulk_actions,
                    op="create",
                    index=index,
                    items=chunk,
                )
                raw = await self.data_manager.elastic_service.bulk(
                    actions, refresh=False
                )
                refreshed_needed = True
                summarized = self.data_manager._summarize_bulk(raw)
                created += summarized.get("created", 0)
                all_errors.extend(summarized.get("errors", []) or [])

                self.logger.info(
                    f"Bulk create chunk {chunk_num}/{chunk_count} summary: {summarized}",  # noqa: E501
                    metadata={
                        "stage": "startup_manager.ingest_file",
                        "action": "bulk_create",
                        "index": index,
                        "file": file_path.name,
                        "chunk": chunk_num,
                        "chunk_count": chunk_count,
                        "chunk_document_count": len(chunk),
                        "created": summarized.get("created", 0),
                        "error_count": len(summarized.get("errors", []) or []),
                    },
                )
        except Exception:
            if refreshed_needed:
                await self._refresh_ingested_index(
                    index=index,
                    file_path=file_path,
                    action="bulk_create",
                    reason="partial_failure",
                )
            raise

        if refreshed_needed:
            await self._refresh_ingested_index(
                index=index,
                file_path=file_path,
                action="bulk_create",
                reason="success",
            )

        if all_errors:
            non_already = [
                error
                for error in all_errors
                if "already exists" not in (error.get("message") or "").lower()
            ]
            if non_already:
                self.logger.error(
                    f"Bulk create into '{index}' had failures: {non_already}",
                    metadata={
                        "stage": "startup_manager.ingest_file",
                        "action": "bulk_create",
                        "result": "error",
                        "index": index,
                        "file": file_path.name,
                        "error_count": len(non_already),
                    },
                )
            else:
                self.logger.info(
                    f"Some documents already existed in '{index}' and were skipped.",
                    metadata={
                        "stage": "startup_manager.ingest_file",
                        "action": "bulk_create",
                        "result": "partial_success",
                        "index": index,
                        "file": file_path.name,
                        "already_exists_count": len(all_errors),
                    },
                )

        self.logger.info(
            f"Successfully created {created} documents into '{index}' from file {file_path.name}.",  # noqa: E501
            metadata={
                "stage": "startup_manager.ingest_file",
                "action": "bulk_create",
                "result": "success",
                "index": index,
                "file": file_path.name,
                "created": created,
                "chunk_count": chunk_count,
            },
        )

    async def _bulk_upsert_seed_documents(
        self, index: str, file_path: Path, documents: list[dict[str, Any]]
    ) -> None:
        """Upsert seed documents in smaller batches to avoid long event-loop stalls."""
        upserted = 0
        refreshed_needed = False
        chunk_count = (len(documents) + self._INGEST_BULK_CHUNK_SIZE - 1) // (
            self._INGEST_BULK_CHUNK_SIZE
        )

        try:
            for chunk_num, chunk in enumerate(
                self._iter_document_chunks(documents, self._INGEST_BULK_CHUNK_SIZE),
                start=1,
            ):
                await self.data_manager.bulk_update_documents(
                    index, chunk, upsert=True, refresh=False
                )
                refreshed_needed = True
                upserted += len(chunk)
                self.logger.info(
                    f"Successfully upserted chunk {chunk_num}/{chunk_count} into '{index}' from file {file_path.name}.",  # noqa: E501
                    metadata={
                        "stage": "startup_manager.ingest_file",
                        "action": "bulk_upsert",
                        "result": "success",
                        "index": index,
                        "file": file_path.name,
                        "chunk": chunk_num,
                        "chunk_count": chunk_count,
                        "chunk_document_count": len(chunk),
                        "upserted": upserted,
                    },
                )
        except Exception:
            if refreshed_needed:
                await self._refresh_ingested_index(
                    index=index,
                    file_path=file_path,
                    action="bulk_upsert",
                    reason="partial_failure",
                )
            raise

        if refreshed_needed:
            await self._refresh_ingested_index(
                index=index,
                file_path=file_path,
                action="bulk_upsert",
                reason="success",
            )

        self.logger.info(
            f"Successfully upserted {upserted} documents into '{index}' from file {file_path.name}.",  # noqa: E501
            metadata={
                "stage": "startup_manager.ingest_file",
                "action": "bulk_upsert",
                "result": "success",
                "index": index,
                "file": file_path.name,
                "upserted": upserted,
                "chunk_count": chunk_count,
            },
        )

    async def _refresh_ingested_index(
        self, *, index: str, file_path: Path, action: str, reason: str
    ) -> None:
        """Best-effort refresh after chunked ingest so prior successful writes surface."""  # noqa: E501
        try:
            await self.data_manager.elastic_service.client.indices.refresh(index=index)
        except Exception as e:
            self.logger.error(
                "Failed to refresh index '%s' after %s (%s) for file %s: %s",
                index,
                action,
                reason,
                file_path.name,
                e,
                metadata={
                    "stage": "startup_manager.ingest_file",
                    "action": action,
                    "result": "error",
                    "reason": "refresh_failed",
                    "refresh_reason": reason,
                    "index": index,
                    "file": file_path.name,
                },
            )

    async def _apply_defaults_to_all_indices(self) -> None:
        """Iterate mapping files and apply meta.default via update_by_query."""
        if not self.mappings_dir.exists():
            self.logger.info(
                "No mappings directory; skip defaults hydration.",
                metadata={
                    "stage": "startup_manager.apply_defaults",
                    "result": "skip",
                    "reason": "mappings_dir_missing",
                    "mappings_dir": str(self.mappings_dir),
                },
            )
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
            self.logger.info(
                "No mapping files found; skip defaults hydration.",
                metadata={
                    "stage": "startup_manager.apply_defaults",
                    "result": "skip",
                    "reason": "no_mapping_files",
                },
            )
            return

        for mapping_path in mapping_files:
            index_alias = mapping_path.stem
            try:
                self.logger.info(
                    f"Hydrating defaults for '{index_alias}'...",
                    metadata={
                        "stage": "startup_manager.apply_defaults",
                        "action": "hydrate_defaults",
                        "index": index_alias,
                    },
                )
                summary = await self.data_manager.apply_schema_defaults(index_alias)
                self.logger.info(
                    f"Defaults hydration for '{index_alias}': "
                    f"updated={summary.get('updated', 0)}, "
                    f"total={summary.get('total', 0)}, "
                    f"attempts={summary.get('attempt_count', 1)}, "
                    f"conflicts={summary.get('version_conflicts', 0)}, "
                    f"timed_out={summary.get('timed_out', False)}",
                    metadata={
                        "stage": "startup_manager.apply_defaults",
                        "action": "hydrate_defaults",
                        "result": "success",
                        "index": index_alias,
                        "updated": summary.get("updated", 0),
                        "total": summary.get("total", 0),
                        "attempt_count": summary.get("attempt_count", 1),
                        "version_conflicts": summary.get("version_conflicts", 0),
                        "timed_out": summary.get("timed_out", False),
                    },
                )
            except Exception as e:
                # Log and continue; lack of defaults or mapping issues shouldn't fail
                self.logger.error(
                    f"Failed applying defaults for '{index_alias}': {e}",
                    exc_info=True,
                    metadata={
                        "stage": "startup_manager.apply_defaults",
                        "action": "hydrate_defaults",
                        "result": "error",
                        "index": index_alias,
                    },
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
