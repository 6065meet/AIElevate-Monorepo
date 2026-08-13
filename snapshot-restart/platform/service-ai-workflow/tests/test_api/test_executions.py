"""Tests for execution management endpoints."""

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


class TestInterruptEndpoint:
    """Test suite for interrupt execution endpoint."""

    @patch("app.managers.execution_manager.feature_flag_service")
    @patch("app.managers.execution_manager.InterruptController")
    def test_interrupt_execution_success(
        self,
        mock_controller_class: MagicMock,
        mock_feature_flag: MagicMock,
        client: TestClient,
        mock_redis_dependency: MagicMock,
    ) -> None:
        """Test successful interrupt request."""
        # Setup feature flag mock (enabled)
        mock_feature_flag.get_variation_detail.return_value = {
            "value": True,
            "reason": {"kind": "FALLTHROUGH"},
        }

        # Setup interrupt controller mock
        mock_controller = MagicMock()
        mock_controller.request_stop.return_value = True
        mock_controller_class.return_value = mock_controller

        # Make request
        response = client.post(
            "/api/v1/executions/interrupt",
            json={
                "execution_id": "exec-123",
                "requester": "test-user",
                "reason": "testing",
            },
        )

        # Assertions
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["success"] is True
        assert data["execution_id"] == "exec-123"
        assert "Interrupt signal set" in data["message"]

        # Verify controller was called correctly
        mock_controller.request_stop.assert_called_once_with(
            "exec-123",
            "test-user:testing",
        )

    @patch("app.managers.execution_manager.feature_flag_service")
    @patch("app.managers.execution_manager.InterruptController")
    def test_interrupt_execution_failure(
        self,
        mock_controller_class: MagicMock,
        mock_feature_flag: MagicMock,
        client: TestClient,
        mock_redis_dependency: MagicMock,
    ) -> None:
        """Test interrupt request when signal fails to set."""
        # Setup feature flag mock (enabled)
        mock_feature_flag.get_variation_detail.return_value = {
            "value": True,
            "reason": {"kind": "FALLTHROUGH"},
        }

        # Setup interrupt controller mock to fail
        mock_controller = MagicMock()
        mock_controller.request_stop.return_value = False
        mock_controller_class.return_value = mock_controller

        # Make request
        response = client.post(
            "/api/v1/executions/interrupt",
            json={
                "execution_id": "exec-456",
                "requester": "api",
                "reason": "manual",
            },
        )

        # Assertions
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["success"] is False
        assert data["execution_id"] == "exec-456"
        assert "Failed to set interrupt signal" in data["message"]

    @patch("app.managers.execution_manager.feature_flag_service")
    @patch("app.managers.execution_manager.InterruptController")
    def test_interrupt_execution_redis_unavailable(
        self,
        mock_controller_class: MagicMock,
        mock_feature_flag: MagicMock,
        client: TestClient,
        mock_redis_dependency: MagicMock,
    ) -> None:
        """Test interrupt request when Redis is unavailable."""
        from library_ai_redis_client import RedisUnavailableError

        # Setup feature flag mock (enabled)
        mock_feature_flag.get_variation_detail.return_value = {
            "value": True,
            "reason": {"kind": "FALLTHROUGH"},
        }

        # Setup controller to raise connection error
        mock_controller_class.side_effect = RedisUnavailableError("Connection failed")

        # Make request
        response = client.post(
            "/api/v1/executions/interrupt",
            json={
                "execution_id": "exec-789",
                "requester": "api",
                "reason": "manual",
            },
        )

        # Assertions
        assert response.status_code == status.HTTP_503_SERVICE_UNAVAILABLE
        assert "Redis unavailable" in response.json()["detail"]

    def test_interrupt_execution_validation(
        self, client: TestClient, mock_redis_dependency: MagicMock
    ) -> None:
        """Test request validation for interrupt endpoint."""
        # Missing execution_id
        response = client.post(
            "/api/v1/executions/interrupt",
            json={
                "requester": "api",
                "reason": "manual",
            },
        )
        assert response.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY

        # Empty execution_id
        response = client.post(
            "/api/v1/executions/interrupt",
            json={
                "execution_id": "",
                "requester": "api",
                "reason": "manual",
            },
        )
        assert response.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY

    @patch("app.managers.execution_manager.feature_flag_service")
    @patch("app.managers.execution_manager.InterruptController")
    def test_interrupt_execution_with_defaults(
        self,
        mock_controller_class: MagicMock,
        mock_feature_flag: MagicMock,
        client: TestClient,
        mock_redis_dependency: MagicMock,
    ) -> None:
        """Test interrupt with default requester and reason."""
        # Setup feature flag mock (enabled)
        mock_feature_flag.get_variation_detail.return_value = {
            "value": True,
            "reason": {"kind": "FALLTHROUGH"},
        }

        # Setup interrupt controller mock
        mock_controller = MagicMock()
        mock_controller.request_stop.return_value = True
        mock_controller_class.return_value = mock_controller

        # Make request with only execution_id
        response = client.post(
            "/api/v1/executions/interrupt",
            json={"execution_id": "exec-999"},
        )

        # Assertions
        assert response.status_code == status.HTTP_200_OK
        mock_controller.request_stop.assert_called_once_with(
            "exec-999",
            "api:manual",
        )

    @patch("app.managers.execution_manager.feature_flag_service")
    def test_interrupt_execution_feature_disabled(
        self,
        mock_feature_flag: MagicMock,
        client: TestClient,
        mock_redis_dependency: MagicMock,
    ) -> None:
        """Test interrupt request when feature flag is disabled."""
        # Setup feature flag mock (disabled)
        mock_feature_flag.get_variation_detail.return_value = {
            "value": False,
            "reason": {"kind": "OFF"},
        }

        # Make request
        response = client.post(
            "/api/v1/executions/interrupt",
            json={
                "execution_id": "exec-111",
                "requester": "api",
                "reason": "manual",
            },
        )

        # Assertions
        assert response.status_code == status.HTTP_403_FORBIDDEN
        assert "not enabled" in response.json()["detail"]
        assert (
            "release-ai-11224-allow-pipeline-interruption" in response.json()["detail"]
        )


