"""Unit tests for InterruptController."""

from unittest.mock import MagicMock, patch

import pytest

from app.core.config import settings
from app.execution.interrupt_controller import (
    InterruptController,
    InterruptException,
)


@pytest.fixture
def mock_redis_client() -> MagicMock:
    """Fixture providing a mock RedisManager."""
    client = MagicMock()
    # Mock the .client property to return a redis client mock
    redis_mock = MagicMock()
    redis_mock.getdel = MagicMock(return_value=None)
    redis_mock.set = MagicMock(return_value=True)
    redis_mock.setnx = MagicMock(return_value=True)
    redis_mock.expire = MagicMock(return_value=True)
    redis_mock.delete = MagicMock(return_value=1)
    client.client = redis_mock
    return client


@pytest.fixture
def controller(mock_redis_client: MagicMock) -> InterruptController:
    """Fixture providing an InterruptController with mocked Redis."""
    with patch("app.execution.interrupt_controller.logger"):
        return InterruptController(redis_client=mock_redis_client)


class TestInterruptControllerInitialization:
    """Test suite for InterruptController initialization."""

    def test_init_with_defaults(self, mock_redis_client: MagicMock) -> None:
        """Test initialization with default TTL."""
        with patch("app.execution.interrupt_controller.logger"):
            controller = InterruptController(redis_client=mock_redis_client)
            assert controller.redis is mock_redis_client
            assert controller.lease_ttl == settings.INTERRUPT_LEASE_TTL
            assert controller.signal_ttl == settings.INTERRUPT_SIGNAL_TTL

    def test_init_with_custom_ttl(self, mock_redis_client: MagicMock) -> None:
        """Test initialization with custom lease TTL."""
        custom_ttl = 120
        with patch("app.execution.interrupt_controller.logger"):
            controller = InterruptController(
                redis_client=mock_redis_client,
                lease_ttl=custom_ttl,
            )
            assert controller.lease_ttl == custom_ttl

    def test_key_prefixes(self) -> None:
        """Test key prefix constants are properly defined."""
        assert InterruptController.INTERRUPT_KEY_PREFIX == "interrupt:exec:"
        assert InterruptController.LEASE_KEY_PREFIX == "lease:exec:"


class TestShouldStop:
    """Test suite for should_stop method."""

    def test_should_stop_when_interrupt_exists(
        self,
        controller: InterruptController,
        mock_redis_client: MagicMock,
    ) -> None:
        """Test should_stop returns True when interrupt signal exists."""
        execution_id = "exec-123"
        mock_redis_client.client.getdel.return_value = "requester-xyz"

        result = controller.should_stop(execution_id)

        assert result is True
        mock_redis_client.client.getdel.assert_called_once_with(
            "interrupt:exec:exec-123",
        )

    def test_should_stop_when_no_interrupt(
        self,
        controller: InterruptController,
        mock_redis_client: MagicMock,
    ) -> None:
        """Test should_stop returns False when no interrupt signal."""
        execution_id = "exec-456"
        mock_redis_client.client.getdel.return_value = None

        result = controller.should_stop(execution_id)

        assert result is False
        mock_redis_client.client.getdel.assert_called_once_with(
            "interrupt:exec:exec-456",
        )

    def test_should_stop_redis_error(
        self,
        controller: InterruptController,
        mock_redis_client: MagicMock,
    ) -> None:
        """Test should_stop propagates Redis errors."""
        execution_id = "exec-error"
        mock_redis_client.client.getdel.side_effect = Exception(
            "Connection failed",
        )

        with pytest.raises(Exception, match="Connection failed"):
            controller.should_stop(execution_id)


