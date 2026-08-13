"""Document store configuration for claims data."""

from haystack_integrations.document_stores.elasticsearch import (
    ElasticsearchDocumentStore,
)

from app.utils.elastic_akv_manager import (
    elastic_akv_manager,
)


def get_es_document_store_for_index(index: str) -> ElasticsearchDocumentStore:
    """Create a Generic factory for any index or use the cache."""
    return elastic_akv_manager.get_document_store(index)
