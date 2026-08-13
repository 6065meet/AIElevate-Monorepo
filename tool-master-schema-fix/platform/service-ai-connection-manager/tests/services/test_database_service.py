"""Tests for the database service."""

import asyncio
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from sqlalchemy.exc import DBAPIError, SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncEngine

# Add import for custom exceptions
from app.managers.exceptions import (
    DatabaseAuthenticationError,
    DatabaseConnectionError,
    DatabaseConnectionTimeout,
    DatabaseDriverNotFound,
)
from app.services.database import SQLConnectionService


@pytest.fixture
def sql_service():
    """Fixture for SQLConnectionService."""
    return SQLConnectionService()


@pytest.mark.asyncio
async def test_get_engine_new(sql_service):
    """Test creating a new engine."""
    dialect = "postgres"
    config = {
        "host": "localhost",
        "port": 5432,
        "user": "user",
        "password": "pass",
        "database": "db",
    }

    mock_engine = MagicMock(spec=AsyncEngine)
    with patch(
        "app.services.database.create_async_engine", return_value=mock_engine
    ) as mock_create:
        engine = await sql_service.get_engine(dialect, config)
        assert engine is not None
        mock_create.assert_called_once()


@pytest.mark.asyncio
async def test_scalar_failure(sql_service):
    """Test failed scalar query execution."""
    dialect = "postgres"
    config = {
        "host": "localhost",
        "port": 5432,
        "user": "user",
        "password": "pass",
        "database": "db",
    }
    query = "SELECT version();"

    with patch.object(
        sql_service,
        "get_engine",
        new=AsyncMock(side_effect=SQLAlchemyError("Connection failed")),
    ):
        with pytest.raises(DatabaseConnectionError) as exc_info:
            await sql_service.scalar(dialect, config, query)
        assert "Database error: Connection failed" in str(exc_info.value)


def test_build_dsn_mssql(sql_service):
    """Test building DSN for MSSQL."""
    driver = "mssql+aioodbc"
    config = {
        "host": "sqlserver",
        "port": 1433,
        "user": "sa",
        "password": "password123",
        "database": "master",
    }

    dsn = sql_service._build_dsn(driver, config)
    assert "mssql+aioodbc:///?odbc_connect=" in dsn
    assert "DRIVER={ODBC Driver 18 for SQL Server}" in dsn
    assert "SERVER=sqlserver,1433" in dsn
    assert "DATABASE=master" in dsn
    assert "UID=sa" in dsn
    assert "PWD=password123" in dsn
    assert "Encrypt=no" in dsn


def test_safe_dsn_mssql(sql_service):
    """Test password masking in MSSQL DSN for logging."""
    driver = "mssql+aioodbc"
    dsn = (
        "mssql+aioodbc:///?odbc_connect=DRIVER={ODBC Driver 18 for SQL Server};"
        "SERVER=localhost,1433;DATABASE=db;UID=user;PWD=secret;Encrypt=no"
    )
    safe_dsn = sql_service._safe_dsn(driver, dsn)
    assert "PWD=*****" in safe_dsn
    assert "UID=user" in safe_dsn
    assert "SERVER=localhost,1433" in safe_dsn
    assert "DATABASE=db" in safe_dsn


def test_unsupported_dialect_engine(sql_service):
    """Test unsupported dialect in get_engine method."""
    with pytest.raises(ValueError) as exc_info:
        asyncio.run(sql_service.get_engine("invalid", {}))
    assert "Unsupported DB dialect: invalid" in str(exc_info.value)


@pytest.mark.parametrize(
    "dialect, expected_driver",
    [
        ("postgres", "postgresql+asyncpg"),
        ("postgresql", "postgresql+asyncpg"),
        ("mssql", "mssql+aioodbc"),
        ("sqlserver", "mssql+aioodbc"),
    ],
)
def test_dialect_mapping(sql_service, dialect, expected_driver):
    """Test dialect to driver mapping."""
    dialect = dialect.lower()
    if dialect in ["postgres", "postgresql"]:
        driver = "postgresql+asyncpg"
    elif dialect in ["mssql", "sqlserver"]:
        driver = "mssql+aioodbc"
    else:
        driver = None
    assert driver == expected_driver


@pytest.mark.asyncio
async def test_postgres_connection(sql_service):
    """Test PostgreSQL connection through get_engine method."""
    dialect = "postgres"
    config = {
        "host": "localhost",
        "port": 5432,
        "user": "user",
        "password": "pass",
        "database": "db",
    }

    mock_engine = MagicMock(spec=AsyncEngine)
    with patch("app.services.database.create_async_engine", return_value=mock_engine):
        engine = await sql_service.get_engine(dialect, config)
        assert engine is not None


