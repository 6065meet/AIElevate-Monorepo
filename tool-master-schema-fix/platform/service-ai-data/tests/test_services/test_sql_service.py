"""Unit tests for SQLRunnerService."""

import datetime
import decimal
from unittest.mock import AsyncMock, Mock

import pytest

import app.services.sql_service as sql_mod
from app.services.sql_service import SQLAConnectionInfo, SQLRunnerService


@pytest.fixture
def info_mssql():
    """SQLAConnectionInfo for MSSQL with trust_server_certificate=True."""
    return SQLAConnectionInfo(
        dialect="mssql+aioodbc",
        host="dbhost",
        port=1433,
        user="user",
        password="pass",
        database="dbname",
        odbc_driver="ODBC Driver 18 for SQL Server",
        trust_server_certificate=True,
    )


def test_build_dsn_mssql_trust_yes(info_mssql):
    """Test DSN building for MSSQL with trust_server_certificate=True."""
    svc = SQLRunnerService()
    dsn = svc._build_dsn(info_mssql)  # noqa: SLF001

    assert dsn.startswith("mssql+aioodbc:///?odbc_connect=")

    # decoded assertions (URL-encoded string)
    assert "DRIVER%3D%7BODBC+Driver+18+for+SQL+Server%7D" in dsn
    assert "SERVER%3Ddbhost%2C1433" in dsn
    assert "DATABASE%3Ddbname" in dsn
    assert "UID%3Duser" in dsn
    assert "Encrypt%3Dyes" in dsn
    assert "TrustServerCertificate%3Dyes" in dsn


def test_build_dsn_mssql_trust_no(info_mssql):
    """Test DSN building for MSSQL with trust_server_certificate=False."""
    svc = SQLRunnerService()
    info2 = SQLAConnectionInfo(
        **{**info_mssql.__dict__, "trust_server_certificate": False}  # type: ignore[attr-defined]
    )

    dsn = svc._build_dsn(info2)  # noqa: SLF001

    assert dsn.startswith("mssql+aioodbc:///?odbc_connect=")
    assert "TrustServerCertificate%3Dno" in dsn


def test_get_or_create_engine_caches(monkeypatch, info_mssql):
    """Test get_or_create_engine caches engines by cache key."""
    # Patch create_async_engine on module-under-test namespace
    fake_engine = Mock(name="AsyncEngine")
    create = Mock(return_value=fake_engine)
    monkeypatch.setattr(sql_mod, "create_async_engine", create)

    svc = SQLRunnerService(engine_echo=True)

    e1 = svc.get_or_create_engine("k1", info_mssql)
    e2 = svc.get_or_create_engine("k1", info_mssql)

    assert e1 is fake_engine
    assert e2 is fake_engine
    create.assert_called_once()

    _, kwargs = create.call_args
    assert kwargs["echo"] is True
    assert kwargs["pool_pre_ping"] is True
    assert kwargs["future"] is True


@pytest.mark.asyncio
async def test_dispose_engine_removes_and_disposes(monkeypatch, info_mssql):
    """Test dispose_engine disposes and removes engine from cache."""
    fake_engine = Mock(name="AsyncEngine")
    fake_engine.dispose = AsyncMock()

    create = Mock(return_value=fake_engine)
    monkeypatch.setattr(sql_mod, "create_async_engine", create)

    svc = SQLRunnerService()
    _ = svc.get_or_create_engine("k1", info_mssql)

    await svc.dispose_engine("k1")

    fake_engine.dispose.assert_awaited_once()
    # ensure removed from cache; second dispose is no-op
    await svc.dispose_engine("k1")
    fake_engine.dispose.assert_awaited_once()


