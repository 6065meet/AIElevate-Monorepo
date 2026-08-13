import json

import pytest
from redis.exceptions import ConnectionError

from library_ai_redis_client.lease import LeaseManager
from library_ai_redis_client.queue import PendingQueueManager, QueueMembershipManager
from library_ai_redis_client.runtime import ExecutionRuntimeCoordinator
from library_ai_redis_client.state import StateStore


class FakeRedis:
    """In-memory fake Redis client for queue, state, and lease tests."""

    def __init__(self) -> None:
        self.kv: dict[str, bytes] = {}
        self.lists: dict[str, list[bytes]] = {}
        self.sets: dict[str, set[bytes]] = {}
        self.raise_get = False
        self.raise_set = False
        self.raise_delete = False
        self.raise_eval = False

    async def get(self, key: str) -> bytes | None:
        if self.raise_get:
            raise ConnectionError("get failed")
        return self.kv.get(key)

    async def set(
        self,
        key: str,
        value: bytes | str,
        ex: int | None = None,
        nx: bool = False,
    ) -> bool:
        del ex  # TTL is ignored in the in-memory fake.
        if self.raise_set:
            raise ConnectionError("set failed")
        if nx and key in self.kv:
            return False
        if isinstance(value, str):
            self.kv[key] = value.encode("utf-8")
        else:
            self.kv[key] = value
        return True

    async def delete(self, *keys: str) -> int:
        if self.raise_delete:
            raise ConnectionError("delete failed")
        deleted = 0
        for key in keys:
            if key in self.kv:
                del self.kv[key]
                deleted += 1
        return deleted

    async def exists(self, key: str) -> int:
        return int(key in self.kv)

    async def expire(self, key: str, ttl_s: int) -> int:
        del ttl_s
        return int(key in self.kv)

    async def rpush(self, key: str, item: str) -> int:
        bucket = self.lists.setdefault(key, [])
        bucket.append(item.encode("utf-8"))
        return len(bucket)

    async def lpop(self, key: str) -> bytes | None:
        bucket = self.lists.get(key, [])
        if not bucket:
            return None
        return bucket.pop(0)

    async def lrange(self, key: str, start: int, stop: int) -> list[bytes]:
        bucket = self.lists.get(key, [])
        if stop == -1:
            return bucket[start:]
        return bucket[start : stop + 1]

    async def lrem(self, key: str, count: int, item: str) -> int:
        encoded = item.encode("utf-8")
        bucket = self.lists.get(key, [])
        removed = 0
        kept: list[bytes] = []
        limit = len(bucket) if count == 0 else count
        for existing in bucket:
            if existing == encoded and removed < limit:
                removed += 1
                continue
            kept.append(existing)
        self.lists[key] = kept
        return removed

    async def llen(self, key: str) -> int:
        return len(self.lists.get(key, []))

    async def sadd(self, key: str, item: str) -> int:
        bucket = self.sets.setdefault(key, set())
        encoded = item.encode("utf-8")
        size_before = len(bucket)
        bucket.add(encoded)
        return int(len(bucket) > size_before)

    async def srem(self, key: str, item: str) -> int:
        bucket = self.sets.setdefault(key, set())
        encoded = item.encode("utf-8")
        if encoded in bucket:
            bucket.remove(encoded)
            return 1
        return 0

    async def smembers(self, key: str) -> set[bytes]:
        return set(self.sets.get(key, set()))

    async def eval(self, script: str, num_keys: int, *args: object) -> int:
        del num_keys
        if self.raise_eval:
            raise ConnectionError("eval failed")

        if "redis.call('EXPIRE', KEYS[1], ARGV[2])" in script:
            key, owner, ttl_s = args
            current = self.kv.get(str(key))
            if current is None or current.decode("utf-8") != str(owner):
                return 0
            return await self.expire(str(key), int(ttl_s))

        if "redis.call('DEL', KEYS[1])" in script and "ARGV[2]" not in script:
            key, owner = args
            current = self.kv.get(str(key))
            if current is None or current.decode("utf-8") != str(owner):
                return 0
            del self.kv[str(key)]
            return 1

        if "SADD" in script and "EXISTS" in script:
            key, index_key, payload, item_id, *rest = args
            if str(key) in self.kv:
                return 0
            self.kv[str(key)] = bytes(payload)
            await self.sadd(str(index_key), str(item_id))
            return 1

        if (
            "current ~= ARGV[1]" in script
            and "redis.call('SET', KEYS[1], ARGV[2]" in script
        ):
            key, index_key, current_payload, next_payload, item_id, *rest = args
            current = self.kv.get(str(key))
            if current is None or current != bytes(current_payload):
                return 0
            self.kv[str(key)] = bytes(next_payload)
            await self.sadd(str(index_key), str(item_id))
            return 1

        if "SREM" in script:
            key, index_key, current_payload, item_id = args
            current = self.kv.get(str(key))
            if current is None:
                await self.srem(str(index_key), str(item_id))
                return 0
            if current != bytes(current_payload):
                return 0
            del self.kv[str(key)]
            await self.srem(str(index_key), str(item_id))
            return 1

        raise AssertionError(f"Unhandled Lua script: {script}")


