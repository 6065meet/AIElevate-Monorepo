"""Unit tests for SQLConnectionProvider."""

import base64
import datetime
import decimal
from contextlib import asynccontextmanager
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from sqlalchemy import (
    Column,
    Date,
    DateTime,
    Integer,
    LargeBinary,
    MetaData,
    Numeric,
    String,
    Table,
    and_,
    or_,
)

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
def async_txn_connection():
    """Return an AsyncMock of a DB connection.

    AsyncMock connection that supports `async with connection.begin(): ...`
    and has a mockable `execute()` returning rowcount by default.
    """
    conn = AsyncMock(name="async_txn_connection")

    # Provide a real async context manager for .begin()
    @asynccontextmanager
    async def _begin_cm():
        yield conn

    # IMPORTANT: begin must be a normal Mock returning the CM object,
    # not an AsyncMock (which would be a coroutine and break `async with`).
    conn.begin = MagicMock(side_effect=_begin_cm)

    # Default execute mock; tests can override as needed
    conn.execute.return_value = MagicMock(rowcount=0)

    return conn


class _SQLiteTestProvider(SQLConnectionProvider):
    def _build_dsn(self, dialect: str) -> str:
        # Always use in-memory SQLite for execution tests
        return "sqlite+aiosqlite:///:memory:"


@pytest.mark.asyncio
async def test_dsn_build_postgres(config):
    """Test building DSN for PostgreSQL."""
    provider = SQLConnectionProvider(config)
    dsn = provider._build_dsn("postgresql+asyncpg")
    assert dsn == "postgresql+asyncpg://user:pass@localhost:5432/testdb"


@pytest.mark.asyncio
async def test_dsn_build_mssql(config):
    """Test building DSN for MSSQL."""
    config["type"] = "mssql"
    provider = SQLConnectionProvider(config)
    dsn = provider._build_dsn("mssql+aioodbc")
    assert (
        dsn
        == "mssql+aioodbc://user:pass@localhost:5432/testdb?driver=ODBC+Driver+18+for+SQL+Server&TrustServerCertificate=yes"
    )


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
async def test_query_select_basic():
    """Test basic query execution with SQLConnectionProvider."""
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

    async def mock_run_sync(fn):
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
        return dummy_table

    provider.connection.run_sync = mock_run_sync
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
async def test_aenter_unsupported_db_type(config):
    """__aenter__ should reject unsupported DB types early."""
    bad = dict(config, type="oracle")
    provider = SQLConnectionProvider(bad)
    with pytest.raises(ValueError) as exc:
        async with provider:
            pass
    assert "Unsupported DB type" in str(exc.value)


@pytest.mark.asyncio
async def test_resolve_columns_star_and_explicit(config):
    """_resolve_columns should return table for '*' and explicit.."""
    provider = SQLConnectionProvider(config)
    metadata = MetaData()
    t = Table("t", metadata, Column("id", Integer), Column("name", String))

    # '*' => whole table
    cols_all = provider._resolve_columns(t, ["*"])
    assert cols_all == [t]

    # explicit names => list of column objects
    cols_some = provider._resolve_columns(t, ["id", "name"])
    assert [c.name for c in cols_some] == ["id", "name"]


@pytest.mark.asyncio
async def test_build_where_clause_complex(config):
    """Exercise shorthand, list/and/or groups, and various operators."""
    provider = SQLConnectionProvider(config)
    md = MetaData()
    users = Table(
        "users",
        md,
        Column("id", Integer),
        Column("name", String),
        Column("status", String),
        Column("role", String),
    )

    # Shorthand dict => AND equality
    expr1 = provider._build_where_clause(users, {"id": 1, "status": "active"})
    assert str(expr1) == str(and_(users.c.id == 1, users.c.status == "active"))

    # List (AND) of objects
    expr2 = provider._build_where_clause(
        users,
        [
            {"field": "role", "condition": "in", "value": ["admin", "staff"]},
            {"field": "status", "condition": "not_equals", "value": "disabled"},
        ],
    )
    expected2 = and_(users.c.role.in_(["admin", "staff"]), users.c.status != "disabled")
    assert str(expr2) == str(expected2)

    # OR group
    expr3 = provider._build_where_clause(
        users,
        {
            "or": [
                {"field": "name", "condition": "ilike", "value": "%al%"},
                {"field": "id", "condition": "between", "value": [10, 20]},
                {"field": "status", "condition": "is_null"},
            ]
        },
    )
    expected3 = or_(
        users.c.name.ilike("%al%"),
        users.c.id.between(10, 20),
        users.c.status.is_(None),
    )
    assert str(expr3) == str(expected3)

    # NOT IN + NOT NULL
    expr4 = provider._build_where_clause(
        users,
        {
            "and": [
                {"field": "role", "condition": "not_in", "value": ["guest", "anon"]},
                {"field": "status", "condition": "not_null"},
            ]
        },
    )
    expected4 = and_(~users.c.role.in_(["guest", "anon"]), users.c.status.is_not(None))
    assert str(expr4) == str(expected4)


