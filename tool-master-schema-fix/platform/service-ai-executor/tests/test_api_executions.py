from __future__ import annotations

from contextlib import contextmanager
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import status
from fastapi.testclient import TestClient

from app import main_api
from app.core.dependencies import (
    get_execution_manager,
    require_data_service_ready,
)
from app.managers.execution_manager import ExecutionManager

EXECUTION_SOURCE = {
    "organization_id": "org-1",
    "pipeline_name": "test_pipeline",
    "last_step_id": "step-uuid-1",
    "nodes_passed": 2,
    "last_step_name": "done",
    "status": "success",
    "start_time": "2024-01-01T00:00:00+00:00",
}

STEP_SOURCE = {
    "execution_id": "exec-1",
    "organization_id": "org-1",
    "pipeline_name": "test_pipeline",
    "step_uuid": "step-uuid-1",
    "step_name": "ClaimFormatterNode",
    "status": "success",
    "timestamp": "2024-01-01T00:00:01+00:00",
}


@contextmanager
def build_client(monkeypatch):
    async def _ready() -> None:
        return None

    monkeypatch.setattr(main_api, "init_app_runtime", AsyncMock())
    monkeypatch.setattr(main_api, "close_app_runtime", AsyncMock())
    main_api.app.dependency_overrides[require_data_service_ready] = _ready
    with TestClient(main_api.app, raise_server_exceptions=True) as client:
        try:
            yield client
        finally:
            main_api.app.dependency_overrides.pop(require_data_service_ready, None)


def test_list_executions(monkeypatch) -> None:
    mock_data = MagicMock()
    mock_data.search_docs = AsyncMock(
        return_value={
            "hits": {
                "hits": [
                    {
                        "_id": "exec-1",
                        "_source": EXECUTION_SOURCE,
                    }
                ]
            }
        }
    )
    manager = ExecutionManager(data_client=mock_data)
    main_api.app.dependency_overrides[get_execution_manager] = lambda: manager
    try:
        with build_client(monkeypatch) as client:
            response = client.get("/api/v1/executions?size=25")
    finally:
        main_api.app.dependency_overrides.pop(get_execution_manager, None)

    assert response.status_code == 200
    assert response.json()[0]["id"] == "exec-1"
    mock_data.search_docs.assert_awaited_once_with(
        "executions",
        {
            "query": {"match_all": {}},
            "sort": [{"start_time": {"order": "desc"}}],
            "size": 25,
        },
    )


def test_get_latest_execution_for_org(monkeypatch) -> None:
    mock_data = MagicMock()
    mock_data.search_docs = AsyncMock(
        return_value={
            "hits": {
                "hits": [
                    {
                        "_id": "exec-latest",
                        "_source": {
                            **EXECUTION_SOURCE,
                            "organization_id": "org-1",
                            "start_time": "2024-01-02T00:00:00+00:00",
                        },
                    }
                ]
            }
        }
    )
    manager = ExecutionManager(data_client=mock_data)
    main_api.app.dependency_overrides[get_execution_manager] = lambda: manager
    try:
        with build_client(monkeypatch) as client:
            response = client.get("/api/v1/executions/orgs/org-1/latest")
    finally:
        main_api.app.dependency_overrides.pop(get_execution_manager, None)

    assert response.status_code == 200
    assert response.json()["id"] == "exec-latest"
    mock_data.search_docs.assert_awaited_once_with(
        "executions",
        {
            "query": {"term": {"organization_id.keyword": "org-1"}},
            "sort": [{"start_time": {"order": "desc"}}],
            "size": 1,
        },
    )


def test_get_latest_execution_for_org_404(monkeypatch) -> None:
    mock_data = MagicMock()
    mock_data.search_docs = AsyncMock(return_value={"hits": {"hits": []}})
    manager = ExecutionManager(data_client=mock_data)
    main_api.app.dependency_overrides[get_execution_manager] = lambda: manager
    try:
        with build_client(monkeypatch) as client:
            response = client.get("/api/v1/executions/orgs/org-missing/latest")
    finally:
        main_api.app.dependency_overrides.pop(get_execution_manager, None)

    assert response.status_code == 404
    assert "org-missing" in response.json()["detail"]


