"""Tests for the ElasticsearchConnectionProvider."""

import types
from unittest.mock import AsyncMock

import pytest

from app.providers.elasticsearch import ElasticsearchConnectionProvider


class _MockAsyncElasticsearch:
    """Lightweight stand-in for elasticsearch.AsyncElasticsearch.

    We collect init kwargs and expose AsyncMocks for methods used by the provider.
    """

    last_instance = None  # for convenience in tests

    def __init__(self, **kwargs):
        """Initialize mock AsyncElasticsearch."""
        self.kwargs = kwargs
        # namespace for indices.* APIs
        self.indices = types.SimpleNamespace(
            get_alias=AsyncMock(name="indices.get_alias"),
            get_mapping=AsyncMock(name="indices.get_mapping"),
        )
        # top-level client methods used by provider
        self.search = AsyncMock(name="search")
        self.get = AsyncMock(name="get")
        self.index = AsyncMock(name="index")
        self.update = AsyncMock(name="update")
        self.delete = AsyncMock(name="delete")
        self.bulk = AsyncMock(name="bulk")
        self.close = AsyncMock(name="close")

        _MockAsyncElasticsearch.last_instance = self


@pytest.fixture(autouse=True)
def patch_async_es(monkeypatch):
    """Patch AsyncElasticsearch in the provider module with our mock class."""
    monkeypatch.setattr(
        "app.providers.elasticsearch.AsyncElasticsearch",
        _MockAsyncElasticsearch,
        raising=True,
    )
    yield
    _MockAsyncElasticsearch.last_instance = None


# ------------- construction / __aenter__ kwargs -------------


@pytest.mark.asyncio
async def test_aenter_builds_kwargs_basic_auth_hosts():
    """Test basic auth and hosts kwargs construction."""
    cfg = {
        "hosts": ["https://es.local:9243"],
        "user": "u",
        "password": "p",
        "verify_certs": True,
        "request_timeout": 45,
    }
    async with ElasticsearchConnectionProvider(cfg) as prov:
        client = _MockAsyncElasticsearch.last_instance
        assert client is prov.client
        # endpoints
        assert client.kwargs["hosts"] == ["https://es.local:9243"]
        # auth
        assert client.kwargs["basic_auth"] == ("u", "p")
        assert "api_key" not in client.kwargs
        # tls & timeout
        assert client.kwargs["verify_certs"] is True
        assert client.kwargs["request_timeout"] == 45


@pytest.mark.asyncio
async def test_aenter_builds_kwargs_api_key_token():
    """Test api_key token kwargs construction."""
    cfg = {
        "hosts": ["http://localhost:9200"],
        "api_key": "secret-token",
        "verify_certs": False,
    }
    async with ElasticsearchConnectionProvider(cfg):
        client = _MockAsyncElasticsearch.last_instance
        assert client.kwargs["hosts"] == ["http://localhost:9200"]
        assert client.kwargs["api_key"] == "secret-token"
        assert "basic_auth" not in client.kwargs
        assert client.kwargs["verify_certs"] is False


@pytest.mark.asyncio
async def test_aenter_builds_kwargs_api_key_pair_and_cloud_id_and_ca_certs(tmp_path):
    """Test api_key_pair, cloud_id, and ca_certs kwargs construction."""
    ca_path = tmp_path / "ca.pem"
    ca_path.write_text("dummy")
    cfg = {
        "cloud_id": "cluster:encodedstuff",
        "api_key_pair": {"id": "kid", "api_key": "kap"},
        "ca_certs": str(ca_path),
    }
    async with ElasticsearchConnectionProvider(cfg):
        client = _MockAsyncElasticsearch.last_instance
        assert client.kwargs["cloud_id"] == "cluster:encodedstuff"
        assert client.kwargs["api_key"] == ("kid", "kap")
        assert client.kwargs["ca_certs"] == str(ca_path)
        assert "hosts" not in client.kwargs
        assert "basic_auth" not in client.kwargs


# ------------- __aexit__ closes client -------------


@pytest.mark.asyncio
async def test_aexit_closes_client():
    """Test that __aexit__ closes the client."""
    cfg = {"hosts": ["http://localhost:9200"]}
    prov = ElasticsearchConnectionProvider(cfg)
    # enter
    prov = await prov.__aenter__()
    client = _MockAsyncElasticsearch.last_instance
    assert client is prov.client
    # exit
    await prov.__aexit__(None, None, None)
    client.close.assert_awaited_once()


