"""Unit tests for SQLConnectionProvider."""

import base64
import datetime
import decimal
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from sqlalchemy import (
    Column,
    DateTime,
    Integer,
    LargeBinary,
    MetaData,
    Numeric,
    String,
    Table,
)
from sqlalchemy.exc import OperationalError

from app.providers.sql import SQLConnectionProvider


@pytest.fixture
def config():
    """Fixture for SQLConnectionProvider configuration."""
    return {
        "type": "postgres",
        "host": "localhost",
        "port": 5432,
        "user": "user",
        "password": "pass",
        "database": "testdb",
    }


@pytest.fixture
def mssql_config():
    """Fixture for MSSQL configuration."""
    return {
        "type": "mssql",
        "host": "test-server",
        "port": 1433,
        "user": "testuser",
        "password": "testpass",
        "database": "testdb",
    }


@pytest.mark.asyncio
async def test_dsn_build_postgres(config):
    """Test building DSN for PostgreSQL."""
    provider = SQLConnectionProvider(config)
    dsn = provider._build_dsn("postgresql+asyncpg")
    assert dsn == "postgresql+asyncpg://user:pass@localhost:5432/testdb"


@pytest.mark.asyncio
async def test_dsn_build_mssql(mssql_config):
    """Test building DSN for MSSQL."""
    provider = SQLConnectionProvider(mssql_config)
    dsn = provider._build_dsn("mssql+aioodbc")

    expected_start = "mssql+aioodbc://testuser:testpass@test-server:1433/testdb"
    assert dsn.startswith(expected_start)

    # Check all required parameters are present
    assert "driver=ODBC+Driver+18+for+SQL+Server" in dsn
    assert "TrustServerCertificate=yes" in dsn
    assert "Encrypt=yes" in dsn
    assert "Connection+Timeout=30" in dsn
    assert "Login+Timeout=15" in dsn
    assert "MultiSubnetFailover=yes" in dsn


@pytest.mark.asyncio
async def test_dsn_build_mssql_with_special_chars():
    """Test building DSN for MSSQL with special characters in password."""
    config = {
        "type": "mssql",
        "host": "localhost",
        "port": 1433,
        "user": "user",
        "password": "pass@word#123",
        "database": "testdb",
    }

    provider = SQLConnectionProvider(config)
    dsn = provider._build_dsn("mssql+aioodbc")

    # Password should be URL encoded
    assert "pass%40word%23123" in dsn


@pytest.mark.asyncio
async def test_dsn_build_unsupported_db_type(config):
    """Test building DSN for unsupported database type."""
    config["type"] = "unsupported"
    provider = SQLConnectionProvider(config)

    with pytest.raises(ValueError, match="Unsupported DB type: unsupported"):
        async with provider:
            pass


@pytest.mark.asyncio
async def test_safe_dsn_mssql(mssql_config):
    """Test that safe DSN for MSSQL hides password but shows other parameters."""
    provider = SQLConnectionProvider(mssql_config)

    safe_dsn = provider._get_safe_dsn("mssql+aioodbc")

    # Password should be hidden
    assert "testpass" not in safe_dsn
    assert "***" in safe_dsn

    # Other parameters should be visible
    assert "driver=ODBC+Driver+18+for+SQL+Server" in safe_dsn
    assert "TrustServerCertificate=yes" in safe_dsn
    assert "Encrypt=yes" in safe_dsn


@pytest.mark.asyncio
async def test_safe_dsn_postgres(config):
    """Test that safe DSN for PostgreSQL hides password."""
    provider = SQLConnectionProvider(config)

    safe_dsn = provider._get_safe_dsn("postgresql+asyncpg")

    # Password should be hidden
    assert "pass" not in safe_dsn
    assert "***" in safe_dsn
    assert safe_dsn == "postgresql+asyncpg://user:***@localhost:5432/testdb"


@pytest.mark.asyncio
async def test_build_where_clause_equals(config):
    """Test building WHERE clause with equals condition."""
    provider = SQLConnectionProvider(config)

    metadata = MetaData()
    mock_table = Table("test_table", metadata, Column("status", String))

    where_clause = {"field": "status", "condition": "equals", "value": "active"}
    expr = provider._build_where_clause(mock_table, where_clause)

    assert str(expr) == str(mock_table.c.status == "active")


