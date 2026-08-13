"""Tests for the background pipeline service."""

from unittest.mock import AsyncMock, patch

import pytest
from fastapi import HTTPException
from library_ai_redis_client import RedisLockError

from app.services.background_pipeline_service import launch_background_pipeline


@pytest.fixture
def mock_lock_manager():
    """Mock lock manager."""
    with patch("app.services.background_pipeline_service.get_lock_manager") as mock:
        mock.return_value.acquire = AsyncMock()
        yield mock


@pytest.fixture
def mock_tracing():
    """Mock tracing."""
    with patch("app.services.background_pipeline_service.tracing") as mock:
        mock.tracer.actual_tracer.initialize_execution = AsyncMock()
        yield mock


@pytest.fixture
def mock_execution_context():
    """Mock execution context."""
    with patch("app.services.background_pipeline_service.execution_context") as mock:
        yield mock


@pytest.fixture
def mock_register_background_task():
    """Mock register background task."""
    with patch(
        "app.services.background_pipeline_service.register_background_task"
    ) as mock:
        yield mock


@pytest.fixture
def mock_release_native_memory():
    """Mock release_native_memory."""
    with patch(
        "app.services.background_pipeline_service.release_native_memory"
    ) as mock:
        yield mock


@pytest.mark.asyncio
async def test_launch_background_pipeline_success(
    mock_lock_manager,
    mock_tracing,
    mock_execution_context,
    mock_register_background_task,
    mock_release_native_memory,
):
    """Test successful launch."""
    mock_lock = AsyncMock()
    mock_lock.release = AsyncMock()
    mock_lock_manager.return_value.acquire.return_value = mock_lock

    run_fn = AsyncMock()
    response_payload = {"status": "accepted"}

    response = await launch_background_pipeline(
        pipeline_name="test_pipeline",
        lock_key="test_lock",
        lock_ttl_s=100,
        organization_id="org1",
        context_inputs={"input1": "val1"},
        run_fn=run_fn,
        response_payload=response_payload,
        already_in_progress_msg="Already running",
    )

    assert response.pipeline == "test_pipeline"
    assert "execution_id" in response.answer

    mock_lock_manager.return_value.acquire.assert_called_once_with(
        "test_lock", ttl_s=100
    )
    mock_tracing.tracer.actual_tracer.initialize_execution.assert_called_once()
    mock_register_background_task.assert_called_once()

    # Await the created background task to ensure inner _run_pipeline is covered
    task = mock_register_background_task.call_args[0][0]
    await task

    run_fn.assert_awaited_once()
    mock_lock.release.assert_awaited_once()


@pytest.mark.asyncio
async def test_launch_background_pipeline_already_running(
    mock_lock_manager,
):
    """Test launch when already running."""
    mock_lock_manager.return_value.acquire.return_value = None

    with pytest.raises(HTTPException) as exc:
        await launch_background_pipeline(
            pipeline_name="test_pipeline",
            lock_key="test_lock",
            lock_ttl_s=100,
            organization_id="org1",
            context_inputs={"input1": "val1"},
            run_fn=AsyncMock(),
            response_payload={"status": "accepted"},
            already_in_progress_msg="Already running",
        )

    assert exc.value.status_code == 409
    assert exc.value.detail == "Already running"


@pytest.mark.asyncio
async def test_launch_background_pipeline_redis_error(
    mock_lock_manager,
):
    """Test launch with Redis error."""
    mock_lock_manager.return_value.acquire.side_effect = RedisLockError(
        "Connection error"
    )

    with pytest.raises(HTTPException) as exc:
        await launch_background_pipeline(
            pipeline_name="test_pipeline",
            lock_key="test_lock",
            lock_ttl_s=100,
            organization_id="org1",
            context_inputs={"input1": "val1"},
            run_fn=AsyncMock(),
            response_payload={"status": "accepted"},
            already_in_progress_msg="Already running",
        )

    assert exc.value.status_code == 503
    assert "Test pipeline lock is unavailable" in exc.value.detail


@pytest.mark.asyncio
async def test_launch_background_pipeline_generic_error(
    mock_lock_manager,
    mock_tracing,
):
    """Test launch generic exception handling."""
    mock_lock = AsyncMock()
    mock_lock.release = AsyncMock()
    mock_lock_manager.return_value.acquire.return_value = mock_lock

    # Force an exception during execution context initialization
    mock_tracing.tracer.actual_tracer.initialize_execution.side_effect = ValueError(
        "Generic error"
    )

    with pytest.raises(HTTPException) as exc:
        await launch_background_pipeline(
            pipeline_name="test_pipeline",
            lock_key="test_lock",
            lock_ttl_s=100,
            organization_id="org1",
            context_inputs={"input1": "val1"},
            run_fn=AsyncMock(),
            response_payload={"status": "accepted"},
            already_in_progress_msg="Already running",
        )

    assert exc.value.status_code == 500
    assert "Generic error" in exc.value.detail
    mock_lock.release.assert_awaited_once()

@pytest.mark.asyncio
@patch("app.services.background_pipeline_service.get_redis_client")
async def test_lock_heartbeat(mock_get_client):
    """Test that _lock_heartbeat correctly runs and renews the lock."""
    import asyncio
    from unittest.mock import MagicMock

    from app.services.background_pipeline_service import _lock_heartbeat
    
    mock_client = AsyncMock()
    mock_get_client.return_value = mock_client
    
    mock_lock = MagicMock()
    mock_lock.key = "my_lock"
    mock_lock.token = "my_token"
    mock_lock.ttl_s = 60
    
    task = asyncio.create_task(_lock_heartbeat(mock_lock, interval_s=0.01))
    await asyncio.sleep(0.05)
    task.cancel()
    
    with pytest.raises(asyncio.CancelledError):
        await task
        
    mock_client.eval.assert_called()