class FakeManager:
    def __init__(self) -> None:
        self.client = FakeRedis()


@pytest.fixture
def manager() -> FakeManager:
    return FakeManager()


@pytest.mark.asyncio
async def test_lease_manager_acquire_renew_release(manager: FakeManager) -> None:
    leases = LeaseManager(manager)  # type: ignore[arg-type]

    assert await leases.acquire("lease:1", "owner-a", 30) is True
    assert await leases.acquire("lease:1", "owner-b", 30) is False
    assert await leases.get_owner("lease:1") == "owner-a"
    assert await leases.renew("lease:1", "owner-a", 45) is True
    assert await leases.renew("lease:1", "owner-b", 45) is False
    assert await leases.release("lease:1", "owner-b") is False
    assert await leases.release("lease:1", "owner-a") is True
    assert await leases.get_owner("lease:1") is None


@pytest.mark.asyncio
async def test_pending_queue_manager_fifo_and_remove(manager: FakeManager) -> None:
    queues = PendingQueueManager(manager)  # type: ignore[arg-type]

    assert await queues.push("queue:fresh", "org-1") is True
    assert await queues.push("queue:fresh", "org-2") is True
    assert await queues.peek("queue:fresh") == ["org-1", "org-2"]
    assert await queues.depth("queue:fresh") == 2
    assert await queues.remove("queue:fresh", "org-2") == 1
    assert await queues.pop("queue:fresh") == "org-1"
    assert await queues.pop("queue:fresh") is None


@pytest.mark.asyncio
async def test_queue_membership_transitions_and_index(manager: FakeManager) -> None:
    memberships = QueueMembershipManager(manager)  # type: ignore[arg-type]
    membership_key = "membership:org-1"
    index_key = "membership:index"

    queued = await memberships.mark_enqueued_if_idle(
        membership_key,
        index_key=index_key,
        item_id="org-1",
        queue_name="fresh",
        owner_id="scheduler",
        metadata={"source": "sweep"},
    )
    assert queued is True
    assert (
        await memberships.mark_enqueued_if_idle(
            membership_key,
            index_key=index_key,
            item_id="org-1",
            queue_name="fresh",
        )
        is False
    )

    record = await memberships.get_membership(membership_key)
    assert record is not None
    assert record.state == "queued"
    assert record.queue_name == "fresh"
    assert await memberships.list_active_ids(index_key) == ["org-1"]

    running = await memberships.mark_running_if_queued(
        membership_key,
        index_key=index_key,
        item_id="org-1",
        queue_name="fresh",
        owner_id="run-1",
        metadata={"task": "worker"},
    )
    assert running is True

    record = await memberships.get_membership(membership_key)
    assert record is not None
    assert record.state == "running"
    assert record.owner_id == "run-1"

    assert (
        await memberships.mark_idle_if_running(
            membership_key,
            index_key=index_key,
            item_id="org-1",
            owner_id="wrong-owner",
        )
        is False
    )
    assert (
        await memberships.mark_idle_if_running(
            membership_key,
            index_key=index_key,
            item_id="org-1",
            owner_id="run-1",
        )
        is True
    )
    assert await memberships.get_membership(membership_key) is None
    assert await memberships.list_active_ids(index_key) == []