@pytest.mark.asyncio
async def test_build_where_clause_all_conditions(config):
    """Test building WHERE clause with all supported conditions."""
    provider = SQLConnectionProvider(config)

    metadata = MetaData()
    mock_table = Table("test_table", metadata, Column("value", Integer))

    conditions = [
        ("equals", mock_table.c.value == 10),
        ("not_equals", mock_table.c.value != 10),
        ("lt", mock_table.c.value < 10),
        ("lte", mock_table.c.value <= 10),
        ("gt", mock_table.c.value > 10),
        ("gte", mock_table.c.value >= 10),
        ("like", mock_table.c.value.like("10%")),
    ]

    for condition_name, expected_expr in conditions:
        where_clause = {
            "field": "value",
            "condition": condition_name,
            "value": 10 if condition_name != "like" else "10%",
        }
        expr = provider._build_where_clause(mock_table, where_clause)
        assert str(expr) == str(expected_expr)


@pytest.mark.asyncio
async def test_build_where_clause_unknown_condition(config):
    """Test building WHERE clause with unknown condition falls back to equals."""
    provider = SQLConnectionProvider(config)

    metadata = MetaData()
    mock_table = Table("test_table", metadata, Column("status", String))

    where_clause = {
        "field": "status",
        "condition": "unknown_condition",
        "value": "active",
    }
    expr = provider._build_where_clause(mock_table, where_clause)

    # Should fall back to equals condition
    assert str(expr) == str(mock_table.c.status == "active")


@pytest.mark.asyncio
async def test_context_manager_lifecycle(config):
    """Test the context manager lifecycle of SQLConnectionProvider."""
    with patch("app.providers.sql.create_async_engine") as mock_engine:
        mock_engine_instance = AsyncMock()
        mock_connection = AsyncMock()
        mock_engine.return_value = mock_engine_instance
        mock_engine_instance.connect.return_value = mock_connection

        async with SQLConnectionProvider(config) as provider:
            assert provider.engine == mock_engine_instance
            assert provider.connection == mock_connection

        mock_connection.close.assert_called_once()
        mock_engine_instance.dispose.assert_called_once()


@pytest.mark.asyncio
async def test_context_manager_connection_error(config):
    """Test context manager when connection fails."""
    with patch("app.providers.sql.create_async_engine") as mock_engine:
        mock_engine_instance = AsyncMock()
        mock_engine.return_value = mock_engine_instance
        mock_engine_instance.connect.side_effect = OperationalError(
            "statement", "params", "connection failed"
        )

        with pytest.raises(ConnectionError, match="Failed to connect to database"):
            async with SQLConnectionProvider(config):
                pass


@pytest.mark.asyncio
async def test_context_manager_retries_then_succeeds(config):
    """Test context manager retries connection errors and then succeeds."""
    config["connection_retry_attempts"] = 3
    config["connection_retry_delay_seconds"] = 0.01

    with (
        patch("app.providers.sql.create_async_engine") as mock_engine,
        patch("app.providers.sql.asyncio.sleep", new_callable=AsyncMock) as mock_sleep,
    ):
        first_engine = AsyncMock()
        second_engine = AsyncMock()
        third_engine = AsyncMock()
        mock_connection = AsyncMock()

        first_engine.connect.side_effect = OperationalError(
            "statement", "params", "first failure"
        )
        second_engine.connect.side_effect = OperationalError(
            "statement", "params", "second failure"
        )
        third_engine.connect.return_value = mock_connection
        mock_engine.side_effect = [first_engine, second_engine, third_engine]

        async with SQLConnectionProvider(config) as provider:
            assert provider.engine == third_engine
            assert provider.connection == mock_connection

        assert mock_engine.call_count == 3
        assert mock_sleep.await_count == 2
        first_engine.dispose.assert_awaited_once()
        second_engine.dispose.assert_awaited_once()