# ---------------------------------------------------------------------------
# Shared source payloads
# ---------------------------------------------------------------------------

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


def _search_response(*hits):
    return {"hits": {"hits": [{"_id": doc_id, "_source": src} for doc_id, src in hits]}}


def _get_response(source):
    return {"properties": source}


# ---------------------------------------------------------------------------
# GET /executions
# ---------------------------------------------------------------------------


class TestListExecutionsEndpoint:
    """Tests for GET /executions."""

    def test_returns_list(self, client):
        """Returns a list of executions with id populated."""
        dc = AsyncMock()
        dc.search_docs.return_value = _search_response(("exec-1", EXECUTION_SOURCE))
        app.dependency_overrides[get_data_client] = lambda: dc
        try:
            response = client.get("/api/v1/executions")
        finally:
            app.dependency_overrides.pop(get_data_client, None)

        assert response.status_code == status.HTTP_200_OK
        body = response.json()
        assert len(body) == 1
        assert body[0]["id"] == "exec-1"

    def test_returns_empty_list(self, client):
        """Returns an empty list when there are no executions."""
        dc = AsyncMock()
        dc.search_docs.return_value = {"hits": {"hits": []}}
        app.dependency_overrides[get_data_client] = lambda: dc
        try:
            response = client.get("/api/v1/executions")
        finally:
            app.dependency_overrides.pop(get_data_client, None)

        assert response.status_code == status.HTTP_200_OK
        assert response.json() == []

    def test_502_on_data_service_error(self, client):
        """Returns 502 when the data service fails."""
        dc = AsyncMock()
        dc.search_docs.side_effect = RuntimeError("down")
        app.dependency_overrides[get_data_client] = lambda: dc
        try:
            response = client.get("/api/v1/executions")
        finally:
            app.dependency_overrides.pop(get_data_client, None)

        assert response.status_code == status.HTTP_502_BAD_GATEWAY


# ---------------------------------------------------------------------------
# GET /executions/{execution_id}
# ---------------------------------------------------------------------------


class TestGetExecutionEndpoint:
    """Tests for GET /executions/{execution_id}."""

    def test_returns_execution(self, client):
        """Returns the execution with id set from the path."""
        dc = AsyncMock()
        dc.get_doc_properties.return_value = _get_response(EXECUTION_SOURCE)
        app.dependency_overrides[get_data_client] = lambda: dc
        try:
            response = client.get("/api/v1/executions/exec-1")
        finally:
            app.dependency_overrides.pop(get_data_client, None)

        assert response.status_code == status.HTTP_200_OK
        assert response.json()["id"] == "exec-1"

    def test_404_when_not_found(self, client):
        """Returns 404 when the execution does not exist."""
        from httpx import HTTPStatusError, Request, Response

        dc = AsyncMock()
        req = Request("GET", "http://test")
        dc.get_doc_properties.side_effect = HTTPStatusError(
            "not found", request=req, response=Response(404, request=req)
        )
        app.dependency_overrides[get_data_client] = lambda: dc
        try:
            response = client.get("/api/v1/executions/missing")
        finally:
            app.dependency_overrides.pop(get_data_client, None)

        assert response.status_code == status.HTTP_404_NOT_FOUND


