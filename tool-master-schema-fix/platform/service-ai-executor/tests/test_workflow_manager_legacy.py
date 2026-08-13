"""Coverage for extracted workflow-manager collaborators."""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.executor.denied_claims.prerequisite_service import (
    DeniedClaimsPrerequisiteService,
)
from app.executor.denied_claims.readiness_service import (
    DeniedClaimsReadinessService,
)
from app.executor.denied_claims.workflow_gateway import (
    DeniedClaimsWorkflowGateway,
    extract_execution_id_from_response,
)
from app.managers.organization_manager import OrganizationManager


class FakeRedisClient:
    def __init__(self, value: bytes | None = None) -> None:
        self.value = value

    async def get(self, key: str) -> bytes | None:
        del key
        return self.value


class FakeRedisManager:
    def __init__(self, value: bytes | None = None) -> None:
        self.client = FakeRedisClient(value)


@pytest.mark.asyncio
async def test_organization_manager_paginates_and_enriches(monkeypatch) -> None:
    """Organization manager processes all pages to find candidates."""
    from unittest.mock import AsyncMock

    monkeypatch.setattr(
        "app.managers.organization_manager.use_relational_db",
        AsyncMock(return_value=False),
    )
    data_service = AsyncMock()
    data_service.search_docs = AsyncMock(
        side_effect=[
            {
                "hits": {
                    "hits": [
                        {
                            "_id": "org-1",
                            "_source": {
                                "connection_id": "conn-1",
                                "notes": True,
                                "created_at": "2026-01-01T00:00:00Z",
                            },
                        }
                    ],
                    "total": {"value": 2},
                }
            },
            {
                "hits": {
                    "hits": [
                        {
                            "_id": "conn-1",
                            "_source": {
                                "frequency": "hourly",
                                "last_processed_at": "2026-01-01T01:00:00Z",
                            },
                        }
                    ]
                }
            },
            {
                "hits": {
                    "hits": [
                        {
                            "_id": "org-2",
                            "_source": {
                                "connection_id": "conn-2",
                                "notes": False,
                            },
                        }
                    ],
                    "total": {"value": 2},
                }
            },
            {"hits": {"hits": [{"_id": "conn-2", "_source": {}}]}},
        ]
    )
    sleep = AsyncMock()
    monkeypatch.setattr(asyncio, "sleep", sleep)

    result = await OrganizationManager(data_service).list_candidate_connections()

    organizations_query = data_service.search_docs.await_args_list[0].args[1]
    assert organizations_query["sort"] == [{"created_at": {"order": "asc"}}]
    assert result == [
        {
            "org_id": "org-1",
            "connection_id": "conn-1",
            "is_notes": True,
            "frequency": "hourly",
            "last_processed_at": "2026-01-01T01:00:00Z",
            "created_at": "2026-01-01T00:00:00Z",
        },
        {
            "org_id": "org-2",
            "connection_id": "conn-2",
            "is_notes": False,
            "frequency": None,
            "last_processed_at": None,
        },
    ]
    sleep.assert_awaited_once_with(0.1)


@pytest.mark.asyncio
async def test_organization_manager_lookup_paths(monkeypatch) -> None:
    """Organization lookup returns precise reasons."""
    from unittest.mock import AsyncMock

    monkeypatch.setattr(
        "app.managers.organization_manager.use_relational_db",
        AsyncMock(return_value=False),
    )
    data_service = AsyncMock()
    data_service.search_docs = AsyncMock(
        side_effect=[
            {"hits": {"hits": []}},
            {"hits": {"hits": [{"_id": "org-1", "_source": {}}]}},
            {
                "hits": {
                    "hits": [
                        {
                            "_id": "org-2",
                            "_source": {
                                "connection_id": "conn-2",
                                "notes": True,
                            },
                        }
                    ]
                }
            },
            {
                "hits": {
                    "hits": [
                        {
                            "_id": "conn-2",
                            "_source": {
                                "frequency": "daily",
                                "last_processed_at": "2026-01-01T00:00:00Z",
                            },
                        }
                    ]
                }
            },
            RuntimeError("boom"),
        ]
    )
    manager = OrganizationManager(data_service)

    assert await manager.lookup_connection_by_org_id("org-0") == {
        "connection": None,
        "reason": "not_found",
    }
    assert await manager.lookup_connection_by_org_id("org-1") == {
        "connection": None,
        "reason": "missing_connection",
    }
    assert await manager.lookup_connection_by_org_id("org-2") == {
        "connection": {
            "org_id": "org-2",
            "connection_id": "conn-2",
            "is_notes": True,
            "frequency": "daily",
            "last_processed_at": "2026-01-01T00:00:00Z",
        },
        "reason": "found",
    }
    assert await manager.lookup_connection_by_org_id("org-3") == {
        "connection": None,
        "reason": "lookup_failed",
    }


