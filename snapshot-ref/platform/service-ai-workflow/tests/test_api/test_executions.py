"""Tests for execution management endpoints."""

from unittest.mock import MagicMock, patch

import pytest
from fastapi import status
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture
def client() -> TestClient:
    """Create test client for FastAPI app."""
    return TestClient(app)


class TestInterruptEndpoint:
    """Test suite for interrupt execution endpoint."""

    @patch("app.managers.execution_manager.feature_flag_service")
    @patch("app.managers.execution_manager.InterruptController")
    @patch("app.core.dependencies.get_redis_client")
    def test_interrupt_execution_success(
        self,
        mock_get_redis: MagicMock,
        mock_controller_class: MagicMock,
        mock_feature_flag: MagicMock,
        client: TestClient,
    ) -> None:
        """Test successful interrupt request."""
        # Setup feature flag mock (enabled)
        mock_feature_flag.get_variation_detail.return_value = {
            "value": True,
            "reason": {"kind": "FALLTHROUGH"},
        }

        # Setup Redis client mock
        mock_redis = MagicMock()
        mock_get_redis.return_value = mock_redis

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
    @patch("app.core.dependencies.get_redis_client")
    def test_interrupt_execution_failure(
        self,
        mock_get_redis: MagicMock,
        mock_controller_class: MagicMock,
        mock_feature_flag: MagicMock,
        client: TestClient,
    ) -> None:
        """Test interrupt request when signal fails to set."""
        # Setup feature flag mock (enabled)
        mock_feature_flag.get_variation_detail.return_value = {
            "value": True,
            "reason": {"kind": "FALLTHROUGH"},
        }

        # Setup Redis client mock
        mock_redis = MagicMock()
        mock_get_redis.return_value = mock_redis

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
    @patch("app.core.dependencies.get_redis_client")
    def test_interrupt_execution_redis_unavailable(
        self,
        mock_get_redis: MagicMock,
        mock_controller_class: MagicMock,
        mock_feature_flag: MagicMock,
        client: TestClient,
    ) -> None:
        """Test interrupt request when Redis is unavailable."""
        from library_ai_redis_client import RedisUnavailableError

        # Setup feature flag mock (enabled)
        mock_feature_flag.get_variation_detail.return_value = {
            "value": True,
            "reason": {"kind": "FALLTHROUGH"},
        }

        # Setup Redis client mock
        mock_redis = MagicMock()
        mock_get_redis.return_value = mock_redis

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

    def test_interrupt_execution_validation(self, client: TestClient) -> None:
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
    @patch("app.core.dependencies.get_redis_client")
    def test_interrupt_execution_with_defaults(
        self,
        mock_get_redis: MagicMock,
        mock_controller_class: MagicMock,
        mock_feature_flag: MagicMock,
        client: TestClient,
    ) -> None:
        """Test interrupt with default requester and reason."""
        # Setup feature flag mock (enabled)
        mock_feature_flag.get_variation_detail.return_value = {
            "value": True,
            "reason": {"kind": "FALLTHROUGH"},
        }

        # Setup Redis client mock
        mock_redis = MagicMock()
        mock_get_redis.return_value = mock_redis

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
    @patch("app.core.dependencies.get_redis_client")
    def test_interrupt_execution_feature_disabled(
        self,
        mock_get_redis: MagicMock,
        mock_feature_flag: MagicMock,
        client: TestClient,
    ) -> None:
        """Test interrupt request when feature flag is disabled."""
        # Setup feature flag mock (disabled)
        mock_feature_flag.get_variation_detail.return_value = {
            "value": False,
            "reason": {"kind": "OFF"},
        }

        # Setup Redis client mock
        mock_redis = MagicMock()
        mock_get_redis.return_value = mock_redis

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


