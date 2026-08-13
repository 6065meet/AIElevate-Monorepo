"""Async MongoDB connection provider."""

import datetime
from typing import Any

from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorClient

from app.providers.base import BaseConnectionProvider


def _safe_serialize(value: Any) -> Any:
    if isinstance(value, ObjectId):
        return str(value)
    if isinstance(value, (datetime.datetime, datetime.date, datetime.time)):
        return value.isoformat()
    if isinstance(value, (bytes, bytearray)):
        return value.decode("utf-8", errors="replace")
    if isinstance(value, (int, float, str, bool)) or value is None:
        return value
    return str(value)


def _safe_doc(doc: dict) -> dict:
    return {k: _safe_serialize(v) for k, v in doc.items()}


class MongoDBConnectionProvider(BaseConnectionProvider):
    """Async MongoDB provider (URI-first, falls back to parts)."""

    def __init__(self, config: dict):
        """Initialize MongoDBConnectionProvider with config."""
        super().__init__(config)
        self.client: AsyncIOMotorClient | None = None
        self.db = None

    async def __aenter__(self) -> "MongoDBConnectionProvider":
        """Enter the runtime context related to this object."""
        cfg = self.config or {}

        uri = cfg.get("uri")
        if not uri:
            # Build a basic URI from parts (preferred is providing 'uri' directly)
            hosts = ",".join(cfg.get("hosts", [])) if cfg.get("hosts") else ""
            auth = ""
            if cfg.get("user"):
                auth = f"{cfg['user']}:{cfg.get('password', '')}@"
            base = f"mongodb://{auth}{hosts}"
            params = []
            if cfg.get("replica_set"):
                params.append(f"replicaSet={cfg['replica_set']}")
            if cfg.get("tls") is not None:
                params.append(f"tls={'true' if cfg['tls'] else 'false'}")
            if cfg.get("auth_source"):
                params.append(f"authSource={cfg['auth_source']}")
            qp = f"?{'&'.join(params)}" if params else ""
            db_path = f"/{cfg.get('database', '')}" if cfg.get("database") else ""
            uri = f"{base}{db_path}{qp}"

        self.client = AsyncIOMotorClient(
            uri, directConnection=cfg.get("directConnection", False)
        )
        # If database omitted in URI, pick from config (required for many ops)
        database_name = cfg.get("database")
        if not database_name:
            # If URI contains a db, motor will handle; else force a default
            database_name = "admin"
        self.db = self.client[database_name]
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb) -> None:
        """Exit the runtime context related to this object."""
        if self.client:
            self.client.close()

    # -----------------------
    # Mongo operations
    # -----------------------
    async def list_collections(self) -> list[str]:
        """List all collections in the database."""
        return await self.db.list_collection_names()

    async def find(
        self,
        collection: str,
        filter: dict,
        projection: list[str] | None = None,
        limit: int | None = None,
        sort: list[tuple[str, int]] | None = None,
        skip: int | None = None,
    ) -> list[dict]:
        """Find documents in a collection."""
        proj = (
            {f: 1 for f in projection} if projection and projection != ["*"] else None
        )
        cur = self.db[collection].find(filter or {}, proj)
        if sort:
            cur = cur.sort(sort)
        if skip:
            cur = cur.skip(skip)
        if limit:
            cur = cur.limit(limit)
        docs = await cur.to_list(length=limit or 1000)
        return [_safe_doc(d) for d in docs]

    async def aggregate(
        self,
        collection: str,
        pipeline: list[dict],
        allowDiskUse: bool = False,
    ) -> list[dict]:
        """Aggregate documents in a collection using a pipeline."""
        cur = self.db[collection].aggregate(pipeline, allowDiskUse=allowDiskUse)
        docs = await cur.to_list(length=None)
        return [_safe_doc(d) for d in docs]

    async def insert_one(self, collection: str, document: dict) -> dict:
        """Insert a single document into a collection."""
        res = await self.db[collection].insert_one(document)
        return {"inserted_id": str(res.inserted_id)}

    async def update_one(
        self, collection: str, filter: dict, update: dict, upsert: bool = False
    ) -> dict:
        """Update a single document in a collection."""
        res = await self.db[collection].update_one(filter, update, upsert=upsert)
        return {
            "matched": res.matched_count,
            "modified": res.modified_count,
            "upserted_id": str(res.upserted_id) if res.upserted_id else None,
        }

    async def delete_one(self, collection: str, filter: dict) -> dict:
        """Delete a single document from a collection."""
        res = await self.db[collection].delete_one(filter)
        return {"deleted": res.deleted_count}

    async def bulk_write(self, collection: str, operations: list[dict]) -> dict:
        """Perform bulk write operations on a collection.

        Accept simplified operations; map to pymongo operations if needed.
        Example operation:
          {"insert_one": {"document": {...}}}
          {"update_one": {"filter": {...}, "update": {"$set": {...}}, "upsert": true}}
          {"delete_one": {"filter": {...}}}
        """
        from pymongo import (
            DeleteOne,
            InsertOne,
            UpdateOne,
        )  # lazy import to avoid hard dep at import time

        writes = []
        for op in operations or []:
            if "insert_one" in op:
                writes.append(InsertOne(op["insert_one"]["document"]))
            elif "update_one" in op:
                u = op["update_one"]
                writes.append(
                    UpdateOne(u["filter"], u["update"], upsert=u.get("upsert", False))
                )
            elif "delete_one" in op:
                writes.append(DeleteOne(op["delete_one"]["filter"]))

        if not writes:
            return {
                "nInserted": 0,
                "nUpserted": 0,
                "nMatched": 0,
                "nModified": 0,
                "nRemoved": 0,
            }

        res = await self.db[collection].bulk_write(writes, ordered=False)
        return {
            "nInserted": res.inserted_count,
            "nUpserted": len(res.upserted_ids or {}),
            "nMatched": res.matched_count,
            "nModified": res.modified_count,
            "nRemoved": res.deleted_count,
        }
