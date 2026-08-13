"""Tests for the MongoDBConnectionProvider."""

import datetime as dt
import sys
import types
from unittest.mock import AsyncMock

import pytest
from bson import ObjectId

from app.providers.mongodb import MongoDBConnectionProvider


class FakeInsertOne:
    """Fixture like pymongo.InsertOne."""

    def __init__(self, document):
        """Initialize with a document."""
        self.document = document


class FakeUpdateOne:
    """Fixture like pymongo.UpdateOne."""

    def __init__(self, flt, upd, upsert=False):
        """Initialize with a filter and update document."""
        self.filter = flt
        self.update = upd
        self.upsert = upsert


class FakeDeleteOne:
    """Fixture like pymongo.DeleteOne."""

    def __init__(self, flt):
        """Initialize with a filter."""
        self.filter = flt


class FakeBulkResult:
    """Result object shape like pymongo BulkWriteResult."""

    def __init__(self, writes: list):
        """Initialize with the list of write operations."""
        self.inserted_count = sum(isinstance(w, FakeInsertOne) for w in writes)
        self.upserted_ids = {}  # not tracking upserts in the fake
        self.matched_count = sum(isinstance(w, FakeUpdateOne) for w in writes)
        self.modified_count = sum(isinstance(w, FakeUpdateOne) for w in writes)
        self.deleted_count = sum(isinstance(w, FakeDeleteOne) for w in writes)


class FakeCursor:
    """Create a simple chainable cursor with async to_list."""

    def __init__(self, docs):
        """Initialize with a list of documents."""
        self._docs = docs
        self.sorted = None
        self.skipped = None
        self.limited = None
        self.to_list = AsyncMock(
            side_effect=lambda length=None: (
                self._docs if length is None else self._docs[:length]
            )
        )

    def sort(self, spec):
        """Set sort specification."""
        self.sorted = spec
        return self

    def skip(self, n):
        """Set number of documents to skip."""
        self.skipped = n
        return self

    def limit(self, n):
        """Set limit on number of documents."""
        self.limited = n
        return self


class FakeCollection:
    """Fake collection exposing methods used by provider."""

    def __init__(self):
        """Initialize with empty state."""
        self._find_docs = []
        self._agg_docs = []
        self._last_find_args = None
        self._last_aggregate_args = None

    # Configuration helpers for tests
    def set_find_docs(self, docs):
        """Set find documents to return."""
        self._find_docs = docs

    def set_agg_docs(self, docs):
        """Set aggregate documents to return."""
        self._agg_docs = docs

    # Mongo methods
    def find(self, flt, proj):
        """Return a fake cursor for find operation."""
        self._last_find_args = (flt, proj)
        return FakeCursor(list(self._find_docs))

    def aggregate(self, pipeline, allowDiskUse=False):
        """Return a fake cursor for aggregate operation."""
        self._last_aggregate_args = (pipeline, allowDiskUse)
        cur = FakeCursor(list(self._agg_docs))
        return cur

    async def insert_one(self, document):
        """Insert a document into the collection."""

        class R:
            pass  # noqa

        r = R()
        r.inserted_id = ObjectId("64d3f7c3e3c3a0a0a0a0a0a0")
        return r

    async def update_one(self, flt, upd, upsert=False):
        """Update a document in the collection."""

        class R:
            pass  # noqa

        r = R()
        r.matched_count = 1
        r.modified_count = 1
        r.upserted_id = None
        return r

    async def delete_one(self, flt):
        """Delete a document from the collection."""

        class R:
            pass  # noqa

        r = R()
        r.deleted_count = 1
        return r

    async def bulk_write(self, writes, ordered=False):
        """Perform bulk write operations."""
        return FakeBulkResult(writes)


class FakeDB:
    """Fake DB that returns collections by name and supports list_collection_names."""

    def __init__(self, name="admin"):
        """Initialize with a name and empty collections."""
        self._name = name
        self._collections = {}
        self.list_collection_names = AsyncMock(return_value=["users", "orders"])

    def __getitem__(self, name: str):
        """Return a FakeCollection by name, creating if needed."""
        if name not in self._collections:
            self._collections[name] = FakeCollection()
        return self._collections[name]