# ---------------------------------------------------------------------------
# GET /executions/{execution_id}/steps
# ---------------------------------------------------------------------------


class TestListExecutionStepsEndpoint:
    """Tests for GET /executions/{execution_id}/steps."""

    def test_returns_steps(self, client):
        """Returns a list of execution steps with id populated."""
        dc = AsyncMock()
        dc.search_docs.return_value = _search_response(("step-1", STEP_SOURCE))
        app.dependency_overrides[get_data_client] = lambda: dc
        try:
            response = client.get("/api/v1/executions/exec-1/steps")
        finally:
            app.dependency_overrides.pop(get_data_client, None)

        assert response.status_code == status.HTTP_200_OK
        body = response.json()
        assert len(body) == 1
        assert body[0]["id"] == "step-1"

    def test_502_on_data_service_error(self, client):
        """Returns 502 when the data service fails."""
        dc = AsyncMock()
        dc.search_docs.side_effect = RuntimeError("down")
        app.dependency_overrides[get_data_client] = lambda: dc
        try:
            response = client.get("/api/v1/executions/exec-1/steps")
        finally:
            app.dependency_overrides.pop(get_data_client, None)

        assert response.status_code == status.HTTP_502_BAD_GATEWAY


# ---------------------------------------------------------------------------
# GET /executions/{execution_id}/steps/{step_id}
# ---------------------------------------------------------------------------


class TestGetExecutionStepEndpoint:
    """Tests for GET /executions/{execution_id}/steps/{step_id}."""

    def test_returns_step(self, client):
        """Returns the execution step with id set from the path."""
        dc = AsyncMock()
        dc.get_doc_properties.return_value = _get_response(STEP_SOURCE)
        app.dependency_overrides[get_data_client] = lambda: dc
        try:
            response = client.get("/api/v1/executions/exec-1/steps/step-1")
        finally:
            app.dependency_overrides.pop(get_data_client, None)

        assert response.status_code == status.HTTP_200_OK
        assert response.json()["id"] == "step-1"

    def test_404_when_step_belongs_to_different_execution(self, client):
        """Returns 404 when the step does not belong to the given execution."""
        dc = AsyncMock()
        dc.get_doc_properties.return_value = _get_response(STEP_SOURCE)
        app.dependency_overrides[get_data_client] = lambda: dc
        try:
            response = client.get("/api/v1/executions/wrong-exec/steps/step-1")
        finally:
            app.dependency_overrides.pop(get_data_client, None)

        assert response.status_code == status.HTTP_404_NOT_FOUND

    def test_404_when_not_found(self, client):
        """Returns 404 when the step does not exist."""
        from httpx import HTTPStatusError, Request, Response

        dc = AsyncMock()
        req = Request("GET", "http://test")
        dc.get_doc_properties.side_effect = HTTPStatusError(
            "not found", request=req, response=Response(404, request=req)
        )
        app.dependency_overrides[get_data_client] = lambda: dc
        try:
            response = client.get("/api/v1/executions/exec-1/steps/missing")
        finally:
            app.dependency_overrides.pop(get_data_client, None)

        assert response.status_code == status.HTTP_404_NOT_FOUND


# ---------------------------------------------------------------------------
# GET /executions/steps/{claim_id}
# ---------------------------------------------------------------------------


class TestListExecutionStepsByClaimEndpoint:
    """Tests for GET /executions/steps/{claim_id}."""

    def test_returns_steps_for_claim(self, client):
        """Returns steps matching the given claim_id."""
        dc = AsyncMock()
        dc.search_docs.return_value = _search_response(("step-1", STEP_SOURCE))
        app.dependency_overrides[get_data_client] = lambda: dc
        try:
            response = client.get("/api/v1/executions/steps/claim-1")
        finally:
            app.dependency_overrides.pop(get_data_client, None)

        assert response.status_code == status.HTTP_200_OK
        body = response.json()
        assert len(body) == 1
        assert body[0]["id"] == "step-1"

    def test_returns_empty_list_when_no_steps(self, client):
        """Returns an empty list when no steps match the claim."""
        dc = AsyncMock()
        dc.search_docs.return_value = {"hits": {"hits": []}}
        app.dependency_overrides[get_data_client] = lambda: dc
        try:
            response = client.get("/api/v1/executions/steps/claim-none")
        finally:
            app.dependency_overrides.pop(get_data_client, None)

        assert response.status_code == status.HTTP_200_OK
        assert response.json() == []

    def test_502_on_data_service_error(self, client):
        """Returns 502 when the data service fails."""
        dc = AsyncMock()
        dc.search_docs.side_effect = RuntimeError("down")
        app.dependency_overrides[get_data_client] = lambda: dc
        try:
            response = client.get("/api/v1/executions/steps/claim-1")
        finally:
            app.dependency_overrides.pop(get_data_client, None)

        assert response.status_code == status.HTTP_502_BAD_GATEWAY