@pytest.mark.asyncio
async def test_state_store_round_trip_and_delete(manager: FakeManager) -> None:
    store = StateStore(manager)  # type: ignore[arg-type]

    payload = {"org_id": "org-1", "state": "queued", "count": 2}
    assert await store.set_json("state:org-1", payload, ttl_s=3600) is True
    assert await store.get_json("state:org-1") == payload
    assert await store.delete("state:org-1") is True
    assert await store.get_json("state:org-1") is None


@pytest.mark.asyncio
async def test_state_store_get_returns_none_on_fail_open(manager: FakeManager) -> None:
    manager.client.raise_get = True
    store = StateStore(manager)  # type: ignore[arg-type]
    assert await store.get_json("state:missing") is None


@pytest.mark.asyncio
async def test_membership_record_is_stored_as_json(manager: FakeManager) -> None:
    memberships = QueueMembershipManager(manager)  # type: ignore[arg-type]
    membership_key = "membership:org-2"
    index_key = "membership:index"

    assert await memberships.mark_enqueued_if_idle(
        membership_key,
        index_key=index_key,
        item_id="org-2",
        queue_name="fresh",
    )
    raw = manager.client.kv[membership_key]
    decoded = json.loads(raw.decode("utf-8"))
    assert decoded["item_id"] == "org-2"
    assert decoded["state"] == "queued"


@pytest.mark.asyncio
async def test_execution_runtime_coordinator_transitions(manager: FakeManager) -> None:
    runtime = ExecutionRuntimeCoordinator(
        manager,  # type: ignore[arg-type]
        pipeline="denied-claims",
        subject_type="org",
        ttl_s=3600,
    )

    queued = await runtime.claim_queued(
        "org-1",
        owner_service="executor",
        connection_id="conn-1",
        trigger_source="scheduler",
        queued_at="2026-05-12T18:00:00Z",
        metadata={"is_notes": False},
    )
    assert queued.accepted is True
    assert queued.record is not None
    assert queued.record.state == "queued"

    duplicate = await runtime.claim_queued(
        "org-1",
        owner_service="executor",
        queued_at="2026-05-12T18:01:00Z",
    )
    assert duplicate.accepted is False
    assert duplicate.reason == "already_active"

    dispatched = await runtime.mark_dispatched(
        "org-1",
        owner_service="executor",
        connection_id="conn-1",
        trigger_source="scheduler",
        dispatched_at="2026-05-12T18:00:10Z",
    )
    assert dispatched.accepted is True
    assert dispatched.record is not None
    assert dispatched.record.state == "dispatched"
    assert dispatched.record.owner_token != queued.record.owner_token

    rejected = await runtime.claim_running(
        "org-1",
        handoff_token="wrong-token",
        owner_service="workflow",
        running_at="2026-05-12T18:00:11Z",
    )
    assert rejected.accepted is False
    assert rejected.reason == "invalid_handoff_token"

    running = await runtime.claim_running(
        "org-1",
        handoff_token=dispatched.record.owner_token,
        owner_service="workflow",
        running_at="2026-05-12T18:00:12Z",
    )
    assert running.accepted is True
    assert running.record is not None
    assert running.record.state == "running"

    updated = await runtime.set_execution_id(
        "org-1",
        owner_token=running.record.owner_token,
        execution_id="exec-1",
        updated_at="2026-05-12T18:00:13Z",
    )
    assert updated.accepted is True
    assert updated.record is not None
    assert updated.record.execution_id == "exec-1"
    assert await runtime.heartbeat("org-1", owner_token=running.record.owner_token)
    assert await runtime.list_active_subject_ids() == ["org-1"]

    released = await runtime.release("org-1", owner_token=running.record.owner_token)
    assert released is True
    assert await runtime.get("org-1") is None
    assert await runtime.list_active_records() == []


@pytest.mark.asyncio
async def test_execution_runtime_coordinator_prunes_stale_index_members(
    manager: FakeManager,
) -> None:
    runtime = ExecutionRuntimeCoordinator(
        manager,  # type: ignore[arg-type]
        pipeline="denied-claims",
        subject_type="org",
        ttl_s=3600,
    )

    await manager.client.sadd("execution-runtime:denied-claims:v1:active:org", "org-9")

    assert await runtime.list_active_subject_ids() == []
    assert (
        await manager.client.smembers("execution-runtime:denied-claims:v1:active:org")
        == set()
    )
