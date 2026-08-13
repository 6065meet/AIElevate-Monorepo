"""Unit tests for OwnershipHeartbeat."""

import asyncio
from unittest.mock import MagicMock

import pytest

from app.execution.heartbeat import OwnershipHeartbeat
from app.execution.interrupt_controller import InterruptController


class TestOwnershipHeartbeat:
    """Test cases for OwnershipHeartbeat."""

    @pytest.fixture
    def mock_controller(self) -> MagicMock:
        """Create a mock InterruptController."""
        controller = MagicMock(spec=InterruptController)
        controller.renew_ownership.return_value = True
        return controller

    @pytest.mark.asyncio
    async def test_heartbeat_starts_and_stops(self, mock_controller: MagicMock) -> None:
        """Test that heartbeat can start and stop."""
        heartbeat = OwnershipHeartbeat(
            controller=mock_controller,
            execution_id="exec-123",
            interval=1,
        )

        await heartbeat.start()
        assert heartbeat._task is not None

        await heartbeat.stop()
        assert heartbeat._task is None

    @pytest.mark.asyncio
    async def test_heartbeat_renews_ownership(self, mock_controller: MagicMock) -> None:
        """Test that heartbeat renews ownership periodically."""
        heartbeat = OwnershipHeartbeat(
            controller=mock_controller,
            execution_id="exec-123",
            interval=0.1,  # Very short interval for testing
            lease_ttl=30,
        )

        await heartbeat.start()

        # Wait for a few renewals
        await asyncio.sleep(0.35)

        await heartbeat.stop()

        # Should have renewed at least 2-3 times in 0.35 seconds with 0.1s interval
        assert mock_controller.renew_ownership.call_count >= 2
        # anyio.to_thread.run_sync passes args positionally
        mock_controller.renew_ownership.assert_called_with("exec-123", None, 30)

    @pytest.mark.asyncio
    async def test_heartbeat_context_manager(self, mock_controller: MagicMock) -> None:
        """Test that heartbeat works as async context manager."""
        heartbeat = OwnershipHeartbeat(
            controller=mock_controller,
            execution_id="exec-123",
            interval=0.1,
        )

        async with heartbeat:
            assert heartbeat._task is not None
            await asyncio.sleep(0.25)

        # Should be stopped after exiting context
        assert heartbeat._task is None

        # Should have renewed at least once
        assert mock_controller.renew_ownership.call_count >= 1

    @pytest.mark.asyncio
    async def test_heartbeat_handles_renewal_failure(
        self, mock_controller: MagicMock
    ) -> None:
        """Test that heartbeat continues even if renewal fails."""
        mock_controller.renew_ownership.return_value = False

        heartbeat = OwnershipHeartbeat(
            controller=mock_controller,
            execution_id="exec-123",
            interval=0.1,
        )

        await heartbeat.start()
        await asyncio.sleep(0.25)
        await heartbeat.stop()

        # Should still attempt renewals even if they fail
        assert mock_controller.renew_ownership.call_count >= 1

    @pytest.mark.asyncio
    async def test_heartbeat_handles_renewal_exception(
        self, mock_controller: MagicMock
    ) -> None:
        """Test that heartbeat continues even if renewal raises exception."""
        mock_controller.renew_ownership.side_effect = RuntimeError("Redis error")

        heartbeat = OwnershipHeartbeat(
            controller=mock_controller,
            execution_id="exec-123",
            interval=0.1,
        )

        await heartbeat.start()
        await asyncio.sleep(0.25)
        await heartbeat.stop()

        # Should still attempt renewals even if they raise exceptions
        assert mock_controller.renew_ownership.call_count >= 1

    @pytest.mark.asyncio
    async def test_double_start_is_noop(self, mock_controller: MagicMock) -> None:
        """Test that starting an already-started heartbeat is a no-op."""
        heartbeat = OwnershipHeartbeat(
            controller=mock_controller,
            execution_id="exec-123",
            interval=1,
        )

        await heartbeat.start()
        task1 = heartbeat._task

        await heartbeat.start()
        task2 = heartbeat._task

        # Should be the same task
        assert task1 is task2

        await heartbeat.stop()

    @pytest.mark.asyncio
    async def test_stop_without_start_is_safe(self, mock_controller: MagicMock) -> None:
        """Test that stopping without starting is safe."""
        heartbeat = OwnershipHeartbeat(
            controller=mock_controller,
            execution_id="exec-123",
            interval=1,
        )

        # Should not raise
        await heartbeat.stop()

    @pytest.mark.asyncio
    async def test_heartbeat_uses_custom_ttl(self, mock_controller: MagicMock) -> None:
        """Test that heartbeat uses custom TTL when provided."""
        heartbeat = OwnershipHeartbeat(
            controller=mock_controller,
            execution_id="exec-123",
            interval=0.1,
            lease_ttl=120,  # Custom TTL
        )

        await heartbeat.start()
        await asyncio.sleep(0.15)
        await heartbeat.stop()

        # Should have called with custom TTL (positional args after anyio wrap)
        mock_controller.renew_ownership.assert_called_with("exec-123", None, 120)

    @pytest.mark.asyncio
    async def test_heartbeat_uses_none_ttl(self, mock_controller: MagicMock) -> None:
        """Test that heartbeat uses None TTL when not provided."""
        heartbeat = OwnershipHeartbeat(
            controller=mock_controller,
            execution_id="exec-123",
            interval=0.1,
            lease_ttl=None,
        )

        await heartbeat.start()
        await asyncio.sleep(0.15)
        await heartbeat.stop()

        # Should have called with None TTL (uses controller default, positional args)
        mock_controller.renew_ownership.assert_called_with("exec-123", None, None)

    @pytest.mark.asyncio
    async def test_heartbeat_stop_with_timeout(
        self, mock_controller: MagicMock
    ) -> None:
        """Test that heartbeat stop waits with timeout."""

        async def slow_renewal(*args, **kwargs) -> bool:
            """Slow renewal that takes longer than stop timeout."""
            await asyncio.sleep(10)
            return True

        mock_controller.renew_ownership.side_effect = slow_renewal

        heartbeat = OwnershipHeartbeat(
            controller=mock_controller,
            execution_id="exec-123",
            interval=0.1,
        )

        await heartbeat.start()
        await asyncio.sleep(0.05)  # Let it get into the renewal

        # Stop should complete within timeout even if task is slow
        await asyncio.wait_for(heartbeat.stop(), timeout=6.0)

        assert heartbeat._task is None