@pytest.mark.asyncio
async def test_insert_single_and_bulk_sqlite_executes():
    """Real inserts against in-memory sqlite; check additional logic."""
    cfg = {
        "type": "sqlite",
        "host": "",
        "port": "",
        "user": "",
        "password": "",
        "database": ":memory:",
    }
    provider = _SQLiteTestProvider(cfg)
    async with provider:
        md = MetaData()
        books = Table(
            "books",
            md,
            Column("id", Integer, primary_key=True, autoincrement=True),
            Column("title", String),
        )
        await provider.connection.run_sync(md.create_all)
        # close DDL txn
        await provider.connection.commit()

        # IMPORTANT: avoid reflection (which can autobegin a txn)
        provider._get_table = AsyncMock(return_value=books)

        # single insert => last_inserted_primary_key should be present
        out1 = await provider.insert("books", {"title": "Dune"})
        assert out1["rowcount"] == 1
        assert out1["last_inserted_primary_key"] in ([1], None)

        # bulk insert => no last_inserted_primary_key
        out2 = await provider.insert(
            "books", [{"title": "Neuromancer"}, {"title": "Foundation"}]
        )
        assert out2["rowcount"] == 2
        assert out2["last_inserted_primary_key"] is None

        # verify rows actually present via the public query (sanity)
        rows = await provider.query("books", ["id", "title"])
        titles = sorted([r["title"] for r in rows])
        assert titles == ["Dune", "Foundation", "Neuromancer"]


@pytest.mark.asyncio
async def test_update_and_delete_sqlite_executes():
    """Real UPDATE and DELETE with where/allow_all flags."""
    cfg = {
        "type": "sqlite",
        "host": "",
        "port": "",
        "user": "",
        "password": "",
        "database": ":memory:",
    }
    provider = _SQLiteTestProvider(cfg)
    async with provider:
        md = MetaData()
        users = Table(
            "users",
            md,
            Column("id", Integer, primary_key=True, autoincrement=True),
            Column("name", String),
            Column("status", String),
        )
        await provider.connection.run_sync(md.create_all)
        await provider.connection.commit()

        # Avoid reflection kicking off a txn
        provider._get_table = AsyncMock(return_value=users)

        await provider.insert(
            "users",
            [
                {"name": "Alice", "status": "active"},
                {"name": "Bob", "status": "active"},
            ],
        )

        # UPDATE with WHERE
        upd = await provider.update(
            "users",
            values={"status": "disabled"},
            where={"field": "name", "condition": "equals", "value": "Bob"},
        )
        assert upd["rowcount"] == 1

        # DELETE with WHERE
        dele = await provider.delete(
            "users",
            where={"field": "status", "condition": "equals", "value": "disabled"},
        )
        assert dele["rowcount"] == 1

        # Remaining row is Alice/active
        rows = await provider.query("users", ["name", "status"])
        assert rows == [{"name": "Alice", "status": "active"}]