@pytest.mark.asyncio
async def test_context_manager_retries_exhausted(config):
    """Test context manager raises after all retry attempts fail."""
    config["connection_retry_attempts"] = 2
    config["connection_retry_delay_seconds"] = 0.01

    with (
        patch("app.providers.sql.create_async_engine") as mock_engine,
        patch("app.providers.sql.asyncio.sleep", new_callable=AsyncMock) as mock_sleep,
    ):
        first_engine = AsyncMock()
        second_engine = AsyncMock()

        first_engine.connect.side_effect = OperationalError(
            "statement", "params", "first failure"
        )
        second_engine.connect.side_effect = OperationalError(
            "statement", "params", "second failure"
        )
        mock_engine.side_effect = [first_engine, second_engine]

        with pytest.raises(ConnectionError, match="Failed to connect to database"):
            async with SQLConnectionProvider(config):
                pass

        assert mock_engine.call_count == 2
        mock_sleep.assert_awaited_once_with(0.01)
        first_engine.dispose.assert_awaited_once()
        second_engine.dispose.assert_awaited_once()


@pytest.mark.asyncio
async def test_context_manager_unexpected_error(config):
    """Test context manager when unexpected error occurs."""
    with patch("app.providers.sql.create_async_engine") as mock_engine:
        mock_engine_instance = AsyncMock()
        mock_engine.return_value = mock_engine_instance
        mock_engine_instance.connect.side_effect = Exception("Unexpected error")

        with pytest.raises(Exception, match="Unexpected error"):
            async with SQLConnectionProvider(config):
                pass


@pytest.mark.asyncio
async def test_query_select_basic():
    """Integration-ish: basic SELECT with in-memory SQLite."""
    test_config = {
        "type": "sqlite",
        "host": "",
        "port": "",
        "user": "",
        "password": "",
        "database": ":memory:",
    }

    class TestSQLConnectionProvider(SQLConnectionProvider):
        def _build_dsn(self, dialect: str) -> str:
            return "sqlite+aiosqlite:///:memory:"

    provider = TestSQLConnectionProvider(test_config)

    async with provider:
        metadata = MetaData()
        users = Table(
            "users",
            metadata,
            Column("id", Integer, primary_key=True),
            Column("name", String),
        )
        await provider.connection.run_sync(metadata.create_all)
        await provider.connection.execute(users.insert().values(id=1, name="Alice"))
        await provider.connection.commit()

        result = await provider.query(from_table="users", select_fields=["id", "name"])
        assert result == [{"id": 1, "name": "Alice"}]


@pytest.mark.asyncio
async def test_query_with_where_clause():
    """Test query with WHERE clause."""
    test_config = {
        "type": "sqlite",
        "host": "",
        "port": "",
        "user": "",
        "password": "",
        "database": ":memory:",
    }

    class TestSQLConnectionProvider(SQLConnectionProvider):
        def _build_dsn(self, dialect: str) -> str:
            return "sqlite+aiosqlite:///:memory:"

    provider = TestSQLConnectionProvider(test_config)

    async with provider:
        metadata = MetaData()
        users = Table(
            "users",
            metadata,
            Column("id", Integer, primary_key=True),
            Column("name", String),
            Column("status", String),
        )
        await provider.connection.run_sync(metadata.create_all)
        await provider.connection.execute(
            users.insert().values(
                [
                    {"id": 1, "name": "Alice", "status": "active"},
                    {"id": 2, "name": "Bob", "status": "inactive"},
                ]
            )
        )
        await provider.connection.commit()

        result = await provider.query(
            from_table="users",
            select_fields=["id", "name"],
            where={"field": "status", "condition": "equals", "value": "active"},
        )
        assert result == [{"id": 1, "name": "Alice"}]