def test_extract_execution_id_from_response() -> None:
    """Execution ID can come from top-level or answer JSON payload."""
    top_level = MagicMock()
    top_level.json.return_value = {"execution_id": "exec-top"}
    answer = MagicMock()
    answer.json.return_value = {"answer": '{"execution_id":"exec-answer"}'}
    bad = MagicMock()
    bad.json.return_value = {"answer": "not-json"}

    assert extract_execution_id_from_response(top_level) == "exec-top"
    assert extract_execution_id_from_response(answer) == "exec-answer"
    assert extract_execution_id_from_response(bad) is None


@pytest.mark.asyncio
async def test_denied_claims_workflow_gateway_success() -> None:
    """Gateway marks runtime dispatched and posts handoff token."""
    api_client = AsyncMock()
    response = MagicMock(status_code=202)
    response.json.return_value = {"answer": '{"execution_id":"exec-1"}'}
    api_client.post = AsyncMock(return_value=response)
    runtime = AsyncMock()
    runtime.mark_dispatched = AsyncMock(
        return_value=MagicMock(
            accepted=True,
            record=MagicMock(owner_token="token-1"),
        )
    )

    result = await DeniedClaimsWorkflowGateway(
        api_client=api_client,
        runtime_coordinator=runtime,
        record_terminal_execution=AsyncMock(),
    ).dispatch_remediation(
        connection_id="conn-1",
        org_id="org-1",
        is_notes=True,
    )

    assert result.accepted is True
    assert result.execution_id == "exec-1"
    assert api_client.post.await_args.kwargs["data"]["executor_handoff_token"] == (
        "token-1"
    )


@pytest.mark.asyncio
async def test_denied_claims_workflow_gateway_blocks_on_runtime_state() -> None:
    """Gateway does not POST when runtime handoff is unavailable."""
    api_client = AsyncMock()
    api_client.post = AsyncMock()
    runtime = AsyncMock()
    runtime.mark_dispatched = AsyncMock(
        return_value=MagicMock(accepted=False, reason="missing_record", record=None)
    )

    result = await DeniedClaimsWorkflowGateway(
        api_client=api_client,
        runtime_coordinator=runtime,
        record_terminal_execution=AsyncMock(),
    ).dispatch_remediation(
        connection_id="conn-1",
        org_id="org-1",
        is_notes=False,
    )

    assert result.accepted is False
    assert result.reason == "missing_record"
    api_client.post.assert_not_awaited()


@pytest.mark.asyncio
async def test_denied_claims_workflow_gateway_records_dispatch_failure() -> None:
    """Gateway records terminal failed execution for API/runtime exceptions."""
    recorder = AsyncMock()

    result = await DeniedClaimsWorkflowGateway(
        api_client=AsyncMock(),
        runtime_coordinator=None,
        record_terminal_execution=recorder,
    ).dispatch_remediation(
        connection_id="conn-1",
        org_id="org-1",
        is_notes=False,
    )

    assert result.accepted is False
    assert result.reason == "RuntimeError"
    recorder.assert_awaited_once()


@pytest.mark.asyncio
async def test_readiness_service_evaluates_skip_failure_and_ready() -> None:
    """Readiness service records terminal skips and returns ready when valid."""
    connection = {
        "org_id": "org-1",
        "connection_id": "conn-1",
        "is_notes": False,
        "frequency": "hourly",
        "last_processed_at": datetime.now(timezone.utc)
        .isoformat()
        .replace("+00:00", "Z"),
    }
    recorder = AsyncMock()
    connections = AsyncMock()
    connections.test_connection = AsyncMock(
        side_effect=[
            {"success": False},
            {"success": True, "message": "ok"},
        ]
    )
    service = DeniedClaimsReadinessService(
        connections_service=connections,
        record_terminal_execution=recorder,
    )

    frequency_result = await service.evaluate_connection_readiness(connection)
    assert frequency_result.outcome == "skipped"
    assert frequency_result.reason == "frequency_check"

    connection["frequency"] = None
    failed_connection = await service.evaluate_connection_readiness(connection)
    assert failed_connection.outcome == "skipped"
    assert failed_connection.reason == "connection_test_failed"

    ready = await service.evaluate_connection_readiness(connection)
    assert ready.outcome == "ready"
    assert recorder.await_count == 2