# ---------------------------------------------------------------------------
# POST /executions/{execution_id}/restart
# ---------------------------------------------------------------------------


class TestRestartExecutionEndpoint:
    """Tests for POST /executions/{execution_id}/restart."""

    @patch("app.api.v1.endpoints.executions.ExecutionManager.restart_execution")
    def test_restart_execution_success(
        self,
        mock_restart,
        client: TestClient,
    ) -> None:
        """Test successful restart request."""
        from app.core.dependencies import get_data_client, get_redis_client
        from app.models.executions import RestartResponse

        # Mock the restart_execution method as an AsyncMock
        response_obj = RestartResponse(
            success=True,
            execution_id="exec-1",
            new_execution_id="new-exec-123",
            message="Pipeline restart initiated for execution exec-1. "
            "New execution ID: new-exec-123. "
            "Pipeline 'test_pipeline' will run in background with original inputs.",
        )
        mock_restart = AsyncMock(return_value=response_obj)

        app.dependency_overrides[get_data_client] = lambda: MagicMock()
        app.dependency_overrides[get_redis_client] = lambda: MagicMock()

        try:
            with patch(
                "app.api.v1.endpoints.executions.ExecutionManager.restart_execution",
                mock_restart,
            ):
                response = client.post(
                    "/api/v1/executions/exec-1/restart",
                    json={
                        "execution_id": "exec-1",
                        "input_overrides": None,
                        "requester": "test-user",
                    },
                )
        finally:
            app.dependency_overrides.pop(get_data_client, None)
            app.dependency_overrides.pop(get_redis_client, None)

        # Assertions
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["success"] is True
        assert data["execution_id"] == "exec-1"
        assert data["new_execution_id"] is not None
        assert "restart initiated" in data["message"].lower()

    @patch("app.api.v1.endpoints.executions.ExecutionManager.restart_execution")
    def test_restart_execution_not_found(
        self,
        mock_restart,
        client: TestClient,
    ) -> None:
        """Test restart fails when original execution not found."""
        from fastapi import HTTPException

        from app.core.dependencies import get_data_client, get_redis_client

        # Mock restart_execution to raise 404
        mock_restart.side_effect = HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No execution found with ID exec-nonexistent",
        )
        # Make it awaitable
        mock_restart.side_effect = HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No execution found with ID exec-nonexistent",
        )

        app.dependency_overrides[get_data_client] = lambda: MagicMock()
        app.dependency_overrides[get_redis_client] = lambda: MagicMock()

        try:
            response = client.post(
                "/api/v1/executions/exec-nonexistent/restart",
                json={
                    "execution_id": "exec-nonexistent",
                    "input_overrides": None,
                    "requester": "api",
                },
            )
        finally:
            app.dependency_overrides.pop(get_data_client, None)
            app.dependency_overrides.pop(get_redis_client, None)

        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert "No execution found" in response.json()["detail"]

    @patch("app.api.v1.endpoints.executions.ExecutionManager.restart_execution")
    def test_restart_execution_with_input_overrides(
        self,
        mock_restart_param,
        client: TestClient,
    ) -> None:
        """Test restart with input overrides."""
        from app.core.dependencies import get_data_client, get_redis_client
        from app.models.executions import RestartResponse

        # Mock the restart_execution method as an AsyncMock
        response_obj = RestartResponse(
            success=True,
            execution_id="exec-1",
            new_execution_id="new-exec-456",
            message="Pipeline restart initiated for execution exec-1. "
            "New execution ID: new-exec-456. "
            "Pipeline 'test_pipeline' will run in background with overridden inputs.",
        )
        mock_restart = AsyncMock(return_value=response_obj)

        app.dependency_overrides[get_data_client] = lambda: MagicMock()
        app.dependency_overrides[get_redis_client] = lambda: MagicMock()

        try:
            with patch(
                "app.api.v1.endpoints.executions.ExecutionManager.restart_execution",
                mock_restart,
            ):
                response = client.post(
                    "/api/v1/executions/exec-1/restart",
                    json={
                        "execution_id": "exec-1",
                        "input_overrides": {"input1": "overridden_value"},
                        "requester": "test-user",
                    },
                )
        finally:
            app.dependency_overrides.pop(get_data_client, None)
            app.dependency_overrides.pop(get_redis_client, None)

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["success"] is True
        assert "overridden" in data["message"].lower()