@pytest.mark.asyncio
async def test_query_with_limit():
    """Test query with LIMIT clause."""
    test_config = {
        "type": "sqlite",
        "host": "",
        "port": "",
        "user": "",
        "password": "",
        "database": ":memory:",
    }

    class TestSQLConnectionProvider(SQLConnectionProvider):
        def _build_dsn(self, dialect: str) -> str:
            return "sqlite+aiosqlite:///:memory:"

    provider = TestSQLConnectionProvider(test_config)

    async with provider:
        metadata = MetaData()
        users = Table(
            "users",
            metadata,
            Column("id", Integer, primary_key=True),
            Column("name", String),
        )
        await provider.connection.run_sync(metadata.create_all)
        await provider.connection.execute(
            users.insert().values(
                [
                    {"id": 1, "name": "Alice"},
                    {"id": 2, "name": "Bob"},
                    {"id": 3, "name": "Charlie"},
                ]
            )
        )
        await provider.connection.commit()

        result = await provider.query(
            from_table="users", select_fields=["id", "name"], limit=2
        )
        assert len(result) == 2


@pytest.mark.asyncio
async def test_query_select_all_fields():
    """Test query with select all fields."""
    test_config = {
        "type": "sqlite",
        "host": "",
        "port": "",
        "user": "",
        "password": "",
        "database": ":memory:",
    }

    class TestSQLConnectionProvider(SQLConnectionProvider):
        def _build_dsn(self, dialect: str) -> str:
            return "sqlite+aiosqlite:///:memory:"

    provider = TestSQLConnectionProvider(test_config)

    async with provider:
        metadata = MetaData()
        users = Table(
            "users",
            metadata,
            Column("id", Integer, primary_key=True),
            Column("name", String),
        )
        await provider.connection.run_sync(metadata.create_all)
        await provider.connection.execute(users.insert().values(id=1, name="Alice"))
        await provider.connection.commit()

        result = await provider.query(from_table="users", select_fields=["*"])
        assert result == [{"id": 1, "name": "Alice"}]


@pytest.mark.asyncio
async def test_query_exception_handling(config):
    """Test query method exception handling."""
    provider = SQLConnectionProvider(config)
    provider.connection = AsyncMock()

    # Create a proper mock table structure
    metadata = MetaData()
    mock_table = Table("test_table", metadata, Column("id", Integer))

    # Mock the table loading to return a proper table
    provider._load_table = AsyncMock(return_value=mock_table)

    # Mock the execute to raise an exception
    provider.connection.execute.side_effect = Exception("Query failed")

    with pytest.raises(Exception, match="Query failed"):
        await provider.query(from_table="test", select_fields=["id"])


@pytest.mark.asyncio
async def test_query_safe_serialization(config):
    """Test that query result is safely serialized for JSON."""
    provider = SQLConnectionProvider(config)
    provider.connection = AsyncMock()

    mock_row = {
        "id": 1,
        "created_at": datetime.datetime(2023, 1, 1, 12, 0),
        "amount": decimal.Decimal("12.34"),
        "blob_data": b"binarydata",
        "misc": object(),  # fallback to str
    }

    result_proxy = MagicMock()
    result_proxy.mappings.return_value.all.return_value = [mock_row]
    provider.connection.execute.return_value = result_proxy

    # Bypass actual reflection and return a dummy table
    metadata = MetaData()
    dummy_table = Table(
        "dummy",
        metadata,
        Column("id", Integer),
        Column("created_at", DateTime),
        Column("amount", Numeric),
        Column("blob_data", LargeBinary),
        Column("misc", String),
    )
    provider._load_table = AsyncMock(return_value=dummy_table)
    provider._build_where_clause = MagicMock(return_value=True)

    output = await provider.query(
        from_table="dummy",
        select_fields=["id", "created_at", "amount", "blob_data", "misc"],
    )

    assert output == [
        {
            "id": 1,
            "created_at": "2023-01-01T12:00:00",
            "amount": 12.34,
            "blob_data": base64.b64encode(b"binarydata").decode("utf-8"),
            "misc": str(mock_row["misc"]),
        }
    ]