@pytest.mark.asyncio
async def test_prerequisite_service_runs_sweep(monkeypatch) -> None:
    """Prerequisite sweep reports phases and triggers corpus builds."""
    data_service = AsyncMock()
    data_service.get_setup_status = AsyncMock(
        return_value={"elastic_connected": True, "bootstrap_status": "complete"}
    )
    service = DeniedClaimsPrerequisiteService(
        data_service=data_service,
        api_client=AsyncMock(),
        redis_client=None,
    )
    service.trigger_corpus_builds = AsyncMock()
    service.get_prerequisite_statuses = AsyncMock(
        return_value={
            "build_corpus": {"ready": True},
            "cms_coverage": {"ready": True},
            "icd10": {"2026": {"ready": True}},
        }
    )
    sleep = AsyncMock()
    monkeypatch.setattr(asyncio, "sleep", sleep)
    phases: list[str] = []

    async def phase_callback(phase: str) -> None:
        phases.append(phase)

    result = await service.run_prerequisite_sweep(phase_callback=phase_callback)

    assert result is True
    assert phases == [
        "readiness_check",
        "trigger_prerequisites",
        "waiting",
        "readiness_verify",
    ]
    service.trigger_corpus_builds.assert_awaited_once()
    service.get_prerequisite_statuses.assert_awaited_once()
    sleep.assert_awaited_once_with(30)


@pytest.mark.asyncio
async def test_prerequisite_service_stops_when_data_unready() -> None:
    """Prerequisite sweep stops when data service is not ready."""
    data_service = AsyncMock()
    data_service.get_setup_status = AsyncMock(
        return_value={"elastic_connected": False, "bootstrap_status": "starting"}
    )
    service = DeniedClaimsPrerequisiteService(
        data_service=data_service,
        api_client=AsyncMock(),
        redis_client=None,
    )
    service.trigger_corpus_builds = AsyncMock()

    result = await service.run_prerequisite_sweep()

    assert result is False
    service.trigger_corpus_builds.assert_not_awaited()


@pytest.mark.asyncio
async def test_prerequisite_service_triggers_three_icd10_years(monkeypatch) -> None:
    """ICD-10 prerequisites include the current year and the two prior years."""
    from app.executor.denied_claims import prerequisite_service

    build_trigger = AsyncMock(return_value=True)
    icd10_trigger = AsyncMock(return_value=True)
    cms_trigger = AsyncMock(return_value=True)
    monkeypatch.setattr(prerequisite_service, "trigger_build_corpus", build_trigger)
    monkeypatch.setattr(
        prerequisite_service,
        "recent_icd10_fiscal_years",
        lambda: ("2026", "2025", "2024"),
    )
    monkeypatch.setattr(
        prerequisite_service,
        "trigger_icd10_collection",
        icd10_trigger,
    )
    monkeypatch.setattr(
        prerequisite_service,
        "trigger_cms_coverage_collection",
        cms_trigger,
    )
    api_client = AsyncMock()
    service = DeniedClaimsPrerequisiteService(
        data_service=AsyncMock(),
        api_client=api_client,
        redis_client=None,
    )

    await service.trigger_corpus_builds()

    build_trigger.assert_awaited_once_with(api_client)
    assert [call.kwargs["fiscal_year"] for call in icd10_trigger.await_args_list] == [
        "2026",
        "2025",
        "2024",
    ]
    cms_trigger.assert_awaited_once_with(api_client)