# ------------- operations: indices -------------


@pytest.mark.asyncio
async def test_list_indices_calls_get_alias():
    """Test list_indices calls indices.get_alias."""
    cfg = {"hosts": ["http://localhost:9200"]}
    async with ElasticsearchConnectionProvider(cfg) as prov:
        client = _MockAsyncElasticsearch.last_instance
        client.indices.get_alias.return_value = {"a": {}, "b": {}}

        res = await prov.list_indices()
        assert res == {"a": {}, "b": {}}
        client.indices.get_alias.assert_awaited_once_with(index="*")


@pytest.mark.asyncio
async def test_get_index_mapping_calls_indices_get_mapping():
    """Test get_index_mapping calls indices.get_mapping."""
    cfg = {"hosts": ["http://localhost:9200"]}
    async with ElasticsearchConnectionProvider(cfg) as prov:
        client = _MockAsyncElasticsearch.last_instance
        client.indices.get_mapping.return_value = {"idx": {"mappings": {}}}

        res = await prov.get_index_mapping(index="idx")
        assert res == {"idx": {"mappings": {}}}
        client.indices.get_mapping.assert_awaited_once_with(index="idx")


# ------------- operations: docs CRUD -------------


@pytest.mark.asyncio
async def test_get_docs_match_all_search():
    """Test get_docs performs match_all search."""
    cfg = {"hosts": ["http://localhost:9200"]}
    async with ElasticsearchConnectionProvider(cfg) as prov:
        client = _MockAsyncElasticsearch.last_instance
        client.search.return_value = {"hits": {"total": 0, "hits": []}}

        res = await prov.get_docs(index="users", size=5)
        assert res == {"hits": {"total": 0, "hits": []}}
        client.search.assert_awaited_once_with(
            index="users", size=5, query={"match_all": {}}
        )


@pytest.mark.asyncio
async def test_get_doc_properties_calls_get():
    """Test get_doc_properties calls get."""
    cfg = {"hosts": ["http://localhost:9200"]}
    async with ElasticsearchConnectionProvider(cfg) as prov:
        client = _MockAsyncElasticsearch.last_instance
        client.get.return_value = {"_id": "1"}

        res = await prov.get_doc_properties(index="users", doc_id="1")
        assert res == {"_id": "1"}
        client.get.assert_awaited_once_with(index="users", id="1")


@pytest.mark.asyncio
async def test_create_update_delete_document():
    """Test create, update, and delete document operations."""
    cfg = {"hosts": ["http://localhost:9200"]}
    async with ElasticsearchConnectionProvider(cfg) as prov:
        client = _MockAsyncElasticsearch.last_instance
        client.index.return_value = {"result": "created"}
        client.update.return_value = {"result": "updated"}
        client.delete.return_value = {"result": "deleted"}

        # create
        c = await prov.create_document(index="users", document_body={"name": "A"})
        assert c == {"result": "created"}
        client.index.assert_awaited_once_with(index="users", document={"name": "A"})

        # update
        u = await prov.update_document(
            index="users", doc_id="1", document_body={"x": 1}
        )
        assert u == {"result": "updated"}
        client.update.assert_awaited_once_with(index="users", id="1", doc={"x": 1})

        # delete
        d = await prov.delete_document(index="users", doc_id="1")
        assert d == {"result": "deleted"}
        client.delete.assert_awaited_once_with(index="users", id="1")


# ------------- operations: bulk -------------


@pytest.mark.asyncio
async def test_bulk_update_documents_builds_operations_and_calls_bulk():
    """Test bulk_update_documents builds operations and calls bulk."""
    cfg = {"hosts": ["http://localhost:9200"]}
    async with ElasticsearchConnectionProvider(cfg) as prov:
        client = _MockAsyncElasticsearch.last_instance
        client.bulk.return_value = {"errors": False}

        docs = [
            {"_id": "1", "name": "A"},
            {"_id": "2", "name": "B"},
            {"name": "C"},  # missing _id -> skipped
        ]
        res = await prov.bulk_update_documents(index="users", documents=docs)
        assert res == {"errors": False}
        # Check operations payload structure
        ops = client.bulk.call_args.kwargs["operations"]
        assert ops == [
            {"index": {"_index": "users", "_id": "1"}},
            {"name": "A"},
            {"index": {"_index": "users", "_id": "2"}},
            {"name": "B"},
        ]
        # refresh set to wait_for
        assert client.bulk.call_args.kwargs["refresh"] == "wait_for"