def test_get_execution_404(monkeypatch) -> None:
    from httpx import HTTPStatusError, Request, Response

    mock_data = MagicMock()
    mock_data.get_doc_properties = AsyncMock(
        side_effect=HTTPStatusError(
            "not found",
            request=Request("GET", "http://data/executions/exec-404"),
            response=Response(404),
        )
    )
    manager = ExecutionManager(data_client=mock_data)
    main_api.app.dependency_overrides[get_execution_manager] = lambda: manager
    try:
        with build_client(monkeypatch) as client:
            response = client.get("/api/v1/executions/exec-404")
    finally:
        main_api.app.dependency_overrides.pop(get_execution_manager, None)

    assert response.status_code == 404
    assert "not found" in response.json()["detail"].lower()


def test_get_execution_empty_response_404(monkeypatch) -> None:
    """Test that an empty response from Elasticsearch raises a 404."""
    mock_data = MagicMock()
    # Simulates Elasticsearch returning None when a document is missing
    mock_data.get_doc_properties = AsyncMock(return_value=None)
    manager = ExecutionManager(data_client=mock_data)
    main_api.app.dependency_overrides[get_execution_manager] = lambda: manager
    try:
        with build_client(monkeypatch) as client:
            response = client.get("/api/v1/executions/exec-missing")
    finally:
        main_api.app.dependency_overrides.pop(get_execution_manager, None)

    assert response.status_code == 404
    assert "not found" in response.json()["detail"].lower()


def test_list_execution_steps_by_claim(monkeypatch) -> None:
    mock_data = MagicMock()
    mock_data.search_docs = AsyncMock(
        return_value={
            "hits": {
                "hits": [
                    {
                        "_id": "step-1",
                        "_source": {**STEP_SOURCE, "claim_id": "claim-1"},
                    }
                ]
            }
        }
    )
    manager = ExecutionManager(data_client=mock_data)
    main_api.app.dependency_overrides[get_execution_manager] = lambda: manager
    try:
        with build_client(monkeypatch) as client:
            response = client.get("/api/v1/executions/steps/claim-1?size=12")
    finally:
        main_api.app.dependency_overrides.pop(get_execution_manager, None)

    assert response.status_code == 200
    assert response.json()[0]["claim_id"] == "claim-1"
    mock_data.search_docs.assert_awaited_once_with(
        "execution_steps",
        {
            "query": {"term": {"claim_id.keyword": "claim-1"}},
            "sort": [{"timestamp": {"order": "desc"}}],
            "size": 12,
        },
    )


def test_list_execution_steps_for_execution_uses_size(monkeypatch) -> None:
    mock_data = MagicMock()
    mock_data.search_docs = AsyncMock(
        return_value={
            "hits": {
                "hits": [
                    {
                        "_id": "step-1",
                        "_source": STEP_SOURCE,
                    }
                ]
            }
        }
    )
    manager = ExecutionManager(data_client=mock_data)
    main_api.app.dependency_overrides[get_execution_manager] = lambda: manager
    try:
        with build_client(monkeypatch) as client:
            response = client.get("/api/v1/executions/exec-1/steps?size=9")
    finally:
        main_api.app.dependency_overrides.pop(get_execution_manager, None)

    assert response.status_code == 200
    assert response.json()[0]["id"] == "step-1"
    mock_data.search_docs.assert_awaited_once_with(
        "execution_steps",
        {
            "query": {"term": {"execution_id.keyword": "exec-1"}},
            "size": 9,
        },
    )


def test_get_execution_step_enforces_parent_execution(monkeypatch) -> None:
    mock_data = MagicMock()
    mock_data.get_doc_properties = AsyncMock(
        return_value={
            "properties": {**STEP_SOURCE, "execution_id": "exec-other"},
        }
    )
    manager = ExecutionManager(data_client=mock_data)
    main_api.app.dependency_overrides[get_execution_manager] = lambda: manager
    try:
        with build_client(monkeypatch) as client:
            response = client.get("/api/v1/executions/exec-1/steps/step-1")
    finally:
        main_api.app.dependency_overrides.pop(get_execution_manager, None)

    assert response.status_code == 404
    assert "exec-1" in response.json()["detail"]