@pytest.mark.asyncio
async def test_prerequisite_service_reports_statuses(monkeypatch) -> None:
    """Prerequisite status uses non-relational backend."""
    from unittest.mock import AsyncMock

    monkeypatch.setattr(
        "app.executor.denied_claims.prerequisite_service.use_relational_db",
        AsyncMock(return_value=False),
    )
    from app.executor.denied_claims import prerequisite_service

    monkeypatch.setattr(
        prerequisite_service,
        "recent_icd10_fiscal_years",
        lambda: ("2026", "2025", "2024"),
    )
    data_service = AsyncMock()
    data_service.search_docs = AsyncMock(
        side_effect=[
            {
                "hits": {
                    "hits": [
                        {"_id": "meta", "_source": {"status": "COMPLETE"}},
                    ]
                }
            },
            {"hits": {"total": {"value": 10}}},
            {
                "hits": {
                    "hits": [
                        {
                            "_id": "icd-meta",
                            "_source": {
                                "status": "COMPLETE",
                                "rerun_required": False,
                            },
                        },
                    ]
                }
            },
            {"hits": {"total": {"value": 1}}},
            {"hits": {"total": {"value": 1}}},
            {"hits": {"total": {"value": 1}}},
            {
                "hits": {
                    "hits": [
                        {
                            "_id": "icd-meta-prev",
                            "_source": {
                                "status": "COMPLETE",
                                "rerun_required": False,
                            },
                        },
                    ]
                }
            },
            {"hits": {"total": {"value": 1}}},
            {"hits": {"total": {"value": 1}}},
            {"hits": {"total": {"value": 1}}},
            {
                "hits": {
                    "hits": [
                        {
                            "_id": "icd-meta-prior",
                            "_source": {
                                "status": "COMPLETE",
                                "rerun_required": False,
                            },
                        },
                    ]
                }
            },
            {"hits": {"total": {"value": 1}}},
            {"hits": {"total": {"value": 1}}},
            {"hits": {"total": {"value": 1}}},
            {
                "hits": {
                    "hits": [
                        {
                            "_id": "cms-meta",
                            "_source": {
                                "status": "COMPLETE",
                                "rerun_required": False,
                            },
                        },
                    ]
                }
            },
            {"hits": {"total": {"value": 1}}},
            {"hits": {"total": {"value": 1}}},
            {"hits": {"total": {"value": 1}}},
        ]
    )

    status = await DeniedClaimsPrerequisiteService(
        data_service=data_service,
        api_client=AsyncMock(),
        redis_client=FakeRedisManager(),
    ).get_prerequisite_statuses()

    assert status["build_corpus"]["ready"] is True
    assert all(item["ready"] for item in status["icd10"].values())
    assert set(status["icd10"]) == {"2026", "2025", "2024"}
    assert status["cms_coverage"]["ready"] is True


@pytest.mark.asyncio
async def test_prerequisite_service_reports_relational_statuses(monkeypatch) -> None:
    """Prerequisite statuses can be read from relational-data when flagged."""
    from app.executor.denied_claims import prerequisite_service

    monkeypatch.setattr(
        prerequisite_service,
        "recent_icd10_fiscal_years",
        lambda: ("2026", "2025", "2024"),
    )
    relational = AsyncMock()
    relational.query_table = AsyncMock(
        side_effect=[
            {
                "items": [
                    {
                        "id": "plan-meta",
                        "data": {
                            "status": "COMPLETE",
                            "start_time": "2026-01-01T00:00:00+00:00",
                        },
                    }
                ]
            },
            {"total": 10, "items": [{"id": "plan-doc"}]},
            {
                "items": [
                    {
                        "id": "icd-meta",
                        "data": {
                            "status": "COMPLETE",
                            "fiscal_year": "2026",
                            "rerun_required": False,
                        },
                    }
                ]
            },
            {"total": 1, "items": [{"id": "code"}]},
            {"total": 1, "items": [{"id": "note"}]},
            {"total": 1, "items": [{"id": "rule"}]},
            {
                "items": [
                    {
                        "id": "icd-meta-prev",
                        "data": {
                            "status": "COMPLETE",
                            "fiscal_year": "2025",
                            "rerun_required": False,
                        },
                    }
                ]
            },
            {"total": 1, "items": [{"id": "code-prev"}]},
            {"total": 1, "items": [{"id": "note-prev"}]},
            {"total": 1, "items": [{"id": "rule-prev"}]},
            {
                "items": [
                    {
                        "id": "icd-meta-prior",
                        "data": {
                            "status": "COMPLETE",
                            "fiscal_year": "2024",
                            "rerun_required": False,
                        },
                    }
                ]
            },
            {"total": 1, "items": [{"id": "code-prior"}]},
            {"total": 1, "items": [{"id": "note-prior"}]},
            {"total": 1, "items": [{"id": "rule-prior"}]},
        ]
    )
    monkeypatch.setattr(
        "app.executor.denied_claims.prerequisite_service.use_relational_db",
        AsyncMock(return_value=True),
    )

    status = await DeniedClaimsPrerequisiteService(
        data_service=AsyncMock(),
        relational_client=relational,
        api_client=AsyncMock(),
        redis_client=FakeRedisManager(),
    ).get_prerequisite_statuses()

    assert status["build_corpus"]["ready"] is True
    assert all(item["ready"] for item in status["icd10"].values())
    assert set(status["icd10"]) == {"2026", "2025", "2024"}