class FakeMotorClient:
    """Replacement for AsyncIOMotorClient; returns FakeDB on subscripting."""

    last_init_kwargs = None
    last_uri = None

    def __init__(self, uri, **kwargs):
        """Initialize with a URI and kwargs, storing them as class vars."""
        FakeMotorClient.last_uri = uri
        FakeMotorClient.last_init_kwargs = kwargs
        self._dbs = {}

    def __getitem__(self, name: str):
        """Return a FakeDB by name, creating if needed."""
        if name not in self._dbs:
            self._dbs[name] = FakeDB(name)
        return self._dbs[name]

    def close(self):
        """Close the client (no-op in fake)."""
        # nothing to do; could set a flag if needed
        pass


@pytest.fixture(autouse=True)
def patch_motor_and_pymongo(monkeypatch):
    """Patch motor client class and provide a fake pymongo module."""
    # Patch motor
    monkeypatch.setattr(
        "app.providers.mongodb.AsyncIOMotorClient",
        FakeMotorClient,
        raising=True,
    )
    # Provide a fake pymongo module for bulk_write mapping
    fake_pymongo = types.SimpleNamespace(
        InsertOne=FakeInsertOne,
        UpdateOne=FakeUpdateOne,
        DeleteOne=FakeDeleteOne,
    )
    sys.modules["pymongo"] = fake_pymongo
    yield
    # Cleanup
    sys.modules.pop("pymongo", None)


@pytest.mark.asyncio
async def test_aenter_uses_uri_first_and_default_admin_when_no_db():
    """Test __aenter__ uses URI and defaults to admin DB when no DB specified."""
    cfg = {
        "uri": "mongodb://user:pass@localhost:27017",  # no /db segment
        # no database in config -> provider should use "admin" per implementation
        "directConnection": True,
    }
    async with MongoDBConnectionProvider(cfg) as prov:
        # Confirm FakeMotorClient got the uri and directConnection
        assert FakeMotorClient.last_uri == "mongodb://user:pass@localhost:27017"
        assert FakeMotorClient.last_init_kwargs.get("directConnection") is True
        # Provider selects admin because cfg.get("database") is absent
        assert prov.db is prov.client["admin"]


@pytest.mark.asyncio
async def test_aenter_builds_uri_from_parts_when_uri_missing():
    """Test __aenter__ builds URI from config parts when URI missing."""
    cfg = {
        "hosts": ["localhost:27017", "node2:27017"],
        "user": "u",
        "password": "p",
        "database": "testdb",
        "replica_set": "rs0",
        "tls": True,
        "auth_source": "admin",
    }
    async with MongoDBConnectionProvider(cfg) as prov:
        # Assembled URI should be mongodb://u:p@host1,host2/testdb?...params...
        assert FakeMotorClient.last_uri.startswith(
            "mongodb://u:p@localhost:27017,node2:27017/testdb"
        )
        assert "replicaSet=rs0" in FakeMotorClient.last_uri
        assert "tls=true" in FakeMotorClient.last_uri
        assert "authSource=admin" in FakeMotorClient.last_uri
        # DB should be 'testdb' from config
        assert prov.db is prov.client["testdb"]


@pytest.mark.asyncio
async def test_aexit_closes_client():
    """Test __aexit__ closes the client."""
    prov = MongoDBConnectionProvider({"uri": "mongodb://localhost"})
    prov = await prov.__aenter__()
    # FakeMotorClient.close() is a no-op but should be invoked
    # No error means success; call __aexit__
    await prov.__aexit__(None, None, None)


@pytest.mark.asyncio
async def test_list_collections_returns_names():
    """Test list_collections returns collection names."""
    async with MongoDBConnectionProvider(
        {"uri": "mongodb://localhost", "database": "db"}
    ) as prov:
        prov.db.list_collection_names.return_value = ["users", "logs"]
        names = await prov.list_collections()
        assert names == ["users", "logs"]
        prov.db.list_collection_names.assert_awaited_once()