@pytest.fixture
def execution_data_override():
    mock_data = MagicMock()
    mock_data.get_doc_properties = AsyncMock(
        return_value={
            "properties": {
                "organization_id": "org-1",
                "pipeline_name": "test_pipeline",
                "last_step_id": "step-1",
                "last_step_name": "done",
                "nodes_passed": 1,
                "status": "running",
                "start_time": "2024-01-01T00:00:00+00:00",
            }
        }
    )
    mock_data.update_document = AsyncMock(return_value={"result": "updated"})
    manager = ExecutionManager(data_client=mock_data)
    main_api.app.dependency_overrides[get_execution_manager] = lambda: manager
    try:
        yield mock_data
    finally:
        main_api.app.dependency_overrides.pop(get_execution_manager, None)


def test_interrupt_execution_success(
    monkeypatch,
    execution_data_override,
) -> None:
    monkeypatch.setattr(
        "app.managers.execution_manager.feature_flag_enabled",
        AsyncMock(return_value=True),
    )
    redis_manager = MagicMock()
    redis_manager.client = MagicMock()
    redis_manager.client.set = AsyncMock(return_value=True)

    manager = ExecutionManager(
        data_client=execution_data_override,
        redis_client=redis_manager,
    )
    main_api.app.dependency_overrides[get_execution_manager] = lambda: manager
    try:
        with build_client(monkeypatch) as client:
            response = client.post(
                "/api/v1/executions/interrupt",
                json={
                    "execution_id": "exec-123",
                    "requester": "test-user",
                    "reason": "testing",
                },
            )
    finally:
        main_api.app.dependency_overrides.pop(get_execution_manager, None)

    assert response.status_code == 200
    assert response.json()["success"] is True
    assert "Interrupt signal set" in response.json()["message"]
    redis_manager.client.set.assert_awaited_once_with(
        "interrupt:exec:exec-123",
        "test-user:testing",
        ex=300,
    )
    execution_data_override.update_document.assert_awaited_once()
    assert execution_data_override.update_document.await_args.args[0] == "executions"
    assert execution_data_override.update_document.await_args.args[1] == "exec-123"
    assert (
        execution_data_override.update_document.await_args.args[2]["status"]
        == "interrupt_requested"
    )


def test_interrupt_execution_force_is_cooperative(
    monkeypatch,
    execution_data_override,
) -> None:
    monkeypatch.setattr(
        "app.managers.execution_manager.feature_flag_enabled",
        AsyncMock(return_value=True),
    )
    redis_manager = MagicMock()
    redis_manager.client = MagicMock()
    redis_manager.client.set = AsyncMock(return_value=True)

    manager = ExecutionManager(
        data_client=execution_data_override,
        redis_client=redis_manager,
    )
    main_api.app.dependency_overrides[get_execution_manager] = lambda: manager
    try:
        with build_client(monkeypatch) as client:
            response = client.post(
                "/api/v1/executions/interrupt",
                json={
                    "execution_id": "exec-force",
                    "requester": "cleanup",
                    "reason": "org_delete",
                    "force": True,
                },
            )
    finally:
        main_api.app.dependency_overrides.pop(get_execution_manager, None)

    assert response.status_code == 200
    assert "Force interrupt requested" in response.json()["message"]


def test_interrupt_execution_feature_disabled(
    monkeypatch,
    execution_data_override,
) -> None:
    monkeypatch.setattr(
        "app.managers.execution_manager.feature_flag_enabled",
        AsyncMock(return_value=False),
    )
    redis_manager = MagicMock()
    redis_manager.client = MagicMock()
    redis_manager.client.set = AsyncMock(return_value=True)

    manager = ExecutionManager(
        data_client=execution_data_override,
        redis_client=redis_manager,
    )
    main_api.app.dependency_overrides[get_execution_manager] = lambda: manager
    try:
        with build_client(monkeypatch) as client:
            response = client.post(
                "/api/v1/executions/interrupt",
                json={"execution_id": "exec-111"},
            )
    finally:
        main_api.app.dependency_overrides.pop(get_execution_manager, None)

    assert response.status_code == 403
    assert "not enabled" in response.json()["detail"]


