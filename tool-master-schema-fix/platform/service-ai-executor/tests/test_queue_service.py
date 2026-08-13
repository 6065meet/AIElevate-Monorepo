import asyncio
import json
import logging
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest
from library_ai_redis_client import ExecutionRuntimeCoordinator

from app.executor.denied_claims.service import DeniedClaimsExecutorService


class FakeRedis:
    def __init__(self) -> None:
        self.kv: dict[str, bytes] = {}
        self.lists: dict[str, list[bytes]] = {}
        self.sets: dict[str, set[bytes]] = {}

    async def get(self, key: str) -> bytes | None:
        return self.kv.get(key)

    async def set(
        self,
        key: str,
        value: bytes | str,
        ex: int | None = None,
        nx: bool = False,
    ) -> bool:
        del ex
        if nx and key in self.kv:
            return False
        self.kv[key] = value if isinstance(value, bytes) else value.encode("utf-8")
        return True

    async def delete(self, *keys: str) -> int:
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


class FakeRedisManager:
    def __init__(self) -> None:
        self.client = FakeRedis()


@pytest.fixture
def queue_service() -> DeniedClaimsExecutorService:
    manager = FakeRedisManager()
    workflow_manager = AsyncMock()
    workflow_manager.get_prerequisite_statuses.return_value = {
        "build_corpus": {"ready": True},
        "icd10": {},
    }
    workflow_manager.evaluate_connection_readiness.return_value = SimpleNamespace(
        outcome="ready",
        reason=None,
    )
    workflow_manager.dispatch_ready_connection.return_value = SimpleNamespace(
        outcome="success",
        reason=None,
    )
    workflow_manager.get_latest_denied_claims_execution_state.return_value = None
    runtime_coordinator = ExecutionRuntimeCoordinator(
        manager,  # type: ignore[arg-type]
        pipeline="denied-claims",
        subject_type="org",
        ttl_s=3600,
        fail_open=False,
    )
    return DeniedClaimsExecutorService(
        manager,  # type: ignore[arg-type]
        workflow_mgr=workflow_manager,
        runtime_coordinator=runtime_coordinator,
    )


@pytest.mark.asyncio
async def test_sweep_history_is_shared_across_service_instances() -> None:
    manager = FakeRedisManager()
    workflow_manager = AsyncMock()
    workflow_manager.get_prerequisite_statuses.return_value = {
        "build_corpus": {"ready": True},
        "icd10": {},
    }
    workflow_manager.evaluate_connection_readiness.return_value = SimpleNamespace(
        outcome="skipped",
        reason="frequency_check",
    )
    runtime_coordinator = ExecutionRuntimeCoordinator(
        manager,  # type: ignore[arg-type]
        pipeline="denied-claims",
        subject_type="org",
        ttl_s=3600,
        fail_open=False,
    )
    first = DeniedClaimsExecutorService(
        manager,  # type: ignore[arg-type]
        workflow_mgr=workflow_manager,
        runtime_coordinator=runtime_coordinator,
    )
    second = DeniedClaimsExecutorService(
        manager,  # type: ignore[arg-type]
        workflow_mgr=workflow_manager,
        runtime_coordinator=runtime_coordinator,
    )

    await first.submit_connection(
        {
            "org_id": "shared-org",
            "connection_id": "shared-conn",
            "is_notes": False,
            "frequency": "hourly",
            "last_processed_at": None,
        },
        trigger_source="manual",
        queue_class="fresh",
        sweep_id="shared-sweep",
    )

    summary = await second.get_last_organization_sweep()
    assert summary["orgs_skipped"] == 1
    assert summary["organizations"]["skipped"][0]["org_id"] == "shared-org"


