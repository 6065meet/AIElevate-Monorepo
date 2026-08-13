from __future__ import annotations

from contextlib import contextmanager
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient

from app import main_api
from app.api.v1.endpoints import executor as executor_endpoints


@contextmanager
def build_client(monkeypatch):
    monkeypatch.setattr(main_api, "init_app_runtime", AsyncMock())
    monkeypatch.setattr(main_api, "close_app_runtime", AsyncMock())
    with TestClient(main_api.app) as client:
        yield client


def test_status_returns_executor_snapshot(monkeypatch) -> None:
    queue_service = SimpleNamespace(
        build_status=AsyncMock(
            return_value={
                "worker_enabled": True,
                "scheduler_enabled": False,
                "controls": {
                    "max_concurrent": 2,
                    "scheduler_enabled": False,
                    "dispatch_enabled": False,
                    "sweep_interval_minutes": 5,
                },
                "prerequisites": {
                    "build_corpus": {
                        "ready": False,
                    },
                    "icd10": {"ready": True},
                    "cms_coverage": {"ready": True},
                },
                "runtime": {
                    "queue": {
                        "fresh_org_ids": ["org-1"],
                        "rerun_org_ids": [],
                        "counts": {"fresh": 1, "rerun": 0, "total": 1},
                    },
                    "running": {
                        "org_ids": ["org-2", "org-3"],
                        "organizations": [
                            {
                                "org_id": "org-2",
                                "execution_id": "exec-2",
                                "state": "running",
                                "connection_id": "conn-2",
                            }
                        ],
                    },
                    "active": {
                        "org_ids": ["org-2", "org-3"],
                        "count": 2,
                        "counts_by_state": {"running": 2},
                        "organizations": [
                            {
                                "org_id": "org-2",
                                "execution_id": "exec-2",
                                "state": "running",
                                "connection_id": "conn-2",
                                "owner_service": "service-ai-workflow",
                            }
                        ],
                    },
                    "capacity": {
                        "max_concurrent": 2,
                        "active_dispatches": 2,
                        "available_slots": 0,
                    },
                    "dispatcher": {
                        "worker_running": True,
                        "dispatch_enabled": False,
                        "can_dequeue": False,
                        "queued_count": 1,
                        "blocked_reasons": [
                            "dispatch_disabled",
                            "capacity_exhausted",
                        ],
                    },
                },
            }
        ),
        get_queue_snapshot=AsyncMock(
            return_value={
                "queue": {
                    "fresh_org_ids": ["org-1"],
                    "rerun_org_ids": [],
                    "counts": {"fresh": 1, "rerun": 0, "total": 1},
                    "organizations": [
                        {
                            "org_id": "org-1",
                            "connection_id": "conn-1",
                            "queue_class": "fresh",
                            "state": "queued",
                            "execution_id": None,
                        }
                    ],
                },
                "running": {
                    "org_ids": ["org-2"],
                    "count": 1,
                    "organizations": [
                        {
                            "org_id": "org-2",
                            "execution_id": "exec-2",
                            "state": "running",
                            "connection_id": "conn-2",
                        }
                    ],
                },
                "active": {
                    "org_ids": ["org-2"],
                    "count": 1,
                    "counts_by_state": {"running": 1},
                    "organizations": [
                        {
                            "org_id": "org-2",
                            "execution_id": "exec-2",
                            "state": "running",
                            "connection_id": "conn-2",
                            "owner_service": "service-ai-workflow",
                        }
                    ],
                },
                "capacity": {
                    "max_concurrent": 2,
                    "active_dispatches": 1,
                    "available_slots": 1,
                },
                "dispatcher": {
                    "worker_running": True,
                    "dispatch_enabled": True,
                    "can_dequeue": True,
                    "queued_count": 1,
                    "blocked_reasons": [],
                },
            }
        ),
        build_sweep_details=AsyncMock(
            return_value={"phase": "waiting", "orgs_found": 3}
        ),
        build_prerequisite_details=AsyncMock(
            return_value={
                "build_corpus": {
                    "ready": False,
                    "document_count": 12,
                    "latest_metadata": {"id": "meta-1"},
                },
                "icd10": {"2026": {"ready": True}},
                "cms_coverage": {
                    "ready": True,
                    "document_counts": {
                        "cms_local_coverage_articles": 1,
                        "cms_article_code_lookup": 1,
                        "cms_coverage_documents": 1,
                    },
                    "latest_metadata": {"id": "cms-meta-1", "source": {}},
                },
            }
        ),
    )
    monkeypatch.setattr(
        executor_endpoints,
        "is_denied_claims_dispatcher_running",
        lambda: True,
    )
    monkeypatch.setattr(
        executor_endpoints,
        "is_denied_claims_scheduler_running",
        lambda: False,
    )
    monkeypatch.setattr(
        executor_endpoints,
        "get_denied_claims_service",
        lambda: queue_service,
    )
    with build_client(monkeypatch) as client:
        response = client.get("/api/v1/executor/denied_claims/status")
    assert response.status_code == 200
    assert response.json()["controls"]["max_concurrent"] == 2
    assert response.json()["controls"]["dispatch_enabled"] is False
    assert response.json()["runtime"]["queue"]["fresh_org_ids"] == ["org-1"]
    assert response.json()["runtime"]["queue"]["counts"]["total"] == 1
    assert response.json()["runtime"]["running"]["org_ids"] == ["org-2", "org-3"]
    assert (
        response.json()["runtime"]["running"]["organizations"][0]["execution_id"]
        == "exec-2"
    )
    assert response.json()["prerequisites"]["build_corpus"]["ready"] is False
    assert response.json()["prerequisites"]["icd10"]["ready"] is True
    assert response.json()["runtime"]["capacity"]["available_slots"] == 0
    assert response.json()["runtime"]["dispatcher"]["blocked_reasons"] == [
        "dispatch_disabled",
        "capacity_exhausted",
    ]
    queue_service.build_status.assert_awaited_once_with(
        worker_enabled=True,
        scheduler_enabled=False,
    )