@pytest.mark.asyncio
async def test_bulk_update_documents_empty_short_circuits():
    """Test bulk_update_documents short-circuits on empty input."""
    cfg = {"hosts": ["http://localhost:9200"]}
    async with ElasticsearchConnectionProvider(cfg) as prov:
        client = _MockAsyncElasticsearch.last_instance

        res = await prov.bulk_update_documents(index="users", documents=[])
        assert res == {"took": 0, "errors": False, "items": []}
        client.bulk.assert_not_called()


@pytest.mark.asyncio
async def test_bulk_delete_documents_builds_operations_and_calls_bulk():
    """Test bulk_delete_documents builds operations and calls bulk."""
    cfg = {"hosts": ["http://localhost:9200"]}
    async with ElasticsearchConnectionProvider(cfg) as prov:
        client = _MockAsyncElasticsearch.last_instance
        client.bulk.return_value = {"errors": False}

        res = await prov.bulk_delete_documents(index="users", doc_ids=["1", "2"])
        assert res == {"errors": False}
        ops = client.bulk.call_args.kwargs["operations"]
        assert ops == [
            {"delete": {"_index": "users", "_id": "1"}},
            {"delete": {"_index": "users", "_id": "2"}},
        ]
        assert client.bulk.call_args.kwargs["refresh"] == "wait_for"


@pytest.mark.asyncio
async def test_bulk_delete_documents_empty_short_circuits():
    """Test bulk_delete_documents short-circuits on empty input."""
    cfg = {"hosts": ["http://localhost:9200"]}
    async with ElasticsearchConnectionProvider(cfg) as prov:
        client = _MockAsyncElasticsearch.last_instance

        res = await prov.bulk_delete_documents(index="users", doc_ids=[])
        assert res == {"took": 0, "errors": False, "items": []}
        client.bulk.assert_not_called()


# ------------- operations: search -------------


@pytest.mark.asyncio
async def test_search_docs_passthrough_with_query_key():
    """Test search_docs passthrough with query key."""
    cfg = {"hosts": ["http://localhost:9200"]}
    async with ElasticsearchConnectionProvider(cfg) as prov:
        client = _MockAsyncElasticsearch.last_instance
        client.search.return_value = {"hits": {"total": 2}}

        body = {"query": {"match_all": {}}, "size": 10, "_source": ["id"]}
        res = await prov.search_docs(index="users", query_body=body)
        assert res == {"hits": {"total": 2}}
        client.search.assert_awaited_once_with(index="users", **body)


@pytest.mark.asyncio
async def test_search_docs_passthrough_without_query_key():
    """Test search_docs passthrough without query key."""
    cfg = {"hosts": ["http://localhost:9200"]}
    async with ElasticsearchConnectionProvider(cfg) as prov:
        client = _MockAsyncElasticsearch.last_instance
        client.search.return_value = {"hits": {"total": 1}}

        # Forward arbitrary params (e.g., 'q', 'track_total_hits')
        body = {"q": "name:Alice", "track_total_hits": True}
        res = await prov.search_docs(index="users", query_body=body)
        assert res == {"hits": {"total": 1}}
        client.search.assert_awaited_once_with(index="users", **body)


@pytest.mark.asyncio
async def test_search_field_builds_term_terms_match():
    """Test search_field builds term, terms, and match queries."""
    cfg = {"hosts": ["http://localhost:9200"]}
    async with ElasticsearchConnectionProvider(cfg) as prov:
        client = _MockAsyncElasticsearch.last_instance
        client.search.return_value = {"hits": {"total": 3}}

        # term
        await prov.search_field(
            index="users",
            field_request={"field": "name.keyword", "operator": "term", "value": "A"},
        )
        client.search.assert_awaited_with(
            index="users", query={"term": {"name.keyword": "A"}}
        )

        # terms
        client.search.reset_mock()
        await prov.search_field(
            index="users",
            field_request={"field": "age", "operator": "terms", "value": [10, 20]},
        )
        client.search.assert_awaited_with(
            index="users", query={"terms": {"age": [10, 20]}}
        )

        # match (default branch tested via 'match')
        client.search.reset_mock()
        await prov.search_field(
            index="users",
            field_request={"field": "name", "operator": "match", "value": "alice"},
        )
        client.search.assert_awaited_with(
            index="users", query={"match": {"name": "alice"}}
        )
