from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException
from httpx import HTTPStatusError, Request, Response
from library_ai_executions.execution_recorder import (
    ExecutionStatus,
    ExecutionStepStatus,
)

from app.core import dependencies
from app.executor.denied_claims.prerequisite_service import (
    DeniedClaimsPrerequisiteService,
)
from app.managers.execution_manager import ExecutionManager
from app.managers.organization_manager import OrganizationManager
from app.managers.workflow_manager import WorkflowManager
from app.services.backend import use_relational_db
from app.services.execution_repository import (
    ElasticsearchExecutionRepository,
    RelationalExecutionRepository,
)


@pytest.mark.asyncio
@patch("library_ai_feature_flags.feature_flags.APIClient")
async def test_use_relational_db_is_strict_and_fail_closed(mock_api_client) -> None:
    """The central feature-flag proxy fails-closed cleanly."""

    def _make_ctx(value):
        """Return a mock async-context-manager API client that returns value."""
        mock_resp = MagicMock()
        mock_resp.json.return_value = {"value": value}
        inner = AsyncMock()
        inner.post = AsyncMock(return_value=mock_resp)
        ctx = MagicMock()
        ctx.__aenter__ = AsyncMock(return_value=inner)
        ctx.__aexit__ = AsyncMock(return_value=None)
        return ctx

    # Mock enabled
    mock_api_client.return_value = _make_ctx(True)
    assert await use_relational_db() is True

    # Mock disabled
    mock_api_client.return_value = _make_ctx(False)
    assert await use_relational_db() is False

    # Mock missing value key — falls back to default (False)
    mock_api_client.return_value = _make_ctx(None)
    assert await use_relational_db() is False

    # Mock exception — fails closed
    err_inner = AsyncMock()
    err_inner.post = AsyncMock(side_effect=Exception("Failed"))
    err_ctx = MagicMock()
    err_ctx.__aenter__ = AsyncMock(return_value=err_inner)
    err_ctx.__aexit__ = AsyncMock(return_value=None)
    mock_api_client.return_value = err_ctx
    assert await use_relational_db() is False


@pytest.mark.asyncio
async def test_require_data_service_ready_relational_paths(monkeypatch) -> None:
    from unittest.mock import AsyncMock

    monkeypatch.setattr(
        "app.core.dependencies.use_relational_db", AsyncMock(return_value=True)
    )
    relational = AsyncMock()
    container = SimpleNamespace(
        relational_data_client=relational,
    )
    monkeypatch.setattr(dependencies, "get_container", lambda: container)

    relational.get_status = AsyncMock(return_value={"status": "ready"})
    assert await dependencies.require_data_service_ready() is None

    relational.get_status = AsyncMock(
        return_value={"status": "bootstrapping", "bootstrap": {"status": "running"}}
    )
    with pytest.raises(HTTPException) as exc_info:
        await dependencies.require_data_service_ready()
    assert exc_info.value.status_code == 503
    assert "running" in exc_info.value.detail

    relational.get_status = AsyncMock(side_effect=RuntimeError("offline"))
    with pytest.raises(HTTPException) as exc_info:
        await dependencies.require_data_service_ready()
    assert exc_info.value.status_code == 503
    assert "unreachable" in exc_info.value.detail


@pytest.mark.asyncio
async def test_require_data_service_ready_es_unreachable(monkeypatch) -> None:
    from library_ai_data_client.data_service_client import DataServiceUnavailable

    feature_flags = MagicMock()
    feature_flags.is_enabled.return_value = False
    data_client = AsyncMock()
    data_client.get_setup_status = AsyncMock(side_effect=DataServiceUnavailable("down"))
    container = SimpleNamespace(
        data_client=data_client,
    )
    monkeypatch.setattr(dependencies, "get_container", lambda: container)

    with pytest.raises(HTTPException) as exc_info:
        await dependencies.require_data_service_ready()

    assert exc_info.value.status_code == 503
    assert "unreachable" in exc_info.value.detail