@pytest.mark.asyncio
async def test_queue_service_enqueues_conflicts_and_completes(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    connection = {
        "org_id": "org-1",
        "connection_id": "conn-1",
        "is_notes": False,
        "frequency": "hourly",
        "last_processed_at": "2026-04-27T00:00:00Z",
    }

    first = await queue_service.enqueue_connection(
        connection,
        queue_class="fresh",
        trigger_source="manual",
    )
    second = await queue_service.enqueue_connection(
        connection,
        queue_class="fresh",
        trigger_source="manual",
    )

    assert first.accepted is True
    assert second.accepted is False
    snapshot = await queue_service.get_queue_snapshot()
    assert snapshot["queue"]["fresh_org_ids"] == ["org-1"]

    item = await queue_service.dequeue_next()
    assert item is not None
    assert item.org_id == "org-1"
    assert item.payload["connection_id"] == "conn-1"

    assert await queue_service.renew_lease("org-1", item.owner_id) is True
    await queue_service.complete_run("org-1", item.owner_id, outcome="success")

    state = await queue_service.get_org_state("org-1")
    assert state is not None
    assert state["state"] == "idle"
    assert state["last_run_success"] is True
    runtime = await queue_service.get_runtime_snapshot()
    assert runtime["running_org_ids"] == []


@pytest.mark.asyncio
async def test_queue_service_tracks_skipped_runs(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    connection = {
        "org_id": "org-skip",
        "connection_id": "conn-skip",
        "is_notes": False,
        "frequency": "daily",
        "last_processed_at": None,
    }
    queue_service.workflow_manager.evaluate_connection_readiness.return_value = (
        SimpleNamespace(outcome="skipped", reason="frequency_check")  # noqa: SLF001
    )

    result = await queue_service.submit_connection(
        connection,
        trigger_source="manual",
        queue_class="fresh",
        sweep_id="sweep-1",
    )

    assert result.accepted is True
    assert result.reason == "skipped"

    summary = await queue_service.get_last_organization_sweep()
    assert summary["orgs_dispatched"] == 0
    assert summary["orgs_queued"] == 0
    assert summary["orgs_skipped"] == 1
    assert summary["organizations"]["skipped"][0]["outcome"] == "skipped"
    assert summary["organizations"]["skipped"][0]["reason"] == "frequency_check"
    runtime = await queue_service.get_runtime_snapshot()
    assert runtime["running_org_ids"] == []


@pytest.mark.asyncio
async def test_queue_service_tracks_dispatched_runs(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    connection = {
        "org_id": "org-dispatch",
        "connection_id": "conn-dispatch",
        "is_notes": False,
        "frequency": "hourly",
        "last_processed_at": None,
    }
    queue_service.workflow_manager.evaluate_connection_readiness.return_value = (
        SimpleNamespace(outcome="ready", reason=None)  # noqa: SLF001
    )
    queue_service.workflow_manager.dispatch_ready_connection.return_value = (
        SimpleNamespace(outcome="success", reason=None)  # noqa: SLF001
    )

    result = await queue_service.submit_connection(
        connection,
        trigger_source="manual",
        queue_class="fresh",
        sweep_id="sweep-dispatch",
    )

    assert result.accepted is True
    assert result.reason == "dispatched"

    summary = await queue_service.get_last_organization_sweep()
    assert summary["orgs_queued"] == 0
    assert summary["orgs_dispatched"] == 1
    assert summary["orgs_skipped"] == 0
    assert summary["orgs_failed"] == 0
    assert summary["organizations"]["dispatched"][0]["outcome"] == "dispatched"


@pytest.mark.asyncio
async def test_manual_enqueue_may_dispatch_while_older_org_is_waiting(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    """Manual enqueue is an operator action and should not wait behind FIFO backlog."""
    older = {
        "org_id": "org-older",
        "connection_id": "conn-older",
        "is_notes": False,
        "created_at": "2026-01-01T00:00:00Z",
        "frequency": "hourly",
        "last_processed_at": None,
    }
    manual = {
        "org_id": "org-manual",
        "connection_id": "conn-manual",
        "is_notes": False,
        "created_at": "2026-02-01T00:00:00Z",
        "frequency": "hourly",
        "last_processed_at": None,
    }
    await queue_service.enqueue_connection(
        older,
        queue_class="fresh",
        trigger_source="scheduler",
    )
    queue_service.workflow_manager.lookup_connection_by_org_id.return_value = {
        "connection": manual,
        "reason": "found",
    }

    result = await queue_service.enqueue_org("org-manual", trigger_source="manual")

    assert result.accepted is True
    assert result.reason == "dispatched"
    queue_service.workflow_manager.dispatch_ready_connection.assert_awaited_once()
    item = await queue_service.dequeue_next()
    assert item is not None
    assert item.org_id == "org-older"


@pytest.mark.asyncio
async def test_queue_service_queues_when_dispatch_disabled_even_with_capacity(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    connection = {
        "org_id": "org-paused",
        "connection_id": "conn-paused",
        "is_notes": False,
        "created_at": "2026-01-01T00:00:00Z",
        "frequency": "hourly",
        "last_processed_at": None,
    }
    await queue_service.update_controls(dispatch_enabled=False)

    result = await queue_service.submit_connection(
        connection,
        trigger_source="manual",
        queue_class="fresh",
        sweep_id="sweep-paused",
    )

    assert result.accepted is True
    assert result.reason == "enqueued"
    queue_service.workflow_manager.dispatch_ready_connection.assert_not_awaited()
    snapshot = await queue_service.get_queue_snapshot()
    assert snapshot["queue"]["fresh_org_ids"] == ["org-paused"]
    assert await queue_service._runtime.get("org-paused") is None  # noqa: SLF001


@pytest.mark.asyncio
async def test_queue_snapshot_explains_dispatch_blockers(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    await queue_service.update_controls(dispatch_enabled=False)
    await queue_service.enqueue_connection(
        {
            "org_id": "org-waiting-snapshot",
            "connection_id": "conn-waiting-snapshot",
            "is_notes": False,
            "created_at": "2026-01-01T00:00:00Z",
            "frequency": "hourly",
            "last_processed_at": None,
        },
        queue_class="fresh",
        trigger_source="manual",
    )
    queued = await queue_service._runtime.claim_queued(  # noqa: SLF001
        "org-runtime-queued",
        owner_service="executor",
        owner_instance_id="service-ai-executor",
        connection_id="conn-runtime-queued",
    )
    assert queued.accepted is True

    snapshot = await queue_service.get_queue_snapshot(worker_enabled=False)

    assert snapshot["queue"]["counts"]["total"] == 1
    assert snapshot["active"]["org_ids"] == ["org-runtime-queued"]
    assert snapshot["active"]["counts_by_state"] == {"queued": 1}
    assert snapshot["capacity"] == {
        "max_concurrent": 1,
        "active_dispatches": 0,
        "available_slots": 1,
    }
    assert snapshot["dispatcher"] == {
        "worker_running": False,
        "dispatch_enabled": False,
        "can_dequeue": False,
        "queued_count": 1,
        "blocked_reasons": ["worker_not_running", "dispatch_disabled"],
    }


@pytest.mark.asyncio
async def test_queue_snapshot_removes_stale_pending_entries(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    await queue_service.ready_queue.pending_manager.push(
        queue_service.ready_queue._queue_key("fresh"),  # noqa: SLF001
        "org-stale-pending",
    )

    snapshot = await queue_service.get_queue_snapshot(worker_enabled=True)

    assert snapshot["queue"]["fresh_org_ids"] == []
    assert snapshot["queue"]["counts"]["total"] == 0
    assert snapshot["dispatcher"]["queued_count"] == 0


@pytest.mark.asyncio
async def test_queue_snapshot_does_not_remove_pending_entry_during_dequeue_transition(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    await queue_service.enqueue_connection(
        {
            "org_id": "org-dequeue-transition",
            "connection_id": "conn-dequeue-transition",
            "is_notes": False,
            "created_at": "2026-01-01T00:00:00Z",
            "frequency": "hourly",
            "last_processed_at": None,
        },
        queue_class="fresh",
        trigger_source="manual",
    )
    membership_manager = queue_service.ready_queue.membership_manager
    membership_key = queue_service.ready_queue._membership_key(  # noqa: SLF001
        "org-dequeue-transition"
    )
    transitioned = await membership_manager.mark_running_if_queued(
        membership_key,
        index_key=queue_service.ready_queue._membership_index_key,  # noqa: SLF001
        item_id="org-dequeue-transition",
        queue_name="fresh",
        owner_id="worker-transition",
    )
    assert transitioned is True

    snapshot = await queue_service.get_queue_snapshot(worker_enabled=True)

    assert snapshot["queue"]["fresh_org_ids"] == ["org-dequeue-transition"]
    assert snapshot["queue"]["counts"]["total"] == 1


@pytest.mark.asyncio
async def test_org_state_returns_shared_queued_runtime_without_local_state(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    queued = await queue_service._runtime.claim_queued(  # noqa: SLF001
        "org-runtime-only",
        owner_service="executor",
        owner_instance_id="service-ai-executor",
        connection_id="conn-runtime-only",
        trigger_source="manual",
    )
    assert queued.accepted is True

    state = await queue_service.get_org_state("org-runtime-only")

    assert state is not None
    assert state["state"] == "queued"
    assert state["owner_service"] == "executor"
    assert state["connection_id"] == "conn-runtime-only"


@pytest.mark.asyncio
async def test_queue_service_repairs_stale_queued_membership_on_enqueue(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    connection = {
        "org_id": "org-stale-membership",
        "connection_id": "conn-stale-membership",
        "is_notes": False,
        "created_at": "2026-01-01T00:00:00Z",
        "frequency": "hourly",
        "last_processed_at": None,
    }
    await queue_service.ready_queue.enqueue_ready_connection(
        connection,
        queue_class="fresh",
        trigger_source="manual",
    )
    await queue_service.ready_queue.pending_manager.remove(
        queue_service.ready_queue._queue_key("fresh"),  # noqa: SLF001
        "org-stale-membership",
    )
    await queue_service.update_controls(dispatch_enabled=False)

    result = await queue_service.submit_connection(
        connection,
        trigger_source="manual",
        queue_class="fresh",
        sweep_id="sweep-stale-membership",
    )

    assert result.accepted is True
    assert result.reason == "enqueued"
    snapshot = await queue_service.get_queue_snapshot()
    assert snapshot["queue"]["fresh_org_ids"] == ["org-stale-membership"]


@pytest.mark.asyncio
async def test_queue_service_does_not_immediately_dispatch_already_queued_org(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    connection = {
        "org_id": "org-already-queued",
        "connection_id": "conn-already-queued",
        "is_notes": False,
        "created_at": "2026-01-01T00:00:00Z",
        "frequency": "hourly",
        "last_processed_at": None,
    }
    await queue_service.update_controls(dispatch_enabled=False)
    queued = await queue_service.submit_connection(
        connection,
        trigger_source="manual",
        queue_class="fresh",
        sweep_id="sweep-already-queued",
    )
    assert queued.accepted is True
    await queue_service.update_controls(dispatch_enabled=True)

    result = await queue_service.submit_connection(
        connection,
        trigger_source="manual",
        queue_class="fresh",
        sweep_id="sweep-already-queued-again",
    )

    assert result.accepted is False
    assert result.reason == "already_active"
    queue_service.workflow_manager.dispatch_ready_connection.assert_not_awaited()
    snapshot = await queue_service.get_queue_snapshot()
    assert snapshot["queue"]["fresh_org_ids"] == ["org-already-queued"]


@pytest.mark.asyncio
async def test_queue_service_repairs_stale_running_membership_on_enqueue(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    connection = {
        "org_id": "org-stale-running",
        "connection_id": "conn-stale-running",
        "is_notes": False,
        "created_at": "2026-01-01T00:00:00Z",
        "frequency": "hourly",
        "last_processed_at": None,
    }
    await queue_service.enqueue_connection(
        connection,
        queue_class="fresh",
        trigger_source="manual",
    )
    item = await queue_service.dequeue_next()
    assert item is not None
    await queue_service.ready_queue.lease_manager.release(
        queue_service.ready_queue._lease_key("org-stale-running"),  # noqa: SLF001
        item.owner_id,
    )
    await queue_service.update_controls(dispatch_enabled=False)

    result = await queue_service.submit_connection(
        connection,
        trigger_source="manual",
        queue_class="fresh",
        sweep_id="sweep-stale-running",
    )

    assert result.accepted is True
    assert result.reason == "enqueued"
    snapshot = await queue_service.get_queue_snapshot()
    assert snapshot["queue"]["fresh_org_ids"] == ["org-stale-running"]


@pytest.mark.asyncio
async def test_queue_service_repairs_running_membership_with_mismatched_lease(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    connection = {
        "org_id": "org-mismatched-lease",
        "connection_id": "conn-mismatched-lease",
        "is_notes": False,
        "created_at": "2026-01-01T00:00:00Z",
        "frequency": "hourly",
        "last_processed_at": None,
    }
    await queue_service.enqueue_connection(
        connection,
        queue_class="fresh",
        trigger_source="manual",
    )
    item = await queue_service.dequeue_next()
    assert item is not None
    await queue_service.ready_queue.lease_manager.release(
        queue_service.ready_queue._lease_key("org-mismatched-lease"),  # noqa: SLF001
        item.owner_id,
    )
    await queue_service.ready_queue.lease_manager.acquire(
        queue_service.ready_queue._lease_key("org-mismatched-lease"),  # noqa: SLF001
        "different-owner",
        60,
    )
    await queue_service.update_controls(dispatch_enabled=False)

    result = await queue_service.submit_connection(
        connection,
        trigger_source="manual",
        queue_class="fresh",
        sweep_id="sweep-mismatched-lease",
    )

    assert result.accepted is True
    assert result.reason == "enqueued"
    snapshot = await queue_service.get_queue_snapshot()
    assert snapshot["queue"]["fresh_org_ids"] == ["org-mismatched-lease"]
    assert await queue_service.dequeue_next() is None


@pytest.mark.asyncio
async def test_queue_service_immediate_dispatch_reuses_legacy_queued_runtime(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    connection = {
        "org_id": "org-legacy-runtime",
        "connection_id": "conn-legacy-runtime",
        "is_notes": False,
        "created_at": "2026-01-01T00:00:00Z",
        "frequency": "hourly",
        "last_processed_at": None,
    }
    legacy_runtime = await queue_service._runtime.claim_queued(  # noqa: SLF001
        "org-legacy-runtime",
        owner_service="executor",
        owner_instance_id="service-ai-executor",
        connection_id="conn-legacy-runtime",
    )
    assert legacy_runtime.accepted is True

    result = await queue_service.submit_connection(
        connection,
        trigger_source="manual",
        queue_class="fresh",
        sweep_id="sweep-legacy-runtime",
    )

    assert result.accepted is True
    assert result.reason == "dispatched"
    queue_service.workflow_manager.dispatch_ready_connection.assert_awaited_once()


@pytest.mark.asyncio
async def test_queue_service_claims_runtime_before_queue_dispatch(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    connection = {
        "org_id": "org-runtime-expired",
        "connection_id": "conn-runtime-expired",
        "is_notes": False,
        "created_at": "2026-01-01T00:00:00Z",
        "frequency": "hourly",
        "last_processed_at": None,
    }
    await queue_service.update_controls(dispatch_enabled=False)
    result = await queue_service.submit_connection(
        connection,
        trigger_source="manual",
        queue_class="fresh",
        sweep_id="sweep-runtime-expired",
    )
    assert result.accepted is True
    assert await queue_service._runtime.get("org-runtime-expired") is None  # noqa: SLF001
    item = await queue_service.dequeue_next()
    assert item is not None

    async def dispatch_with_runtime_check(
        dispatch_connection,
        *,
        redis_client,
    ):
        del dispatch_connection, redis_client
        recreated = await queue_service._runtime.get("org-runtime-expired")  # noqa: SLF001
        assert recreated is not None
        assert recreated.state == "queued"
        assert recreated.owner_service == "executor"
        return SimpleNamespace(outcome="success", reason=None, execution_id="exec-new")

    queue_service.workflow_manager.dispatch_ready_connection.side_effect = (
        dispatch_with_runtime_check
    )

    await queue_service.dispatch_queue_item(item)

    queue_service.workflow_manager.dispatch_ready_connection.assert_awaited_once()
    state = await queue_service.get_org_state("org-runtime-expired")
    assert state is not None
    assert state["last_run_outcome"] == "success"
    assert state["execution_id"] == "exec-new"


@pytest.mark.asyncio
async def test_queue_service_releases_terminal_runtime_before_capacity_check(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    queued = await queue_service._runtime.claim_queued(  # noqa: SLF001
        "org-terminal-runtime",
        owner_service="executor",
        owner_instance_id="service-ai-executor",
        connection_id="conn-terminal-runtime",
    )
    assert queued.accepted is True
    dispatched = await queue_service._runtime.mark_dispatched(  # noqa: SLF001
        "org-terminal-runtime",
        owner_service="executor",
        owner_instance_id="service-ai-executor",
        connection_id="conn-terminal-runtime",
        execution_id="exec-terminal-runtime",
    )
    assert dispatched.accepted is True
    assert dispatched.record is not None
    running = await queue_service._runtime.claim_running(  # noqa: SLF001
        "org-terminal-runtime",
        handoff_token=dispatched.record.owner_token,
        owner_service="service-ai-workflow",
        owner_instance_id="service-ai-workflow",
        execution_id="exec-terminal-runtime",
    )
    assert running.accepted is True
    execution_state_lookup = (
        queue_service.workflow_manager.get_latest_denied_claims_execution_state
    )
    execution_state_lookup.return_value = {
        "execution_id": "exec-terminal-runtime",
        "workflow_status": "interrupted",
    }

    await queue_service.enqueue_connection(
        {
            "org_id": "org-waiting",
            "connection_id": "conn-waiting",
            "is_notes": False,
            "created_at": "2026-01-01T00:00:00Z",
            "frequency": "hourly",
            "last_processed_at": None,
        },
        queue_class="fresh",
        trigger_source="manual",
    )

    assert await queue_service.available_dispatch_slots() == 1
    assert await queue_service._runtime.get("org-terminal-runtime") is None  # noqa: SLF001
    item = await queue_service.dequeue_next_ready()
    assert item is not None
    assert item.org_id == "org-waiting"
    execution_state_lookup.assert_awaited_once_with(
        "org-terminal-runtime",
        redis_client=queue_service.redis_manager,
        execution_id="exec-terminal-runtime",
    )


@pytest.mark.asyncio
async def test_queue_service_keeps_nonterminal_runtime_during_capacity_check(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    queued = await queue_service._runtime.claim_queued(  # noqa: SLF001
        "org-live-runtime",
        owner_service="executor",
        owner_instance_id="service-ai-executor",
        connection_id="conn-live-runtime",
    )
    assert queued.accepted is True
    dispatched = await queue_service._runtime.mark_dispatched(  # noqa: SLF001
        "org-live-runtime",
        owner_service="executor",
        owner_instance_id="service-ai-executor",
        connection_id="conn-live-runtime",
        execution_id="exec-live-runtime",
    )
    assert dispatched.accepted is True
    execution_state_lookup = (
        queue_service.workflow_manager.get_latest_denied_claims_execution_state
    )
    execution_state_lookup.return_value = {
        "execution_id": "exec-live-runtime",
        "workflow_status": "running",
    }

    assert await queue_service.available_dispatch_slots() == 0
    assert await queue_service._runtime.get("org-live-runtime") is not None  # noqa: SLF001
    execution_state_lookup.reset_mock()

    assert await queue_service.available_dispatch_slots() == 0
    execution_state_lookup.assert_not_awaited()


@pytest.mark.asyncio
async def test_queue_service_releases_stale_unclaimed_dispatch_handoff(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    queued = await queue_service._runtime.claim_queued(  # noqa: SLF001
        "org-stale-handoff",
        owner_service="executor",
        owner_instance_id="service-ai-executor",
        connection_id="conn-stale-handoff",
    )
    assert queued.accepted is True
    dispatched = await queue_service._runtime.mark_dispatched(  # noqa: SLF001
        "org-stale-handoff",
        owner_service="executor",
        owner_instance_id="service-ai-executor",
        connection_id="conn-stale-handoff",
        dispatched_at="2026-01-01T00:00:00Z",
    )
    assert dispatched.accepted is True

    assert await queue_service.available_dispatch_slots() == 1
    assert await queue_service._runtime.get("org-stale-handoff") is None  # noqa: SLF001
    queue_service.workflow_manager.get_latest_denied_claims_execution_state.assert_not_awaited()


@pytest.mark.asyncio
async def test_queue_service_does_not_queue_when_runtime_already_running(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    connection = {
        "org_id": "org-submit-running",
        "connection_id": "conn-submit-running",
        "is_notes": False,
        "created_at": "2026-01-01T00:00:00Z",
        "frequency": "hourly",
        "last_processed_at": None,
    }
    queued = await queue_service._runtime.claim_queued(  # noqa: SLF001
        "org-submit-running",
        owner_service="executor",
        owner_instance_id="service-ai-executor",
        connection_id="conn-submit-running",
    )
    assert queued.accepted is True
    dispatched = await queue_service._runtime.mark_dispatched(  # noqa: SLF001
        "org-submit-running",
        owner_service="executor",
        owner_instance_id="service-ai-executor",
        connection_id="conn-submit-running",
    )
    assert dispatched.accepted is True
    assert dispatched.record is not None
    running = await queue_service._runtime.claim_running(  # noqa: SLF001
        "org-submit-running",
        handoff_token=dispatched.record.owner_token,
        owner_service="service-ai-workflow",
        owner_instance_id="service-ai-workflow",
        execution_id="exec-submit-running",
    )
    assert running.accepted is True
    await queue_service.update_controls(dispatch_enabled=False)

    result = await queue_service.submit_connection(
        connection,
        trigger_source="manual",
        queue_class="fresh",
        sweep_id="sweep-submit-running",
    )

    assert result.accepted is False
    assert result.reason == "already_active"
    snapshot = await queue_service.get_queue_snapshot()
    assert snapshot["queue"]["fresh_org_ids"] == []


@pytest.mark.asyncio
async def test_queue_service_skips_stale_queue_item_when_runtime_active_elsewhere(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    connection = {
        "org_id": "org-runtime-active",
        "connection_id": "conn-runtime-active",
        "is_notes": False,
        "created_at": "2026-01-01T00:00:00Z",
        "frequency": "hourly",
        "last_processed_at": None,
    }
    await queue_service.enqueue_connection(
        connection,
        queue_class="fresh",
        trigger_source="manual",
    )
    queued = await queue_service._runtime.claim_queued(  # noqa: SLF001
        "org-runtime-active",
        owner_service="executor",
        owner_instance_id="service-ai-executor",
        connection_id="conn-runtime-active",
    )
    assert queued.accepted is True
    dispatched = await queue_service._runtime.mark_dispatched(  # noqa: SLF001
        "org-runtime-active",
        owner_service="executor",
        owner_instance_id="service-ai-executor",
        connection_id="conn-runtime-active",
    )
    assert dispatched.accepted is True
    assert dispatched.record is not None
    running = await queue_service._runtime.claim_running(  # noqa: SLF001
        "org-runtime-active",
        handoff_token=dispatched.record.owner_token,
        owner_service="service-ai-workflow",
        owner_instance_id="service-ai-workflow",
        execution_id="exec-active",
    )
    assert running.accepted is True

    item = await queue_service.dequeue_next()
    assert item is not None
    await queue_service.dispatch_queue_item(item)

    queue_service.workflow_manager.dispatch_ready_connection.assert_not_awaited()
    state = await queue_service.get_org_state("org-runtime-active")
    assert state is not None
    assert state["state"] == "running"
    assert state["execution_id"] == "exec-active"
    local_state = await queue_service.ready_queue.get_org_state("org-runtime-active")
    assert local_state is not None
    assert local_state["state"] == "idle"
    assert local_state["last_abandoned_reason"] == "runtime_already_active"
    assert "last_run_outcome" not in local_state


@pytest.mark.asyncio
async def test_queue_service_dequeues_fifo_by_created_at_across_queue_classes(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    newer_fresh = {
        "org_id": "org-newer",
        "connection_id": "conn-newer",
        "is_notes": False,
        "created_at": "2026-02-01T00:00:00Z",
        "frequency": "hourly",
        "last_processed_at": None,
    }
    older_rerun = {
        "org_id": "org-older",
        "connection_id": "conn-older",
        "is_notes": False,
        "created_at": "2026-01-01T00:00:00Z",
        "frequency": "hourly",
        "last_processed_at": None,
    }

    await queue_service.enqueue_connection(
        newer_fresh,
        queue_class="fresh",
        trigger_source="manual",
    )
    await queue_service.enqueue_connection(
        older_rerun,
        queue_class="rerun",
        trigger_source="manual",
    )

    item = await queue_service.dequeue_next()

    assert item is not None
    assert item.org_id == "org-older"
    assert item.queue_class == "rerun"


@pytest.mark.asyncio
async def test_queue_service_dequeues_fifo_with_naive_created_at(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    older_naive = {
        "org_id": "org-naive",
        "connection_id": "conn-naive",
        "is_notes": False,
        "created_at": "2026-01-01T00:00:00",
        "frequency": "hourly",
        "last_processed_at": None,
    }
    newer_aware = {
        "org_id": "org-aware",
        "connection_id": "conn-aware",
        "is_notes": False,
        "created_at": "2026-01-02T00:00:00Z",
        "frequency": "hourly",
        "last_processed_at": None,
    }

    await queue_service.enqueue_connection(
        newer_aware,
        queue_class="fresh",
        trigger_source="manual",
    )
    await queue_service.enqueue_connection(
        older_naive,
        queue_class="rerun",
        trigger_source="manual",
    )

    item = await queue_service.dequeue_next()

    assert item is not None
    assert item.org_id == "org-naive"


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("workflow_status", "expected_success"),
    [
        ("failed", False),
        ("interrupted", False),
        ("success", True),
    ],
)
async def test_queue_service_org_state_uses_terminal_workflow_status(
    queue_service: DeniedClaimsExecutorService,
    workflow_status: str,
    expected_success: bool,
) -> None:
    connection = {
        "org_id": "org-terminal",
        "connection_id": "conn-terminal",
        "is_notes": False,
        "created_at": "2026-01-01T00:00:00Z",
        "frequency": "hourly",
        "last_processed_at": None,
    }
    await queue_service.ready_queue.store_terminal_state(
        connection,
        outcome="success",
        detail_reason=None,
        sweep_id="sweep-terminal",
        trigger_source="manual",
    )
    latest_execution_lookup = (
        queue_service.workflow_manager.get_latest_denied_claims_execution_state
    )
    latest_execution_lookup.return_value = {
        "execution_id": "exec-terminal",
        "workflow_status": workflow_status,
        "workflow_start_time": "2026-01-01T00:00:00Z",
        "workflow_end_time": "2026-01-01T00:05:00Z",
        "workflow_errors": {"count": 1} if not expected_success else None,
    }

    state = await queue_service.get_org_state("org-terminal")

    assert state is not None
    assert state["execution_id"] == "exec-terminal"
    assert state["workflow_status"] == workflow_status
    assert state["last_run_outcome"] == workflow_status
    assert state["last_run_success"] is expected_success


@pytest.mark.asyncio
async def test_queue_service_org_state_ignores_stale_workflow_status(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    connection = {
        "org_id": "org-current",
        "connection_id": "conn-current",
        "is_notes": False,
        "created_at": "2026-01-01T00:00:00Z",
        "frequency": "hourly",
        "last_processed_at": None,
    }
    await queue_service.ready_queue.store_terminal_state(
        connection,
        outcome="success",
        detail_reason=None,
        sweep_id="sweep-current",
        trigger_source="manual",
        execution_id="exec-current",
    )
    latest_execution_lookup = (
        queue_service.workflow_manager.get_latest_denied_claims_execution_state
    )
    latest_execution_lookup.return_value = {
        "execution_id": "exec-older",
        "workflow_status": "failed",
        "workflow_start_time": "2025-12-31T00:00:00Z",
        "workflow_end_time": "2025-12-31T00:05:00Z",
        "workflow_errors": {"count": 1},
    }

    state = await queue_service.get_org_state("org-current")

    assert state is not None
    assert state["execution_id"] == "exec-current"
    assert "workflow_status" not in state
    assert state["last_run_outcome"] == "success"
    assert state["last_run_success"] is True
    latest_execution_lookup.assert_awaited_once_with(
        "org-current",
        redis_client=queue_service.redis_manager,
        execution_id="exec-current",
    )


@pytest.mark.asyncio
async def test_queue_service_org_state_does_not_overlay_workflow_status_when_queued(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    connection = {
        "org_id": "org-still-queued",
        "connection_id": "conn-still-queued",
        "is_notes": False,
        "created_at": "2026-01-01T00:00:00Z",
        "frequency": "hourly",
        "last_processed_at": None,
    }
    await queue_service.enqueue_connection(
        connection,
        queue_class="fresh",
        trigger_source="manual",
    )
    latest_execution_lookup = (
        queue_service.workflow_manager.get_latest_denied_claims_execution_state
    )

    state = await queue_service.get_org_state("org-still-queued")

    assert state is not None
    assert state["state"] == "queued"
    latest_execution_lookup.assert_not_awaited()


@pytest.mark.asyncio
async def test_queue_service_reports_waiting_queue_for_current_sweep(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    queue_service.available_dispatch_slots = AsyncMock(return_value=0)  # noqa: SLF001
    first = {
        "org_id": "org-queued-1",
        "connection_id": "conn-queued-1",
        "is_notes": False,
        "frequency": "hourly",
        "last_processed_at": None,
    }
    second = {
        "org_id": "org-queued-2",
        "connection_id": "conn-queued-2",
        "is_notes": False,
        "frequency": "hourly",
        "last_processed_at": None,
    }

    result = await queue_service.submit_connection(
        first,
        trigger_source="manual",
        queue_class="fresh",
        sweep_id="sweep-queue",
    )
    assert result.accepted is True
    assert result.reason == "enqueued"
    result = await queue_service.submit_connection(
        second,
        trigger_source="manual",
        queue_class="fresh",
        sweep_id="sweep-queue",
    )
    assert result.accepted is True
    assert result.reason == "enqueued"

    summary = await queue_service.get_last_organization_sweep()
    assert summary["orgs_queued"] == 2
    assert summary["orgs_dispatched"] == 0
    assert summary["orgs_skipped"] == 0
    queued_orgs = {
        org["org_id"]: org["outcome"] for org in summary["organizations"]["queued"]
    }
    assert queued_orgs["org-queued-1"] == "queued"
    assert queued_orgs["org-queued-2"] == "queued"


@pytest.mark.asyncio
async def test_queue_service_push_failure_resets_to_idle(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    connection = {
        "org_id": "org-push-fail",
        "connection_id": "conn-push-fail",
        "is_notes": False,
        "frequency": "hourly",
        "last_processed_at": None,
    }
    queue_service.ready_queue.pending_manager.push = AsyncMock(return_value=False)

    result = await queue_service.enqueue_connection(
        connection,
        queue_class="fresh",
        trigger_source="manual",
    )

    assert result.accepted is False
    assert result.reason == "queue_write_failed"
    state = await queue_service.get_org_state("org-push-fail")
    assert state is not None
    assert state["state"] == "idle"
    membership = await queue_service.ready_queue.membership_manager.get_membership(
        "service-ai-executor:denied-claims:queue-membership:v1:org-push-fail"
    )
    assert membership is None
    runtime = await queue_service.get_runtime_snapshot()
    assert runtime["running_org_ids"] == []


@pytest.mark.asyncio
async def test_queue_service_lease_failure_does_not_drop_queue_item(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    connection = {
        "org_id": "org-lease-fail",
        "connection_id": "conn-lease-fail",
        "is_notes": False,
        "frequency": "hourly",
        "last_processed_at": None,
    }
    await queue_service.enqueue_connection(
        connection,
        queue_class="fresh",
        trigger_source="manual",
    )
    queue_service.ready_queue.lease_manager.acquire = AsyncMock(return_value=False)

    item = await queue_service.dequeue_next()

    assert item is None
    snapshot = await queue_service.get_queue_snapshot()
    assert snapshot["queue"]["fresh_org_ids"] == ["org-lease-fail"]
    membership = await queue_service.ready_queue.membership_manager.get_membership(
        "service-ai-executor:denied-claims:queue-membership:v1:org-lease-fail"
    )
    assert membership is not None
    assert membership.state == "queued"
    runtime = await queue_service.get_runtime_snapshot()
    assert runtime["running_org_ids"] == []


@pytest.mark.asyncio
async def test_queue_service_sweep_stops_when_prerequisites_fail(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    queue_service.workflow_manager.run_prerequisite_sweep = AsyncMock(
        return_value=False
    )

    result = await queue_service.run_enqueue_sweep(trigger_source="manual")

    assert result.started is False
    assert result.reason == "prerequisites_failed"
    sweep = await queue_service.get_sweep_status()
    assert sweep["last_result"] == "prerequisites_failed"
    assert sweep["phase"] == "failed"
    summary = await queue_service.get_last_organization_sweep()
    assert summary["result"] == "prerequisites_failed"


@pytest.mark.asyncio
async def test_queue_service_renews_sweep_lock_while_running(
    queue_service: DeniedClaimsExecutorService,
    monkeypatch,
) -> None:
    lock_lost = asyncio.Event()
    parent_task = SimpleNamespace(cancel=MagicMock())
    queue_service._sweep_leases.renew = AsyncMock(return_value=True)  # noqa: SLF001
    sleep_calls = {"count": 0}

    async def fake_sleep(_: float) -> None:
        sleep_calls["count"] += 1
        if sleep_calls["count"] > 1:
            raise asyncio.CancelledError

    monkeypatch.setattr(
        "app.executor.denied_claims.service.asyncio.sleep",
        fake_sleep,
    )

    with pytest.raises(asyncio.CancelledError):
        await queue_service._renew_sweep_lock(  # noqa: SLF001
            sweep_id="sweep-1",
            lock_lost=lock_lost,
            parent_task=parent_task,
        )

    queue_service._sweep_leases.renew.assert_awaited_once()  # noqa: SLF001
    assert lock_lost.is_set() is False
    parent_task.cancel.assert_not_called()


@pytest.mark.asyncio
async def test_queue_service_fails_when_sweep_lock_is_lost(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    wait_forever = asyncio.Event()

    async def block_prerequisites(*args, **kwargs):
        del args, kwargs
        await wait_forever.wait()

    queue_service.workflow_manager.run_prerequisite_sweep = AsyncMock(  # noqa: SLF001
        side_effect=block_prerequisites
    )

    async def lose_lock(*, sweep_id, lock_lost, parent_task) -> None:
        del sweep_id
        lock_lost.set()
        if parent_task is not None:
            parent_task.cancel()

    queue_service._renew_sweep_lock = lose_lock  # type: ignore[method-assign] # noqa: SLF001

    with pytest.raises(RuntimeError, match="Sweep lock lost during execution"):
        await queue_service.run_enqueue_sweep(trigger_source="manual")

    summary = await queue_service.get_last_organization_sweep()
    assert summary["result"] == "error"
    assert summary["error"] == "Sweep lock lost during execution"


@pytest.mark.asyncio
async def test_queue_service_reports_sweep_and_prerequisite_status(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    queue_service.workflow_manager.run_prerequisite_sweep = AsyncMock(return_value=True)
    queue_service.workflow_manager.list_candidate_orgs = AsyncMock(
        return_value=[
            {
                "org_id": "org-3",
                "connection_id": "conn-3",
                "is_notes": False,
                "frequency": "hourly",
                "last_processed_at": None,
            }
        ]
    )
    queue_service.available_dispatch_slots = AsyncMock(return_value=0)  # noqa: SLF001

    result = await queue_service.run_enqueue_sweep(trigger_source="scheduler")

    assert result.started is True
    summary = await queue_service.get_last_organization_sweep()
    assert summary["active"] is False
    assert summary["result"] == "success"
    assert summary["trigger_source"] == "scheduler"
    assert summary["orgs_found"] == 1
    assert summary["orgs_queued"] == 1
    prerequisites = await queue_service.get_prerequisite_statuses()
    assert prerequisites["build_corpus"]["ready"] is True
    runtime = await queue_service.get_runtime_snapshot()
    assert runtime["running_org_ids"] == []
    status = await queue_service.build_status(
        worker_enabled=True,
        scheduler_enabled=True,
    )
    assert status["runtime"]["queue"]["counts"]["total"] == 1
    assert status["runtime"]["active"]["count"] == 0
    assert status["runtime"]["capacity"]["available_slots"] == 1
    assert status["runtime"]["dispatcher"] == {
        "worker_running": True,
        "dispatch_enabled": True,
        "can_dequeue": True,
        "queued_count": 1,
        "blocked_reasons": [],
    }


@pytest.mark.asyncio
async def test_scheduled_sweep_logs_skipped_candidate_reasons(
    queue_service: DeniedClaimsExecutorService,
    caplog,
) -> None:
    caplog.set_level(logging.INFO, logger="service-ai-executor")
    queue_service.workflow_manager.run_prerequisite_sweep = AsyncMock(return_value=True)
    queue_service.workflow_manager.list_candidate_orgs = AsyncMock(
        return_value=[
            {
                "org_id": "org-frequency",
                "connection_id": "conn-frequency",
                "is_notes": False,
                "frequency": "hourly",
                "last_processed_at": "2026-04-27T00:00:00Z",
            },
            {
                "org_id": "org-connection",
                "connection_id": "conn-connection",
                "is_notes": False,
                "frequency": "daily",
                "last_processed_at": None,
            },
        ]
    )
    queue_service.workflow_manager.evaluate_connection_readiness = AsyncMock(
        side_effect=[
            SimpleNamespace(outcome="skipped", reason="frequency_check"),
            SimpleNamespace(outcome="skipped", reason="connection_test_failed"),
        ]
    )

    result = await queue_service.run_enqueue_sweep(trigger_source="scheduler")

    assert result.started is True
    assert result.skipped == 2
    assert (
        "[org_id:org-frequency] Denied-claims submission skipped: "
        "reason=frequency_check"
    ) in caplog.text
    assert (
        "[org_id:org-connection] Denied-claims submission skipped: "
        "reason=connection_test_failed"
    ) in caplog.text
    assert (
        "[org_id:org-frequency] Denied-claims enqueue sweep skipped candidate"
    ) in caplog.text
    assert "trigger_source=scheduler" in caplog.text


@pytest.mark.asyncio
async def test_queue_service_remove_queued_org(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    connection = {
        "org_id": "org-2",
        "connection_id": "conn-2",
        "is_notes": True,
        "frequency": "daily",
        "last_processed_at": None,
    }
    await queue_service.enqueue_connection(
        connection,
        queue_class="fresh",
        trigger_source="manual",
    )

    assert await queue_service.remove_queued_org("org-2") is True
    assert await queue_service.remove_queued_org("org-2") is False

    state = await queue_service.get_org_state("org-2")
    assert state is not None
    assert state["state"] == "idle"

    raw_state = queue_service.redis_manager.client.kv[
        "service-ai-executor:denied-claims:org-state:v1:org-2"
    ]
    decoded = json.loads(raw_state.decode("utf-8"))
    assert decoded["state"] == "idle"
    runtime = await queue_service.get_runtime_snapshot()
    assert runtime["running_org_ids"] == []


@pytest.mark.asyncio
async def test_queue_service_remove_org_releases_executor_dispatched_runtime(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    queued = await queue_service._runtime.claim_queued(  # noqa: SLF001
        "org-dispatched",
        owner_service="executor",
        owner_instance_id="service-ai-executor",
        connection_id="conn-dispatched",
    )
    assert queued.accepted is True

    dispatched = await queue_service._runtime.mark_dispatched(  # noqa: SLF001
        "org-dispatched",
        owner_service="executor",
        owner_instance_id="service-ai-executor",
        connection_id="conn-dispatched",
    )
    assert dispatched.accepted is True

    assert await queue_service.remove_queued_org("org-dispatched") is True
    assert await queue_service._runtime.get("org-dispatched") is None  # noqa: SLF001


@pytest.mark.asyncio
async def test_queue_service_remove_org_does_not_release_workflow_runtime(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    queued = await queue_service._runtime.claim_queued(  # noqa: SLF001
        "org-running",
        owner_service="executor",
        owner_instance_id="service-ai-executor",
        connection_id="conn-running",
    )
    assert queued.accepted is True
    dispatched = await queue_service._runtime.mark_dispatched(  # noqa: SLF001
        "org-running",
        owner_service="executor",
        owner_instance_id="service-ai-executor",
        connection_id="conn-running",
    )
    assert dispatched.accepted is True
    assert dispatched.record is not None
    running = await queue_service._runtime.claim_running(  # noqa: SLF001
        "org-running",
        handoff_token=dispatched.record.owner_token,
        owner_service="service-ai-workflow",
        owner_instance_id="service-ai-workflow",
        execution_id="exec-running",
    )
    assert running.accepted is True

    assert await queue_service.remove_queued_org("org-running") is False
    assert await queue_service._runtime.get("org-running") is not None  # noqa: SLF001


@pytest.mark.asyncio
async def test_queue_service_remove_org_force_releases_workflow_runtime(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    queued = await queue_service._runtime.claim_queued(  # noqa: SLF001
        "org-running-force",
        owner_service="executor",
        owner_instance_id="service-ai-executor",
        connection_id="conn-running-force",
    )
    assert queued.accepted is True
    dispatched = await queue_service._runtime.mark_dispatched(  # noqa: SLF001
        "org-running-force",
        owner_service="executor",
        owner_instance_id="service-ai-executor",
        connection_id="conn-running-force",
    )
    assert dispatched.accepted is True
    assert dispatched.record is not None
    running = await queue_service._runtime.claim_running(  # noqa: SLF001
        "org-running-force",
        handoff_token=dispatched.record.owner_token,
        owner_service="service-ai-workflow",
        owner_instance_id="service-ai-workflow",
        execution_id="exec-running-force",
    )
    assert running.accepted is True

    assert await queue_service.remove_queued_org("org-running-force", force=True)
    assert await queue_service._runtime.get("org-running-force") is None  # noqa: SLF001


@pytest.mark.asyncio
async def test_queue_service_remove_all_queued_orgs(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    await queue_service.enqueue_connection(
        {
            "org_id": "org-queued",
            "connection_id": "conn-queued",
            "is_notes": False,
            "frequency": "daily",
            "last_processed_at": None,
        },
        queue_class="fresh",
        trigger_source="manual",
    )

    queued = await queue_service._runtime.claim_queued(  # noqa: SLF001
        "org-dispatched",
        owner_service="executor",
        owner_instance_id="service-ai-executor",
        connection_id="conn-dispatched",
    )
    assert queued.accepted is True
    dispatched = await queue_service._runtime.mark_dispatched(  # noqa: SLF001
        "org-dispatched",
        owner_service="executor",
        owner_instance_id="service-ai-executor",
        connection_id="conn-dispatched",
    )
    assert dispatched.accepted is True

    running_queued = await queue_service._runtime.claim_queued(  # noqa: SLF001
        "org-running",
        owner_service="executor",
        owner_instance_id="service-ai-executor",
        connection_id="conn-running",
    )
    assert running_queued.accepted is True
    running_dispatched = await queue_service._runtime.mark_dispatched(  # noqa: SLF001
        "org-running",
        owner_service="executor",
        owner_instance_id="service-ai-executor",
        connection_id="conn-running",
    )
    assert running_dispatched.accepted is True
    assert running_dispatched.record is not None
    running = await queue_service._runtime.claim_running(  # noqa: SLF001
        "org-running",
        handoff_token=running_dispatched.record.owner_token,
        owner_service="service-ai-workflow",
        owner_instance_id="service-ai-workflow",
        execution_id="exec-running",
    )
    assert running.accepted is True

    result = await queue_service.remove_all_queued_orgs()

    assert result == {
        "status": "removed",
        "removed_count": 2,
        "org_ids": ["org-dispatched", "org-queued"],
    }
    assert await queue_service._runtime.get("org-dispatched") is None  # noqa: SLF001
    assert await queue_service._runtime.get("org-running") is not None  # noqa: SLF001


@pytest.mark.asyncio
async def test_queue_service_remove_queued_org_does_not_clear_changed_membership(
    queue_service: DeniedClaimsExecutorService,
) -> None:
    connection = {
        "org_id": "org-race",
        "connection_id": "conn-race",
        "is_notes": False,
        "frequency": "hourly",
        "last_processed_at": None,
    }
    await queue_service.enqueue_connection(
        connection,
        queue_class="fresh",
        trigger_source="manual",
    )
    original = queue_service.ready_queue.membership_manager.get_membership

    async def race_membership(key: str):
        record = await original(key)
        if record is None:
            return None
        return record.__class__(
            item_id=record.item_id,
            state="running",
            queue_name=record.queue_name,
            owner_id="worker-1",
            metadata=record.metadata,
        )

    queue_service.ready_queue.membership_manager.get_membership = race_membership  # type: ignore[assignment]

    removed = await queue_service.remove_queued_org("org-race")

    assert removed is False
