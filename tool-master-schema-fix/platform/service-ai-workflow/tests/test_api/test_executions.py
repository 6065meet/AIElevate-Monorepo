"""Tests for workflow-owned execution control endpoints."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import status
from fastapi.testclient import TestClient

from app.api.v1.endpoints.executions import (
    get_redis_client as execution_redis_dependency,
)
from app.core.dependencies import get_data_client
from app.main import app


@pytest.fixture
def client() -> TestClient:
    """Create test client for FastAPI app."""
    return TestClient(app)


@pytest.fixture
def mock_redis_dependency():
    """Override the execution endpoint Redis dependency."""
    mock_redis = MagicMock()
    app.dependency_overrides[execution_redis_dependency] = lambda: mock_redis
    try:
        yield mock_redis
    finally:
        app.dependency_overrides.pop(execution_redis_dependency, None)


@pytest.fixture
def mock_data_dependency():
    """Override the data client dependency for interrupt/resume endpoints."""
    from unittest.mock import AsyncMock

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
    app.dependency_overrides[get_data_client] = lambda: mock_data
    try:
        yield mock_data
    finally:
        app.dependency_overrides.pop(get_data_client, None)


# GET /executions* routes moved to service-ai-executor.


# ---------------------------------------------------------------------------
# POST /executions/resume
# ---------------------------------------------------------------------------


class TestResumeEndpoint:
    """Test suite for resume execution endpoint."""

    @patch("app.managers.execution_manager.ExecutionManager.resume_execution")
    def test_resume_execution_success(
        self,
        mock_resume: MagicMock,
        client: TestClient,
        mock_redis_dependency: MagicMock,
    ) -> None:
        """Test successful resume request."""
        from app.models.executions import ResumeResponse

        mock_resume.return_value = ResumeResponse(
            success=True,
            message="Execution resumed successfully",
            execution_id="exec-123",
            new_execution_id="exec-456",
            resumed_from_component="component1",
        )

        dc = AsyncMock()
        app.dependency_overrides[get_data_client] = lambda: dc
        try:
            response = client.post(
                "/api/v1/executions/resume",
                json={
                    "execution_id": "exec-123",
                    "requester": "test-user",
                    "org_id": "org-1",
                    "executor_handoff_token": "token-123",
                },
            )
        finally:
            app.dependency_overrides.pop(get_data_client, None)

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["success"] is True
        assert data["execution_id"] == "exec-123"
        assert data["new_execution_id"] == "exec-456"
        assert data["resumed_from_component"] == "component1"
        mock_resume.assert_called_once()

    @patch("app.managers.execution_manager.ExecutionManager.resume_execution")
    def test_resume_execution_not_found(
        self,
        mock_resume: MagicMock,
        client: TestClient,
        mock_redis_dependency: MagicMock,
    ) -> None:
        """Test resume request for non-existent execution."""
        from app.models.executions import ResumeResponse

        mock_resume.return_value = ResumeResponse(
            success=False,
            message="Snapshot not found",
            execution_id="exec-999",
        )

        dc = AsyncMock()
        app.dependency_overrides[get_data_client] = lambda: dc
        try:
            response = client.post(
                "/api/v1/executions/resume",
                json={
                    "execution_id": "exec-999",
                    "requester": "test-user",
                    "org_id": "org-1",
                    "executor_handoff_token": "token-123",
                },
            )
        finally:
            app.dependency_overrides.pop(get_data_client, None)

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["success"] is False
        assert "not found" in data["message"].lower()

    def test_resume_execution_validation(
        self,
        client: TestClient,
        mock_redis_dependency: MagicMock,
    ) -> None:
        """Test resume request validation for missing required field."""
        dc = AsyncMock()
        app.dependency_overrides[get_data_client] = lambda: dc
        try:
            response = client.post(
                "/api/v1/executions/resume",
                json={},
            )
        finally:
            app.dependency_overrides.pop(get_data_client, None)

        assert response.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY

    @pytest.mark.skip(reason="Feature flag check happens before data client check")
    def test_resume_execution_data_client_unavailable(
        self,
        client: TestClient,
        mock_redis_dependency: MagicMock,
    ) -> None:
        """Test resume request when data client is unavailable."""
        from fastapi import HTTPException

        def _raise_503():
            raise HTTPException(
                status_code=503,
                detail="DataServiceClient not available",
            )

        app.dependency_overrides[get_data_client] = _raise_503
        try:
            response = client.post(
                "/api/v1/executions/resume",
                json={
                    "execution_id": "exec-123",
                    "requester": "test-user",
                },
            )
        finally:
            app.dependency_overrides.pop(get_data_client, None)

        assert response.status_code == status.HTTP_503_SERVICE_UNAVAILABLE


class TestRestartEndpoint:
    """Test suite for restart execution endpoint."""

    @patch("app.managers.execution_manager.ExecutionManager.restart_execution")
    def test_restart_execution_success(
        self,
        mock_restart: MagicMock,
        client: TestClient,
        mock_redis_dependency: MagicMock,
        mock_data_dependency: MagicMock,
    ) -> None:
        """Test successful restart request."""
        from app.models.executions import RestartResponse

        mock_restart.return_value = RestartResponse(
            success=True,
            message="Execution restarted successfully",
            execution_id="exec-123",
            new_execution_id="exec-456",
        )

        response = client.post(
            "/api/v1/executions/exec-123/restart",
            json={
                "execution_id": "exec-123",
                "org_id": "org-1",
                "executor_handoff_token": "token-123",
            },
        )

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["success"] is True
        assert data["execution_id"] == "exec-123"
        assert data["new_execution_id"] == "exec-456"
        mock_restart.assert_called_once()

    @patch("app.managers.execution_manager.ExecutionManager.restart_execution")
    def test_restart_execution_not_found(
        self,
        mock_restart: MagicMock,
        client: TestClient,
        mock_redis_dependency: MagicMock,
        mock_data_dependency: MagicMock,
    ) -> None:
        """Test restart request for non-existent execution."""
        from fastapi import HTTPException

        mock_restart.side_effect = HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Execution not found",
        )

        response = client.post(
            "/api/v1/executions/exec-999/restart",
            json={
                "execution_id": "exec-999",
                "org_id": "org-1",
                "executor_handoff_token": "token-123",
            },
        )

        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert "not found" in response.json()["detail"].lower()

    def test_resume_execution_missing_handoff_token(
        self,
        client: TestClient,
        mock_redis_dependency: MagicMock,
    ) -> None:
        """Test resume request rejected when executor handoff token is missing."""
        dc = AsyncMock()
        app.dependency_overrides[get_data_client] = lambda: dc
        try:
            response = client.post(
                "/api/v1/executions/resume",
                json={
                    "execution_id": "exec-123",
                    "requester": "test-user",
                    "org_id": "org-1",
                },
            )
        finally:
            app.dependency_overrides.pop(get_data_client, None)

        assert response.status_code == status.HTTP_409_CONFLICT
        assert "handoff" in response.json()["detail"].lower()

    def test_resume_execution_missing_org_id(
        self,
        client: TestClient,
        mock_redis_dependency: MagicMock,
    ) -> None:
        """Test resume request rejected when org_id is missing."""
        dc = AsyncMock()
        app.dependency_overrides[get_data_client] = lambda: dc
        try:
            response = client.post(
                "/api/v1/executions/resume",
                json={
                    "execution_id": "exec-123",
                    "requester": "test-user",
                    "executor_handoff_token": "token-123",
                },
            )
        finally:
            app.dependency_overrides.pop(get_data_client, None)

        assert response.status_code == status.HTTP_409_CONFLICT
        assert "handoff" in response.json()["detail"].lower()

    def test_restart_execution_missing_handoff_token(
        self,
        client: TestClient,
        mock_redis_dependency: MagicMock,
        mock_data_dependency: MagicMock,
    ) -> None:
        """Test restart request rejected when executor handoff token is missing."""
        response = client.post(
            "/api/v1/executions/exec-123/restart",
            json={
                "execution_id": "exec-123",
                "org_id": "org-1",
            },
        )

        assert response.status_code == status.HTTP_409_CONFLICT
        assert "handoff" in response.json()["detail"].lower()

    def test_restart_execution_missing_org_id(
        self,
        client: TestClient,
        mock_redis_dependency: MagicMock,
        mock_data_dependency: MagicMock,
    ) -> None:
        """Test restart request rejected when org_id is missing."""
        response = client.post(
            "/api/v1/executions/exec-123/restart",
            json={
                "execution_id": "exec-123",
                "executor_handoff_token": "token-123",
            },
        )

        assert response.status_code == status.HTTP_409_CONFLICT
        assert "handoff" in response.json()["detail"].lower()
