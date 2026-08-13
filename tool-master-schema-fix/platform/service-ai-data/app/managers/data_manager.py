"""Data manager for managing Elasticsearch indices and documents."""

import asyncio
import traceback
from collections.abc import Iterable
from typing import Any, Literal

from elasticsearch import BadRequestError, NotFoundError
from fastapi import HTTPException
from library_ai_logging.logging_config import setup_logging

from app.models.document import DocumentCreateResponse
from app.models.query import FieldSearchRequest
from app.services.elastic_service import ElasticService

# Setup logging
logger = setup_logging()


class DataManager:
    """Manager for handling data operations with Elasticsearch."""

    @staticmethod
    def translate_es_error(
        exc: Exception,
        *,
        not_found_detail: str | None = None,
        bad_request_detail: str | None = None,
        default_500_detail: str | None = None,
    ) -> HTTPException:
        """Normalize exception coming from Elastic layers into HTTPException.

        - Pass through HTTPException (e.g., 503 from ElasticService).
        - Map NotFoundError -> 404 (custom detail allowed).
        - Map BadRequestError -> 400 (extract ES 'reason' when possible).
        - Else -> 500 (custom detail allowed).
        """
        if isinstance(exc, HTTPException):
            return exc

        if isinstance(exc, NotFoundError):
            detail = not_found_detail or "Not found"
            return HTTPException(status_code=404, detail=detail)

        if isinstance(exc, BadRequestError):
            # Try to extract ES reason for clarity
            reason = (getattr(exc, "body", {}) or {}).get("error", {}).get("reason")
            detail = bad_request_detail or reason or str(exc)
            return HTTPException(status_code=400, detail=detail)

        return HTTPException(status_code=500, detail=default_500_detail or str(exc))

    def __init__(self, elastic_service: ElasticService):
        """Initialize the DataManager with the ElasticService."""
        self.elastic_service = elastic_service
        logger.debug("Initialized DataManager with ElasticService")

    async def raw_search(self, index: str, query: dict):
        """Forward a raw query to Elasticsearch for the specified index."""
        try:
            return await self.elastic_service.raw_search(index, query)
        except Exception as e:
            raise self.translate_es_error(
                e,
                not_found_detail=f"Index '{index}' not found",
                bad_request_detail=None,  # we'll use ES 'reason' if available
                default_500_detail="Search failed",
            ) from e

    async def get_all_indices(self):
        """Retrieve all indices from the Elasticsearch cluster.

        Returns:
            dict: A dictionary of all indices and their configurations

        """
        try:
            return await self.elastic_service.get_all_indices()
        except Exception as e:
            raise self.translate_es_error(
                e, default_500_detail="Failed to fetch indices"
            ) from e

    async def get_all_docs(self, index: str, size: int = 10):
        """Retrieve all documents from a specific index.

        Args:
            index: The name of the index to query
            size: The maximum number of documents to retrieve

        Returns:
            list: A list of documents with their metadata

        """
        try:
            docs = await self.elastic_service.get_all_docs(index, size)
            logger.debug(f"Found {len(docs)} documents in {index}")
            return docs
        except Exception as e:
            raise self.translate_es_error(
                e,
                not_found_detail=f"Index '{index}' not found",
                default_500_detail="Failed to fetch documents",
            ) from e

    async def get_doc_properties(self, index: str, doc_id: str):
        """Retrieve properties of a specific document.

        Args:
            index: The name of the index containing the document
            doc_id: The ID of the document to retrieve

        Returns:
            dict: The document's source properties

        """
        try:
            properties = await self.elastic_service.get_doc_properties(index, doc_id)
            logger.debug(f"Properties for {doc_id}: {properties.keys()}")
            return properties
        except Exception as e:
            raise self.translate_es_error(
                e,
                not_found_detail=f"Document '{doc_id}' not found",
                default_500_detail="Failed to fetch document",
            ) from e

    async def create_document(
        self, index: str, document: dict, refresh: bool = True, retry_count: int = 0
    ) -> DocumentCreateResponse:
        """Create a document in the specified index, with retry on index not found."""
        MAX_RETRIES = 3
        if not document:
            raise HTTPException(status_code=400, detail="Document body is required")

        try:
            es_response = await self.elastic_service.create_document(
                index, document, refresh
            )
            return DocumentCreateResponse(
                doc_id=es_response["_id"],
                index=es_response["_index"],
                version=es_response["_version"],
                result=es_response["result"],
            )

        except NotFoundError as e:
            # Keep the purposeful recovery behavior; translate only on final failure
            if retry_count >= MAX_RETRIES:
                raise HTTPException(
                    status_code=500,
                    detail=f"Failed to create document after {MAX_RETRIES} attempts",
                ) from e
            try:
                await self.elastic_service.create_index(index)
                return await self.create_document(
                    index, document, refresh, retry_count + 1
                )
            except Exception as index_error:
                # If index creation failed, translate that error
                raise self.translate_es_error(
                    index_error,
                    default_500_detail=f"Failed to create index '{index}'",
                ) from index_error

        except Exception as e:
            # BadRequestError (400), HTTPException(503), Transport (already 503), etc.
            # bad_request_detail=None lets translate_es_error surface the ES
            # 'reason' (e.g. a strict-mapping violation) instead of a generic
            # message, matching raw_search's behavior below.
            raise self.translate_es_error(
                e,
                bad_request_detail=None,
                default_500_detail="Create document failed",
            ) from e

    async def update_document(
        self, index: str, doc_id: str, update_data: dict, refresh: bool = True
    ):
        """Update a document in the specified index."""
        if not update_data:
            raise HTTPException(status_code=400, detail="Update data is required")
        try:
            await self.elastic_service.update_document(
                index, doc_id, update_data, refresh
            )
        except Exception as e:
            raise self.translate_es_error(
                e,
                not_found_detail=f"Document '{doc_id}' not found",
                bad_request_detail="Invalid update payload",
                default_500_detail="Update failed",
            ) from e

    async def bulk_update_documents(
        self,
        index: str,
        documents: list[dict],
        upsert: bool = True,
        refresh: bool = True,
    ):
        """Bulk update documents in the specified index.

        The `upsert` flag controls whether missing documents should be created
        (True) or not (False).
        """
        if not documents:
            raise HTTPException(status_code=400, detail="Documents list is empty")
        actions = self._build_bulk_actions(
            op="update", index=index, items=documents, upsert=upsert
        )
        try:
            raw = await self.elastic_service.bulk(actions, refresh=refresh)
            return self._summarize_bulk(raw)
        except Exception as e:
            raise self.translate_es_error(
                e,
                not_found_detail=f"Index '{index}' not found",
                bad_request_detail=None,
                default_500_detail="Bulk update failed",
            ) from e

    async def bulk_create_documents(
        self,
        index: str,
        documents: list[dict],
        refresh: bool = True,
    ):
        """Bulk create documents in the specified index."""
        if not documents:
            raise HTTPException(status_code=400, detail="Documents list is empty")
        actions = self._build_bulk_actions(op="create", index=index, items=documents)
        try:
            raw = await self.elastic_service.bulk(actions, refresh=refresh)
            return self._summarize_bulk(raw)
        except Exception as e:
            raise self.translate_es_error(
                e,
                not_found_detail=f"Index '{index}' not found",
                default_500_detail="Bulk create failed",
            ) from e

    async def delete_document(self, index: str, doc_id: str, refresh: bool = True):
        """Delete a document from an index.

        Args:
            index: The index containing the document
            doc_id: The ID of the document to delete
            refresh: Whether to refresh the index after deletion

        """
        try:
            await self.elastic_service.delete_document(index, doc_id, refresh)
        except Exception as e:
            raise self.translate_es_error(
                e,
                not_found_detail=f"Document '{doc_id}' not found",
                default_500_detail="Delete failed",
            ) from e

    async def bulk_delete_documents(self, index: str, ids: list[str]):
        """Bulk delete documents by their IDs from the specified index."""
        if not ids:
            raise HTTPException(status_code=400, detail="Document Ids list is empty")
        actions = self._build_bulk_actions(op="delete", index=index, items=ids)
        try:
            raw = await self.elastic_service.bulk(actions)
            return self._summarize_bulk(raw)
        except Exception as e:
            raise self.translate_es_error(
                e,
                not_found_detail=f"Index '{index}' not found",
                default_500_detail="Bulk delete failed",
            ) from e

    async def search_field(self, index: str, req: FieldSearchRequest) -> dict:
        """Build a single-field query and delegate to raw_search."""
        try:
            nested_path = await self._infer_nested_path(index, req.path)
            leaf = self._build_leaf_query(req)
            query = self._wrap_nested_if_needed(leaf, nested_path)

            body = {
                "query": query,
                "size": req.size,
                "from": req.from_,
            }

            return await self.raw_search(index, body)

        except (BadRequestError, NotFoundError):
            # upstream already logged/raised in raw_search; re-raise
            raise
        except Exception as e:
            logger.error(f"Unexpected error in search_field: {str(e)}")
            raise

    def _build_leaf_query(self, req: FieldSearchRequest) -> dict:
        """Build the leaf query for the requested operator."""
        op = req.operator

        if op == "term":
            return {
                "term": {
                    req.path: {
                        "value": req.value,
                        "case_insensitive": req.case_insensitive,
                    }
                }
            }

        if op == "terms":
            if not isinstance(req.value, list):
                raise ValueError("value must be a list for operator='terms'")
            return {"terms": {req.path: req.value}}

        if op == "match":
            if not isinstance(req.value, str):
                raise ValueError("value must be a string for operator='match'")
            match_obj = {"query": req.value}
            if req.fuzziness is not None:
                match_obj["fuzziness"] = req.fuzziness
                match_obj["fuzzy_transpositions"] = True
            return {"match": {req.path: match_obj}}

        raise ValueError(f"Unsupported operator: {op}")

    def _wrap_nested_if_needed(self, leaf_query: dict, nested_path: str | None) -> dict:
        """Wrap the leaf in a nested query if a nested parent exists."""
        if not nested_path:
            return leaf_query
        return {"nested": {"path": nested_path, "query": leaf_query}}

    async def _infer_nested_path(self, index: str, field_path: str) -> str | None:
        """Inspect the index mapping to determine whether `field_path` resides under a nested parent."""  # noqa
        mapping = await self.get_index_mapping(index)

        # Walk the mapping tree by segments to find the nearest nested ancestor.
        # mapping structure: { index_name: { "mappings": { "properties": {...} } } } or just { "mappings": {...} } # noqa
        m = mapping.get("mappings", mapping)
        node = m.get("properties", {})
        segments = field_path.split(".")

        nested_ancestor: str | None = None
        path_so_far: list[str] = []

        i = 0
        while i < len(segments):
            seg = segments[i]
            path_so_far.append(seg)

            # Prefer 'properties' branch
            if isinstance(node, dict) and seg in node:
                seg_node = node[seg]
                seg_type = seg_node.get("type")

                # If this node is nested, mark as current nested ancestor
                if seg_type == "nested":
                    nested_ancestor = ".".join(path_so_far)

                # Descend into next level
                if "properties" in seg_node:
                    node = seg_node["properties"]
                else:
                    # Maybe the next segment refers to a multi-field (e.g., "keyword")
                    # under 'fields'
                    node = seg_node.get("properties", seg_node)
                i += 1
                continue

            # If not in 'properties', check 'fields' (multi-fields)
            if isinstance(node, dict) and "fields" in node and seg in node["fields"]:
                # multi-field node (e.g., keyword). Multi-fields cannot be nested containers. # noqa
                # We don't update nested_ancestor here; just consume and stop descending further. # noqa
                i += 1
                # move to that 'fields' node to continue in case of further segments (rare) # noqa
                node = node["fields"][seg]
                # usually no further 'properties' after a multi-field
                continue

            # If we can't find the segment, stop—return best-known nested ancestor.
            break

        return nested_ancestor

    async def get_index_mapping(self, index: str) -> dict:
        """Fetch the mapping for a specific index."""
        try:
            return await self.elastic_service.get_mapping(index)
        except Exception as e:
            raise self.translate_es_error(
                e,
                not_found_detail=f"Index '{index}' not found",
                default_500_detail="Failed to fetch mapping",
            ) from e

    async def delete_by_query(
        self,
        index: str,
        query: dict,
        refresh: bool = True,
        max_retries: int = 3,
        backoff_seconds: float = 0.5,
    ) -> dict:
        """Delete documents that match the query using ES delete_by_query, with retries.

        Args:
            index: Index name
            query: ES query DSL
            refresh: Whether to refresh the index after deletion
            max_retries: Max attempts (including the first call)
            backoff_seconds: Base backoff, grows exponentially per attempt

        Returns:
            dict: Aggregated summary; primary metric is 'deleted'

        """
        return await self._run_by_query(
            operation="delete",
            index=index,
            query=query,
            refresh=refresh,
            max_retries=max_retries,
            backoff_seconds=backoff_seconds,
        )

    async def update_by_query(
        self,
        index: str,
        query: dict,
        refresh: bool = True,
        max_retries: int = 3,
        backoff_seconds: float = 0.5,
    ) -> dict:
        """Update documents that match the query using ES update_by_query, with retries.

        Args:
            index: Index name
            query: ES query DSL
            refresh: Whether to refresh the index after updates
            max_retries: Max attempts (including the first call)
            backoff_seconds: Base backoff, grows exponentially per attempt

        Returns:
            dict: Aggregated summary; primary metric is 'updated'

        """  # noqa

        return await self._run_by_query(
            operation="update",
            index=index,
            query=query,
            refresh=refresh,
            max_retries=max_retries,
            backoff_seconds=backoff_seconds,
        )

    async def _run_by_query(
        self,
        *,
        operation: Literal["delete", "update"],
        index: str,
        query: dict,
        refresh: bool = True,
        max_retries: int = 3,
        backoff_seconds: float = 0.5,
    ) -> dict:
        """Execute ES _by_query operations with retries and a unified summary.

        Args:
            operation: "delete" or "update"
            index: index name
            query: ES query DSL
            refresh: whether to refresh after the operation
            max_retries: total attempts including the first one
            backoff_seconds: base exponential backoff between attempts

        """
        if not query:
            msg = f"Query body is required for {operation}-by-query"
            logger.error(msg)
            raise HTTPException(status_code=400, detail=msg)

        attempts: list[dict] = []
        primary_key = "deleted" if operation == "delete" else "updated"

        agg_primary = 0
        total_batches = 0
        total_noops = 0
        total_version_conflicts = 0
        any_timed_out = False
        all_failures: list[dict] = []
        first_total = 0

        for attempt in range(1, max_retries + 1):
            try:
                # Call the appropriate elastic_service method dynamically
                svc_fn = getattr(self.elastic_service, f"{operation}_by_query")
                result = await svc_fn(
                    index=index,
                    query=query,
                    refresh=refresh,
                )
            except NotFoundError as e:
                logger.warning(f"Index not found: {index}")
                raise HTTPException(status_code=404, detail="Index not found") from e
            except BadRequestError as e:
                logger.error(f"Bad request during {operation}-by-query: {str(e)}")
                reason = (
                    e.body.get("error", {}).get("reason", str(e))
                    if hasattr(e, "body")
                    else str(e)
                )
                raise HTTPException(status_code=400, detail=reason) from e
            except Exception as e:
                logger.error(
                    f"{operation.title()}-by-query failed on attempt {attempt}: {str(e)}"  # noqa
                )
                if attempt == max_retries:
                    raise HTTPException(status_code=500, detail=str(e)) from e
                await asyncio.sleep(backoff_seconds * (2 ** (attempt - 1)))
                continue

            if attempt == 1:
                first_total = result.get("total", 0)

            attempt_summary = {
                "success": result.get("success", False),
                # both operations return these keys; we normalize and keep both
                "updated": result.get("updated", 0),
                "deleted": result.get("deleted", 0),
                "total": result.get("total", 0),
                "batches": result.get("batches", 0),
                "noops": result.get("noops", 0),
                "version_conflicts": result.get("version_conflicts", 0),
                "timed_out": result.get("timed_out", False),
                "failures": result.get("failures", []) or [],
            }
            attempts.append(attempt_summary)

            agg_primary += attempt_summary[primary_key]
            total_batches += attempt_summary["batches"]
            total_noops += attempt_summary["noops"]
            total_version_conflicts += attempt_summary["version_conflicts"]
            any_timed_out = any_timed_out or attempt_summary["timed_out"]
            all_failures.extend(attempt_summary["failures"])

            logger.info(
                f"{operation.title()}-by-query on {index} attempt {attempt}: "
                f"{primary_key}={attempt_summary[primary_key]}, "
                f"total={attempt_summary['total']}, "
                f"conflicts={attempt_summary['version_conflicts']}, "
                f"batches={attempt_summary['batches']}, "
                f"timed_out={attempt_summary['timed_out']}"
            )

            # Early stop on clean run
            if (
                attempt_summary["version_conflicts"] == 0
                and not attempt_summary["timed_out"]
            ):
                break

            if attempt < max_retries:
                await asyncio.sleep(backoff_seconds * (2 ** (attempt - 1)))

        final = {
            "success": (len(all_failures) == 0) and not any_timed_out,
            primary_key: agg_primary,  # "deleted" or "updated"
            "total": first_total,  # original matched set size (first attempt)
            "batches": total_batches,
            "noops": total_noops,
            "version_conflicts": total_version_conflicts,
            "timed_out": any_timed_out,
            "failures": all_failures,
            "attempt_count": len(attempts),
            "attempts": attempts,
        }

        logger.info(
            f"{operation.title()}-by-query on {index} finished in "
            f"{final['attempt_count']} attempt(s); "
            f"{primary_key}={final[primary_key]}, "
            f"conflicts={final['version_conflicts']}, "
            f"timed_out={final['timed_out']}"
        )
        return final

    def _build_bulk_actions(
        self,
        *,
        op: Literal["create", "update", "delete"],
        index: str,
        items: Iterable[Any],
        upsert: bool = True,
    ) -> list[dict]:
        """Build ES bulk action lines for 'create', 'update' or 'delete'.

        For op="create", items must be: [{ "body": dict }, ...]
        For op="update", items must be: [{ "doc_id": str, "body": dict }, ...]
        For op="delete", items must be a sequence of document IDs (str).
        """
        actions: list[dict] = []

        if op == "create":
            for item in items:
                # Accept either raw body dicts or {"doc_id": ..., "body": ...}
                if isinstance(item, dict):
                    body = item.get("body")
                    doc_id = item.get("doc_id") or item.get("id")
                else:
                    body = item
                    doc_id = None

                create_action: dict = {"_index": index}
                if doc_id is not None:
                    # Ensure string ids
                    create_action["_id"] = str(doc_id)

                actions.append({"create": create_action})
                actions.append(body)

        elif op == "update":
            for item in items:
                doc_id = item["doc_id"]
                body = item["body"]
                actions.append({"update": {"_id": doc_id, "_index": index}})
                src = {"doc": body}
                if upsert:
                    src["doc_as_upsert"] = True
                actions.append(src)

        elif op == "delete":
            for doc_id in items:
                actions.append({"delete": {"_id": doc_id, "_index": index}})

        else:
            raise ValueError(f"Unsupported bulk op: {op}")

        return actions

    def _summarize_bulk(self, response: dict) -> dict:
        """Summarize ES bulk response with a unified shape for all ops."""
        items = response.get("items", [])
        errors: list[dict] = []
        counts = {"created": 0, "updated": 0, "deleted": 0}

        for item in items:
            sub = next(iter(item.values()), {}) if isinstance(item, dict) else {}

            err = (sub or {}).get("error")
            if err:
                # Handle both "_id" and "id" keys for compatibility
                doc_id = sub.get("_id") or sub.get("id")
                error_type = (
                    (err or {}).get("type") if isinstance(err, dict) else str(err)
                )
                error_msg = (err or {}).get("reason") if isinstance(err, dict) else None
                errors.append(
                    {
                        "_id": doc_id,
                        "error": error_type,
                        "message": error_msg,
                    }
                )
                continue

            result = (sub or {}).get("result")
            if result in counts:  # count only created/updated/deleted
                counts[result] += 1

        success = counts["created"] + counts["updated"] + counts["deleted"]

        return {
            "success": success,
            "created": counts["created"],
            "updated": counts["updated"],
            "deleted": counts["deleted"],
            "failed": len(errors),
            "errors": errors,
        }

    async def delete_all_documents(self, index: str) -> dict:
        """Delete all documents from a given index using match_all query."""
        try:
            logger.warning(
                "Deleting ALL documents from index",
                extra={
                    "service": "service-ai-data",
                    "level": "WARN",
                    "message": f"Deleting ALL documents from index '{index}'",
                    "metadata": {"index": index, "query_type": "match_all"},
                },
            )

            body = {"query": {"match_all": {}}}

            result = await self.delete_by_query(
                index=index,
                query=body,
                refresh=True,
            )

            logger.info(
                "Finished deleting documents from index",
                extra={
                    "service": "service-ai-data",
                    "level": "INFO",
                    "message": f"""Deleted 
                        {result["deleted"]} documents from index '{index}'""",
                    "metadata": {
                        "index": index,
                        "deleted": result["deleted"],
                        "total": result["total"],
                        "attempts": result.get("attempt_count", 1),
                    },
                },
            )

            return result

        except Exception as e:
            logger.error(
                "Failed to delete documents from index",
                extra={
                    "service": "service-ai-data",
                    "level": "ERROR",
                    "message": str(e),
                    "metadata": {"index": index, "traceback": traceback.format_exc()},
                },
            )
            raise

    async def reset_claim_processing_status(
        self, batch_size: int = 1000, max_retries: int = 3
    ) -> dict:
        """Reset status of all documents in claim_processing index to 'not_started'.

        Only resets documents that were previously completed or errored to avoid
        interrupting in-progress claims.

        Args:
            batch_size: Number of documents to process in each batch
            max_retries: Maximum number of retry attempts

        Returns:
            dict: Summary of the operation including counts and timing

        """
        logger.info(
            "Starting reset_claim_processing_status - preparing to reset "
            "completed/errored claims"
        )

        index = "claim_processing"
        start_time = asyncio.get_event_loop().time()

        try:
            update_query = {
                "script": {
                    "source": (
                        "ctx._source.status = 'not_started'; "
                        "if (ctx._source.processing_result != null) { "
                        "ctx._source.processing_result.final_status = 'not_started'; "
                        "}"
                    ),
                    "lang": "painless",
                },
                "query": {
                    "bool": {
                        "should": [
                            {"term": {"status": "completed"}},
                            {"term": {"status": "failed"}},
                        ]
                    }
                },
            }

            logger.debug(
                f"Update query for reset_claim_processing_status: {update_query}"
            )

            result = await self.update_by_query(
                index=index,
                query=update_query,
                refresh=True,
                max_retries=max_retries,
                backoff_seconds=1.0,
            )

            end_time = asyncio.get_event_loop().time()
            duration = end_time - start_time

            result["duration_seconds"] = duration

            logger.info(
                f"reset_claim_processing_status completed successfully: "
                f"updated={result.get('updated', 0)} documents, "
                f"total_matched={result.get('total', 0)} documents, "
                f"duration={duration:.2f}s, "
                f"attempts={result.get('attempt_count', 1)}, "
                f"version_conflicts={result.get('version_conflicts', 0)}, "
                f"failures={len(result.get('failures', []))}"
            )

            if result.get("attempt_count", 1) > 1:
                for i, attempt in enumerate(result.get("attempts", [])):
                    logger.info(
                        f"Attempt {i + 1}: updated={attempt.get('updated', 0)}, "
                        f"conflicts={attempt.get('version_conflicts', 0)}"
                    )

            return result

        except Exception as e:
            logger.error(f"reset_claim_processing_status failed with error: {str(e)}")
            raise HTTPException(
                status_code=500,
                detail=f"Failed to reset claim_processing status: {str(e)}",
            ) from e

    async def apply_schema_defaults(self, index: str) -> dict:
        """Apply mapping-declared defaults to docs missing those fields.

        Optimized:
          - Filters to docs where ANY defaulted field is missing (or null)
          - Uses sliced update_by_query for parallelism
        """
        mapping = await self.get_index_mapping(index)
        m = mapping.get("mappings", mapping) or {}
        props = m.get("properties", {}) or {}

        defaults: dict[str, Any] = self._extract_defaults_from_mapping(mapping)
        self._collect_defaults(props, [], defaults)

        if not defaults:
            logger.info(f"No defaults found in mapping for '{index}'.")
            return {"updated": 0, "total": 0, "attempt_count": 0, "attempts": []}

        paths, values = zip(*defaults.items(), strict=False)

        # Only select docs missing ANY of those fields # noqa
        missing_any_query = self._build_missing_any_query(list(paths))

        script_src = r"""
boolean setIfMissing(Map root, String path, def v) {
  // Painless-safe split (no regex)
  String[] parts = path.splitOnToken('.');

  Map cur = root;
  for (int i = 0; i < parts.length - 1; i++) {
    String p = parts[i];
    def next = cur.get(p);
    if (next == null) {
      next = new HashMap();
      cur.put(p, next);
    }
    if (!(next instanceof Map)) { return false; } // don't clobber non-object
    cur = (Map) next;
  }

  String leaf = parts[parts.length - 1];
  if (cur.get(leaf) == null) { cur.put(leaf, v); return true; }
  return false;
}

boolean changed = false;
// params.paths / params.values are Lists in Painless
for (int i = 0; i < params.paths.size(); i++) {
  changed = setIfMissing(ctx._source,
                         (String) params.paths.get(i),
                         params.values.get(i)) || changed;
}
if (!changed) { ctx.op = 'noop'; }
"""
        body = {
            "script": {
                "source": script_src,
                "lang": "painless",
                "params": {"paths": list(paths), "values": list(values)},
            },
            "query": missing_any_query,
        }

        # Parallelize the scan with slices, keep unlimited RPS, reasonable batch/timeout
        return await self.elastic_service.update_by_query(
            index=index,
            query=body,
            refresh=True,
            slices="auto",
            requests_per_second=-1,
            timeout="10m",
            batch_size=1000,
        )

    def _build_missing_any_query(self, dotted_paths: list[str]) -> dict:
        """Query that matches docs where ANY given field is missing (or null)."""
        should = [
            {"bool": {"must_not": {"exists": {"field": p}}}} for p in dotted_paths
        ]
        return {"bool": {"should": should, "minimum_should_match": 1}}

    def _collect_defaults(
        self, node: dict, path: list[str], out: dict[str, Any]
    ) -> None:
        """Recursively collect dotted-path -> default from field 'meta.default'."""
        if not isinstance(node, dict):
            return
        for name, spec in node.items():
            cur = path + [name]
            spec = spec or {}
            meta = spec.get("meta") or {}
            if "default" in meta:
                out[".".join(cur)] = meta["default"]
            props = spec.get("properties")
            if isinstance(props, dict):
                self._collect_defaults(props, cur, out)

    def _extract_defaults_from_mapping(self, mapping: dict) -> dict:
        """Prefer mapping-level _meta.defaults (arbitrary JSON), with fallback."""
        m = mapping.get("mappings", mapping) or {}
        # 1) Preferred: mapping-level _meta.defaults
        defaults = ((m.get("_meta") or {}).get("defaults")) or {}
        if isinstance(defaults, dict) and defaults:
            return defaults

        # 2) Fallback: walk field meta.default
        props = (m.get("properties") or {}) if isinstance(m, dict) else {}
        collected: dict[str, Any] = {}
        self._collect_defaults(props, [], collected)
        return collected

    async def reset_claim_processing_status_for_drift(
        self, missing_fields: list[str], batch_size: int = 1000, max_retries: int = 3
    ) -> dict:
        """Reset status of claim_processing docs when claims lack fields."""
        logger.info(
            f"Starting selective reset for drift missing fields: {missing_fields}"
        )
        start_time = asyncio.get_event_loop().time()
        if not missing_fields:
            return {
                "success": True,
                "duration_seconds": 0.0,
                "total_claims_missing_fields": 0,
                "total_matched_processing": 0,
                "updated": 0,
                "version_conflicts": 0,
                "failures": [],
            }

        # We need to find claims missing these fields
        missing_conditions = [
            {"bool": {"must_not": {"exists": {"field": f}}}} for f in missing_fields
        ]
        claims_query = {
            "bool": {"should": missing_conditions, "minimum_should_match": 1}
        }

        scroll_id = None
        total_claims = 0
        total_matched = 0
        total_updated = 0
        total_conflicts = 0
        all_failures = []

        try:
            resp = await self.elastic_service.client.search(
                index="claims",
                body={
                    "query": claims_query,
                    "_source": ["source_claim_guid", "claim_id", "id"],
                },
                scroll="2m",
                size=batch_size,
            )

            scroll_id = resp.get("_scroll_id")
            hits = resp.get("hits", {}).get("hits", [])
            total_claims = resp.get("hits", {}).get("total", {}).get("value", 0)

            while hits:
                batch_ids = []
                for hit in hits:
                    src = hit.get("_source", {})
                    if src.get("source_claim_guid"):
                        batch_ids.append(src.get("source_claim_guid"))
                    if src.get("claim_id"):
                        batch_ids.append(src.get("claim_id"))
                    if src.get("id"):
                        batch_ids.append(src.get("id"))
                    if hit.get("_id"):
                        batch_ids.append(hit.get("_id"))

                if batch_ids:
                    es_doc_id_key = "processing_result.es_doc_id.keyword"
                    update_query = {
                        "script": {
                            "source": (
                                "ctx._source.status = 'not_started'; "
                                "if (ctx._source.processing_result != null) { "
                                "ctx._source.processing_result.final_status = "
                                "'not_started'; "
                                "}"
                            ),
                            "lang": "painless",
                        },
                        "query": {
                            "bool": {
                                "must": [
                                    {
                                        "bool": {
                                            "should": [
                                                {
                                                    "terms": {
                                                        "source_claim_guid.keyword": (
                                                            batch_ids
                                                        )
                                                    }
                                                },
                                                {
                                                    "terms": {
                                                        "source_claim_guid": (batch_ids)
                                                    }
                                                },
                                                {"terms": {"claim_id": (batch_ids)}},
                                                {
                                                    "terms": {
                                                        "claim_id.keyword": (batch_ids)
                                                    }
                                                },
                                                {"terms": {es_doc_id_key: batch_ids}},
                                            ],
                                            "minimum_should_match": 1,
                                        }
                                    },
                                    {
                                        "bool": {
                                            "should": [
                                                {"term": {"status": "completed"}},
                                                {"term": {"status": "failed"}},
                                            ],
                                            "minimum_should_match": 1,
                                        }
                                    },
                                ]
                            }
                        },
                    }
                    result = await self.update_by_query(
                        index="claim_processing",
                        query=update_query,
                        refresh=True,
                        max_retries=max_retries,
                        backoff_seconds=1.0,
                    )
                    total_matched += result.get("total", 0)
                    total_updated += result.get("updated", 0)
                    total_conflicts += result.get("version_conflicts", 0)
                    all_failures.extend(result.get("failures", []))

                resp = await self.elastic_service.client.scroll(
                    scroll_id=scroll_id, scroll="2m"
                )
                scroll_id = resp.get("_scroll_id")
                hits = resp.get("hits", {}).get("hits", [])

        finally:
            if scroll_id:
                try:
                    await self.elastic_service.client.clear_scroll(scroll_id=scroll_id)
                except Exception as e:
                    logger.warning(f"Failed to clear scroll context: {e}")

        duration = asyncio.get_event_loop().time() - start_time

        logger.info(
            f"Selective reset completed successfully: "
            f"updated={total_updated} documents, "
            f"total_drift_claims={total_claims}, "
            f"duration={duration:.2f}s, "
            f"failures={len(all_failures)}"
        )

        return {
            "success": len(all_failures) == 0,
            "duration_seconds": duration,
            "total_claims_missing_fields": total_claims,
            "total_matched_processing": total_matched,
            "updated": total_updated,
            "version_conflicts": total_conflicts,
            "failures": all_failures,
        }

    async def reset_claim_processing_status_for_drift_by_claim_id(
        self,
        source_index: str,
        missing_fields: list[str],
        batch_size: int = 1000,
        max_retries: int = 3,
    ) -> dict:
        """Reset claim_processing docs when encounter/service docs lack fields.

        Unlike the claims-based drift reset (which links via source_claim_guid),
        claim_encounters and claim_services link to claim_processing only via
        claim_id, so we collect drifted claim_ids and reset the matching
        claim_processing documents to 'not_started'.

        Args:
            source_index: The drifted index ('claim_encounters' or 'claim_services')
            missing_fields: Fields that drifted in the source index mapping
            batch_size: Number of documents to process per scroll batch
            max_retries: Maximum number of retry attempts

        Returns:
            dict: Summary of the operation including counts and timing

        """
        logger.info(
            f"Starting claim_id-based selective reset for drift in '{source_index}'. "
            f"Missing fields: {missing_fields}"
        )
        start_time = asyncio.get_event_loop().time()

        if not missing_fields:
            return {
                "success": True,
                "duration_seconds": 0.0,
                "total_source_docs_missing_fields": 0,
                "total_matched_processing": 0,
                "updated": 0,
                "version_conflicts": 0,
                "failures": [],
            }

        missing_conditions = [
            {"bool": {"must_not": {"exists": {"field": f}}}} for f in missing_fields
        ]
        source_query = {
            "bool": {"should": missing_conditions, "minimum_should_match": 1}
        }

        scroll_id = None
        total_source_docs = 0
        total_matched = 0
        total_updated = 0
        total_conflicts = 0
        all_failures = []

        try:
            resp = await self.elastic_service.client.search(
                index=source_index,
                body={
                    "query": source_query,
                    "_source": ["claim_id"],
                },
                scroll="2m",
                size=batch_size,
            )

            scroll_id = resp.get("_scroll_id")
            hits = resp.get("hits", {}).get("hits", [])
            total_source_docs = resp.get("hits", {}).get("total", {}).get("value", 0)

            while hits:
                batch_claim_ids = []
                for hit in hits:
                    src = hit.get("_source", {})
                    if src.get("claim_id"):
                        batch_claim_ids.append(src.get("claim_id"))

                # de-dupe while preserving order for stable query
                seen = set()
                unique_claim_ids = []
                for cid in batch_claim_ids:
                    if cid not in seen:
                        seen.add(cid)
                        unique_claim_ids.append(cid)

                if unique_claim_ids:
                    claims_resp = await self.elastic_service.client.search(
                        index="claims",
                        body={
                            "query": {"terms": {"id": unique_claim_ids}},
                            "_source": ["source_claim_guid", "claim_id", "id"],
                        },
                        size=len(unique_claim_ids),
                    )

                    expanded_ids = set(unique_claim_ids)
                    for ch in claims_resp.get("hits", {}).get("hits", []):
                        expanded_ids.add(ch.get("_id"))
                        csrc = ch.get("_source", {})
                        if csrc.get("source_claim_guid"):
                            expanded_ids.add(csrc.get("source_claim_guid"))
                        if csrc.get("claim_id"):
                            expanded_ids.add(csrc.get("claim_id"))
                        if csrc.get("id"):
                            expanded_ids.add(csrc.get("id"))

                    expanded_ids_list = list(expanded_ids)
                    es_doc_id_key = "processing_result.es_doc_id.keyword"
                    update_query = {
                        "script": {
                            "source": (
                                "ctx._source.status = 'not_started'; "
                                "if (ctx._source.processing_result != null) { "
                                "ctx._source.processing_result.final_status = "
                                "'not_started'; "
                                "}"
                            ),
                            "lang": "painless",
                        },
                        "query": {
                            "bool": {
                                "must": [
                                    {
                                        "bool": {
                                            "should": [
                                                {
                                                    "terms": {
                                                        "source_claim_guid.keyword": (
                                                            expanded_ids_list
                                                        )
                                                    }
                                                },
                                                {
                                                    "terms": {
                                                        "source_claim_guid": (
                                                            expanded_ids_list
                                                        )
                                                    }
                                                },
                                                {
                                                    "terms": {
                                                        "claim_id": expanded_ids_list
                                                    }
                                                },
                                                {
                                                    "terms": {
                                                        "claim_id.keyword": (
                                                            expanded_ids_list
                                                        )
                                                    }
                                                },
                                                {
                                                    "terms": {
                                                        es_doc_id_key: expanded_ids_list
                                                    }
                                                },
                                            ],
                                            "minimum_should_match": 1,
                                        }
                                    },
                                    {
                                        "bool": {
                                            "should": [
                                                {"term": {"status": "completed"}},
                                                {"term": {"status": "failed"}},
                                            ],
                                            "minimum_should_match": 1,
                                        }
                                    },
                                ]
                            }
                        },
                    }
                    result = await self.update_by_query(
                        index="claim_processing",
                        query=update_query,
                        refresh=True,
                        max_retries=max_retries,
                        backoff_seconds=1.0,
                    )
                    total_matched += result.get("total", 0)
                    total_updated += result.get("updated", 0)
                    total_conflicts += result.get("version_conflicts", 0)
                    all_failures.extend(result.get("failures", []))

                resp = await self.elastic_service.client.scroll(
                    scroll_id=scroll_id, scroll="2m"
                )
                scroll_id = resp.get("_scroll_id")
                hits = resp.get("hits", {}).get("hits", [])

        finally:
            if scroll_id:
                try:
                    await self.elastic_service.client.clear_scroll(scroll_id=scroll_id)
                except Exception as e:
                    logger.warning(f"Failed to clear scroll context: {e}")

        duration = asyncio.get_event_loop().time() - start_time

        logger.info(
            f"Claim_id-based selective reset completed successfully: "
            f"updated={total_updated} documents, "
            f"total_drift_source_docs={total_source_docs}, "
            f"duration={duration:.2f}s, "
            f"failures={len(all_failures)}"
        )

        return {
            "success": len(all_failures) == 0,
            "duration_seconds": duration,
            "total_source_docs_missing_fields": total_source_docs,
            "total_matched_processing": total_matched,
            "updated": total_updated,
            "version_conflicts": total_conflicts,
            "failures": all_failures,
        }
