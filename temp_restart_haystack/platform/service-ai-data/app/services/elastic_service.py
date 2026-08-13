"""ElasticService for interacting with Elasticsearch."""

import time

from elasticsearch import (
    AsyncElasticsearch,
    AuthenticationException,
    BadRequestError,
    ConnectionError,
    ConnectionTimeout,
    NotFoundError,
    RequestError,
    TransportError,
)
from elasticsearch import (
    NotFoundError as ESNotFoundError,
)
from fastapi import HTTPException
from library_ai_logging.logging_config import setup_logging

from app.core.metrics import QUERY_DURATION
from app.managers.elastic_connection_manager import ecm

# Setup logging
logger = setup_logging()

ES_UNAVAILABLE_ERRORS = (
    ConnectionError,
    ConnectionTimeout,
    TransportError,
    AuthenticationException,
)


class ElasticService:
    """Service for interacting with Elasticsearch."""

    def __init__(self, client: AsyncElasticsearch):
        """Initialize the ElasticService with an Elasticsearch client."""
        self.client = client
        logger.info("Initialized ElasticService with ES client")

    def _es_unavailable(self, op: str, exc: Exception) -> HTTPException:
        """Build a 503 HTTPException with structured details for ES error."""
        logger.error(f"Elasticsearch unavailable during '{op}': {exc}", exc_info=True)
        ecm._ready.clear()
        return HTTPException(
            status_code=503,
            detail={
                "error": "elasticsearch_unavailable",
                "op": op,
                "type": exc.__class__.__name__,
                "message": str(exc),
            },
        )

    async def raw_search(self, index: str, query: dict):
        """Perform a raw search query and return the response."""
        start_time = time.time()
        status = "success"
        try:
            response = await self.client.search(index=index, body=query)
            response.pop("_shards", None)
            response.pop("took", None)
            response.pop("timed_out", None)
            return response
        except BadRequestError as e:
            status = "bad_request"
            logger.error(f"Bad request during raw search: {str(e)}")
            raise
        except NotFoundError as e:
            status = "not_found"
            logger.warning(f"Index not found during search: {str(e)}")
            raise
        except ES_UNAVAILABLE_ERRORS as e:
            status = "unavailable"
            # NEW: convert to 503
            raise self._es_unavailable("search", e) from e
        except Exception as e:
            status = "error"
            logger.error(f"Unexpected error during raw search: {str(e)}")
            raise
        finally:
            duration = time.time() - start_time
            QUERY_DURATION.labels(
                query_type="elasticsearch_search", status=status
            ).observe(duration)

    async def get_all_indices(self):
        """Fetch all indices and their aliases."""
        try:
            return await self.client.indices.get_alias(index="*")
        except ES_UNAVAILABLE_ERRORS as e:
            raise self._es_unavailable("indices.get_alias", e) from e
        except Exception as e:
            logger.error(f"ES Index fetch error: {str(e)}")
            raise

    async def get_indices_by_pattern(self, pattern: str) -> list[str]:
        """Get all indices matching a wildcard pattern."""
        try:
            response = await self.client.indices.get(index=pattern)
            return list(response.keys())
        except NotFoundError:
            return []
        except ES_UNAVAILABLE_ERRORS as e:
            raise self._es_unavailable("indices.get", e) from e
        except Exception as e:
            logger.error(f"Failed to get indices by pattern '{pattern}': {e}")
            raise

    async def index_exists(self, name: str) -> bool:
        """Check if an index or alias exists."""
        try:
            is_index = await self.client.indices.exists(index=name)
            if is_index:
                logger.debug(f"'{name}' exists as an index.")
                return True
            is_alias = await self.client.indices.exists_alias(name=name)
            if is_alias:
                logger.debug(f"'{name}' exists as an alias.")
                return True
            logger.debug(f"'{name}' does not exist as index or alias.")
            return False
        except ES_UNAVAILABLE_ERRORS as e:
            raise self._es_unavailable("indices.exists/exists_alias", e) from e
        except Exception as e:
            logger.error(f"Failed to check existence for '{name}': {e}")
            raise

    async def get_all_docs(self, index: str, size: int = 10):
        """Fetch all documents from the specified index, up to 'size'."""
        try:
            query = {"query": {"match_all": {}}}
            response = await self.client.search(index=index, body=query, size=size)
            docs = []
            for hit in response.get("hits", {}).get("hits", []):
                doc = hit["_source"]
                doc["id"] = hit["_id"]
                docs.append(doc)
            return docs
        except ES_UNAVAILABLE_ERRORS as e:
            raise self._es_unavailable("search(get_all_docs)", e) from e
        except Exception as e:
            logger.error(f"ES Doc fetch error: {str(e)}", exc_info=True)
            raise

    async def get_doc_properties(self, index: str, doc_id: str):
        """Fetch a document by ID, returning its properties or 404 if not found."""
        try:
            response = await self.client.get(index=index, id=doc_id)
            return response.get("_source", {})
        except NotFoundError as e:
            logger.warning(f"Document {doc_id} not found in index {index}: {str(e)}")
            raise
        except ES_UNAVAILABLE_ERRORS as e:
            raise self._es_unavailable("get", e) from e
        except Exception as e:
            logger.error(f"Error retrieving document {doc_id}: {str(e)}")
            raise

    async def create_document(
        self, index: str, document: dict, refresh: bool = True
    ) -> dict:
        """Create a new document in the specified index."""
        try:
            return await self.client.index(
                index=index, document=document, refresh=refresh
            )
        except BadRequestError as e:
            logger.error(f"ES Bad Request: {str(e)}")
            raise
        except ES_UNAVAILABLE_ERRORS as e:
            raise self._es_unavailable("index", e) from e
        except Exception as e:
            logger.error(f"ES Create error: {str(e)}")
            raise

    async def update_document(
        self,
        index: str,
        doc_id: str,
        update_data: dict,
        refresh: bool = True,
        retry_on_conflict: int | None = 3,
    ):
        """Update a document by ID."""
        try:
            await self.client.update(
                index=index,
                id=doc_id,
                doc=update_data,
                doc_as_upsert=True,
                refresh=refresh,
                retry_on_conflict=retry_on_conflict,
            )
        except NotFoundError:
            logger.warning(f"ES Document not found: {doc_id}")
            raise
        except BadRequestError as e:
            logger.error(f"ES Bad Request: {str(e)}")
            raise
        except ES_UNAVAILABLE_ERRORS as e:
            raise self._es_unavailable("update", e) from e
        except Exception as e:
            logger.error(f"ES Update error: {str(e)}")
            raise

    async def get_mapping(self, index_or_alias: str):
        """Fetch the mapping for the given index or alias."""
        try:
            resolved_index = index_or_alias
            try:
                alias_info = await self.client.indices.get_alias(name=index_or_alias)
                resolved_index = list(alias_info.keys())[0]
                logger.info(
                    f"Resolved alias '{index_or_alias}' to index '{resolved_index}'"
                )
            except NotFoundError:
                logger.info(
                    f"No alias found for '{index_or_alias}', using as direct index"
                )

            mapping_response = await self.client.indices.get_mapping(
                index=resolved_index
            )
            mapping = mapping_response.get(resolved_index)
            if not mapping:
                raise ValueError(f"Mapping not found for index '{resolved_index}'")
            return mapping
        except NotFoundError:
            logger.error(f"Index or alias '{index_or_alias}' not found")
            raise
        except ES_UNAVAILABLE_ERRORS as e:
            raise self._es_unavailable("indices.get_mapping/get_alias", e) from e
        except Exception as e:
            logger.error(f"Failed to fetch mapping for '{index_or_alias}': {e}")
            raise

    async def delete_document(self, index: str, doc_id: str, refresh: bool = True):
        """Delete a document by ID."""
        try:
            await self.client.delete(index=index, id=doc_id, refresh=refresh)
        except NotFoundError:
            logger.warning(f"ES Document not found: {doc_id}")
            raise
        except BadRequestError as e:
            logger.error(f"ES Bad Request: {str(e)}")
            raise
        except ES_UNAVAILABLE_ERRORS as e:
            raise self._es_unavailable("delete", e) from e
        except Exception as e:
            logger.error(f"ES Delete error: {str(e)}")
            raise

    async def bulk(self, actions: list[dict], refresh: bool = True):
        """Perform a bulk operation."""
        try:
            return await self.client.bulk(body=actions, refresh=refresh)
        except ESNotFoundError as e:
            logger.error("Bulk target not found")
            raise NotFoundError(e.message, e.meta, e.body) from e
        except RequestError as e:
            logger.error(f"Elasticsearch request error: {str(e)}")
            raise BadRequestError(e.message, e.meta, e.body) from e
        except ES_UNAVAILABLE_ERRORS as e:
            raise self._es_unavailable("bulk", e) from e
        except Exception as e:
            logger.error(f"ES bulk error: {str(e)}")
            raise

    async def create_index(
        self, index: str, mappings: dict = None, settings_config: dict = None
    ):
        """Create an index with optional mappings and settings."""
        try:
            body = {}
            if mappings:
                body["mappings"] = mappings
            settings = settings_config.copy() if settings_config else {}
            settings.setdefault("index", {})["mapping.total_fields.limit"] = 7000
            body["settings"] = settings
            return await self.client.indices.create(
                index=index, body=body if body else None
            )
        except BadRequestError as e:
            if "resource_already_exists_exception" in str(
                e
            ) or "invalid_index_name_exception" in str(e):
                logger.info(f"Index {index} already exists, skipping creation")
                return {"acknowledged": True, "index": index, "already_exists": True}
            logger.error(f"ES Bad Request creating index {index}: {str(e)}")
            raise
        except ES_UNAVAILABLE_ERRORS as e:
            raise self._es_unavailable("indices.create", e) from e
        except Exception as e:
            logger.error(f"Error creating index {index}: {str(e)}")
            raise

    def _summarize_by_query(self, response: dict, *, primary_key: str) -> dict:
        """Summarize ES *_by_query response.

        Args:
            response: raw ES response
            primary_key: "deleted"

        """
        failures = response.get("failures", []) or []
        summary = {
            "success": not response.get("timed_out", False) and len(failures) == 0,
            primary_key: response.get(primary_key, 0),
            "total": response.get("total", 0),
            "batches": response.get("batches", 0),
            "noops": response.get("noops", 0),
            "version_conflicts": response.get("version_conflicts", 0),
            "timed_out": response.get("timed_out", False),
            "failures": [
                {
                    "index": f.get("index"),
                    "shard": f.get("shard"),
                    "status": f.get("status"),
                    "type": (f.get("cause") or {}).get("type"),
                    "reason": (f.get("cause") or {}).get("reason"),
                }
                for f in failures
            ],
        }
        return summary

    async def delete_by_query(
        self, index: str, query: dict, refresh: bool = True
    ) -> dict:
        """Perform a delete-by-query operation and summarize results."""
        try:
            response = await self.client.delete_by_query(
                index=index, body=query, refresh=refresh, conflicts="proceed"
            )
            return self._summarize_by_query(response, primary_key="deleted")
        except NotFoundError as e:
            logger.warning(
                f"Index '{index}' not found during delete-by-query: {str(e)}"
            )
            raise
        except BadRequestError as e:
            logger.error(f"Bad request during delete-by-query: {str(e)}")
            raise
        except ES_UNAVAILABLE_ERRORS as e:
            raise self._es_unavailable("delete_by_query", e) from e
        except Exception as e:
            logger.error(f"Unexpected error during delete-by-query: {str(e)}")
            raise

    @staticmethod
    def _timeout_s(timeout_str: str) -> float:
        """Convert an ES timeout string (e.g. '10m', '30s') to seconds.

        Used to override the Python-level ``request_timeout`` on long-running
        operations so the client socket is not closed before the server-side
        operation completes.  Adds a 30-second buffer beyond the ES timeout to
        allow the cluster to respond with an error rather than a silent hang.
        """
        timeout_str = timeout_str.strip().lower()
        if timeout_str.endswith("m"):
            return float(timeout_str[:-1]) * 60 + 30
        if timeout_str.endswith("s"):
            return float(timeout_str[:-1]) + 30
        if timeout_str.endswith("h"):
            return float(timeout_str[:-1]) * 3600 + 30
        # Bare number → assume seconds
        return float(timeout_str) + 30

    async def update_by_query(
        self,
        index: str,
        query: dict,
        refresh: bool = True,
        *,
        # Tuning params are optional; only forwarded if not None
        slices: int | str | None = None,
        requests_per_second: int | None = None,
        timeout: str | None = None,
        batch_size: int | None = None,
        scroll: str | None = None,
    ) -> dict:
        """Perform an update-by-query operation and summarize results.

        Notes:
        - Keeps backward-compatible client call when no tuning params are supplied
          (tests expect only index/body/refresh/conflicts).
        - If provided:
            * batch_size -> client 'scroll_size'
            * timeout -> client 'timeout' and (if scroll not provided) 'scroll'
            * timeout also overrides the Python-level ``request_timeout`` so the
              client socket outlives the server-side operation.

        """
        try:
            # Base kwargs (legacy behavior)
            kwargs = dict(
                index=index,
                body=query,
                refresh=refresh,
                conflicts="proceed",
            )
            # Conditionally add tuning params
            if slices is not None:
                kwargs["slices"] = slices
            if requests_per_second is not None:
                kwargs["requests_per_second"] = requests_per_second
            if timeout is not None:
                kwargs["timeout"] = timeout
                # If caller didn't explicitly set scroll, mirror timeout to scroll
                if scroll is None:
                    kwargs["scroll"] = timeout
                # Override client-level socket timeout to outlive the ES operation.
                # Without this, the default request_timeout (20 s) silently drops
                # the connection while the server-side query is still running.
                kwargs["request_timeout"] = self._timeout_s(timeout)
            if scroll is not None:
                kwargs["scroll"] = scroll
            if batch_size is not None:
                # elasticsearch-py uses 'scroll_size' for batch size
                kwargs["scroll_size"] = batch_size

            response = await self.client.update_by_query(**kwargs)
            return self._summarize_by_query(response, primary_key="updated")

        except NotFoundError as e:
            logger.warning(
                f"Index '{index}' not found during update-by-query: {str(e)}"
            )
            raise
        except BadRequestError as e:
            logger.error(f"Bad request during update-by-query: {str(e)}")
            raise
        except ES_UNAVAILABLE_ERRORS as e:
            raise self._es_unavailable("update_by_query", e) from e
        except Exception as e:
            logger.error(f"Unexpected error during update-by-query: {str(e)}")
            raise

    async def delete_index(self, index: str):
        """Delete the specified index."""
        try:
            return await self.client.indices.delete(index=index)
        except NotFoundError:
            logger.warning(f"Index '{index}' not found, skipping delete")
            return {"acknowledged": True, "index": index, "already_deleted": True}
        except BadRequestError as e:
            logger.error(f"Bad request during delete index '{index}': {str(e)}")
            raise
        except ES_UNAVAILABLE_ERRORS as e:
            raise self._es_unavailable("indices.delete", e) from e
        except Exception as e:
            logger.error(f"Unexpected error during delete index '{index}': {str(e)}")
            raise

    async def reindex(
        self,
        source_index: str,
        dest_index: str,
        hydration_script: dict | None = None,
        wait_for_completion: bool = True,
        refresh: bool = True,
    ) -> dict:
        """Reindex documents from source_index to dest_index, optionally transform."""
        body = {"source": {"index": source_index}, "dest": {"index": dest_index}}
        if hydration_script:
            body["script"] = hydration_script
        try:
            _op_timeout = "10m"
            return await self.client.reindex(
                body=body,
                wait_for_completion=wait_for_completion,
                refresh=refresh,
                requests_per_second=-1,
                conflicts="proceed",
                timeout=_op_timeout,
                scroll=_op_timeout,
                # Override client socket timeout to outlive the reindex operation.
                request_timeout=self._timeout_s(_op_timeout),
            )
        except NotFoundError as e:
            logger.warning(f"Index not found during reindex: {e}")
            raise
        except BadRequestError as e:
            logger.error(f"Bad request during reindex: {e}")
            raise
        except ES_UNAVAILABLE_ERRORS as e:
            raise self._es_unavailable("reindex", e) from e
        except Exception as e:
            logger.error(f"Unexpected error during reindex: {e}")
            raise

    async def update_aliases(self, alias_name: str, new_index: str) -> None:
        """Point the alias to the new_index, removing it from any others."""
        try:
            actions = [
                {"remove": {"alias": alias_name, "index": "*"}},
                {"add": {"alias": alias_name, "index": new_index}},
            ]
            await self.client.indices.update_aliases(actions=actions)
        except BadRequestError as e:
            logger.error(f"Bad request updating alias '{alias_name}': {e}")
            raise
        except ES_UNAVAILABLE_ERRORS as e:
            raise self._es_unavailable("indices.update_aliases", e) from e
        except Exception as e:
            logger.error(f"Unexpected error updating alias '{alias_name}': {e}")
            raise

    async def resolve_alias(self, alias_name: str) -> list[str]:
        """Return the list of indices an alias points to, or empty if none."""
        try:
            alias_info = await self.client.indices.get_alias(name=alias_name)
            return list(alias_info.keys())
        except NotFoundError:
            return []
        except ES_UNAVAILABLE_ERRORS as e:
            raise self._es_unavailable("indices.get_alias(resolve_alias)", e) from e