@pytest.mark.asyncio
async def test_update_delete_without_where_guard(config, async_txn_connection):
    """update/delete should refuse when where is None unless allow_all=True."""
    provider = SQLConnectionProvider(config)
    provider.connection = async_txn_connection  # transactions stay ON

    # Guard checks
    with pytest.raises(ValueError) as e1:
        await provider.update("tbl", values={"x": 1}, where=None)
    assert "Refusing to UPDATE without WHERE" in str(e1.value)

    with pytest.raises(ValueError) as e2:
        await provider.delete("tbl", where=None)
    assert "Refusing to DELETE without WHERE" in str(e2.value)

    # allow_all=True bypasses the guard; ensure it runs through the transaction block
    provider._get_table = AsyncMock()
    provider._get_table.return_value = Table("t", MetaData(), Column("x", Integer))

    # Simulate DB returning rowcount=3
    exec_result = MagicMock(rowcount=3)
    provider.connection.execute.return_value = exec_result

    ok_upd = await provider.update("t", values={"x": 2}, where=None, allow_all=True)
    assert ok_upd["rowcount"] == 3
    provider.connection.begin.assert_called()  # transaction used

    ok_del = await provider.delete("t", where=None, allow_all=True)
    assert ok_del["rowcount"] == 3
    assert provider.connection.begin.call_count >= 2  # both ops used a txn


@pytest.mark.asyncio
async def test_insert_with_returning_serialization_mock(config):
    """When RETURNING is used, results should be serialized via _serialize_rows."""
    provider = SQLConnectionProvider(config)
    provider.connection = AsyncMock()

    md = MetaData()
    t = Table("things", md, Column("id", Integer), Column("name", String))
    provider._get_table = AsyncMock(return_value=t)

    # Simulate one returned row mapping
    returned = [{"id": 7, "name": "Widget"}]
    result_proxy = MagicMock()
    result_proxy.mappings.return_value.all.return_value = returned
    provider.connection.execute.return_value = result_proxy

    out = await provider.insert(
        "things",
        values={"name": "Widget"},
        returning=["id", "name"],
        use_transaction=False,  # don't invoke a transaction context in this unit test
    )
    assert out == [{"id": 7, "name": "Widget"}]


@pytest.mark.asyncio
async def test_query_with_where_and_limit_real_sqlite():
    """Query respects where-clause building and limit."""
    cfg = {
        "type": "sqlite",
        "host": "",
        "port": "",
        "user": "",
        "password": "",
        "database": ":memory:",
    }
    provider = _SQLiteTestProvider(cfg)
    async with provider:
        md = MetaData()
        events = Table(
            "events",
            md,
            Column("id", Integer, primary_key=True, autoincrement=True),
            Column("name", String),
            Column("d", Date),
        )
        await provider.connection.run_sync(md.create_all)
        await provider.connection.commit()

        # Avoid reflection (and the implicit txn it triggers)
        provider._get_table = AsyncMock(return_value=events)

        await provider.insert(
            "events",
            [
                {"name": "A", "d": datetime.date(2024, 1, 1)},
                {"name": "AA", "d": datetime.date(2024, 1, 2)},
                {"name": "B", "d": datetime.date(2024, 1, 3)},
            ],
        )

        rows = await provider.query(
            from_table="events",
            select_fields=["id", "name"],
            where={"field": "name", "condition": "like", "value": "A%"},
            limit=2,
        )
        assert [r["name"] for r in rows] == ["A", "AA"]


@pytest.mark.asyncio
async def test___aexit___handles_none_engine_and_connection(config):
    """__aexit__ should be safe when engine/connection were never opened."""
    provider = SQLConnectionProvider(config)
    # no __aenter__ used; both attributes are None
    await provider.__aexit__(None, None, None)  # should not raise


@pytest.mark.asyncio
async def test_resolve_columns_when_empty_list_returns_table(config):
    """_resolve_columns should return [table] when select_fields is empty."""
    provider = SQLConnectionProvider(config)
    md = MetaData()
    t = Table("t", md, Column("id", Integer), Column("name", String))
    cols = provider._resolve_columns(t, [])
    assert cols == [t]


@pytest.mark.asyncio
async def test_safe_serialize_all_branches(config):
    """Exercise _safe_serialize for all supported types."""
    provider = SQLConnectionProvider(config)

    b = provider._safe_serialize(b"hi")
    dt = provider._safe_serialize(datetime.datetime(2024, 5, 6, 7, 8, 9))
    d = provider._safe_serialize(datetime.date(2024, 5, 6))
    tm = provider._safe_serialize(datetime.time(7, 8, 9))
    dec = provider._safe_serialize(decimal.Decimal("12.30"))
    i = provider._safe_serialize(3)
    f = provider._safe_serialize(3.5)
    s = provider._safe_serialize("x")
    bl = provider._safe_serialize(True)
    nn = provider._safe_serialize(None)

    class _X:
        def __str__(self):  # trigger fallback
            return "X!"

    fb = provider._safe_serialize(_X())

    assert b == base64.b64encode(b"hi").decode()
    assert dt == "2024-05-06T07:08:09"
    assert d == "2024-05-06"
    assert tm == "07:08:09"
    assert dec == 12.3
    assert i == 3 and f == 3.5 and s == "x" and bl is True and nn is None
    assert fb == "X!"