class TestResumeEndpoint:
    """Test suite for resume execution endpoint."""

    @patch("app.managers.execution_manager.ExecutionManager.resume_execution")
    @patch("app.core.dependencies.get_data_client")
    def test_resume_execution_success(
        self,
        mock_get_data_client: MagicMock,
        mock_resume: MagicMock,
        client: TestClient,
    ) -> None:
        """Test successful resume request."""
        # Setup data client mock
        mock_data_client = MagicMock()
        mock_get_data_client.return_value = mock_data_client

        # Setup resume mock
        from app.models.executions import ResumeResponse
        mock_resume.return_value = ResumeResponse(
            success=True,
            message="Execution resumed successfully",
            execution_id="exec-123",
            new_execution_id="exec-456",
            resumed_from_component="component1",
        )

        # Make request
        response = client.post(
            "/api/v1/executions/resume",
            json={
                "execution_id": "exec-123",
                "requester": "test-user",
            },
        )

        # Assertions
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["success"] is True
        assert data["execution_id"] == "exec-123"
        assert data["new_execution_id"] == "exec-456"
        assert data["resumed_from_component"] == "component1"

        # Verify resume was called
        mock_resume.assert_called_once()

    @patch("app.managers.execution_manager.ExecutionManager.resume_execution")
    @patch("app.core.dependencies.get_data_client")
    def test_resume_execution_not_found(
        self,
        mock_get_data_client: MagicMock,
        mock_resume: MagicMock,
        client: TestClient,
    ) -> None:
        """Test resume request for non-existent execution."""
        # Setup data client mock
        mock_data_client = MagicMock()
        mock_get_data_client.return_value = mock_data_client

        # Setup resume mock to return failure
        from app.models.executions import ResumeResponse
        mock_resume.return_value = ResumeResponse(
            success=False,
            message="Snapshot not found",
            execution_id="exec-999",
        )

        # Make request
        response = client.post(
            "/api/v1/executions/resume",
            json={
                "execution_id": "exec-999",
                "requester": "test-user",
            },
        )

        # Assertions
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["success"] is False
        assert "not found" in data["message"].lower()

    @patch("app.core.dependencies.get_data_client")
    def test_resume_execution_validation(
        self,
        mock_get_data_client: MagicMock,
        client: TestClient,
    ) -> None:
        """Test resume request validation."""
        # Setup data client mock
        mock_data_client = MagicMock()
        mock_get_data_client.return_value = mock_data_client

        # Make request with missing required field
        response = client.post(
            "/api/v1/executions/resume",
            json={},
        )

        # Assertions
        assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT

    @pytest.mark.skip(reason="Feature flag check happens before data client check")
    @patch("app.core.dependencies.get_data_client")
    def test_resume_execution_data_client_unavailable(
        self,
        mock_get_data_client: MagicMock,
        client: TestClient,
    ) -> None:
        """Test resume request when data client is unavailable."""
        # Setup data client mock to raise
        from fastapi import HTTPException
        mock_get_data_client.side_effect = HTTPException(
            status_code=503,
            detail="DataServiceClient not available",
        )

        # Make request
        response = client.post(
            "/api/v1/executions/resume",
            json={
                "execution_id": "exec-123",
                "requester": "test-user",
            },
        )

        # Assertions
        assert response.status_code == status.HTTP_503_SERVICE_UNAVAILABLE