@pytest.mark.asyncio
async def test_safe_serialize_all_types():
    """Test _safe_serialize with all supported types."""
    provider = SQLConnectionProvider(
        {
            "type": "postgres",
            "host": "localhost",
            "port": 5432,
            "user": "user",
            "password": "pass",
            "database": "testdb",
        }
    )

    # Test bytes
    encoded_hello = base64.b64encode(b"hello").decode("utf-8")
    assert provider._safe_serialize(b"hello") == encoded_hello

    # Test datetime
    dt = datetime.datetime(2023, 1, 1, 12, 0, 0)
    assert provider._safe_serialize(dt) == "2023-01-01T12:00:00"

    # Test date
    date = datetime.date(2023, 1, 1)
    assert provider._safe_serialize(date) == "2023-01-01"

    # Test time
    time = datetime.time(12, 0, 0)
    assert provider._safe_serialize(time) == "12:00:00"

    # Test decimal
    assert provider._safe_serialize(decimal.Decimal("12.34")) == 12.34

    # Test basic types
    assert provider._safe_serialize(123) == 123
    assert provider._safe_serialize(12.34) == 12.34
    assert provider._safe_serialize("hello") == "hello"
    assert provider._safe_serialize(True) is True
    assert provider._safe_serialize(None) is None

    # Test fallback to string
    class CustomType:
        def __str__(self):
            return "custom"

    assert provider._safe_serialize(CustomType()) == "custom"


@pytest.mark.asyncio
async def test_serialize_rows():
    """Test _serialize_rows method."""
    provider = SQLConnectionProvider(
        {
            "type": "postgres",
            "host": "localhost",
            "port": 5432,
            "user": "user",
            "password": "pass",
            "database": "testdb",
        }
    )

    rows = [
        {"id": 1, "name": "Alice", "data": b"binary"},
        {"id": 2, "name": "Bob", "data": b"data"},
    ]

    result = provider._serialize_rows(rows)

    assert result[0]["id"] == 1
    assert result[0]["name"] == "Alice"
    assert result[0]["data"] == base64.b64encode(b"binary").decode("utf-8")
    assert result[1]["id"] == 2
    assert result[1]["name"] == "Bob"
    assert result[1]["data"] == base64.b64encode(b"data").decode("utf-8")


@pytest.mark.asyncio
async def test_insert_basic_sqlite_integration():
    """Integration-ish: basic INSERT (no RETURNING) with in-memory SQLite."""
    test_config = {
        "type": "sqlite",
        "host": "",
        "port": "",
        "user": "",
        "password": "",
        "database": ":memory:",
    }

    class TestSQLConnectionProvider(SQLConnectionProvider):
        def _build_dsn(self, dialect: str) -> str:
            return "sqlite+aiosqlite:///:memory:"

    provider = TestSQLConnectionProvider(test_config)

    async with provider:
        metadata = MetaData()

        # Define table (no unused variable)
        Table(
            "users",
            metadata,
            Column("id", Integer, primary_key=True),
            Column("name", String),
        )

        # Run DDL on a *separate* connection to avoid leaving an open txn
        async with provider.engine.begin() as ddl_conn:
            await ddl_conn.run_sync(metadata.create_all)

        # Now use the provider connection for DML
        res = await provider.insert(into_table="users", values={"id": 2, "name": "Bob"})
        assert res == {"rowcount": 1}

        rows = await provider.query(from_table="users", select_fields=["id", "name"])
        assert {"id": 2, "name": "Bob"} in rows


@pytest.mark.asyncio
async def test_insert_multiple_rows():
    """Test inserting multiple rows."""
    test_config = {
        "type": "sqlite",
        "host": "",
        "port": "",
        "user": "",
        "password": "",
        "database": ":memory:",
    }

    class TestSQLConnectionProvider(SQLConnectionProvider):
        def _build_dsn(self, dialect: str) -> str:
            return "sqlite+aiosqlite:///:memory:"

    provider = TestSQLConnectionProvider(test_config)

    async with provider:
        metadata = MetaData()
        Table(
            "users",
            metadata,
            Column("id", Integer, primary_key=True),
            Column("name", String),
        )

        async with provider.engine.begin() as ddl_conn:
            await ddl_conn.run_sync(metadata.create_all)

        values = [
            {"id": 1, "name": "Alice"},
            {"id": 2, "name": "Bob"},
            {"id": 3, "name": "Charlie"},
        ]
        res = await provider.insert(into_table="users", values=values)
        assert res == {"rowcount": 3}

        rows = await provider.query(from_table="users", select_fields=["id", "name"])
        assert len(rows) == 3