class TestRequestStop:
    """Test suite for request_stop method."""

    def test_request_stop_success(
        self,
        controller: InterruptController,
        mock_redis_client: MagicMock,
    ) -> None:
        """Test successful interrupt request."""
        execution_id = "exec-789"
        requester = "api-user-123"
        mock_redis_client.client.set.return_value = True

        result = controller.request_stop(execution_id, requester)

        assert result is True
        mock_redis_client.client.set.assert_called_once_with(
            "interrupt:exec:exec-789",
            requester,
            ex=300,
        )

    def test_request_stop_with_default_requester(
        self,
        controller: InterruptController,
        mock_redis_client: MagicMock,
    ) -> None:
        """Test interrupt request with default requester."""
        execution_id = "exec-default"
        mock_redis_client.client.set.return_value = True

        result = controller.request_stop(execution_id)

        assert result is True
        mock_redis_client.client.set.assert_called_once_with(
            "interrupt:exec:exec-default",
            "unknown",
            ex=300,
        )

    def test_request_stop_failure(
        self,
        controller: InterruptController,
        mock_redis_client: MagicMock,
    ) -> None:
        """Test request_stop when Redis set fails."""
        execution_id = "exec-fail"
        mock_redis_client.client.set.return_value = False

        result = controller.request_stop(execution_id)

        assert result is False

    def test_request_stop_redis_error(
        self,
        controller: InterruptController,
        mock_redis_client: MagicMock,
    ) -> None:
        """Test request_stop propagates Redis errors."""
        execution_id = "exec-error"
        mock_redis_client.client.set.side_effect = Exception("Timeout")

        with pytest.raises(Exception, match="Timeout"):
            controller.request_stop(execution_id)


class TestClearSignal:
    """Test suite for clear_signal method."""

    def test_clear_signal_removes_stale_key(
        self,
        controller: InterruptController,
        mock_redis_client: MagicMock,
    ) -> None:
        """Test that clear_signal deletes a stale interrupt key and returns True."""
        execution_id = "exec-stale"
        mock_redis_client.client.delete.return_value = 1

        result = controller.clear_signal(execution_id)

        assert result is True
        mock_redis_client.client.delete.assert_called_once_with(
            "interrupt:exec:exec-stale",
        )

    def test_clear_signal_no_existing_key(
        self,
        controller: InterruptController,
        mock_redis_client: MagicMock,
    ) -> None:
        """Test that clear_signal returns False when no stale key exists."""
        execution_id = "exec-fresh"
        mock_redis_client.client.delete.return_value = 0

        result = controller.clear_signal(execution_id)

        assert result is False
        mock_redis_client.client.delete.assert_called_once_with(
            "interrupt:exec:exec-fresh",
        )

    def test_clear_signal_redis_error_returns_false(
        self,
        controller: InterruptController,
        mock_redis_client: MagicMock,
    ) -> None:
        """Test that clear_signal swallows Redis errors and returns False."""
        execution_id = "exec-err"
        mock_redis_client.client.delete.side_effect = Exception("Redis down")

        result = controller.clear_signal(execution_id)

        assert result is False


class TestAcquireOwnership:
    """Test suite for acquire_ownership method."""

    def test_acquire_ownership_success(
        self,
        controller: InterruptController,
        mock_redis_client: MagicMock,
    ) -> None:
        """Test successful ownership acquisition."""
        execution_id = "exec-own-1"
        owner_id = "worker-pod-1"
        mock_redis_client.client.set.return_value = True

        result = controller.acquire_ownership(execution_id, owner_id)

        assert result is True
        mock_redis_client.client.set.assert_called_once_with(
            "lease:exec:exec-own-1",
            owner_id,
            nx=True,
            ex=controller.lease_ttl,
        )

    def test_acquire_ownership_with_custom_ttl(
        self,
        controller: InterruptController,
        mock_redis_client: MagicMock,
    ) -> None:
        """Test ownership acquisition with custom TTL."""
        execution_id = "exec-own-2"
        owner_id = "worker-pod-2"
        custom_ttl = 180
        mock_redis_client.client.set.return_value = True

        result = controller.acquire_ownership(
            execution_id,
            owner_id,
            ttl=custom_ttl,
        )

        assert result is True
        mock_redis_client.client.set.assert_called_once_with(
            "lease:exec:exec-own-2",
            owner_id,
            nx=True,
            ex=custom_ttl,
        )

    def test_acquire_ownership_already_held(
        self,
        controller: InterruptController,
        mock_redis_client: MagicMock,
    ) -> None:
        """Test ownership acquisition when already held."""
        execution_id = "exec-own-held"
        owner_id = "worker-pod-3"
        mock_redis_client.client.set.return_value = False

        result = controller.acquire_ownership(execution_id, owner_id)

        assert result is False
        mock_redis_client.client.set.assert_called_once()

    def test_acquire_ownership_redis_error(
        self,
        controller: InterruptController,
        mock_redis_client: MagicMock,
    ) -> None:
        """Test acquire_ownership propagates Redis errors."""
        execution_id = "exec-own-error"
        owner_id = "worker-pod-error"
        mock_redis_client.client.set.side_effect = Exception("Timeout")

        with pytest.raises(Exception, match="Timeout"):
            controller.acquire_ownership(execution_id, owner_id)


