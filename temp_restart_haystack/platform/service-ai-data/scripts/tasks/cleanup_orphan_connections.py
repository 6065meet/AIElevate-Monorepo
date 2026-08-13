"""Task to clean up orphaned connections not referenced by any organization."""

from collections.abc import AsyncIterator

from library_ai_logging.logging_config import setup_logging

from app.managers.data_manager import DataManager
from app.managers.elastic_connection_manager import ecm
from app.services.elastic_service import ElasticService
from scripts.tasks import task

logger = setup_logging("service-ai-data")


# -----------------------------
# Configuration (dev-maintained)
# -----------------------------
# Index names
ORGS_INDEX = "organizations"
CONNECTIONS_INDEX = "connections"
#here
# Organization field paths that hold connection IDs (keyword/aggregatable).
# - connection_id: legacy SQL connection field
# - connection_ids: multi-connection field (SQL + SMB)
ORG_CONNECTION_ID_PATHS = ["connection_id", "connection_ids"]

# Sentinel/fake value used in org docs when no real connection is set.
# We exclude this value at query-time so it never counts as a reference.
FAKE_ORG_CONNECTION_ID_VALUE = "connection_id"

# Pagination / batch sizes
COMPOSITE_PAGE_SIZE = 1000  # unique id paging via composite agg
SCAN_BATCH_SIZE = 2000  # scan connections via search_after
DELETE_BATCH_SIZE = 2000  # bulk delete chunk size


async def _collect_referenced_connection_ids(
    dm: DataManager, orgs_index: str, id_fields: list[str], page_size: int
) -> set[str]:
    """Collect connection IDs referenced across multiple organization fields.

    Handles both single string values and arrays of strings.
    """
    referenced = set()
    cursor = None

    while True:
        previous_cursor = cursor
        body = {
            "size": page_size,
            "sort": ["_doc"],
            "_source": id_fields,
            "query": {"match_all": {}},
        }
        if cursor is not None:
            body["search_after"] = [cursor]

        res = await dm.raw_search(orgs_index, body)
        hits = ((res or {}).get("hits") or {}).get("hits", [])
        if not hits:
            break

        for h in hits:
            source = h.get("_source") or {}
            for field in id_fields:
                val = source.get(field)
                if not val:
                    continue

                if isinstance(val, list):
                    for v in val:
                        if v and v != FAKE_ORG_CONNECTION_ID_VALUE:
                            referenced.add(v)
                elif val != FAKE_ORG_CONNECTION_ID_VALUE:
                    referenced.add(val)

        cursor = hits[-1].get("sort", [None])[0]
        if cursor is None:
            break
        if cursor == previous_cursor:
            logger.warning(
                "orphan_cleanup.cursor_stalled",
                extra={"index": orgs_index, "cursor": cursor},
            )
            break

    logger.info(
        "orphan_cleanup.refs_total",
        extra={"unique_connection_ids": len(referenced)},
    )
    return referenced


async def _iter_connection_data(
    dm: DataManager, connections_index: str, batch_size: int
) -> AsyncIterator[list[dict]]:
    """Iterate connection documents including their ID and type metadata."""
    cursor = None
    while True:
        body = {
            "size": batch_size,
            "sort": ["_doc"],
            "query": {"match_all": {}},
            "_source": ["type"],
            "track_total_hits": False,
        }
        if cursor is not None:
            body["search_after"] = [cursor]

        res = await dm.raw_search(connections_index, body)
        hits = ((res or {}).get("hits") or {}).get("hits", []) or []
        if not hits:
            return

        batch = [
            {"id": h.get("_id"), "type": h.get("_source", {}).get("type", "unknown")}
            for h in hits
            if h.get("_id")
        ]
        if batch:
            yield batch

        cursor = hits[-1].get("sort", [None])[0]
        if cursor is None:
            return


async def _delete_orphans(
    dm: DataManager,
    connections_index: str,
    referenced_ids: set[str],
    scan_batch_size: int,
    delete_batch_size: int,
) -> dict:
    """Scan the connections index, detect orphan IDs and delete."""
    seen = 0
    orphans = 0
    deleted = 0
    errors: list[dict] = []

    async for batch in _iter_connection_data(dm, connections_index, scan_batch_size):
        seen += len(batch)
        to_delete = []
        for conn in batch:
            conn_id = conn["id"]
            if conn_id not in referenced_ids:
                orphans += 1
                logger.info(
                    "orphan_cleanup.detect",
                    extra={"connection_id": conn_id, "type": conn.get("type")},
                )
                to_delete.append(conn_id)

        for i in range(0, len(to_delete), delete_batch_size):
            chunk = to_delete[i : i + delete_batch_size]
            if not chunk:
                continue
            try:
                res = await dm.bulk_delete_documents(connections_index, chunk)
                deleted += int(res.get("deleted", 0))
                if res.get("failed"):
                    errors.extend(res.get("errors") or [])
                    logger.warning(
                        "orphan_cleanup.bulk_delete_partial_fail",
                        extra={"chunk_size": len(chunk), "failed": res.get("failed")},
                    )
            except Exception as e:
                logger.error(
                    "orphan_cleanup.bulk_delete_exception",
                    extra={"err": str(e), "chunk_size": len(chunk)},
                )
                # continue with remaining chunks

    return {
        "seen": seen,
        "orphans_detected": orphans,
        "deleted": deleted,
        "delete_errors": errors,
    }


async def _run() -> dict:
    """Core flow.

    1) Collect referenced connection IDs from organizations
    2) Scan connections and delete those not referenced
    """
    # Use the singleton connection manager just like the FastAPI DI layer does.
    # Fail fast with a clear error if ES hasn’t been configured.
    if not ecm.is_ready():
        logger.error("orphan_cleanup.es_not_ready")
        raise RuntimeError("Elasticsearch not configured")
    es = ElasticService(ecm.client)
    dm = DataManager(es)

    logger.info(
        "orphan_cleanup.config",
        extra={
            "orgs_index": ORGS_INDEX,
            "connections_index": CONNECTIONS_INDEX,
            "paths": ORG_CONNECTION_ID_PATHS,
            "composite_page_size": COMPOSITE_PAGE_SIZE,
            "scan_batch_size": SCAN_BATCH_SIZE,
            "delete_batch_size": DELETE_BATCH_SIZE,
            "excluded_fake_value": FAKE_ORG_CONNECTION_ID_VALUE,
        },
    )

    referenced = await _collect_referenced_connection_ids(
        dm, ORGS_INDEX, ORG_CONNECTION_ID_PATHS, COMPOSITE_PAGE_SIZE
    )
    summary = await _delete_orphans(
        dm, CONNECTIONS_INDEX, referenced, SCAN_BATCH_SIZE, DELETE_BATCH_SIZE
    )

    logger.info("orphan_cleanup.summary", extra=summary)
    return summary


@task(
    name="cleanup_orphan_connections",
    description=(
        "Deletes documents in the 'connections' index that are not "
        "referenced by any document in the 'organizations' index."
    ),
    default_timeout_s=60 * 30,
)
async def cleanup_orphan_connections() -> None:
    """Task entrypoint (sync wrapper) so it plugs into scripts.task_runner."""
    result = await _run()
    logger.info("task.cleanup_orphan_connections.done", extra=result)
