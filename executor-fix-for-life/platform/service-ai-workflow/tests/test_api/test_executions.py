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