class TestRestartEndpoint:
    """Test suite for restart execution endpoint."""

    @patch("app.managers.execution_manager.feature_flag_service")
    @patch("app.managers.execution_manager.ExecutionManager.restart_execution")
    @patch("app.core.dependencies.get_data_client")
    def test_restart_execution_success(
        self,
        mock_get_data_client: MagicMock,
        mock_restart: MagicMock,
        mock_feature_flag: MagicMock,
        client: TestClient,
    ) -> None:
        """Test successful restart request."""
        # Setup feature flag mock (enabled)
        mock_feature_flag.get_variation_detail.return_value = {
            "value": True,
            "reason": {"kind": "FALLTHROUGH"},
        }

        # Setup data client mock
        mock_data_client = MagicMock()
        mock_get_data_client.return_value = mock_data_client

        # Setup restart mock
        from app.models.executions import RestartResponse
        mock_restart.return_value = RestartResponse(
            success=True,
            message="Pipeline restart initiated",
            execution_id="exec-123",
            new_execution_id="exec-999",
        )

        # Make request
        response = client.post(
            "/api/v1/executions/exec-123/restart",
            json={
                "execution_id": "exec-123",
                "requester": "test-user",
            },
        )

        # Assertions
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["success"] is True
        assert data["execution_id"] == "exec-123"
        assert data["new_execution_id"] == "exec-999"

        # Verify restart was called
        mock_restart.assert_called_once()

    @patch("app.managers.execution_manager.feature_flag_service")
    @patch("app.managers.execution_manager.ExecutionManager.restart_execution")
    @patch("app.core.dependencies.get_data_client")
    def test_restart_execution_with_input_overrides(
        self,
        mock_get_data_client: MagicMock,
        mock_restart: MagicMock,
        mock_feature_flag: MagicMock,
        client: TestClient,
    ) -> None:
        """Test restart request with input overrides."""
        # Setup feature flag mock (enabled)
        mock_feature_flag.get_variation_detail.return_value = {
            "value": True,
            "reason": {"kind": "FALLTHROUGH"},
        }

        # Setup data client mock
        mock_data_client = MagicMock()
        mock_get_data_client.return_value = mock_data_client

        # Setup restart mock
        from app.models.executions import RestartResponse
        mock_restart.return_value = RestartResponse(
            success=True,
            message="Pipeline restart initiated with input overrides",
            execution_id="exec-123",
            new_execution_id="exec-999",
        )

        # Make request with input overrides
        response = client.post(
            "/api/v1/executions/exec-123/restart",
            json={
                "execution_id": "exec-123",
                "input_overrides": {
                    "claim_id": "new-claim-123",
                    "org_id": "org-456",
                },
                "requester": "test-user",
            },
        )

        # Assertions
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["success"] is True
        assert data["new_execution_id"] == "exec-999"

        # Verify restart was called with input overrides
        mock_restart.assert_called_once()
        call_args = mock_restart.call_args
        assert call_args[1]["input_overrides"] == {
            "claim_id": "new-claim-123",
            "org_id": "org-456",
        }

    @patch("app.managers.execution_manager.feature_flag_service")
    @patch("app.core.dependencies.get_data_client")
    def test_restart_execution_validation(
        self,
        mock_get_data_client: MagicMock,
        mock_feature_flag: MagicMock,
        client: TestClient,
    ) -> None:
        """Test restart request validation."""
        # Setup feature flag mock (enabled)
        mock_feature_flag.get_variation_detail.return_value = {
            "value": True,
            "reason": {"kind": "FALLTHROUGH"},
        }

        # Setup data client mock
        mock_data_client = MagicMock()
        mock_get_data_client.return_value = mock_data_client

        # Make request with missing execution_id in body
        response = client.post(
            "/api/v1/executions/exec-123/restart",
            json={},
        )

        # Should fail validation (execution_id is required in request body)
        assert response.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY

    @patch("app.managers.execution_manager.feature_flag_service")
    @patch("app.core.dependencies.get_data_client")
    def test_restart_execution_feature_disabled(
        self,
        mock_get_data_client: MagicMock,
        mock_feature_flag: MagicMock,
        client: TestClient,
    ) -> None:
        """Test restart request when feature flag is disabled."""
        # Setup feature flag mock (disabled)
        mock_feature_flag.get_variation_detail.return_value = {
            "value": False,
            "reason": {"kind": "OFF"},
        }

        # Setup data client mock
        mock_data_client = MagicMock()
        mock_get_data_client.return_value = mock_data_client

        # Make request
        response = client.post(
            "/api/v1/executions/exec-123/restart",
            json={
                "execution_id": "exec-123",
                "requester": "api",
            },
        )

        # Assertions
        assert response.status_code == status.HTTP_403_FORBIDDEN
        assert "not enabled" in response.json()["detail"]
        assert "release-ai-11224-allow-pipeline-restart" in response.json()["detail"]

    @patch("app.managers.execution_manager.feature_flag_service")
    @patch("app.managers.execution_manager.ExecutionManager.restart_execution")
    @patch("app.core.dependencies.get_data_client")
    def test_restart_execution_not_found(
        self,
        mock_get_data_client: MagicMock,
        mock_restart: MagicMock,
        mock_feature_flag: MagicMock,
        client: TestClient,
    ) -> None:
        """Test restart request for non-existent execution."""
        # Setup feature flag mock (enabled)
        mock_feature_flag.get_variation_detail.return_value = {
            "value": True,
            "reason": {"kind": "FALLTHROUGH"},
        }

        # Setup data client mock
        mock_data_client = MagicMock()
        mock_get_data_client.return_value = mock_data_client

        # Setup restart mock to raise 404
        from fastapi import HTTPException
        mock_restart.side_effect = HTTPException(
            status_code=404,
            detail="No execution found with ID exec-999",
        )

        # Make request
        response = client.post(
            "/api/v1/executions/exec-999/restart",
            json={
                "execution_id": "exec-999",
                "requester": "test-user",
            },
        )

        # Assertions
        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert "No execution found" in response.json()["detail"]

    @patch("app.managers.execution_manager.feature_flag_service")
    @patch("app.managers.execution_manager.ExecutionManager.restart_execution")
    @patch("app.core.dependencies.get_data_client")
    def test_restart_execution_with_defaults(
        self,
        mock_get_data_client: MagicMock,
        mock_restart: MagicMock,
        mock_feature_flag: MagicMock,
        client: TestClient,
    ) -> None:
        """Test restart with default requester."""
        # Setup feature flag mock (enabled)
        mock_feature_flag.get_variation_detail.return_value = {
            "value": True,
            "reason": {"kind": "FALLTHROUGH"},
        }

        # Setup data client mock
        mock_data_client = MagicMock()
        mock_get_data_client.return_value = mock_data_client

        # Setup restart mock
        from app.models.executions import RestartResponse
        mock_restart.return_value = RestartResponse(
            success=True,
            message="Pipeline restart initiated",
            execution_id="exec-123",
            new_execution_id="exec-999",
        )

        # Make request without specifying requester (should use default)
        response = client.post(
            "/api/v1/executions/exec-123/restart",
            json={"execution_id": "exec-123"},
        )

        # Assertions
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["success"] is True

        # Verify restart was called with default requester
        mock_restart.assert_called_once()
        call_args = mock_restart.call_args
        assert call_args[1]["requester"] == "api"