def test_sweep_endpoint_returns_last_sweep(monkeypatch) -> None:
    queue_service = SimpleNamespace(
        build_sweep_details=AsyncMock(
            return_value={
                "active": True,
                "phase": "waiting",
                "started_at": None,
                "completed_at": None,
                "trigger_source": "manual",
                "result": "running",
                "error": None,
                "orgs_found": 3,
                "orgs_queued": 1,
                "orgs_dispatched": 1,
                "orgs_skipped": 1,
                "orgs_failed": 0,
                "organizations": {
                    "skipped": [],
                    "dispatched": [],
                    "queued": [],
                    "failed": [],
                },
            }
        )
    )
    monkeypatch.setattr(
        executor_endpoints,
        "get_denied_claims_service",
        lambda: queue_service,
    )
    with build_client(monkeypatch) as client:
        response = client.get("/api/v1/executor/denied_claims/sweep")
    assert response.status_code == 200
    assert response.json()["phase"] == "waiting"
    queue_service.build_sweep_details.assert_awaited_once()


def test_prerequisites_endpoint_returns_full_details(monkeypatch) -> None:
    queue_service = SimpleNamespace(
        build_prerequisite_details=AsyncMock(
            return_value={
                "build_corpus": {
                    "ready": False,
                    "document_count": 12,
                    "latest_metadata": {"id": "meta-1", "source": {}},
                },
                "icd10": {"2026": {"ready": True}},
                "cms_coverage": {
                    "ready": True,
                    "document_counts": {
                        "cms_local_coverage_articles": 1,
                        "cms_article_code_lookup": 1,
                        "cms_coverage_documents": 1,
                    },
                    "latest_metadata": {"id": "cms-meta-1", "source": {}},
                },
            }
        )
    )
    monkeypatch.setattr(
        executor_endpoints,
        "get_denied_claims_service",
        lambda: queue_service,
    )
    with build_client(monkeypatch) as client:
        response = client.get("/api/v1/executor/denied_claims/prerequisites")
    assert response.status_code == 200
    assert response.json()["build_corpus"]["document_count"] == 12
    queue_service.build_prerequisite_details.assert_awaited_once()