@pytest.mark.asyncio
async def test_insert_with_returning_mock(config):
    """Mocked insert with RETURNING to ensure rows are serialized and returned."""
    provider = SQLConnectionProvider(config)

    # Mock connection and its context manager for .begin()
    provider.connection = AsyncMock()

    class _DummyCM:
        async def __aenter__(self):
            return None

        async def __aexit__(self, exc_type, exc, tb):
            return False

    provider.connection.begin = MagicMock(return_value=_DummyCM())

    # Prepare a dummy table with columns id and name
    metadata = MetaData()
    dummy_table = Table(
        "people",
        metadata,
        Column("id", Integer),
        Column("name", String),
    )
    provider._load_table = AsyncMock(return_value=dummy_table)

    # Mock the DB returning a row from INSERT ... RETURNING ...
    returned_row = {"id": 10, "name": "Carol"}
    result_proxy = MagicMock()
    result_proxy.mappings.return_value.all.return_value = [returned_row]
    # rowcount is typically available but not used when returning is set
    result_proxy.rowcount = 1
    provider.connection.execute.return_value = result_proxy

    out = await provider.insert(
        into_table="people",
        values={"id": 10, "name": "Carol"},
        returning=["id", "name"],
    )

    assert out == [returned_row]  # already JSON-safe (no special types)
    provider.connection.execute.assert_called()  # ensure execution happened


@pytest.mark.asyncio
async def test_insert_with_returning_all_fields(config):
    """Test insert with RETURNING all fields."""
    provider = SQLConnectionProvider(config)

    provider.connection = AsyncMock()

    class _DummyCM:
        async def __aenter__(self):
            return None

        async def __aexit__(self, exc_type, exc, tb):
            return False

    provider.connection.begin = MagicMock(return_value=_DummyCM())

    metadata = MetaData()
    dummy_table = Table(
        "people",
        metadata,
        Column("id", Integer),
        Column("name", String),
    )
    provider._load_table = AsyncMock(return_value=dummy_table)

    returned_row = {"id": 10, "name": "Carol"}
    result_proxy = MagicMock()
    result_proxy.mappings.return_value.all.return_value = [returned_row]
    provider.connection.execute.return_value = result_proxy

    out = await provider.insert(
        into_table="people",
        values={"id": 10, "name": "Carol"},
        returning=["*"],
    )

    assert out == [returned_row]


@pytest.mark.asyncio
async def test_insert_exception_handling(config, caplog):
    """Test insert method exception handling."""
    provider = SQLConnectionProvider(config)

    # Mock the connection and its begin method
    provider.connection = AsyncMock()

    class _DummyCM:
        async def __aenter__(self):
            return None

        async def __aexit__(self, exc_type, exc, tb):
            return False

    provider.connection.begin = MagicMock(return_value=_DummyCM())

    # Mock to raise an exception from _load_table
    provider._load_table = AsyncMock(side_effect=Exception("Insert failed"))

    with pytest.raises(Exception, match="Insert failed"):
        await provider.insert(into_table="test", values={"id": 1})

    # Verify that the error was logged
    assert "Insert execution failed" in caplog.text


@pytest.mark.asyncio
async def test_load_table_with_schema(config):
    """Test loading table with schema qualification."""
    provider = SQLConnectionProvider(config)
    provider.connection = AsyncMock()

    # Mock the run_sync method
    mock_table = MagicMock()
    provider.connection.run_sync = AsyncMock(return_value=mock_table)

    result = await provider._load_table("schema.table_name")

    assert result == mock_table
    provider.connection.run_sync.assert_called_once()


@pytest.mark.asyncio
async def test_load_table_without_schema(config):
    """Test loading table without schema qualification."""
    provider = SQLConnectionProvider(config)
    provider.connection = AsyncMock()

    # Mock the run_sync method
    mock_table = MagicMock()
    provider.connection.run_sync = AsyncMock(return_value=mock_table)

    result = await provider._load_table("table_name")

    assert result == mock_table
    provider.connection.run_sync.assert_called_once()