class TestRenewOwnership:
    """Test suite for renew_ownership method."""

    def test_renew_ownership_success(
        self,
        controller: InterruptController,
        mock_redis_client: MagicMock,
    ) -> None:
        """Test successful ownership renewal."""
        execution_id = "exec-renew-1"
        mock_redis_client.client.expire.return_value = True

        result = controller.renew_ownership(execution_id)

        assert result is True
        mock_redis_client.client.expire.assert_called_once_with(
            "lease:exec:exec-renew-1",
            controller.lease_ttl,
        )

    def test_renew_ownership_with_custom_ttl(
        self,
        controller: InterruptController,
        mock_redis_client: MagicMock,
    ) -> None:
        """Test ownership renewal with custom TTL."""
        execution_id = "exec-renew-2"
        custom_ttl = 90
        mock_redis_client.client.expire.return_value = True

        result = controller.renew_ownership(execution_id, ttl=custom_ttl)

        assert result is True
        mock_redis_client.client.expire.assert_called_once_with(
            "lease:exec:exec-renew-2",
            custom_ttl,
        )

    def test_renew_ownership_key_not_exist(
        self,
        controller: InterruptController,
        mock_redis_client: MagicMock,
    ) -> None:
        """Test renewal when lease key does not exist."""
        execution_id = "exec-renew-missing"
        mock_redis_client.client.expire.return_value = False

        result = controller.renew_ownership(execution_id)

        assert result is False
        mock_redis_client.client.expire.assert_called_once()

    def test_renew_ownership_redis_error(
        self,
        controller: InterruptController,
        mock_redis_client: MagicMock,
    ) -> None:
        """Test renew_ownership propagates Redis errors."""
        execution_id = "exec-renew-error"
        mock_redis_client.client.expire.side_effect = Exception("Timeout")

        with pytest.raises(Exception, match="Timeout"):
            controller.renew_ownership(execution_id)


class TestReleaseOwnership:
    """Test suite for release_ownership method."""

    def test_release_ownership_success(
        self,
        controller: InterruptController,
        mock_redis_client: MagicMock,
    ) -> None:
        """Test successful ownership release."""
        execution_id = "exec-release-1"
        mock_redis_client.client.delete.return_value = 1

        result = controller.release_ownership(execution_id)

        assert result is True
        mock_redis_client.client.delete.assert_called_once_with(
            "lease:exec:exec-release-1",
        )

    def test_release_ownership_key_not_exist(
        self,
        controller: InterruptController,
        mock_redis_client: MagicMock,
    ) -> None:
        """Test release when lease key does not exist."""
        execution_id = "exec-release-missing"
        mock_redis_client.client.delete.return_value = 0

        result = controller.release_ownership(execution_id)

        assert result is False
        mock_redis_client.client.delete.assert_called_once()

    def test_release_ownership_redis_error(
        self,
        controller: InterruptController,
        mock_redis_client: MagicMock,
    ) -> None:
        """Test release_ownership propagates Redis errors."""
        execution_id = "exec-release-error"
        mock_redis_client.client.delete.side_effect = Exception("Timeout")

        with pytest.raises(Exception, match="Timeout"):
            controller.release_ownership(execution_id)


class TestInterruptException:
    """Test suite for InterruptException."""

    def test_interrupt_exception_is_exception(self) -> None:
        """Test InterruptException is a proper exception."""
        exc = InterruptException("Test message")
        assert isinstance(exc, Exception)
        assert str(exc) == "Test message"

    def test_interrupt_exception_can_be_raised(self) -> None:
        """Test InterruptException can be raised and caught."""
        with pytest.raises(InterruptException, match="Pipeline interrupted"):
            raise InterruptException("Pipeline interrupted")