def test_controls_endpoints(monkeypatch) -> None:
    queue_service = SimpleNamespace(
        get_controls=AsyncMock(
            return_value={
                "max_concurrent": 3,
                "scheduler_enabled": True,
                "dispatch_enabled": True,
                "sweep_interval_minutes": 5,
            }
        ),
        update_controls=AsyncMock(
            return_value={
                "max_concurrent": 4,
                "scheduler_enabled": False,
                "dispatch_enabled": False,
                "sweep_interval_minutes": 10,
            }
        ),
    )
    scheduler_runtime = SimpleNamespace(refresh_schedule=AsyncMock())
    monkeypatch.setattr(
        executor_endpoints,
        "get_denied_claims_service",
        lambda: queue_service,
    )
    monkeypatch.setattr(
        executor_endpoints,
        "get_denied_claims_scheduler_runtime",
        lambda: scheduler_runtime,
    )
    with build_client(monkeypatch) as client:
        current = client.get("/api/v1/executor/denied_claims/controls")
        updated = client.patch(
            "/api/v1/executor/denied_claims/controls",
            json={
                "max_concurrent": 4,
                "scheduler_enabled": False,
                "dispatch_enabled": False,
                "sweep_interval_minutes": 10,
            },
        )
    assert current.status_code == 200
    assert current.json()["max_concurrent"] == 3
    assert updated.status_code == 200
    assert updated.json()["dispatch_enabled"] is False
    assert updated.json()["sweep_interval_minutes"] == 10
    queue_service.update_controls.assert_awaited_once_with(
        max_concurrent=4,
        scheduler_enabled=False,
        dispatch_enabled=False,
        sweep_interval_minutes=10,
    )
    scheduler_runtime.refresh_schedule.assert_awaited_once()


def test_get_queue_org_404(monkeypatch) -> None:
    queue_service = AsyncMock()
    queue_service.get_org_state.return_value = None
    monkeypatch.setattr(
        executor_endpoints,
        "get_denied_claims_service",
        lambda: queue_service,
    )
    with build_client(monkeypatch) as client:
        response = client.get("/api/v1/executor/denied_claims/queue/org-1")
    assert response.status_code == 404


def test_queue_returns_live_running_with_execution_id(monkeypatch) -> None:
    queue_service = SimpleNamespace(
        get_queue_snapshot=AsyncMock(
            return_value={
                "queue": {
                    "fresh_org_ids": ["org-1"],
                    "rerun_org_ids": [],
                    "counts": {"fresh": 1, "rerun": 0, "total": 1},
                    "organizations": [
                        {
                            "org_id": "org-1",
                            "connection_id": "conn-1",
                            "queue_class": "fresh",
                            "state": "queued",
                            "execution_id": None,
                        }
                    ],
                },
                "running": {
                    "org_ids": ["org-2"],
                    "count": 1,
                    "organizations": [
                        {
                            "org_id": "org-2",
                            "execution_id": "exec-2",
                            "state": "running",
                            "connection_id": "conn-2",
                        }
                    ],
                },
                "active": {
                    "org_ids": ["org-2"],
                    "count": 1,
                    "counts_by_state": {"running": 1},
                    "organizations": [
                        {
                            "org_id": "org-2",
                            "execution_id": "exec-2",
                            "state": "running",
                            "connection_id": "conn-2",
                            "owner_service": "service-ai-workflow",
                        }
                    ],
                },
                "capacity": {
                    "max_concurrent": 2,
                    "active_dispatches": 1,
                    "available_slots": 1,
                },
                "dispatcher": {
                    "worker_running": True,
                    "dispatch_enabled": True,
                    "can_dequeue": True,
                    "queued_count": 1,
                    "blocked_reasons": [],
                },
            }
        )
    )
    monkeypatch.setattr(
        executor_endpoints,
        "get_denied_claims_service",
        lambda: queue_service,
    )
    monkeypatch.setattr(
        executor_endpoints,
        "is_denied_claims_dispatcher_running",
        lambda: True,
    )
    with build_client(monkeypatch) as client:
        response = client.get("/api/v1/executor/denied_claims/queue")
    assert response.status_code == 200
    body = response.json()
    assert body["queue"]["fresh_org_ids"] == ["org-1"]
    assert body["running"]["org_ids"] == ["org-2"]
    assert body["running"]["organizations"][0]["execution_id"] == "exec-2"
    assert body["capacity"]["available_slots"] == 1
    assert body["dispatcher"]["can_dequeue"] is True
    queue_service.get_queue_snapshot.assert_awaited_once_with(worker_enabled=True)


def test_queue_org_returns_live_runtime_state(monkeypatch) -> None:
    queue_service = AsyncMock()
    queue_service.get_org_state.return_value = {
        "org_id": "org-2",
        "state": "running",
        "connection_id": "conn-2",
        "execution_id": "exec-2",
    }
    monkeypatch.setattr(
        executor_endpoints,
        "get_denied_claims_service",
        lambda: queue_service,
    )
    with build_client(monkeypatch) as client:
        response = client.get("/api/v1/executor/denied_claims/queue/org-2")
    assert response.status_code == 200
    assert response.json()["state"] == "running"
    assert response.json()["execution_id"] == "exec-2"