@pytest.mark.asyncio
async def test_build_where_clause_unknown_operator_defaults_to_equals(config):
    """Unknown condition should behave as equals."""
    provider = SQLConnectionProvider(config)
    md = MetaData()
    t = Table("t", md, Column("id", Integer))
    expr = provider._build_where_clause(
        t, {"field": "id", "condition": "weird", "value": 5}
    )
    assert str(expr) == str(t.c.id == 5)


@pytest.mark.asyncio
async def test_build_where_clause_ilike_handles_non_text_columns(config):
    """When 'ilike' is requested, use .ilike if available, with fallback."""
    provider = SQLConnectionProvider(config)
    md = MetaData()
    t = Table("t", md, Column("num", Integer))

    expr = provider._build_where_clause(
        t, {"field": "num", "condition": "ilike", "value": "%1%"}
    )

    # Portable expectation: pick ilike if the column supports it, else like
    if hasattr(t.c.num, "ilike"):
        expected = t.c.num.ilike("%1%")
    else:
        expected = t.c.num.like("%1%")

    assert str(expr) == str(expected)


@pytest.mark.asyncio
async def test_build_where_clause_between_invalid_returns_column(config):
    """'between' with a bad value should return the column expression (no-op)."""
    provider = SQLConnectionProvider(config)
    md = MetaData()
    t = Table("t", md, Column("id", Integer))
    expr = provider._build_where_clause(
        t, {"field": "id", "condition": "between", "value": [1]}
    )
    assert str(expr) == str(t.c.id)  # returned the column itself


@pytest.mark.asyncio
async def test_build_where_in_and_not_in_with_scalar_values(config):
    """'in' and 'not_in' should normalize a scalar into a 1-item sequence."""
    provider = SQLConnectionProvider(config)
    md = MetaData()
    t = Table("t", md, Column("id", Integer))

    expr_in = provider._build_where_clause(
        t, {"field": "id", "condition": "in", "value": 5}
    )
    expr_not_in = provider._build_where_clause(
        t, {"field": "id", "condition": "not_in", "value": 7}
    )

    expected_in = t.c.id.in_([5])
    expected_not_in = ~t.c.id.in_([7])

    assert str(expr_in) == str(expected_in)
    assert str(expr_not_in) == str(expected_not_in)


@pytest.mark.asyncio
async def test_update_with_returning_serialization_mock(config):
    """UPDATE with RETURNING should pass through _serialize_rows."""
    provider = SQLConnectionProvider(config)
    provider.connection = AsyncMock()

    md = MetaData()
    t = Table("items", md, Column("id", Integer), Column("name", String))
    provider._get_table = AsyncMock(return_value=t)

    result_proxy = MagicMock()
    result_proxy.mappings.return_value.all.return_value = [{"id": 1, "name": "A"}]
    provider.connection.execute.return_value = result_proxy

    out = await provider.update(
        "items",
        values={"name": "B"},
        where={"field": "id", "condition": "equals", "value": 1},
        returning=["id", "name"],
        use_transaction=False,
    )
    assert out == [{"id": 1, "name": "A"}]


@pytest.mark.asyncio
async def test_delete_with_returning_serialization_mock(config):
    """DELETE with RETURNING should pass through _serialize_rows."""
    provider = SQLConnectionProvider(config)
    provider.connection = AsyncMock()

    md = MetaData()
    t = Table("items", md, Column("id", Integer), Column("name", String))
    provider._get_table = AsyncMock(return_value=t)

    result_proxy = MagicMock()
    result_proxy.mappings.return_value.all.return_value = [{"id": 3, "name": "C"}]
    provider.connection.execute.return_value = result_proxy

    out = await provider.delete(
        "items",
        where={"field": "id", "condition": "equals", "value": 3},
        returning=["id", "name"],
        use_transaction=False,
    )
    assert out == [{"id": 3, "name": "C"}]