def test_interrupt_execution_non_running(
    monkeypatch,
) -> None:
    mock_data = MagicMock()
    mock_data.get_doc_properties = AsyncMock(
        return_value={
            "properties": {
                **EXECUTION_SOURCE,
                "organization_id": "org-1",
                "pipeline_name": "test_pipeline",
                "status": "success",
            }
        }
    )

    monkeypatch.setattr(
        "app.managers.execution_manager.feature_flag_enabled",
        AsyncMock(return_value=True),
    )
    redis_manager = MagicMock()

    manager = ExecutionManager(
        data_client=mock_data,
        redis_client=redis_manager,
    )
    main_api.app.dependency_overrides[get_execution_manager] = lambda: manager
    try:
        with build_client(monkeypatch) as client:
            response = client.post(
                "/api/v1/executions/interrupt",
                json={"execution_id": "exec-999"},
            )
    finally:
        main_api.app.dependency_overrides.pop(get_execution_manager, None)

    assert response.status_code == 400
    assert "not 'running'" in response.json()["detail"]



def test_interrupt_execution_redis_unavailable(
    monkeypatch,
    execution_data_override,
) -> None:
    from library_ai_redis_client import RedisUnavailableError

    monkeypatch.setattr(
        "app.managers.execution_manager.feature_flag_enabled",
        AsyncMock(return_value=True),
    )
    redis_manager = MagicMock()
    redis_manager.client = MagicMock()
    redis_manager.client.set = AsyncMock(
        side_effect=RedisUnavailableError("Connection failed")
    )

    manager = ExecutionManager(
        data_client=execution_data_override,
        redis_client=redis_manager,
    )
    main_api.app.dependency_overrides[get_execution_manager] = lambda: manager
    try:
        with build_client(monkeypatch) as client:
            response = client.post(
                "/api/v1/executions/interrupt",
                json={"execution_id": "exec-789"},
            )
    finally:
        main_api.app.dependency_overrides.pop(get_execution_manager, None)

    assert response.status_code == 503
    assert "Redis unavailable" in response.json()["detail"]


def test_relational_flag_lists_executions(monkeypatch) -> None:
    relational = MagicMock()
    relational.query_table = AsyncMock(
        return_value={
            "items": [
                {
                    "id": "exec-rel",
                    "data": {
                        "payload": {
                            **EXECUTION_SOURCE,
                            "id": "stale",
                        },
                    },
                }
            ]
        }
    )
    monkeypatch.setattr(
        "app.managers.execution_manager.use_relational_db",
        AsyncMock(return_value=True),
    )
    manager = ExecutionManager(
        data_client=MagicMock(),
        relational_client=relational,
    )
    main_api.app.dependency_overrides[get_execution_manager] = lambda: manager
    try:
        with build_client(monkeypatch) as client:
            response = client.get(
                "/api/v1/executions"
                "?page=3&page_size=17&sort_by=status&sort_direction=asc"
            )
    finally:
        main_api.app.dependency_overrides.pop(get_execution_manager, None)

    assert response.status_code == 200
    assert response.json()[0]["id"] == "exec-rel"
    relational.query_table.assert_awaited_once_with(
        "execution",
        order_by=[{"field": "status", "direction": "asc"}],
        page=3,
        page_size=17,
    )


def test_relational_flag_gets_execution_step(monkeypatch) -> None:
    relational = MagicMock()
    relational.get_row = AsyncMock(
        return_value={
            "id": "step-rel",
            "data": {
                "payload": {
                    **STEP_SOURCE,
                    "execution_id": "exec-1",
                }
            },
        }
    )
    monkeypatch.setattr(
        "app.managers.execution_manager.use_relational_db",
        AsyncMock(return_value=True),
    )
    manager = ExecutionManager(
        data_client=MagicMock(),
        relational_client=relational,
    )
    main_api.app.dependency_overrides[get_execution_manager] = lambda: manager
    try:
        with build_client(monkeypatch) as client:
            response = client.get("/api/v1/executions/exec-1/steps/step-rel")
    finally:
        main_api.app.dependency_overrides.pop(get_execution_manager, None)

    assert response.status_code == 200
    assert response.json()["id"] == "step-rel"
    relational.get_row.assert_awaited_once_with("execution_step", "step-rel")


