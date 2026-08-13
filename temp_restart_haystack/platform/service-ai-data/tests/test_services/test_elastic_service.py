"""Test the ElasticService class."""

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest
from elasticsearch import (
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

from app.services.elastic_service import ElasticService


@pytest.fixture
def svc_and_client():
    """Create an ElasticService and its client."""
    client = MagicMock()
    # ensure indices namespace exists up front
    client.indices = MagicMock()
    return ElasticService(client), client


@pytest.fixture
def mock_es_client():
    """Fixture to provide a mock Elasticsearch client."""
    return MagicMock()


@pytest.mark.asyncio
async def test_get_indices_by_pattern_success(mock_es_client):
    """Test get_indices_by_pattern method success case."""
    pattern = "main_*_v*"
    expected_indices = {
        "main_claims_v20251107_203715": {},
        "main_master_schema_v20251107_203717": {},
        "main_connections_v20251121_205552": {},
    }
    mock_es_client.indices.get = AsyncMock(return_value=expected_indices)
    service = ElasticService(mock_es_client)

    result = await service.get_indices_by_pattern(pattern)
    assert result == list(expected_indices.keys())
    mock_es_client.indices.get.assert_called_once_with(index=pattern)


@pytest.mark.asyncio
async def test_get_indices_by_pattern_not_found_returns_empty_list(mock_es_client):
    """Test get_indices_by_pattern returns empty list when no indices match."""
    pattern = "nonexistent_*"
    mock_es_client.indices.get = AsyncMock(
        side_effect=NotFoundError("no such index", MagicMock(), {})
    )
    service = ElasticService(mock_es_client)

    result = await service.get_indices_by_pattern(pattern)
    assert result == []
    mock_es_client.indices.get.assert_called_once_with(index=pattern)


@pytest.mark.asyncio
async def test_get_indices_by_pattern_connection_error(mock_es_client):
    """Test get_indices_by_pattern handles connection errors."""
    pattern = "main_*_v*"
    mock_es_client.indices.get = AsyncMock(
        side_effect=ConnectionError("Connection failed")
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(HTTPException) as exc_info:
        await service.get_indices_by_pattern(pattern)

    assert exc_info.value.status_code == 503
    detail = exc_info.value.detail
    assert isinstance(detail, dict)
    assert detail.get("error") == "elasticsearch_unavailable"
    assert detail.get("op") == "indices.get"
    assert detail.get("type") == "ConnectionError"
    assert "Connection error" in detail.get("message", "")


@pytest.mark.asyncio
async def test_get_indices_by_pattern_generic_error(mock_es_client):
    """Test get_indices_by_pattern propagates generic exceptions."""
    pattern = "main_*_v*"
    mock_es_client.indices.get = AsyncMock(side_effect=Exception("Unexpected error"))
    service = ElasticService(mock_es_client)

    with pytest.raises(Exception) as exc_info:
        await service.get_indices_by_pattern(pattern)

    # The original exception is raised
    assert "Unexpected error" in str(exc_info.value)
    mock_es_client.indices.get.assert_called_once_with(index=pattern)


@pytest.mark.asyncio
async def test_get_indices_by_pattern_with_multiple_matches(mock_es_client):
    """Test get_indices_by_pattern with multiple matching indices."""
    pattern = "main_*"
    expected_indices = {
        "main_authentication_configurations": {},
        "main_claim_log_events": {},
        "main_claim_processing": {},
        "main_claims_v20251107_203715": {},
    }
    mock_es_client.indices.get = AsyncMock(return_value=expected_indices)
    service = ElasticService(mock_es_client)

    result = await service.get_indices_by_pattern(pattern)
    assert len(result) == 4
    assert "main_authentication_configurations" in result
    assert "main_claims_v20251107_203715" in result
    mock_es_client.indices.get.assert_called_once_with(index=pattern)


@pytest.mark.asyncio
async def test_get_indices_by_pattern_with_exact_match(mock_es_client):
    """Test get_indices_by_pattern with exact index name."""
    pattern = "main_master_schema_v20251107_203717"
    expected_indices = {"main_master_schema_v20251107_203717": {}}
    mock_es_client.indices.get = AsyncMock(return_value=expected_indices)
    service = ElasticService(mock_es_client)

    result = await service.get_indices_by_pattern(pattern)
    assert result == ["main_master_schema_v20251107_203717"]
    mock_es_client.indices.get.assert_called_once_with(index=pattern)


@pytest.mark.asyncio
async def test_get_indices_by_pattern_with_versioned_pattern(mock_es_client):
    """Test get_indices_by_pattern with versioned indices pattern."""
    pattern = "main_*_v*"
    expected_indices = {
        "main_claims_v20251107_203715": {},
        "main_connections_v20251121_205552": {},
        "main_master_schema_v20251107_203717": {},
        "main_organizations_v20251030_210310": {},
    }
    mock_es_client.indices.get = AsyncMock(return_value=expected_indices)
    service = ElasticService(mock_es_client)

    result = await service.get_indices_by_pattern(pattern)
    assert len(result) == 4
    assert all("_v" in index for index in result)
    mock_es_client.indices.get.assert_called_once_with(index=pattern)


@pytest.mark.asyncio
async def test_get_all_indices(mock_es_client):
    """Test get_all_indices method."""
    expected_indices = {"index1": {}, "index2": {}}
    mock_es_client.indices.get_alias = AsyncMock(return_value=expected_indices)
    service = ElasticService(mock_es_client)

    result = await service.get_all_indices()
    assert result == expected_indices
    mock_es_client.indices.get_alias.assert_called_once_with(index="*")


@pytest.mark.asyncio
async def test_get_all_docs(mock_es_client):
    """Test get_all_docs method."""
    test_index = "test_index"
    mock_response = {
        "hits": {
            "total": {"value": 1},
            "hits": [
                {
                    "_id": "doc1",
                    "_index": test_index,
                    "_source": {"file_name": "test.txt", "nested": {"a": 1}},
                }
            ],
        }
    }
    mock_es_client.search = AsyncMock(return_value=mock_response)
    service = ElasticService(mock_es_client)

    result = await service.get_all_docs(test_index)
    assert len(result) == 1
    assert result[0]["id"] == "doc1"
    assert result[0]["file_name"] == "test.txt"
    assert result[0]["nested"] == {"a": 1}

    mock_es_client.search.assert_called_once_with(
        index=test_index,
        body={"query": {"match_all": {}}},
        size=10,
    )


@pytest.mark.asyncio
async def test_get_all_docs_with_custom_size(mock_es_client):
    """Test get_all_docs method with custom size parameter."""
    test_index = "test_index"
    custom_size = 50
    mock_response = {
        "hits": {
            "total": {"value": 1},
            "hits": [
                {
                    "_id": "doc1",
                    "_index": test_index,
                    "_source": {"file_name": "test.txt"},
                }
            ],
        }
    }
    mock_es_client.search = AsyncMock(return_value=mock_response)
    service = ElasticService(mock_es_client)

    result = await service.get_all_docs(test_index, custom_size)
    assert len(result) == 1
    assert result[0]["id"] == "doc1"
    assert result[0]["file_name"] == "test.txt"

    mock_es_client.search.assert_called_once_with(
        index=test_index,
        body={"query": {"match_all": {}}},
        size=custom_size,
    )


@pytest.mark.asyncio
async def test_get_doc_properties(mock_es_client):
    """Test get_doc_properties method."""
    test_index = "test_index"
    test_doc_id = "doc123"
    expected_source = {"title": "Test Document"}
    mock_es_client.get = AsyncMock(return_value={"_source": expected_source})
    service = ElasticService(mock_es_client)

    result = await service.get_doc_properties(test_index, test_doc_id)
    assert result == expected_source
    mock_es_client.get.assert_called_once_with(index=test_index, id=test_doc_id)


@pytest.mark.asyncio
async def test_get_doc_properties_not_found(mock_es_client):
    """Test get_doc_properties raises NotFoundError when document is not found."""
    test_index = "test_index"
    test_doc_id = "missing_doc"

    mock_es_client.get = AsyncMock(
        side_effect=NotFoundError(
            message="Document not found", meta=MagicMock(status=404), body={}
        )
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(NotFoundError):
        await service.get_doc_properties(test_index, test_doc_id)

    mock_es_client.get.assert_called_once_with(index=test_index, id=test_doc_id)


@pytest.mark.asyncio
async def test_get_doc_properties_generic_error(mock_es_client):
    """Test get_doc_properties raises generic Exception."""
    test_index = "test_index"
    test_doc_id = "doc123"

    mock_es_client.get = AsyncMock(side_effect=Exception("Unexpected error"))
    service = ElasticService(mock_es_client)

    with pytest.raises(Exception) as exc:
        await service.get_doc_properties(test_index, test_doc_id)

    assert "Unexpected error" in str(exc.value)
    mock_es_client.get.assert_called_once_with(index=test_index, id=test_doc_id)


@pytest.mark.asyncio
async def test_create_document_success(mock_es_client):
    """Test successful document creation."""
    mock_response = {"_id": "doc123", "result": "created"}
    mock_es_client.index = AsyncMock(return_value=mock_response)
    service = ElasticService(mock_es_client)

    result = await service.create_document("test_index", {"key": "value"})
    assert result == mock_response
    mock_es_client.index.assert_called_once_with(
        index="test_index", document={"key": "value"}, refresh=True
    )


@pytest.mark.asyncio
async def test_create_document_error_handling(mock_es_client):
    """Test error handling in document creation."""
    mock_es_client.index = AsyncMock(
        side_effect=BadRequestError(
            message="Invalid data",
            meta=MagicMock(status=400),
            body={"error": {"reason": "Validation failed"}},
        )
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(BadRequestError):
        await service.create_document("test_index", {"invalid": "data"})


@pytest.mark.asyncio
async def test_get_all_indices_error(mock_es_client):
    """Test error handling in get_all_indices."""
    mock_es_client.indices.get_alias = AsyncMock(side_effect=Exception("ES error"))
    service = ElasticService(mock_es_client)

    with pytest.raises(Exception):  # noqa: B017
        await service.get_all_indices()


@pytest.mark.asyncio
async def test_update_document_success(mock_es_client):
    """Test successful document update."""
    mock_response = {"_id": "doc123", "result": "updated"}
    mock_es_client.update = AsyncMock(return_value=mock_response)
    service = ElasticService(mock_es_client)

    await service.update_document("test_index", "doc123", {"key": "new_value"})
    mock_es_client.update.assert_called_once_with(
        index="test_index",
        id="doc123",
        doc={"key": "new_value"},
        doc_as_upsert=True,
        refresh=True,
        retry_on_conflict=3,
    )


@pytest.mark.asyncio
async def test_update_document_not_found(mock_es_client):
    """Test document not found handling."""
    mock_es_client.update = AsyncMock(
        side_effect=NotFoundError(
            message="Not found", meta=MagicMock(status=404), body={}
        )
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(NotFoundError):
        await service.update_document("test_index", "missing_doc", {"key": "value"})


@pytest.mark.asyncio
async def test_update_document_bad_request(mock_es_client):
    """Test invalid update handling."""
    mock_es_client.update = AsyncMock(
        side_effect=BadRequestError(
            message="Invalid data", meta=MagicMock(status=400), body={}
        )
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(BadRequestError):
        await service.update_document("test_index", "doc123", {"invalid": "data"})


@pytest.mark.asyncio
async def test_update_document_generic_error(mock_es_client):
    """Test generic error propagation."""
    mock_es_client.update = AsyncMock(side_effect=Exception("Connection error"))
    service = ElasticService(mock_es_client)

    with pytest.raises(Exception) as exc:
        await service.update_document("test_index", "doc123", {"valid": "data"})
    assert "Connection error" in str(exc.value)


@pytest.mark.asyncio
async def test_delete_document_success(mock_es_client):
    """Test successful document deletion."""
    mock_response = {"result": "deleted"}
    mock_es_client.delete = AsyncMock(return_value=mock_response)
    service = ElasticService(mock_es_client)

    await service.delete_document("test_index", "doc123")
    mock_es_client.delete.assert_called_once_with(
        index="test_index", id="doc123", refresh=True
    )


@pytest.mark.asyncio
async def test_delete_document_not_found(mock_es_client):
    """Test document not found handling."""
    mock_es_client.delete = AsyncMock(
        side_effect=NotFoundError(
            message="Not found", meta=MagicMock(status=404), body={}
        )
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(NotFoundError):
        await service.delete_document("test_index", "missing_doc")


@pytest.mark.asyncio
async def test_delete_document_bad_request(mock_es_client):
    """Test invalid delete request handling."""
    mock_es_client.delete = AsyncMock(
        side_effect=BadRequestError(
            message="Invalid request", meta=MagicMock(status=400), body={}
        )
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(BadRequestError):
        await service.delete_document("test_index", "doc123")


@pytest.mark.asyncio
async def test_delete_document_generic_error(mock_es_client):
    """Test generic error propagation."""
    mock_es_client.delete = AsyncMock(side_effect=Exception("Connection error"))
    service = ElasticService(mock_es_client)

    with pytest.raises(Exception) as exc:
        await service.delete_document("test_index", "doc123")
    assert "Connection error" in str(exc.value)


@pytest.mark.asyncio
async def test_create_index_success(mock_es_client):
    """Test successful index creation."""
    mock_response = {"acknowledged": True, "index": "test_index"}
    mock_es_client.indices.create = AsyncMock(return_value=mock_response)
    service = ElasticService(mock_es_client)

    result = await service.create_index("test_index")
    assert result == mock_response
    mock_es_client.indices.create.assert_called_once_with(
        index="test_index",
        body={"settings": {"index": {"mapping.total_fields.limit": 7000}}},
    )


@pytest.mark.asyncio
async def test_create_index_with_config(mock_es_client):
    """Test index creation with mappings and settings."""
    mock_response = {"acknowledged": True, "index": "test_index"}
    mock_es_client.indices.create = AsyncMock(return_value=mock_response)
    service = ElasticService(mock_es_client)

    mappings = {"properties": {"field1": {"type": "text"}}}
    settings = {"number_of_shards": 1}

    result = await service.create_index("test_index", mappings, settings)
    assert result == mock_response
    mock_es_client.indices.create.assert_called_once_with(
        index="test_index",
        body={
            "mappings": {"properties": {"field1": {"type": "text"}}},
            "settings": {
                "number_of_shards": 1,
                "index": {"mapping.total_fields.limit": 7000},
            },
        },
    )


@pytest.mark.asyncio
async def test_create_index_already_exists_returns_success(mock_es_client):
    """BadRequestError with resource_already_exists_exception should NOT raise."""
    mock_es_client.indices.create = AsyncMock(
        side_effect=BadRequestError(
            message="Index already exists",
            meta=MagicMock(status=400),
            body={"error": "resource_already_exists_exception"},
        )
    )
    service = ElasticService(mock_es_client)

    result = await service.create_index("existing-index")
    assert result == {
        "acknowledged": True,
        "index": "existing-index",
        "already_exists": True,
    }
    mock_es_client.indices.create.assert_called_once()


@pytest.mark.asyncio
async def test_create_index_generic_error(mock_es_client):
    """Test generic error propagation in index creation."""
    mock_es_client.indices.create = AsyncMock(side_effect=Exception("Connection error"))
    service = ElasticService(mock_es_client)

    with pytest.raises(Exception) as exc:
        await service.create_index("test_index")

    assert "Connection error" in str(exc.value)
    mock_es_client.indices.create.assert_called_once()


@pytest.mark.asyncio
async def test_raw_search_success(mock_es_client):
    """Test successful raw search."""
    test_index = "test-index"
    query = {"query": {"match_all": {}}}
    mock_response = {
        "hits": {
            "total": {"value": 10, "relation": "eq"},
            "hits": [{"_id": "1", "_source": {"field": "value"}}],
        },
        "_shards": {},
        "took": 5,
        "timed_out": False,
    }

    expected = {
        "hits": {
            "total": {"value": 10, "relation": "eq"},
            "hits": [{"_id": "1", "_source": {"field": "value"}}],
        }
    }

    mock_es_client.search = AsyncMock(return_value=mock_response)
    service = ElasticService(mock_es_client)

    result = await service.raw_search(test_index, query)
    assert result == expected
    mock_es_client.search.assert_awaited_once_with(index=test_index, body=query)


@pytest.mark.asyncio
async def test_raw_search_not_found(mock_es_client):
    """Test raw search raises NotFoundError."""
    mock_es_client.search = AsyncMock(
        side_effect=NotFoundError("Index not found", MagicMock(), {})
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(NotFoundError):
        await service.raw_search("missing-index", {"query": {"match_all": {}}})


@pytest.mark.asyncio
async def test_raw_search_bad_request(mock_es_client):
    """Test raw search raises BadRequestError."""
    mock_es_client.search = AsyncMock(
        side_effect=BadRequestError("Bad query", MagicMock(), {})
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(BadRequestError):
        await service.raw_search("bad-index", {"query": {"bad": "syntax"}})


@pytest.mark.asyncio
async def test_raw_search_generic_error(mock_es_client):
    """Test raw search raises generic Exception."""
    mock_es_client.search = AsyncMock(side_effect=Exception("Unexpected ES failure"))
    service = ElasticService(mock_es_client)

    with pytest.raises(Exception) as exc:
        await service.raw_search("test-index", {"query": {"match_all": {}}})
    assert "Unexpected ES failure" in str(exc.value)


@pytest.mark.asyncio
async def test_get_mapping_success():
    """Test successful retrieval of index mapping."""
    index = "my-index"

    # Set up mock client
    mock_es_client = MagicMock()
    mock_es_client.indices.get_alias = AsyncMock(return_value={index: {}})
    mock_es_client.indices.get_mapping = AsyncMock(
        return_value={
            index: {"mappings": {"properties": {"title": {"type": "keyword"}}}}
        }
    )

    service = ElasticService(mock_es_client)

    result = await service.get_mapping(index)
    assert "mappings" in result
    assert "properties" in result["mappings"]
    assert "title" in result["mappings"]["properties"]
    assert result["mappings"]["properties"]["title"] == {"type": "keyword"}


@pytest.mark.asyncio
async def test_get_mapping_not_found(mock_es_client):
    """Test NotFoundError when index mapping is not found."""
    index = "missing-index"
    mock_es_client.indices.get_alias = AsyncMock(
        return_value={"resolved-missing-index": {}}
    )
    mock_es_client.indices.get_mapping = AsyncMock(
        side_effect=NotFoundError(
            message="not found", meta=MagicMock(status=404), body={}
        )
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(NotFoundError):
        await service.get_mapping(index)


@pytest.mark.asyncio
async def test_get_mapping_generic_error(mock_es_client):
    """Test generic error handling when retrieving index mapping."""
    index = "any-index"
    mock_es_client.indices.get_alias = AsyncMock(
        return_value={"resolved-any-index": {}}
    )
    mock_es_client.indices.get_mapping = AsyncMock(side_effect=Exception("boom"))
    service = ElasticService(mock_es_client)

    with pytest.raises(Exception) as exc:
        await service.get_mapping(index)
    assert "boom" in str(exc.value)


@pytest.mark.asyncio
async def test_delete_by_query_success_default_refresh(mock_es_client):
    """Delete-by-query returns summarized fields and uses refresh=True by default."""
    mock_response = {
        "deleted": 3,
        "total": 3,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
    }
    mock_es_client.delete_by_query = AsyncMock(return_value=mock_response)
    service = ElasticService(mock_es_client)

    query = {"query": {"match_all": {}}}
    result = await service.delete_by_query("test_index", query)

    assert result == {
        "success": True,
        "deleted": 3,
        "total": 3,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
    }
    mock_es_client.delete_by_query.assert_awaited_once_with(
        index="test_index", body=query, refresh=True, conflicts="proceed"
    )


@pytest.mark.asyncio
async def test_delete_by_query_success_refresh_false(mock_es_client):
    """Delete-by-query forwards refresh=False to the client."""
    mock_response = {
        "deleted": 2,
        "total": 2,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
    }
    mock_es_client.delete_by_query = AsyncMock(return_value=mock_response)
    service = ElasticService(mock_es_client)

    query = {"query": {"term": {"status": "inactive"}}}
    result = await service.delete_by_query("test_index", query, refresh=False)

    assert result["success"] is True
    assert result["deleted"] == 2
    mock_es_client.delete_by_query.assert_awaited_once_with(
        index="test_index", body=query, refresh=False, conflicts="proceed"
    )


@pytest.mark.asyncio
async def test_delete_by_query_maps_failures_and_timeout(mock_es_client):
    """Failures are mapped to simplified records and timed_out sets success to False."""
    mock_response = {
        "deleted": 1,
        "total": 2,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": True,
        "failures": [
            {
                "index": "test_index",
                "shard": 0,
                "status": 409,
                "cause": {
                    "type": "version_conflict_engine_exception",
                    "reason": "conflict",
                },  # noqa: E501
            }
        ],
    }
    mock_es_client.delete_by_query = AsyncMock(return_value=mock_response)
    service = ElasticService(mock_es_client)

    result = await service.delete_by_query("test_index", {"query": {"match_all": {}}})

    assert result["success"] is False
    assert result["timed_out"] is True
    assert result["failures"] == [
        {
            "index": "test_index",
            "shard": 0,
            "status": 409,
            "type": "version_conflict_engine_exception",
            "reason": "conflict",
        }
    ]


@pytest.mark.asyncio
async def test_delete_by_query_failures_none_treated_empty(mock_es_client):
    """A None failures array should be treated as empty for success computation."""
    mock_response = {
        "deleted": 0,
        "total": 0,
        "batches": 0,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": None,
    }
    mock_es_client.delete_by_query = AsyncMock(return_value=mock_response)
    service = ElasticService(mock_es_client)

    result = await service.delete_by_query("test_index", {"query": {"match_none": {}}})

    assert result["success"] is True
    assert result["failures"] == []
    assert result["deleted"] == 0


@pytest.mark.asyncio
async def test_delete_by_query_not_found(mock_es_client):
    """NotFoundError from client should bubble up unchanged."""
    mock_es_client.delete_by_query = AsyncMock(
        side_effect=NotFoundError("Index missing", MagicMock(status=404), {})
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(NotFoundError):
        await service.delete_by_query("missing_index", {"query": {"match_all": {}}})


@pytest.mark.asyncio
async def test_delete_by_query_bad_request(mock_es_client):
    """BadRequestError from client should bubble up unchanged."""
    mock_es_client.delete_by_query = AsyncMock(
        side_effect=BadRequestError("Bad query", MagicMock(status=400), {})
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(BadRequestError):
        await service.delete_by_query("test_index", {"query": {"bad": "syntax"}})


@pytest.mark.asyncio
async def test_delete_by_query_generic_error(mock_es_client):
    """Generic exceptions should propagate."""
    mock_es_client.delete_by_query = AsyncMock(side_effect=Exception("boom"))
    service = ElasticService(mock_es_client)

    with pytest.raises(Exception) as exc:
        await service.delete_by_query("test_index", {"query": {"match_all": {}}})
    assert "boom" in str(exc.value)


@pytest.mark.asyncio
async def test_bulk_success_passthrough(mock_es_client):
    """bulk() should pass through the ES response unchanged."""
    actions = [{"index": {"_index": "idx", "_id": "1"}}, {"field": "v"}]
    mock_response = {"errors": False, "items": [{"index": {"result": "created"}}]}
    mock_es_client.bulk = AsyncMock(return_value=mock_response)

    svc = ElasticService(mock_es_client)

    result = await svc.bulk(actions)
    assert result == mock_response
    mock_es_client.bulk.assert_awaited_once_with(body=actions, refresh=True)


@pytest.mark.asyncio
async def test_bulk_es_not_found_wrapped(mock_es_client):
    """bulk() should wrap ESNotFoundError as NotFoundError."""
    mock_es_client.bulk = AsyncMock(
        side_effect=ESNotFoundError(
            "Index missing",
            meta=MagicMock(status=404),
            body={"error": {"type": "index_not_found_exception"}},
        )
    )

    svc = ElasticService(mock_es_client)

    with pytest.raises(NotFoundError) as exc:
        await svc.bulk([{"delete": {"_index": "missing", "_id": "1"}}])
    assert exc.value.status_code == 404
    assert "index_not_found_exception" in str(exc.value.body)


@pytest.mark.asyncio
async def test_bulk_request_error_wrapped_as_bad_request(mock_es_client):
    """bulk() should wrap RequestError as BadRequestError."""
    mock_es_client.bulk = AsyncMock(
        side_effect=RequestError(
            "Invalid request",
            meta=MagicMock(status=400),
            body={"error": {"type": "parse_exception"}},
        )
    )

    svc = ElasticService(mock_es_client)

    with pytest.raises(BadRequestError):
        await svc.bulk([{"index": {"_index": "idx"}}, "not-a-doc"])


@pytest.mark.asyncio
async def test_bulk_generic_error_passthrough(mock_es_client):
    """bulk() should propagate unexpected exceptions."""
    mock_es_client.bulk = AsyncMock(side_effect=Exception("boom"))

    svc = ElasticService(mock_es_client)

    with pytest.raises(Exception) as exc:
        await svc.bulk([{"index": {"_index": "idx"}}, {"a": 1}])
    assert "boom" in str(exc.value)


@pytest.mark.asyncio
async def test_get_all_docs_no_hits_returns_empty_list(mock_es_client):
    """get_all_docs returns [] when there are no hits."""
    mock_es_client.search = AsyncMock(
        return_value={"hits": {"total": {"value": 0}, "hits": []}}
    )
    svc = ElasticService(mock_es_client)

    result = await svc.get_all_docs("idx")
    assert result == []
    mock_es_client.search.assert_awaited_once_with(
        index="idx", body={"query": {"match_all": {}}}, size=10
    )


@pytest.mark.asyncio
async def test_get_all_docs_missing_hits_key_graceful(mock_es_client):
    """get_all_docs handles missing 'hits' key gracefully."""
    mock_es_client.search = AsyncMock(return_value={})
    svc = ElasticService(mock_es_client)

    result = await svc.get_all_docs("idx")
    assert result == []
    mock_es_client.search.assert_awaited_once_with(
        index="idx", body={"query": {"match_all": {}}}, size=10
    )


@pytest.mark.asyncio
async def test_create_index_only_mappings(mock_es_client):
    """create_index sends only mappings when settings are not provided."""
    mappings = {"properties": {"title": {"type": "keyword"}}}
    mock_resp = {"acknowledged": True, "index": "idx"}
    mock_es_client.indices.create = AsyncMock(return_value=mock_resp)

    svc = ElasticService(mock_es_client)

    result = await svc.create_index("idx", mappings=mappings)
    assert result == mock_resp
    mock_es_client.indices.create.assert_awaited_once_with(
        index="idx",
        body={
            "mappings": {"properties": {"title": {"type": "keyword"}}},
            "settings": {"index": {"mapping.total_fields.limit": 7000}},
        },
    )


@pytest.mark.asyncio
async def test_create_index_only_settings(mock_es_client):
    """create_index sends only settings when mappings are not provided."""
    settings_cfg = {"number_of_shards": 1}
    mock_resp = {"acknowledged": True, "index": "idx"}
    mock_es_client.indices.create = AsyncMock(return_value=mock_resp)

    svc = ElasticService(mock_es_client)

    result = await svc.create_index("idx", settings_config=settings_cfg)
    assert result == mock_resp
    mock_es_client.indices.create.assert_awaited_once_with(
        index="idx",
        body={
            "settings": {
                "number_of_shards": 1,
                "index": {"mapping.total_fields.limit": 7000},
            }
        },
    )


@pytest.mark.asyncio
async def test_raw_search_ok_when_meta_keys_absent(mock_es_client):
    """raw_search should return hits unchanged when ES omits meta keys."""
    index = "idx"
    query = {"query": {"match_all": {}}}
    mock_resp = {
        "hits": {
            "total": {"value": 1, "relation": "eq"},
            "hits": [{"_id": "1", "_source": {"x": 1}}],
        }
    }
    mock_es_client.search = AsyncMock(return_value=mock_resp)

    svc = ElasticService(mock_es_client)

    result = await svc.raw_search(index, query)
    assert result == mock_resp  # nothing to strip
    mock_es_client.search.assert_awaited_once_with(index=index, body=query)


@pytest.mark.asyncio
async def test_delete_by_query_failure_without_cause_fields(mock_es_client):
    """delete_by_query maps failures missing 'cause' to None and marks success False."""
    raw = {
        "deleted": 0,
        "total": 1,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [
            {
                "index": "idx",
                "shard": 0,
                "status": 409,
                # 'cause' intentionally omitted
            }
        ],
    }
    mock_es_client.delete_by_query = AsyncMock(return_value=raw)

    svc = ElasticService(mock_es_client)

    result = await svc.delete_by_query("idx", {"query": {"match_all": {}}})
    assert result["success"] is False
    assert result["failures"] == [
        {"index": "idx", "shard": 0, "status": 409, "type": None, "reason": None}
    ]
    mock_es_client.delete_by_query.assert_awaited_once_with(
        index="idx",
        body={"query": {"match_all": {}}},
        refresh=True,
        conflicts="proceed",
    )


@pytest.mark.asyncio
async def test_get_all_docs_exception_handling(mock_es_client):
    """Test exception handling in get_all_docs method."""
    mock_es_client.search = AsyncMock(side_effect=Exception("Search failed"))
    service = ElasticService(mock_es_client)

    with pytest.raises(Exception) as exc_info:
        await service.get_all_docs("test_index")

    assert "Search failed" in str(exc_info.value)


@pytest.mark.asyncio
async def test_create_document_generic_exception(mock_es_client):
    """Test generic exception handling in create_document method."""
    mock_es_client.index = AsyncMock(side_effect=Exception("Unexpected error"))
    service = ElasticService(mock_es_client)

    with pytest.raises(Exception) as exc_info:
        await service.create_document("test_index", {"key": "value"})

    assert "Unexpected error" in str(exc_info.value)


@pytest.mark.asyncio
async def test_create_index_generic_exception(mock_es_client):
    """Test generic exception handling in create_index method."""
    mock_es_client.indices.create = AsyncMock(
        side_effect=Exception("Index creation failed")
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(Exception) as exc_info:
        await service.create_index("test_index")

    assert "Index creation failed" in str(exc_info.value)


@pytest.mark.asyncio
async def test_create_index_bad_request_non_exists_exception(mock_es_client):
    """Test BadRequestError that's not resource_already_exists_exception."""
    mock_es_client.indices.create = AsyncMock(
        side_effect=BadRequestError(
            message="Invalid mapping structure",
            meta=MagicMock(status=400),
            body={"error": {"reason": "Mapping validation failed"}},
        )
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(BadRequestError) as exc_info:
        await service.create_index("test_index", {"properties": {"invalid": "mapping"}})

    assert "Invalid mapping structure" in str(exc_info.value)
    mock_es_client.indices.create.assert_awaited_once_with(
        index="test_index",
        body={
            "mappings": {"properties": {"invalid": "mapping"}},
            "settings": {"index": {"mapping.total_fields.limit": 7000}},
        },
    )


@pytest.mark.asyncio
async def test_update_by_query_success_default_refresh(mock_es_client):
    """update_by_query returns summarized fields and uses refresh=True by default."""
    mock_response = {
        "updated": 4,
        "total": 4,
        "batches": 2,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
    }
    mock_es_client.update_by_query = AsyncMock(return_value=mock_response)
    service = ElasticService(mock_es_client)

    body = {"query": {"match_all": {}}}
    result = await service.update_by_query("test_index", body)

    assert result == {
        "success": True,
        "updated": 4,
        "total": 4,
        "batches": 2,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
    }
    mock_es_client.update_by_query.assert_awaited_once_with(
        index="test_index", body=body, refresh=True, conflicts="proceed"
    )


@pytest.mark.asyncio
async def test_update_by_query_success_refresh_false(mock_es_client):
    """update_by_query forwards refresh=False to the client."""
    mock_response = {
        "updated": 2,
        "total": 2,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
    }
    mock_es_client.update_by_query = AsyncMock(return_value=mock_response)
    service = ElasticService(mock_es_client)

    body = {"query": {"term": {"status": "active"}}}
    result = await service.update_by_query("test_index", body, refresh=False)

    assert result["success"] is True
    assert result["updated"] == 2
    mock_es_client.update_by_query.assert_awaited_once_with(
        index="test_index", body=body, refresh=False, conflicts="proceed"
    )


@pytest.mark.asyncio
async def test_update_by_query_maps_failures_and_timeout(mock_es_client):
    """Failures are mapped to simplified records and timed_out sets success to False."""
    mock_response = {
        "updated": 1,
        "total": 3,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 1,
        "timed_out": True,
        "failures": [
            {
                "index": "test_index",
                "shard": 1,
                "status": 409,
                "cause": {
                    "type": "version_conflict_engine_exception",
                    "reason": "conflict",
                },
            }
        ],
    }
    mock_es_client.update_by_query = AsyncMock(return_value=mock_response)
    service = ElasticService(mock_es_client)

    result = await service.update_by_query("test_index", {"query": {"match_all": {}}})

    assert result["success"] is False
    assert result["timed_out"] is True
    assert result["updated"] == 1
    assert result["failures"] == [
        {
            "index": "test_index",
            "shard": 1,
            "status": 409,
            "type": "version_conflict_engine_exception",
            "reason": "conflict",
        }
    ]


@pytest.mark.asyncio
async def test_update_by_query_failures_none_treated_empty(mock_es_client):
    """A None failures array should be treated as empty for success computation."""
    mock_response = {
        "updated": 0,
        "total": 0,
        "batches": 0,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": None,
    }
    mock_es_client.update_by_query = AsyncMock(return_value=mock_response)
    service = ElasticService(mock_es_client)

    result = await service.update_by_query("test_index", {"query": {"match_none": {}}})

    assert result["success"] is True
    assert result["failures"] == []
    assert result["updated"] == 0


@pytest.mark.asyncio
async def test_update_by_query_not_found(mock_es_client):
    """NotFoundError from client should bubble up unchanged."""
    mock_es_client.update_by_query = AsyncMock(
        side_effect=NotFoundError("Index missing", MagicMock(status=404), {})
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(NotFoundError):
        await service.update_by_query("missing_index", {"query": {"match_all": {}}})


@pytest.mark.asyncio
async def test_update_by_query_bad_request(mock_es_client):
    """BadRequestError from client should bubble up unchanged."""
    mock_es_client.update_by_query = AsyncMock(
        side_effect=BadRequestError("Bad query", MagicMock(status=400), {})
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(BadRequestError):
        await service.update_by_query("test_index", {"query": {"bad": "syntax"}})


@pytest.mark.asyncio
async def test_update_by_query_generic_error(mock_es_client):
    """Generic exceptions should propagate."""
    mock_es_client.update_by_query = AsyncMock(side_effect=Exception("boom"))
    service = ElasticService(mock_es_client)

    with pytest.raises(Exception) as exc:
        await service.update_by_query("test_index", {"query": {"match_all": {}}})
    assert "boom" in str(exc.value)


@pytest.mark.asyncio
async def test_update_by_query_failure_without_cause_fields(mock_es_client):
    """update_by_query maps failures missing 'cause' fields to None and marks success False."""  # noqa
    raw = {
        "updated": 0,
        "total": 1,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [
            {
                "index": "idx",
                "shard": 0,
                "status": 409,
                # 'cause' intentionally omitted
            }
        ],
    }
    mock_es_client.update_by_query = AsyncMock(return_value=raw)

    svc = ElasticService(mock_es_client)

    result = await svc.update_by_query("idx", {"query": {"match_all": {}}})
    assert result["success"] is False
    assert result["failures"] == [
        {"index": "idx", "shard": 0, "status": 409, "type": None, "reason": None}
    ]
    mock_es_client.update_by_query.assert_awaited_once_with(
        index="idx",
        body={"query": {"match_all": {}}},
        refresh=True,
        conflicts="proceed",
    )


@pytest.mark.asyncio
async def test_delete_index_success(mock_es_client):
    """Test successful index deletion."""
    mock_es_client.indices.delete = AsyncMock(return_value={"acknowledged": True})
    service = ElasticService(mock_es_client)

    result = await service.delete_index("test_index")
    assert result["acknowledged"] is True
    mock_es_client.indices.delete.assert_awaited_once_with(index="test_index")


@pytest.mark.asyncio
async def test_reindex_success_with_script(mock_es_client):
    """Test successful reindex with a hydration script."""
    mock_es_client.reindex = AsyncMock(return_value={"created": 10})
    service = ElasticService(mock_es_client)

    hydration_script = {"lang": "painless", "source": "ctx._source['foo'] = 'bar';"}

    result = await service.reindex(
        source_index="source_idx",
        dest_index="dest_idx",
        hydration_script=hydration_script,
    )

    assert result["created"] == 10
    mock_es_client.reindex.assert_awaited_once_with(
        body={
            "source": {"index": "source_idx"},
            "dest": {"index": "dest_idx"},
            "script": hydration_script,
        },
        wait_for_completion=True,
        refresh=True,
        requests_per_second=-1,
        conflicts="proceed",
        timeout="10m",
        scroll="10m",
        request_timeout=630.0,  # 10m + 30s buffer
    )


@pytest.mark.asyncio
async def test_delete_index_not_found(mock_es_client, caplog):
    """Test delete_index logs warning and returns response if index not found."""
    mock_es_client.indices.delete = AsyncMock(
        side_effect=NotFoundError(meta={}, body={}, message="index not found")
    )

    service = ElasticService(mock_es_client)

    with caplog.at_level("WARNING"):
        result = await service.delete_index("nonexistent_index")

    # Validate the synthetic fallback response
    assert result == {
        "acknowledged": True,
        "index": "nonexistent_index",
        "already_deleted": True,
    }

    # Validate that a warning was logged
    assert any(
        "Index 'nonexistent_index' not found, skipping delete" in r.message
        for r in caplog.records
    )


@pytest.mark.asyncio
async def test_reindex_raises_bad_request(mock_es_client, caplog):
    """Test reindex raises BadRequestError and logs it."""
    fake_meta = SimpleNamespace(status=400)
    fake_body = {"error": "bad request"}

    # Construct the real error and patch __str__ to avoid exception during formatting
    error = BadRequestError(meta=fake_meta, body=fake_body, message="bad request")
    error.__str__ = lambda self=error: "BadRequestError: bad request"

    mock_es_client.reindex = AsyncMock(side_effect=error)

    service = ElasticService(mock_es_client)

    with caplog.at_level("ERROR"), pytest.raises(BadRequestError):
        await service.reindex("source", "dest")

    assert any("Bad request during reindex" in r.getMessage() for r in caplog.records)


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "index_exists, alias_exists, expected",
    [
        (True, False, True),  # Exists as index
        (False, True, True),  # Exists as alias
        (False, False, False),  # Neither
    ],
)
async def test_index_exists_combined_check(
    mock_es_client, index_exists, alias_exists, expected
):
    """Check that index_exists returns True if name is index or alias."""
    mock_es_client.indices.exists = AsyncMock(return_value=index_exists)
    mock_es_client.indices.exists_alias = AsyncMock(return_value=alias_exists)

    service = ElasticService(mock_es_client)

    result = await service.index_exists("my_index")
    assert result is expected

    mock_es_client.indices.exists.assert_awaited_once_with(index="my_index")
    if not index_exists:
        mock_es_client.indices.exists_alias.assert_awaited_once_with(name="my_index")
    else:
        mock_es_client.indices.exists_alias.assert_not_called()


@pytest.mark.asyncio
async def test_index_exists_raises_on_error(mock_es_client):
    """index_exists raises if Elasticsearch client errors."""
    mock_es_client.indices.exists = AsyncMock(side_effect=Exception("Boom!"))

    service = ElasticService(mock_es_client)

    with pytest.raises(Exception) as exc:
        await service.index_exists("my_index")

    assert "Boom!" in str(exc.value)


@pytest.mark.asyncio
async def test_update_aliases_success():
    """Ensure alias is updated correctly with proper actions."""
    mock_client = MagicMock()
    mock_client.indices.update_aliases = AsyncMock()

    service = ElasticService(mock_client)

    await service.update_aliases("claims", "claims_v20250901_000001")

    expected_actions = [
        {"remove": {"alias": "claims", "index": "*"}},
        {"add": {"alias": "claims", "index": "claims_v20250901_000001"}},
    ]
    mock_client.indices.update_aliases.assert_awaited_once_with(
        actions=expected_actions
    )


@pytest.mark.asyncio
async def test_update_aliases_bad_request_error():
    """Ensure BadRequestError is raised and logged properly."""
    mock_client = MagicMock()
    mock_client.indices.update_aliases = AsyncMock(
        side_effect=BadRequestError("bad", MagicMock(), {})
    )

    service = ElasticService(mock_client)

    with pytest.raises(BadRequestError):
        await service.update_aliases("claims", "claims_v20250901_000001")


@pytest.mark.asyncio
async def test_update_aliases_generic_exception():
    """Ensure unexpected exception is raised and logged."""
    mock_client = MagicMock()
    mock_client.indices.update_aliases = AsyncMock(side_effect=Exception("unexpected"))

    service = ElasticService(mock_client)

    with pytest.raises(Exception) as exc_info:
        await service.update_aliases("claims", "claims_v20250901_000001")

    assert "unexpected" in str(exc_info.value)


@pytest.mark.asyncio
async def test_resolve_alias_success():
    """Ensure resolve_alias returns concrete index names."""
    mock_client = MagicMock()
    mock_client.indices.get_alias = AsyncMock(
        return_value={"claims_v20250901_000001": {"aliases": {"claims": {}}}}
    )

    service = ElasticService(mock_client)

    result = await service.resolve_alias("claims")
    assert result == ["claims_v20250901_000001"]


@pytest.mark.asyncio
async def test_resolve_alias_not_found_returns_empty_list():
    """Ensure resolve_alias returns empty list on NotFoundError."""
    mock_client = MagicMock()
    mock_client.indices.get_alias = AsyncMock(
        side_effect=NotFoundError("not found", MagicMock(), {})
    )

    service = ElasticService(mock_client)

    result = await service.resolve_alias("nonexistent-alias")
    assert result == []


@pytest.mark.asyncio
async def test_get_mapping_fallback_to_index_on_alias_not_found():
    """get_mapping should fallback to using the name directly if alias not found."""
    index = "direct-index"

    # Simulate alias not found, fallback to get_mapping(index)
    mock_es_client = MagicMock()
    mock_es_client.indices.get_alias = AsyncMock(
        side_effect=NotFoundError("Alias not found", MagicMock(), {})
    )
    mock_es_client.indices.get_mapping = AsyncMock(
        return_value={index: {"mappings": {"properties": {"foo": {"type": "text"}}}}}
    )

    service = ElasticService(mock_es_client)

    result = await service.get_mapping(index)
    assert "mappings" in result
    assert "foo" in result["mappings"]["properties"]
    assert result["mappings"]["properties"]["foo"]["type"] == "text"


# ===== CONNECTION ERROR TESTS =====
@pytest.mark.asyncio
async def test_raw_search_connection_error(mock_es_client):
    """ConnectionError is translated to HTTP 503 with structured detail."""
    mock_es_client.search = AsyncMock(side_effect=ConnectionError("Connection failed"))
    service = ElasticService(mock_es_client)

    with pytest.raises(HTTPException) as exc_info:
        await service.raw_search("test_index", {"query": {"match_all": {}}})

    assert exc_info.value.status_code == 503
    detail = exc_info.value.detail
    assert isinstance(detail, dict)
    assert detail.get("error") == "elasticsearch_unavailable"
    assert detail.get("op") == "search"
    assert detail.get("type") == "ConnectionError"
    assert "Connection error" in detail.get("message", "")


@pytest.mark.asyncio
async def test_raw_search_auth_exception(mock_es_client):
    """AuthenticationException is translated to HTTP 503 with structured detail."""
    mock_es_client.search = AsyncMock(
        side_effect=AuthenticationException(
            message="Bad ES Auth", meta=MagicMock(status=401), body={}
        )
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(HTTPException) as exc_info:
        await service.raw_search("test_index", {"query": {"match_all": {}}})

    assert exc_info.value.status_code == 503
    detail = exc_info.value.detail
    assert isinstance(detail, dict)
    assert detail.get("error") == "elasticsearch_unavailable"
    assert detail.get("op") == "search"
    assert detail.get("type") == "AuthenticationException"
    assert "AuthenticationException" in detail.get("message", "")


@pytest.mark.asyncio
async def test_raw_search_connection_timeout(mock_es_client):
    """ConnectionTimeout is translated to HTTP 503 with structured detail."""
    mock_es_client.search = AsyncMock(
        side_effect=ConnectionTimeout("Connection timed out")
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(HTTPException) as exc_info:
        await service.raw_search("test_index", {"query": {"match_all": {}}})

    assert exc_info.value.status_code == 503
    detail = exc_info.value.detail
    assert isinstance(detail, dict)
    assert detail.get("error") == "elasticsearch_unavailable"
    assert detail.get("op") == "search"
    assert detail.get("type") == "ConnectionTimeout"
    assert "Connection timed out" in detail.get("message", "")


@pytest.mark.asyncio
async def test_raw_search_transport_error(mock_es_client):
    """TransportError is translated to HTTP 503 with structured detail."""
    mock_es_client.search = AsyncMock(side_effect=TransportError("Transport error"))
    service = ElasticService(mock_es_client)

    with pytest.raises(HTTPException) as exc_info:
        await service.raw_search("test_index", {"query": {"match_all": {}}})

    assert exc_info.value.status_code == 503
    detail = exc_info.value.detail
    assert isinstance(detail, dict)
    assert detail.get("error") == "elasticsearch_unavailable"
    assert detail.get("op") == "search"
    assert detail.get("type") == "TransportError"
    assert "Transport error" in detail.get("message", "")


@pytest.mark.asyncio
async def test_delete_by_query_error_edge_cases(mock_es_client):
    """Test delete_by_query edge cases for better coverage."""
    # Test when response has no failures
    mock_response = {
        "deleted": 5,
        "total": 5,
        "batches": 1,
        "version_conflicts": 0,
        "noops": 0,
        "timed_out": False,
        "failures": None,  # Edge case: None instead of []
    }
    mock_es_client.delete_by_query = AsyncMock(return_value=mock_response)
    service = ElasticService(mock_es_client)

    result = await service.delete_by_query("test_index", {"query": {"match_all": {}}})

    assert result["success"] is True
    assert result["deleted"] == 5
    assert result["failures"] == []  # Should convert None to []


@pytest.mark.asyncio
async def test_update_by_query_error_edge_cases(mock_es_client):
    """Test update_by_query edge cases for better coverage."""
    # Test when response has failures
    mock_response = {
        "updated": 3,
        "total": 5,
        "batches": 1,
        "version_conflicts": 1,
        "noops": 1,
        "timed_out": True,
        "failures": [
            {
                "index": "test_index",
                "shard": 0,
                "status": 409,
                "cause": {
                    "type": "version_conflict_engine_exception",
                    "reason": "version conflict",
                },
            }
        ],
    }
    mock_es_client.update_by_query = AsyncMock(return_value=mock_response)
    service = ElasticService(mock_es_client)

    result = await service.update_by_query("test_index", {"query": {"match_all": {}}})

    assert result["success"] is False  # timed_out=True and failures exist
    assert result["updated"] == 3
    assert result["version_conflicts"] == 1
    assert result["timed_out"] is True
    assert len(result["failures"]) == 1
    assert result["failures"][0]["status"] == 409


@pytest.mark.asyncio
async def test_delete_index_already_deleted_edge_case(mock_es_client):
    """Test delete_index when index is already deleted."""
    mock_es_client.indices.delete = AsyncMock(
        side_effect=NotFoundError("Index not found", MagicMock(), {})
    )
    service = ElasticService(mock_es_client)

    result = await service.delete_index("non_existent_index")

    assert result["acknowledged"] is True
    assert result["index"] == "non_existent_index"
    assert result["already_deleted"] is True


@pytest.mark.asyncio
async def test_create_index_invalid_name_exception(mock_es_client):
    """Test create_index with invalid index name exception."""
    mock_es_client.indices.create = AsyncMock(
        side_effect=BadRequestError(
            "invalid_index_name_exception: Invalid index name", MagicMock(), {}
        )
    )
    service = ElasticService(mock_es_client)

    # Should return success-like response for invalid_index_name_exception
    result = await service.create_index("invalid-index-name")

    assert result["acknowledged"] is True
    assert result["index"] == "invalid-index-name"
    assert result["already_exists"] is True


@pytest.mark.asyncio
async def test_create_index_duplicate_settings_assignment():
    """Test create_index to cover the duplicate settings assignment line."""
    mock_es_client = MagicMock()
    mock_es_client.indices.create = AsyncMock(
        return_value={
            "acknowledged": True,
            "shards_acknowledged": True,
            "index": "test_index",
        }
    )
    service = ElasticService(mock_es_client)

    # This will cover the line where settings is assigned twice
    result = await service.create_index(
        "test_index",
        mappings={"properties": {"field": {"type": "text"}}},
        settings_config={"number_of_shards": 1},
    )

    assert result["acknowledged"] is True

    # Verify the call was made with correct body structure
    call_args = mock_es_client.indices.create.call_args
    body = call_args[1]["body"]
    assert "mappings" in body
    assert "settings" in body
    assert body["settings"]["index"]["mapping.total_fields.limit"] == 7000


@pytest.mark.asyncio
async def test_resolve_alias_exception_edge_case(mock_es_client):
    """Non-NotFound errors in resolve_alias are translated to HTTP 503."""
    mock_es_client.indices.get_alias = AsyncMock(
        side_effect=ConnectionError("Connection failed")
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(HTTPException) as exc_info:
        await service.resolve_alias("test_alias")

    assert exc_info.value.status_code == 503
    detail = exc_info.value.detail
    assert isinstance(detail, dict)
    assert detail.get("error") == "elasticsearch_unavailable"
    assert detail.get("op") == "indices.get_alias(resolve_alias)"
    assert detail.get("type") == "ConnectionError"
    assert "Connection error" in detail.get("message", "")


@pytest.mark.asyncio
async def test_get_mapping_no_mapping_found_edge_case():
    """Test get_mapping when mapping response doesn't contain the expected index."""
    mock_es_client = MagicMock()
    mock_es_client.indices.get_alias = AsyncMock(
        side_effect=NotFoundError("Alias not found", MagicMock(), {})
    )
    # Return empty response to trigger ValueError
    mock_es_client.indices.get_mapping = AsyncMock(
        return_value={}  # No mapping for the index
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(ValueError) as exc_info:
        await service.get_mapping("test_index")

    assert "Mapping not found for index 'test_index'" in str(exc_info.value)


@pytest.mark.asyncio
async def test_reindex_with_all_parameters(mock_es_client):
    """Test reindex with all parameters to ensure full coverage."""
    mock_response = {"created": 100, "total": 100}
    mock_es_client.reindex = AsyncMock(return_value=mock_response)
    service = ElasticService(mock_es_client)

    hydration_script = {"source": "ctx._source.new_field = 'value'", "lang": "painless"}

    result = await service.reindex(
        source_index="source_index",
        dest_index="dest_index",
        hydration_script=hydration_script,
        wait_for_completion=False,
        refresh=False,
    )

    assert result["created"] == 100

    # Verify the call was made with correct parameters
    call_args = mock_es_client.reindex.call_args
    assert call_args[1]["wait_for_completion"] is False
    assert call_args[1]["refresh"] is False
    assert call_args[1]["body"]["script"] == hydration_script


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "case, expected_op",
    [
        ("indices_get_alias", "indices.get_alias"),
        ("indices_exists", "indices.exists/exists_alias"),
        ("indices_create", "indices.create"),
        ("indices_delete", "indices.delete"),
        ("indices_update_aliases", "indices.update_aliases"),
        ("get_mapping_path", "indices.get_mapping/get_alias"),
        ("get_all_docs", "search(get_all_docs)"),
        ("get_doc", "get"),
        ("index_doc", "index"),
        ("update_doc", "update"),
        ("delete_doc", "delete"),
        ("bulk", "bulk"),
        ("reindex", "reindex"),
    ],
)
async def test_connection_error_paths_are_wrapped(case, expected_op):
    """ConnectionError paths should be wrapped into HTTP 503 with structured detail."""
    client = MagicMock()
    client.indices = MagicMock()
    svc = ElasticService(client)

    # --- arrange client mocks per case ---
    if case == "indices_get_alias":
        client.indices.get_alias = AsyncMock(side_effect=ConnectionError("down"))
    elif case == "indices_exists":
        client.indices.exists = AsyncMock(side_effect=ConnectionError("down"))
        # ensure alias check is awaitable if reached
        client.indices.exists_alias = AsyncMock(return_value=False)
    elif case == "indices_create":
        client.indices.create = AsyncMock(side_effect=ConnectionError("down"))
    elif case == "indices_delete":
        client.indices.delete = AsyncMock(side_effect=ConnectionError("down"))
    elif case == "indices_update_aliases":
        client.indices.update_aliases = AsyncMock(side_effect=ConnectionError("down"))
    elif case == "get_mapping_path":
        # let alias resolution succeed; fail on get_mapping
        client.indices.get_alias = AsyncMock(return_value={"idx_or_alias": {}})
        client.indices.get_mapping = AsyncMock(side_effect=ConnectionError("down"))
    elif case == "get_all_docs":
        client.search = AsyncMock(side_effect=ConnectionError("down"))
    elif case == "get_doc":
        client.get = AsyncMock(side_effect=ConnectionError("down"))
    elif case == "index_doc":
        client.index = AsyncMock(side_effect=ConnectionError("down"))
    elif case == "update_doc":
        client.update = AsyncMock(side_effect=ConnectionError("down"))
    elif case == "delete_doc":
        client.delete = AsyncMock(side_effect=ConnectionError("down"))
    elif case == "bulk":
        client.bulk = AsyncMock(side_effect=ConnectionError("down"))
    elif case == "reindex":
        client.reindex = AsyncMock(side_effect=ConnectionError("down"))
    else:
        pytest.fail(f"Unknown case {case}")

    # --- act & assert ---
    with pytest.raises(HTTPException) as exc:
        if case == "indices_get_alias":
            await svc.get_all_indices()
        elif case == "indices_exists":
            await svc.index_exists("any")
        elif case == "indices_create":
            await svc.create_index("idx")
        elif case == "indices_delete":
            await svc.delete_index("idx")
        elif case == "indices_update_aliases":
            await svc.update_aliases("alias", "idx_new")
        elif case == "get_mapping_path":
            await svc.get_mapping("idx_or_alias")
        elif case == "get_all_docs":
            await svc.get_all_docs("idx")
        elif case == "get_doc":
            await svc.get_doc_properties("idx", "1")
        elif case == "index_doc":
            await svc.create_document("idx", {"a": 1})
        elif case == "update_doc":
            await svc.update_document("idx", "1", {"a": 2})
        elif case == "delete_doc":
            await svc.delete_document("idx", "1")
        elif case == "bulk":
            await svc.bulk([{"index": {"_index": "idx", "_id": "1"}}, {"a": 1}])
        elif case == "reindex":
            await svc.reindex("src", "dest")

    err = exc.value
    assert err.status_code == 503
    assert isinstance(err.detail, dict)
    assert err.detail["error"] == "elasticsearch_unavailable"
    assert err.detail["op"] == expected_op
    assert err.detail["type"] == "ConnectionError"


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "exc_cls",
    [ConnectionTimeout, TransportError],
)
async def test_create_document_other_transport_wrapped(exc_cls):
    """create_document wraps ConnectionTimeout/TransportError into HTTP 503."""
    client = MagicMock()
    client.index = AsyncMock(side_effect=exc_cls("nope"))
    svc = ElasticService(client)

    with pytest.raises(HTTPException) as exc:
        await svc.create_document("idx", {"a": 1})
    assert exc.value.status_code == 503
    assert exc.value.detail["op"] == "index"
    assert exc.value.detail["type"] == exc_cls.__name__


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "method_name, op, attr_name",
    [
        ("update_document", "update", "update"),
        ("delete_document", "delete", "delete"),
        ("bulk", "bulk", "bulk"),
        ("reindex", "reindex", "reindex"),
        ("get_mapping", "indices.get_mapping/get_alias", "indices.get_mapping"),
    ],
)
async def test_other_methods_transport_wrapped(method_name, op, attr_name):
    """A few representative methods tested with ConnectionTimeout."""
    client = MagicMock()
    client.indices = MagicMock()

    if attr_name.startswith("indices."):
        # ensure get_alias is awaitable and succeeds so get_mapping is reached
        client.indices.get_alias = AsyncMock(return_value={"alias-or-index": {}})
        _, sub = attr_name.split(".", 1)
        setattr(
            client.indices, sub, AsyncMock(side_effect=ConnectionTimeout("timeout"))
        )
    else:
        setattr(client, attr_name, AsyncMock(side_effect=ConnectionTimeout("timeout")))

    svc = ElasticService(client)

    with pytest.raises(HTTPException) as exc:
        if method_name == "update_document":
            await svc.update_document("idx", "1", {"x": 1})
        elif method_name == "delete_document":
            await svc.delete_document("idx", "1")
        elif method_name == "bulk":
            await svc.bulk([{"index": {"_index": "idx", "_id": "1"}}, {"a": 1}])
        elif method_name == "reindex":
            await svc.reindex("src", "dest")
        elif method_name == "get_mapping":
            await svc.get_mapping("alias-or-index")
        else:
            pytest.fail("Bad test wiring")

    assert exc.value.status_code == 503
    assert exc.value.detail["op"] == op
    assert exc.value.detail["type"] == "ConnectionTimeout"


@pytest.mark.asyncio
async def test_update_by_query_minimal_kwargs_unchanged(svc_and_client):
    """When no tuning params are provided, the client is called with legacy kwargs."""
    svc, client = svc_and_client
    raw = {
        "updated": 3,
        "total": 3,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
    }
    client.update_by_query = AsyncMock(return_value=raw)

    body = {"query": {"match_all": {}}}
    out = await svc.update_by_query("idx", body)  # no tuning args

    assert out == {
        "success": True,
        "updated": 3,
        "total": 3,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
    }
    client.update_by_query.assert_awaited_once_with(
        index="idx", body=body, refresh=True, conflicts="proceed"
    )


@pytest.mark.asyncio
async def test_update_by_query_forwards_all_tuning_kwargs(svc_and_client):
    """Provided tuning params are forwarded and summarized output is returned."""
    svc, client = svc_and_client
    raw = {
        "updated": 10,
        "total": 10,
        "batches": 5,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
    }
    client.update_by_query = AsyncMock(return_value=raw)

    body = {"query": {"term": {"status": "active"}}}
    out = await svc.update_by_query(
        "idx",
        body,
        refresh=False,
        slices="auto",
        requests_per_second=-1,
        timeout="10m",
        batch_size=1000,
        scroll="5m",
    )

    assert out["success"] is True
    assert out["updated"] == 10

    client.update_by_query.assert_awaited_once_with(
        index="idx",
        body=body,
        refresh=False,
        conflicts="proceed",
        slices="auto",
        requests_per_second=-1,
        timeout="10m",
        scroll="5m",  # explicit scroll must win over timeout mirroring
        scroll_size=1000,  # batch_size -> scroll_size
        request_timeout=630.0,  # 10m + 30s buffer
    )


@pytest.mark.asyncio
async def test_update_by_query_timeout_sets_scroll_when_absent(svc_and_client):
    """If timeout is provided without scroll, the scroll mirrors timeout."""
    svc, client = svc_and_client
    client.update_by_query = AsyncMock(
        return_value={
            "updated": 1,
            "total": 1,
            "batches": 1,
            "noops": 0,
            "version_conflicts": 0,
            "timed_out": False,
            "failures": [],
        }
    )

    body = {"query": {"match_all": {}}}
    await svc.update_by_query("idx", body, timeout="8m")  # scroll not provided

    # Ensure 'scroll' defaulted to 'timeout'
    client.update_by_query.assert_awaited_once_with(
        index="idx",
        body=body,
        refresh=True,
        conflicts="proceed",
        timeout="8m",
        scroll="8m",
        request_timeout=510.0,  # 8m + 30s buffer
    )


@pytest.mark.asyncio
async def test_update_by_query_batch_size_maps_to_scroll_size(svc_and_client):
    """batch_size must be passed to the client as 'scroll_size'."""
    svc, client = svc_and_client
    client.update_by_query = AsyncMock(
        return_value={
            "updated": 0,
            "total": 0,
            "batches": 0,
            "noops": 0,
            "version_conflicts": 0,
            "timed_out": False,
            "failures": [],
        }
    )

    body = {"query": {"term": {"foo": "bar"}}}
    await svc.update_by_query("idx", body, batch_size=500)

    kwargs = client.update_by_query.await_args.kwargs
    assert kwargs["scroll_size"] == 500
    # And legacy args remain present
    assert kwargs["index"] == "idx"
    assert kwargs["body"] == body
    assert kwargs["refresh"] is True
    assert kwargs["conflicts"] == "proceed"


# ===== _timeout_s helper =====


def test_timeout_s_seconds_suffix():
    """_timeout_s correctly converts a seconds-suffixed string."""
    assert ElasticService._timeout_s("30s") == 60.0


def test_timeout_s_hours_suffix():
    """_timeout_s correctly converts an hours-suffixed string."""
    assert ElasticService._timeout_s("2h") == 7230.0


def test_timeout_s_bare_number():
    """_timeout_s treats a bare numeric string as seconds."""
    assert ElasticService._timeout_s("120") == 150.0


# ===== ES-unavailable paths not covered by existing tests =====


@pytest.mark.asyncio
async def test_delete_by_query_es_unavailable(mock_es_client):
    """delete_by_query raises HTTPException 503 when ES is unavailable."""
    mock_es_client.delete_by_query = AsyncMock(
        side_effect=ConnectionError("connection refused")
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(HTTPException) as exc_info:
        await service.delete_by_query("idx", {"query": {"match_all": {}}})

    assert exc_info.value.status_code == 503


@pytest.mark.asyncio
async def test_update_by_query_es_unavailable(svc_and_client):
    """update_by_query raises HTTPException 503 when ES is unavailable."""
    svc, client = svc_and_client
    client.update_by_query = AsyncMock(side_effect=ConnectionError("gone"))

    with pytest.raises(HTTPException) as exc_info:
        await svc.update_by_query("idx", {"query": {"match_all": {}}})

    assert exc_info.value.status_code == 503


@pytest.mark.asyncio
async def test_delete_index_bad_request(mock_es_client):
    """delete_index raises BadRequestError on a 400 response."""
    fake_meta = SimpleNamespace(status=400)
    mock_es_client.indices.delete = AsyncMock(
        side_effect=BadRequestError(
            meta=fake_meta, body={}, message="index_not_found_exception"
        )
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(BadRequestError):
        await service.delete_index("bad_index")


@pytest.mark.asyncio
async def test_delete_index_generic_error(mock_es_client):
    """delete_index re-raises unexpected errors."""
    mock_es_client.indices.delete = AsyncMock(
        side_effect=RuntimeError("unexpected failure")
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(RuntimeError):
        await service.delete_index("bad_index")


@pytest.mark.asyncio
async def test_reindex_not_found(mock_es_client):
    """Reindex raises NotFoundError when the source index does not exist."""
    mock_es_client.reindex = AsyncMock(
        side_effect=NotFoundError(
            meta=MagicMock(status=404), body={}, message="index not found"
        )
    )
    service = ElasticService(mock_es_client)

    with pytest.raises(NotFoundError):
        await service.reindex("missing_src", "dest_idx")


@pytest.mark.asyncio
async def test_reindex_generic_error(mock_es_client):
    """Reindex re-raises unexpected errors."""
    mock_es_client.reindex = AsyncMock(side_effect=RuntimeError("boom"))
    service = ElasticService(mock_es_client)

    with pytest.raises(RuntimeError):
        await service.reindex("src_idx", "dest_idx")