@pytest.mark.asyncio
async def test_require_data_service_ready_elasticsearch_status_paths(
    monkeypatch,
) -> None:
    feature_flags = MagicMock()
    feature_flags.is_enabled.return_value = False
    data_client = AsyncMock()
    container = SimpleNamespace(
        data_client=data_client,
    )
    monkeypatch.setattr(dependencies, "get_container", lambda: container)

    data_client.get_setup_status = AsyncMock(
        return_value={"elastic_connected": True, "bootstrap_status": "complete"}
    )
    assert await dependencies.require_data_service_ready() is None

    data_client.get_setup_status = AsyncMock(
        return_value={"elastic_connected": False, "bootstrap_status": "complete"}
    )
    with pytest.raises(HTTPException) as exc_info:
        await dependencies.require_data_service_ready()
    assert exc_info.value.status_code == 503
    assert "not connected" in exc_info.value.detail

    data_client.get_setup_status = AsyncMock(
        return_value={"elastic_connected": True, "bootstrap_status": "running"}
    )
    with pytest.raises(HTTPException) as exc_info:
        await dependencies.require_data_service_ready()
    assert exc_info.value.status_code == 503
    assert "running" in exc_info.value.detail


@pytest.mark.asyncio
async def test_dependency_accessors(monkeypatch) -> None:
    data_client = AsyncMock()
    execution_manager = MagicMock()
    redis_manager = MagicMock()
    container = SimpleNamespace(
        data_client=data_client,
        execution_manager=execution_manager,
        redis_manager=redis_manager,
    )
    monkeypatch.setattr(dependencies, "get_container", lambda: container)

    assert dependencies.get_redis_client() is redis_manager
    assert dependencies.get_execution_manager() is execution_manager
    async for yielded in dependencies.get_data_client():
        assert yielded is data_client

    container.redis_manager = None
    with pytest.raises(HTTPException) as exc_info:
        dependencies.get_redis_client()
    assert exc_info.value.status_code == 503


@pytest.mark.asyncio
async def test_organization_manager_relational_edges(monkeypatch) -> None:
    from unittest.mock import AsyncMock

    monkeypatch.setattr(
        "app.managers.organization_manager.use_relational_db",
        AsyncMock(return_value=True),
    )

    assert (
        await OrganizationManager(
            AsyncMock(),
            relational_client=None,
        ).list_candidate_connections()
        == []
    )

    relational = AsyncMock()
    relational.query_table = AsyncMock(
        side_effect=[
            {
                "items": [
                    {
                        "id": "bridge-1",
                        "data": {
                            "organization_id": "org-1",
                            "connection_id": "conn-1",
                            "organization": {"notes": True},
                            "connection": {
                                "frequency": "hourly",
                                "last_processed_at": "2026-01-01T00:00:00Z",
                            },
                        },
                    },
                    {"id": "bridge-missing", "data": {"organization_id": "org-2"}},
                ],
                "total_pages": 2,
            },
            {"items": [], "total_pages": 2},
        ]
    )
    manager = OrganizationManager(
        AsyncMock(),
        relational_client=relational,
    )

    assert await manager.list_candidate_connections() == [
        {
            "org_id": "org-1",
            "connection_id": "conn-1",
            "is_notes": True,
            "frequency": "hourly",
            "last_processed_at": "2026-01-01T00:00:00Z",
        }
    ]

    relational.get_row = AsyncMock(
        return_value={"id": "conn-1", "data": {"type": "sql"}}
    )
    assert await manager.get_connection_details("conn-1") == {"type": "sql"}

    relational.get_row = AsyncMock(side_effect=RuntimeError("missing"))
    assert await manager.get_connection_details("conn-missing") == {}


@pytest.mark.asyncio
async def test_organization_manager_relational_lookup_reasons(monkeypatch) -> None:
    from unittest.mock import AsyncMock

    monkeypatch.setattr(
        "app.managers.organization_manager.use_relational_db",
        AsyncMock(return_value=True),
    )
    relational = AsyncMock()
    relational.query_table = AsyncMock(
        side_effect=[
            {"items": []},
            {"items": [{"id": "bridge", "data": {"organization_id": "org-1"}}]},
            {
                "items": [
                    {
                        "id": "bridge",
                        "data": {
                            "organization_id": "org-2",
                            "connection_id": "conn-2",
                            "organization": {},
                            "connection": {},
                        },
                    }
                ]
            },
            RuntimeError("boom"),
        ]
    )
    manager = OrganizationManager(
        AsyncMock(),
        relational_client=relational,
    )

    assert await manager.lookup_connection_by_org_id("missing") == {
        "connection": None,
        "reason": "not_found",
    }
    assert await manager.lookup_connection_by_org_id("missing-connection") == {
        "connection": None,
        "reason": "missing_connection",
    }
    assert (await manager.lookup_connection_by_org_id("org-2"))["reason"] == "found"
    assert await manager.lookup_connection_by_org_id("error") == {
        "connection": None,
        "reason": "lookup_failed",
    }