def test_relational_flag_interrupt_updates_relational_execution(monkeypatch) -> None:
    relational = MagicMock()
    relational.get_row = AsyncMock(
        return_value={
            "id": "exec-rel",
            "data": {
                "payload": {
                    **EXECUTION_SOURCE,
                    "status": "running",
                    "id": "exec-rel",
                }
            },
        }
    )
    relational.update_row = AsyncMock()
    monkeypatch.setattr(
        "app.managers.execution_manager.use_relational_db",
        AsyncMock(return_value=True),
    )
    monkeypatch.setattr(
        "app.managers.execution_manager.feature_flag_enabled",
        AsyncMock(return_value=True),
    )
    redis_manager = MagicMock()
    redis_manager.client = MagicMock()
    redis_manager.client.set = AsyncMock(return_value=True)
    manager = ExecutionManager(
        data_client=MagicMock(),
        relational_client=relational,
        redis_client=redis_manager,
    )
    main_api.app.dependency_overrides[get_execution_manager] = lambda: manager
    try:
        with build_client(monkeypatch) as client:
            response = client.post(
                "/api/v1/executions/interrupt",
                json={"execution_id": "exec-rel"},
            )
    finally:
        main_api.app.dependency_overrides.pop(get_execution_manager, None)

    assert response.status_code == 200
    relational.update_row.assert_awaited_once()
    assert relational.update_row.await_args.args[0] == "execution"
    assert relational.update_row.await_args.args[2]["status"] == "interrupt_requested"


# ---------------------------------------------------------------------------
# POST /executions/resume and POST /executions/{execution_id}/restart
# ---------------------------------------------------------------------------


class TestResumeEndpointExecutor:
    """Test suite for executor resume execution endpoint."""

    @patch("app.managers.execution_manager.ExecutionManager.resume_execution")
    def test_resume_execution_success(
        self,
        mock_resume: MagicMock,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        """Test successful resume request via executor endpoint."""
        from app.models.executions import ResumeResponse

        mock_resume.return_value = ResumeResponse(
            success=True,
            message="Execution resumed successfully",
            execution_id="exec-123",
            new_execution_id="exec-456",
        )

        manager = ExecutionManager(data_client=MagicMock(), redis_client=MagicMock())
        main_api.app.dependency_overrides[get_execution_manager] = lambda: manager
        try:
            with build_client(monkeypatch) as client:
                response = client.post(
                    "/api/v1/executions/resume",
                    json={
                        "execution_id": "exec-123",
                        "force": True,
                        "requester": "test-user",
                    },
                )
        finally:
            main_api.app.dependency_overrides.pop(get_execution_manager, None)

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["success"] is True
        assert data["execution_id"] == "exec-123"
        assert data["new_execution_id"] == "exec-456"
        mock_resume.assert_called_once()

    def test_resume_execution_validation(
        self,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        """Test resume request validation for missing required field."""
        manager = ExecutionManager(data_client=MagicMock(), redis_client=MagicMock())
        main_api.app.dependency_overrides[get_execution_manager] = lambda: manager
        try:
            with build_client(monkeypatch) as client:
                response = client.post(
                    "/api/v1/executions/resume",
                    json={},
                )
        finally:
            main_api.app.dependency_overrides.pop(get_execution_manager, None)

        assert response.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY


class TestRestartEndpointExecutor:
    """Test suite for executor restart execution endpoint."""

    @patch("app.managers.execution_manager.ExecutionManager.restart_execution")
    def test_restart_execution_success(
        self,
        mock_restart: MagicMock,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        """Test successful restart request via executor endpoint."""
        from app.models.executions import RestartResponse

        mock_restart.return_value = RestartResponse(
            success=True,
            message="Execution restarted successfully",
            execution_id="exec-123",
            new_execution_id="exec-789",
        )

        manager = ExecutionManager(data_client=MagicMock(), redis_client=MagicMock())
        main_api.app.dependency_overrides[get_execution_manager] = lambda: manager
        try:
            with build_client(monkeypatch) as client:
                response = client.post(
                    "/api/v1/executions/exec-123/restart",
                    json={
                        "execution_id": "exec-123",
                    },
                )
        finally:
            main_api.app.dependency_overrides.pop(get_execution_manager, None)

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["success"] is True
        assert data["execution_id"] == "exec-123"
        assert data["new_execution_id"] == "exec-789"
        mock_restart.assert_called_once()

    def test_restart_execution_validation(
        self,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        """Test restart request validation for missing required field."""
        manager = ExecutionManager(data_client=MagicMock(), redis_client=MagicMock())
        main_api.app.dependency_overrides[get_execution_manager] = lambda: manager
        try:
            with build_client(monkeypatch) as client:
                response = client.post(
                    "/api/v1/executions/exec-123/restart",
                    json={},
                )
        finally:
            main_api.app.dependency_overrides.pop(get_execution_manager, None)

        assert response.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY
