"""Async Elasticsearch/OpenSearch connection provider."""

from typing import Any

from elasticsearch import AsyncElasticsearch

from app.providers.base import BaseConnectionProvider


class ElasticsearchConnectionProvider(BaseConnectionProvider):
    """Async Elasticsearch/OpenSearch provider.

    Supported auth:
      - Basic: user + password
      - API key: api_key (single token) OR api_key_pair {id, api_key}
      - Cloud: cloud_id
    TLS:
      - verify_certs: bool
      - ca_certs: file path (string) – path provided by caller/config
    """

    def __init__(self, config: dict):
        """Initialize the ElasticsearchConnectionProvider with configuration."""
        super().__init__(config)
        self.client: AsyncElasticsearch | None = None

    async def __aenter__(self) -> "ElasticsearchConnectionProvider":
        """Enter async context and initialize Elasticsearch client."""
        cfg = self.config or {}
        kwargs: dict[str, Any] = {}

        # Endpoints
        if cfg.get("cloud_id"):
            kwargs["cloud_id"] = cfg["cloud_id"]
        if cfg.get("hosts"):
            kwargs["hosts"] = cfg["hosts"]

        # Auth
        if cfg.get("api_key_pair"):
            pair = cfg["api_key_pair"]
            kwargs["api_key"] = (pair.get("id"), pair.get("api_key"))
        elif cfg.get("api_key"):
            kwargs["api_key"] = cfg["api_key"]
        elif cfg.get("user") and cfg.get("password"):
            kwargs["basic_auth"] = (cfg["user"], cfg["password"])

        # TLS / client options
        if "verify_certs" in cfg:
            kwargs["verify_certs"] = cfg["verify_certs"]
        if cfg.get("ca_certs"):  # file path OK
            kwargs["ca_certs"] = cfg["ca_certs"]
        if "request_timeout" in cfg:
            kwargs["request_timeout"] = cfg["request_timeout"]

        self.client = AsyncElasticsearch(**kwargs)
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb) -> None:
        """Exit async context and close Elasticsearch client."""
        if self.client:
            await self.client.close()

    # -----------------------
    # High-level ES operations
    # -----------------------
    async def list_indices(self) -> Any:
        """List all indices in Elasticsearch."""
        # Using get_alias("*") returns index metadata keyed by index names
        return await self.client.indices.get_alias(index="*")

    async def get_docs(self, index: str, size: int) -> Any:
        """Get documents from an index."""
        return await self.client.search(index=index, size=size, query={"match_all": {}})

    async def get_doc_properties(self, index: str, doc_id: str) -> Any:
        """Get properties of a document by ID."""
        return await self.client.get(index=index, id=doc_id)

    async def create_document(self, index: str, document_body: dict) -> Any:
        """Create a new document in an index."""
        return await self.client.index(index=index, document=document_body)

    async def update_document(
        self, index: str, doc_id: str, document_body: dict
    ) -> Any:
        """Update an existing document by ID."""
        return await self.client.update(index=index, id=doc_id, doc=document_body)

    async def delete_document(self, index: str, doc_id: str) -> Any:
        """Delete a document by ID."""
        return await self.client.delete(index=index, id=doc_id)

    async def bulk_update_documents(self, index: str, documents: list[dict]) -> Any:
        """Bulk update or insert documents in an index."""
        """documents: list of dicts, each including '_id' plus fields to upsert/index.
        """
        ops: list[dict] = []
        for d in documents:
            _id = d.pop("_id", None)
            if _id is None:
                continue
            ops.append({"index": {"_index": index, "_id": _id}})
            ops.append(d)
        if not ops:
            return {"took": 0, "errors": False, "items": []}
        return await self.client.bulk(operations=ops, refresh="wait_for")

    async def bulk_delete_documents(self, index: str, doc_ids: list[str]) -> Any:
        """Bulk delete documents by IDs."""
        ops: list[dict] = [{"delete": {"_index": index, "_id": _id}} for _id in doc_ids]
        if not ops:
            return {"took": 0, "errors": False, "items": []}
        return await self.client.bulk(operations=ops, refresh="wait_for")

    async def search_docs(self, index: str, query_body: dict) -> Any:
        """Search documents in an index using a query body."""
        """Raw ES search body passthrough:
        - either {"query": {...}, "size": N, "_source": [...], "sort": [...], ...}
        - or full request args (we forward as **query_body)
        """
        if "query" in query_body or "aggs" in query_body or "size" in query_body:
            return await self.client.search(index=index, **query_body)
        # allow forwarding parameters like q, track_total_hits, etc.
        return await self.client.search(index=index, **query_body)

    async def search_field(self, index: str, field_request: dict) -> Any:
        """Search documents by field and operator."""
        op = field_request.get("operator", "term")
        field = field_request["field"]
        value = field_request["value"]
        if op == "terms":
            query = {"terms": {field: value}}
        elif op == "match":
            query = {"match": {field: value}}
        else:
            query = {"term": {field: value}}
        return await self.client.search(index=index, query=query)

    async def get_index_mapping(self, index: str) -> Any:
        """Get mapping of an index."""
        return await self.client.indices.get_mapping(index=index)