@pytest.mark.asyncio
async def test_execution_repositories_cover_relational_and_es_queries() -> None:
    data_client = AsyncMock()
    data_client.search_docs = AsyncMock(
        side_effect=[
            {"hits": {"hits": []}},
            {"hits": {"hits": [{"_id": "exec-1", "_source": {"status": "success"}}]}},
            {"hits": {"hits": [{"_id": "step-1", "_source": {"status": "success"}}]}},
            {"hits": {"hits": [{"_id": "step-2", "_source": {"status": "success"}}]}},
        ]
    )
    data_client.get_doc_properties = AsyncMock(
        return_value={"properties": {"status": "success"}}
    )
    es_repo = ElasticsearchExecutionRepository(data_client)

    assert (
        await es_repo.get_latest_execution_for_org_and_pipeline("org", "pipe") is None
    )
    assert data_client.search_docs.await_args.args[1]["query"]["bool"]["filter"] == [
        {"term": {"organization_id.keyword": "org"}},
        {"term": {"pipeline_name.keyword": "pipe"}},
    ]
    assert await es_repo.get_latest_execution_for_org_and_pipeline("org", "pipe") == {
        "status": "success",
        "id": "exec-1",
    }
    assert await es_repo.list_execution_steps("exec-1", size=11) == [
        {"status": "success", "id": "step-1"}
    ]
    assert await es_repo.list_execution_steps_by_claim("claim-1", size=12) == [
        {"status": "success", "id": "step-2"}
    ]
    assert await es_repo.get_execution_step("step-1") == {
        "status": "success",
        "id": "step-1",
    }

    relational = AsyncMock()
    relational.query_table = AsyncMock(
        side_effect=[
            {"items": []},
            {
                "items": [
                    {
                        "id": "exec-1",
                        "data": {
                            "organization_id": "org",
                            "pipeline_name": "pipe",
                            "status": "success",
                        },
                    }
                ]
            },
            {
                "items": [
                    {
                        "id": "step-exec",
                        "data": {"payload": {"step_name": "exec"}},
                    }
                ]
            },
            {"items": [{"id": "step-1", "data": {"payload": {"claim_id": "claim"}}}]},
        ]
    )
    relational.get_row = AsyncMock(
        return_value={"id": "step-1", "data": {"step_name": "done"}}
    )
    repo = RelationalExecutionRepository(relational)

    assert await repo.get_latest_execution_for_org("org") is None
    assert (await repo.get_latest_execution_for_org_and_pipeline("org", "pipe")) == {
        "organization_id": "org",
        "pipeline_name": "pipe",
        "status": "success",
        "id": "exec-1",
    }
    assert await repo.list_execution_steps(
        "exec-1",
        page=3,
        page_size=14,
        sort_by="step_name",
        sort_direction="desc",
    ) == [{"step_name": "exec", "id": "step-exec"}]
    assert await repo.list_execution_steps_by_claim(
        "claim",
        page=2,
        page_size=13,
        sort_by="status",
        sort_direction="asc",
    ) == [{"claim_id": "claim", "id": "step-1"}]
    assert await repo.get_execution_step("step-1") == {
        "step_name": "done",
        "id": "step-1",
    }

    relational.get_row = AsyncMock(
        side_effect=HTTPStatusError(
            "missing",
            request=Request("GET", "http://rel/execution/exec"),
            response=Response(404),
        )
    )
    with pytest.raises(HTTPStatusError):
        await repo.get_execution("missing")


@pytest.mark.asyncio
async def test_execution_manager_relational_and_parse_failures(monkeypatch) -> None:
    from unittest.mock import AsyncMock

    monkeypatch.setattr(
        "app.managers.execution_manager.use_relational_db", AsyncMock(return_value=True)
    )
    manager = ExecutionManager(
        data_client=AsyncMock(),
        relational_client=None,
    )

    with pytest.raises(HTTPException) as exc_info:
        await manager.list_executions()
    assert exc_info.value.status_code == 503

    relational = AsyncMock()
    relational.query_table = AsyncMock(
        return_value={
            "items": [
                {"id": "bad", "data": {"payload": {"status": {"not": "valid"}}}},
                {
                    "id": "good",
                    "data": {
                        "payload": {
                            "organization_id": "org",
                            "pipeline_name": "pipe",
                            "last_step_id": "step-1",
                            "nodes_passed": 1,
                            "last_step_name": "done",
                            "status": "success",
                            "start_time": "2026-01-01T00:00:00Z",
                        }
                    },
                },
            ]
        }
    )
    manager = ExecutionManager(
        data_client=AsyncMock(),
        relational_client=relational,
    )

    rows = await manager.list_executions()
    assert [row.id for row in rows] == ["good"]