@pytest.mark.asyncio
async def test_connect_yields_and_closes():
    """Test connect yields connection and closes it afterwards."""
    svc = SQLRunnerService()

    fake_conn = AsyncMock(name="AsyncConnection")
    fake_engine = AsyncMock(name="AsyncEngine")
    fake_engine.connect = AsyncMock(return_value=fake_conn)

    seen = None
    async for conn in svc.connect(fake_engine):
        seen = conn
        assert conn is fake_conn

    assert seen is fake_conn
    fake_engine.connect.assert_awaited_once()
    fake_conn.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_apply_session_guardrails_mssql_executes_lock_timeout(monkeypatch):
    """Test apply_session_guardrails sets LOCK_TIMEOUT for MSSQL."""
    svc = SQLRunnerService()
    conn = AsyncMock(name="AsyncConnection")

    await svc.apply_session_guardrails(
        conn, dialect_name="mssql+aioodbc", timeout_ms=1234
    )

    # Should execute SET LOCK_TIMEOUT 2000
    conn.execute.assert_awaited()
    executed_stmt = conn.execute.call_args.args[0]
    # executed_stmt is a SQLAlchemy TextClause; str(...) includes the sql
    assert "LOCK_TIMEOUT" in str(executed_stmt).upper()


@pytest.mark.asyncio
async def test_apply_session_guardrails_swallows_exceptions():
    """Test apply_session_guardrails swallows exceptions from setting guardrails."""
    svc = SQLRunnerService()
    conn = AsyncMock(name="AsyncConnection")
    conn.execute.side_effect = Exception("boom")

    # Should not raise
    await svc.apply_session_guardrails(
        conn, dialect_name="mssql+aioodbc", timeout_ms=1000
    )


@pytest.mark.asyncio
async def test_execute_text_enforces_limit_and_truncated(monkeypatch):
    """Test execute_text enforces limit and indicates truncation."""
    svc = SQLRunnerService()

    # Mock result object returned by conn.execute()
    # result.keys() -> list of columns
    # result.mappings().fetchmany(n) -> list of mapping rows
    class _FakeMappings:
        def __init__(self, rows):
            self._rows = rows

        def fetchmany(self, n):
            # Return all rows as if DB returned them; execute_text caps itself
            return self._rows

    class _FakeResult:
        def __init__(self, cols, rows):
            self._cols = cols
            self._rows = rows

        def keys(self):
            return self._cols

        def mappings(self):
            return _FakeMappings(self._rows)

    fake_rows = [{"a": 1}, {"a": 2}, {"a": 3}]
    conn = AsyncMock(name="AsyncConnection")
    conn.execute = AsyncMock(return_value=_FakeResult(["a"], fake_rows))

    cols, rows, truncated = await svc.execute_text(
        conn, sql="SELECT 1", params={}, limit=2
    )

    assert cols == ["a"]
    assert rows == [{"a": 1}, {"a": 2}]
    assert truncated is True

    # Ensure execute called with a TextClause
    called_stmt = conn.execute.call_args.args[0]
    assert "SELECT" in str(called_stmt).upper()


@pytest.mark.asyncio
async def test_execute_text_not_truncated_when_under_limit():
    """Test execute_text indicates not truncated when under limit."""
    svc = SQLRunnerService()

    class _FakeMappings:
        def __init__(self, rows):
            self._rows = rows

        def fetchmany(self, n):
            return self._rows

    class _FakeResult:
        def __init__(self, cols, rows):
            self._cols = cols
            self._rows = rows

        def keys(self):
            return self._cols

        def mappings(self):
            return _FakeMappings(self._rows)

    conn = AsyncMock()
    conn.execute = AsyncMock(return_value=_FakeResult(["a"], [{"a": 9}]))

    cols, rows, truncated = await svc.execute_text(
        conn, sql="SELECT 9 AS a", params={}, limit=10
    )

    assert cols == ["a"]
    assert rows == [{"a": 9}]
    assert truncated is False


def test_safe_serialize_bytes_datetime_decimal_and_fallback():
    """Test _safe_serialize handles bytes, datetime, decimal, and fallback."""
    svc = SQLRunnerService()

    assert svc._safe_serialize(b"\x01\x02") == "AQI="  # noqa: SLF001

    dt = datetime.datetime(2025, 1, 1, 12, 30, 0)
    assert svc._safe_serialize(dt) == "2025-01-01T12:30:00"  # noqa: SLF001

    d = decimal.Decimal("12.34")
    assert svc._safe_serialize(d) == 12.34  # noqa: SLF001

    class X:
        def __str__(self):
            return "X!"

    assert svc._safe_serialize(X()) == "X!"  # noqa: SLF001