def test_enqueue_all_triggers_background_sweep(monkeypatch) -> None:
    monkeypatch.setattr(
        executor_endpoints,
        "start_manual_sweep",
        MagicMock(return_value="manual-sweep:1"),
    )
    with build_client(monkeypatch) as client:
        response = client.post("/api/v1/executor/denied_claims/enqueue")
    assert response.status_code == 200
    executor_endpoints.start_manual_sweep.assert_called_once()
    assert response.json()["status"] == "accepted"


@pytest.mark.parametrize(
    ("result", "expected_status", "expected_detail"),
    [
        (SimpleNamespace(accepted=True, reason="enqueued", org_id="org-1"), 202, None),
        (
            SimpleNamespace(accepted=False, reason="already_active", org_id="org-1"),
            409,
            "Organization is already active (state=queued)",
        ),
        (
            SimpleNamespace(
                accepted=False,
                reason="missing_connection",
                org_id="org-1",
            ),
            400,
            "Organization exists but does not have a connection configured",
        ),
        (
            SimpleNamespace(accepted=False, reason="not_found", org_id="org-1"),
            404,
            "Organization not found",
        ),
    ],
)
def test_enqueue_org_status_codes(
    monkeypatch, result, expected_status: int, expected_detail: str | None
) -> None:
    queue_service = AsyncMock()
    queue_service.enqueue_org.return_value = result
    queue_service.get_org_state.return_value = {
        "execution_id": "exec-1",
        "state": "queued",
        "queue_class": "fresh",
    }
    monkeypatch.setattr(
        executor_endpoints,
        "get_denied_claims_service",
        lambda: queue_service,
    )
    with build_client(monkeypatch) as client:
        response = client.post("/api/v1/executor/denied_claims/enqueue/org-1")
    assert response.status_code == expected_status
    if expected_status == 202:
        assert response.json() == {
            "status": "enqueued",
            "execution_id": "exec-1",
            "state": "queued",
            "queue_class": "fresh",
        }
    else:
        assert response.json()["detail"] == expected_detail


def test_remove_queue_org_status_codes(monkeypatch) -> None:
    queue_service = AsyncMock()
    queue_service.remove_queued_org.side_effect = [True, False]
    queue_service.get_org_state.return_value = {"state": "running"}
    monkeypatch.setattr(
        executor_endpoints,
        "get_denied_claims_service",
        lambda: queue_service,
    )
    with build_client(monkeypatch) as client:
        removed = client.delete("/api/v1/executor/denied_claims/queue/org-1")
        missing = client.delete("/api/v1/executor/denied_claims/queue/org-1")
    assert removed.status_code == 200
    assert missing.status_code == 404
    assert missing.json()["detail"] == (
        "Org is not removable by executor (current state: running)"
    )
    queue_service.remove_queued_org.assert_any_await("org-1", force=False)


def test_remove_queue_org_force(monkeypatch) -> None:
    queue_service = AsyncMock()
    queue_service.remove_queued_org.return_value = True
    monkeypatch.setattr(
        executor_endpoints,
        "get_denied_claims_service",
        lambda: queue_service,
    )
    with build_client(monkeypatch) as client:
        response = client.delete(
            "/api/v1/executor/denied_claims/queue/org-1?force=true"
        )

    assert response.status_code == 200
    queue_service.remove_queued_org.assert_awaited_once_with("org-1", force=True)


def test_remove_all_queue_orgs(monkeypatch) -> None:
    queue_service = AsyncMock()
    queue_service.remove_all_queued_orgs.return_value = {
        "status": "removed",
        "removed_count": 2,
        "org_ids": ["org-1", "org-2"],
    }
    monkeypatch.setattr(
        executor_endpoints,
        "get_denied_claims_service",
        lambda: queue_service,
    )
    with build_client(monkeypatch) as client:
        response = client.delete("/api/v1/executor/denied_claims/queue")

    assert response.status_code == 200
    assert response.json() == {
        "status": "removed",
        "removed_count": 2,
        "org_ids": ["org-1", "org-2"],
    }
    queue_service.remove_all_queued_orgs.assert_awaited_once()