@pytest.mark.asyncio
async def test_execution_manager_step_parse_and_repository_errors() -> None:
    data_client = AsyncMock()
    data_client.search_docs = AsyncMock(side_effect=RuntimeError("search failed"))
    manager = ExecutionManager(data_client=data_client)

    with pytest.raises(HTTPException) as exc_info:
        await manager.list_execution_steps("exec")
    assert exc_info.value.status_code == 502

    data_client.search_docs = AsyncMock(
        return_value={
            "hits": {
                "hits": [
                    {"_id": "bad", "_source": {"status": {"bad": "value"}}},
                    {
                        "_id": "good",
                        "_source": {
                            "execution_id": "exec",
                            "organization_id": "org",
                            "pipeline_name": "pipe",
                            "step_uuid": "step-uuid",
                            "step_name": "done",
                            "status": "success",
                            "timestamp": "2026-01-01T00:00:00Z",
                        },
                    },
                ]
            }
        }
    )

    rows = await manager.list_execution_steps("exec")
    assert [row.id for row in rows] == ["good"]


@pytest.mark.asyncio
async def test_execution_manager_get_execution_error_translation() -> None:
    data_client = AsyncMock()
    data_client.get_doc_properties = AsyncMock(
        side_effect=HTTPStatusError(
            "bad gateway",
            request=Request("GET", "http://data/executions/exec"),
            response=Response(500),
        )
    )
    manager = ExecutionManager(data_client=data_client)

    with pytest.raises(HTTPException) as exc_info:
        await manager.get_execution("exec")

    assert exc_info.value.status_code == 502


@pytest.mark.asyncio
async def test_prerequisite_relational_readiness_and_metadata_edges(
    monkeypatch,
) -> None:
    from unittest.mock import AsyncMock

    monkeypatch.setattr(
        "app.executor.denied_claims.prerequisite_service.use_relational_db",
        AsyncMock(return_value=True),
    )

    service = DeniedClaimsPrerequisiteService(
        data_service=AsyncMock(),
        relational_client=None,
        api_client=AsyncMock(),
        redis_client=None,
    )
    assert await service.is_data_service_ready() is False
    assert service._serialize_relational_item(None) is None  # noqa: SLF001

    relational = AsyncMock()
    relational.get_status = AsyncMock(side_effect=RuntimeError("offline"))
    service = DeniedClaimsPrerequisiteService(
        data_service=AsyncMock(),
        relational_client=relational,
        api_client=AsyncMock(),
        redis_client=None,
    )
    assert await service.is_data_service_ready() is False

    relational.get_status = AsyncMock(return_value={"status": "bootstrapping"})
    assert await service.is_data_service_ready() is False

    relational.get_status = AsyncMock(return_value={"status": "ready"})
    assert await service.is_data_service_ready() is True

    relational.query_table = AsyncMock(
        side_effect=[
            {"items": []},
            {"total": 0, "items": []},
        ]
    )
    status = await service.get_build_corpus_status()
    assert status == {
        "ready": False,
        "document_count": 0,
        "latest_metadata": None,
    }


@pytest.mark.asyncio
async def test_workflow_terminal_recording_uses_relational_client(monkeypatch) -> None:
    from unittest.mock import AsyncMock

    monkeypatch.setattr(
        "app.managers.workflow_manager.use_relational_db", AsyncMock(return_value=True)
    )
    WorkflowManager._instance = None
    WorkflowManager._initialized = False
    manager = WorkflowManager()
    manager.configure(
        data_service=AsyncMock(),
        relational_client=AsyncMock(),
    )

    recorder = AsyncMock()
    with patch(
        "app.managers.workflow_manager.ExecutionRecorder",
        return_value=recorder,
    ) as cls:
        await manager._record_terminal_execution(  # noqa: SLF001
            org_id="org-1",
            step_name="done",
            step_uuid="step-1",
            status=ExecutionStatus.SUCCESS,
            step_status=ExecutionStepStatus.SUCCESS,
            component_name="component",
            component_description="description",
            error_message="failed",
        )

    assert cls.call_args.kwargs["relational_client"] is manager.relational_client
    recorder.start_execution.assert_awaited_once()
    recorder.record_step.assert_awaited_once()
    recorder.end_execution.assert_awaited_once()
