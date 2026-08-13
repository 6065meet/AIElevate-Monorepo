"""Test migration manager functionality."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.managers.migration_manager import BootstrapManager


@pytest.fixture
def bootstrap_manager():
    """Create a BootstrapManager instance for testing."""
    return BootstrapManager()


@pytest.mark.asyncio
async def test_verify_database_connection_success(bootstrap_manager):
    """Test successful database connection on first attempt."""
    mock_engine = MagicMock()
    mock_conn = AsyncMock()
    mock_engine.connect.return_value.__aenter__.return_value = mock_conn
    
    with patch("app.core.database.engine", mock_engine):
        result = await bootstrap_manager.verify_database_connection()
        
    assert result is True
    mock_conn.execute.assert_called_once()


@pytest.mark.asyncio
async def test_verify_database_connection_retry(bootstrap_manager):
    """Test database connection retry logic."""
    mock_engine = MagicMock()
    mock_conn = AsyncMock()
    mock_engine.connect.return_value.__aenter__.return_value = mock_conn
    
    # Fail twice, then succeed
    mock_conn.execute.side_effect = [
        Exception("Connection failed"),
        Exception("Connection failed"),
        None,  # Success
    ]
    
    with (
        patch("app.core.database.engine", mock_engine),
        patch("asyncio.sleep", new_callable=AsyncMock) as mock_sleep,
    ):
        result = await bootstrap_manager.verify_database_connection()
    
    assert result is True
    assert mock_conn.execute.call_count == 3
    assert mock_sleep.call_count == 2
    mock_sleep.assert_called_with(30)


@pytest.mark.asyncio
async def test_run_migrations_success(bootstrap_manager):
    """Test successful migration execution."""
    mock_result = MagicMock()
    mock_result.returncode = 0
    mock_result.stdout = "Migration successful"
    mock_result.stderr = ""
    
    with patch("subprocess.run", return_value=mock_result) as mock_run:
        await bootstrap_manager.run_migrations()
    
    mock_run.assert_called_once()
    args = mock_run.call_args[0][0]
    assert "alembic" in args
    assert "upgrade" in args
    assert "head" in args


@pytest.mark.asyncio
async def test_run_migrations_failure(bootstrap_manager):
    """Test migration failure handling."""
    from subprocess import CalledProcessError
    
    error = CalledProcessError(1, "alembic", stderr="Migration failed")
    
    with (
        patch("subprocess.run", side_effect=error),
        pytest.raises(RuntimeError, match="Migration failed"),
    ):
        await bootstrap_manager.run_migrations()


@pytest.mark.asyncio
async def test_run_migrations_missing_alembic_ini(bootstrap_manager):
    """Test error when alembic.ini is missing."""
    # Mock the migrations directory to not exist
    with patch.object(bootstrap_manager, "alembic_ini") as mock_alembic_ini:
        mock_alembic_ini.exists.return_value = False
        
        with pytest.raises(RuntimeError, match="Alembic configuration not found"):
            await bootstrap_manager.run_migrations()


@pytest.mark.asyncio
async def test_run_migrations_unexpected_error(bootstrap_manager):
    """Test handling of unexpected errors during migration."""
    with (
        patch("subprocess.run", side_effect=ValueError("Unexpected error")),
        pytest.raises(RuntimeError, match="Unexpected error during migration"),
    ):
        await bootstrap_manager.run_migrations()