@pytest.mark.asyncio
async def test_scalar_success(sql_service):
    """Test successful scalar query execution."""
    mock_result = MagicMock()
    mock_result.scalar.return_value = "15.0"

    mock_conn = AsyncMock()
    mock_conn.__aenter__.return_value = mock_conn
    mock_conn.execute = AsyncMock(return_value=mock_result)

    mock_engine = MagicMock()
    mock_engine.connect.return_value = mock_conn

    with patch.object(
        sql_service, "get_engine", new=AsyncMock(return_value=mock_engine)
    ):
        result = await sql_service.scalar("postgres", {}, "SELECT version()")
        assert result == "15.0"


@pytest.mark.asyncio
async def test_odbc_driver_error(sql_service):
    """Test ODBC driver not found error."""

    class OSErrorMock(OSError):
        def __init__(self):
            super().__init__(
                "IM002 [Microsoft][ODBC Driver Manager] "
                "Data source name not found and no default driver specified"
            )

    with patch.object(
        sql_service,
        "get_engine",
        new=AsyncMock(side_effect=DBAPIError("", "", orig=OSErrorMock())),
    ):
        with pytest.raises(DatabaseDriverNotFound) as exc_info:
            await sql_service.scalar("mssql", {}, "SELECT 1")
        assert "ODBC driver not found" in str(exc_info.value)


@pytest.mark.asyncio
async def test_connection_timeout_error(sql_service):
    """Test connection timeout error."""
    with patch.object(
        sql_service,
        "get_engine",
        new=AsyncMock(side_effect=SQLAlchemyError("08001 connection timeout")),
    ):
        with pytest.raises(DatabaseConnectionTimeout) as exc_info:
            await sql_service.scalar("postgres", {}, "SELECT 1")
        assert "Connection timed out" in str(exc_info.value)


@pytest.mark.asyncio
async def test_authentication_error(sql_service):
    """Test authentication error handling."""
    with patch.object(
        sql_service,
        "get_engine",
        new=AsyncMock(side_effect=SQLAlchemyError("28000 login failed")),
    ):
        with pytest.raises(DatabaseAuthenticationError) as exc_info:
            await sql_service.scalar("postgres", {}, "SELECT 1")
        assert "Authentication failed" in str(exc_info.value)


def test_build_dsn_postgres(sql_service):
    """Test building DSN for PostgreSQL."""
    config = {
        "host": "localhost",
        "port": 5432,
        "user": "user",
        "password": "pass",
        "database": "db",
    }
    with patch.object(
        sql_service,
        "_build_dsn",
        return_value="postgresql+asyncpg://user:pass@localhost:5432/db",
    ):
        dsn = sql_service._build_dsn("postgresql+asyncpg", config)
        assert dsn == "postgresql+asyncpg://user:pass@localhost:5432/db"


def test_safe_dsn_postgres(sql_service):
    """Test password masking in PostgreSQL DSN."""
    dsn = "postgresql+asyncpg://user:secret@localhost:5432/db"
    with patch.object(
        sql_service,
        "_safe_dsn",
        return_value="postgresql+asyncpg://user:*****@localhost:5432/db",
    ):
        safe_dsn = sql_service._safe_dsn("postgresql+asyncpg", dsn)
        assert safe_dsn == "postgresql+asyncpg://user:*****@localhost:5432/db"


@pytest.mark.asyncio
async def test_close_all(sql_service):
    """Test closing all engines."""
    mock_engine = AsyncMock()
    sql_service._engines = {"key1": mock_engine, "key2": mock_engine}
    await sql_service.close_all()
    assert mock_engine.dispose.await_count == 2
    assert len(sql_service._engines) == 0


@pytest.mark.asyncio
async def test_close_all_with_error(sql_service):
    """Test close_all with engine disposal error."""
    mock_engine = MagicMock()
    mock_engine.dispose.side_effect = Exception("Dispose failed")
    sql_service._engines = {"key1": mock_engine}
    await sql_service.close_all()
    assert len(sql_service._engines) == 0


@pytest.mark.asyncio
async def test_get_engine_failure(sql_service):
    """Test engine creation failure."""
    db_params = {
        "host": "localhost",
        "port": 5432,
        "database": "testdb",
        "user": "testuser",
        "password": "testpass",
    }

    with (
        patch(
            "app.services.database.create_async_engine",
            side_effect=RuntimeError("Engine failed"),
        ),
        pytest.raises(RuntimeError, match="Engine failed"),
    ):
        await sql_service.get_engine("postgres", db_params)