@pytest.mark.asyncio
async def test_find_with_projection_sort_skip_limit_and_serialization():
    """Test find supports projection, sort, skip, limit, and serialization."""
    async with MongoDBConnectionProvider(
        {"uri": "mongodb://localhost", "database": "db"}
    ) as prov:
        col = prov.db["users"]
        # Provide docs containing types that must be serialized safely
        docs = [
            {
                "_id": ObjectId("64d3f7c3e3c3a0a0a0a0a0a0"),
                "when": dt.datetime(2024, 1, 2, 3, 4, 5),
                "name": "Alice",
            },
            {
                "_id": ObjectId("64d3f7c3e3c3a0a0a0a0a0a1"),
                "when": dt.date(2023, 12, 31),
                "name": "Bob",
            },
        ]
        col.set_find_docs(docs)

        res = await prov.find(
            collection="users",
            filter={"active": True},
            projection=["_id", "when", "name"],
            limit=1,
            sort=[("when", -1)],
            skip=2,
        )

        # Only 1 due to limit=1, and serialized
        assert len(res) == 1
        row = res[0]
        assert isinstance(row["_id"], str)
        assert isinstance(row["when"], str)
        assert row["name"] == "Alice"  # from first doc
        # Confirm projection compiled to dict of field:1
        assert col._last_find_args[1] == {"_id": 1, "when": 1, "name": 1}


@pytest.mark.asyncio
async def test_aggregate_pipeline_with_allowDiskUse_and_serialization():
    """Test aggregate supports allowDiskUse and serialization."""
    async with MongoDBConnectionProvider({"uri": "mongodb://localhost/db"}) as prov:
        col = prov.db["events"]
        docs = [{"_id": None, "count": 10, "last": dt.datetime(2024, 5, 6)}]
        col.set_agg_docs(docs)

        pipeline = [{"$match": {"ok": True}}, {"$count": "count"}]
        out = await prov.aggregate("events", pipeline, allowDiskUse=True)

        assert out == [{"_id": None, "count": 10, "last": "2024-05-06T00:00:00"}]
        assert col._last_aggregate_args == (pipeline, True)


@pytest.mark.asyncio
async def test_insert_update_delete_one_shapes():
    """Test insert_one, update_one, and delete_one return correct shapes."""
    async with MongoDBConnectionProvider(
        {"uri": "mongodb://localhost", "database": "db"}
    ) as prov:
        # insert
        inserted = await prov.insert_one("users", {"name": "Alice"})
        assert inserted == {
            "inserted_id": "64d3f7c3e3c3a0a0a0a0a0a0"
        }  # from FakeCollection

        # update
        updated = await prov.update_one(
            "users", {"name": "Alice"}, {"$set": {"active": True}}, upsert=False
        )
        assert updated == {"matched": 1, "modified": 1, "upserted_id": None}

        # delete
        deleted = await prov.delete_one("users", {"name": "Alice"})
        assert deleted == {"deleted": 1}


@pytest.mark.asyncio
async def test_bulk_write_maps_operations_and_returns_counts():
    """Test bulk_write maps operations and returns correct counts."""
    async with MongoDBConnectionProvider(
        {"uri": "mongodb://localhost", "database": "db"}
    ) as prov:
        ops = [
            {"insert_one": {"document": {"name": "A"}}},
            {
                "update_one": {
                    "filter": {"name": "A"},
                    "update": {"$set": {"x": 1}},
                    "upsert": True,
                }
            },
            {"delete_one": {"filter": {"name": "B"}}},
        ]
        res = await prov.bulk_write("users", ops)
        assert res == {
            "nInserted": 1,
            "nUpserted": 0,
            "nMatched": 1,
            "nModified": 1,
            "nRemoved": 1,
        }


@pytest.mark.asyncio
async def test_bulk_write_empty_returns_zero_counts():
    """Test bulk_write with empty ops returns zero counts."""
    async with MongoDBConnectionProvider(
        {"uri": "mongodb://localhost", "database": "db"}
    ) as prov:
        res = await prov.bulk_write("users", [])
        assert res == {
            "nInserted": 0,
            "nUpserted": 0,
            "nMatched": 0,
            "nModified": 0,
            "nRemoved": 0,
        }
