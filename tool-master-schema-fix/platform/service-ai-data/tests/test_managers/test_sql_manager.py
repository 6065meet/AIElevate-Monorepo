# tests/test_managers/test_sql_runner_manager.py
"""Unit tests for the SQLRunnerManager."""

from contextlib import asynccontextmanager
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi import HTTPException
from httpx import HTTPStatusError, Request, Response
from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceUnavailable,
)

from app.managers.sql_manager import SQLPolicy, SQLRunnerManager, SQLValidationError
from app.models.sql import SQLRunRequest
from app.services.sql_service import SQLAConnectionInfo, SQLRunnerService


@pytest.fixture
def mock_sql_service():
    """Mock SQLRunnerService."""
    svc = MagicMock(spec=SQLRunnerService)
    svc.get_or_create_engine = MagicMock(return_value=object())
    svc.apply_session_guardrails = AsyncMock()
    svc.execute_text = AsyncMock(return_value=(["a"], [{"a": 1}], False))
    return svc


@pytest.fixture
def mock_connections_client():
    """Mock ConnectionsServiceClient."""
    client = MagicMock()
    client.get_connection = AsyncMock()
    return client


@pytest.fixture
def manager(mock_sql_service, mock_connections_client):
    """SQLRunnerManager with mocked dependencies."""
    return SQLRunnerManager(
        sql_service=mock_sql_service,
        connections_client=mock_connections_client,
        policy=SQLPolicy(require_limit=True, max_limit=50_000, max_sql_chars=100_000),
    )


def _sql_connection_payload(**overrides):
    base = {
        "id": "conn-123",
        "type": "sql",
        "config": {
            "host": "localhost",
            "port": 1433,
            "user": "u",
            "password": "p",
            "database": "db",
        },
    }
    base.update(overrides)
    return base


def _http_status_error(
    status_code: int, json_body: dict | None = None
) -> HTTPStatusError:
    """Create an httpx.HTTPStatusError with a response containing optional JSON."""
    req = Request("GET", "http://connections/api/v1/connections/conn-123")
    resp = Response(status_code=status_code, json=json_body or {}, request=req)
    return HTTPStatusError(f"{status_code} error", request=req, response=resp)


# -----------------------
# Connections integration
# -----------------------


@pytest.mark.asyncio
class TestLoadConnectionInfo:
    """Tests for _load_sqlalchemy_connection_info method."""

    async def test_load_connection_success(self, manager, mock_connections_client):
        """Successful loading of SQLAlchemy connection info."""
        mock_connections_client.get_connection.return_value = _sql_connection_payload()

        info = await manager._load_sqlalchemy_connection_info("conn-123")

        assert isinstance(info, SQLAConnectionInfo)
        assert info.dialect == "mssql+aioodbc"
        assert info.host == "localhost"
        assert info.port == 1433
        assert info.user == "u"
        assert info.password == "p"
        assert info.database == "db"

        mock_connections_client.get_connection.assert_awaited_once_with("conn-123")

    async def test_load_connection_non_sql_type_400(
        self, manager, mock_connections_client
    ):
        """Non-SQL connection types are rejected with 400."""
        mock_connections_client.get_connection.return_value = {
            "id": "conn-123",
            "type": "api",
            "config": {
                "url": "https://example.com",
                "auth": {"type": "bearer", "token": "token"},
            },
        }

        with pytest.raises(HTTPException) as exc:
            await manager._load_sqlalchemy_connection_info("conn-123")

        assert exc.value.status_code == 400
        assert "only 'sql' is supported" in exc.value.detail

    async def test_load_connection_missing_config_fields_400(
        self, manager, mock_connections_client
    ):
        """Missing SQL config fields are rejected with 400."""
        bad = _sql_connection_payload()
        bad["config"].pop("host")
        bad["config"].pop("database")
        mock_connections_client.get_connection.return_value = bad

        with pytest.raises(HTTPException) as exc:
            await manager._load_sqlalchemy_connection_info("conn-123")

        assert exc.value.status_code == 400
        assert "missing fields" in exc.value.detail
        assert "host" in exc.value.detail
        assert "database" in exc.value.detail

    async def test_load_connection_connections_service_unavailable_502(
        self, manager, mock_connections_client
    ):
        """ConnectionsServiceUnavailable maps to 502."""
        mock_connections_client.get_connection.side_effect = (
            ConnectionsServiceUnavailable("down")
        )

        with pytest.raises(HTTPException) as exc:
            await manager._load_sqlalchemy_connection_info("conn-123")

        assert exc.value.status_code == 502
        assert "Connections service unavailable" in exc.value.detail

    async def test_load_connection_http_404_passthrough(
        self, manager, mock_connections_client
    ):
        """Upstream 404 maps to 404 (connection not found)."""
        mock_connections_client.get_connection.side_effect = _http_status_error(
            404, {"detail": "Document 'dsadsa' not found"}
        )

        with pytest.raises(HTTPException) as exc:
            await manager._load_sqlalchemy_connection_info("dsadsa")

        assert exc.value.status_code == 404
        assert "not found" in exc.value.detail.lower()

    async def test_load_connection_http_404_without_detail_uses_fallback(
        self, manager, mock_connections_client
    ):
        """Upstream 404 without JSON detail uses a reasonable fallback message."""
        mock_connections_client.get_connection.side_effect = _http_status_error(404, {})

        with pytest.raises(HTTPException) as exc:
            await manager._load_sqlalchemy_connection_info("missing-id")

        assert exc.value.status_code == 404
        assert "not found" in exc.value.detail.lower()

    async def test_load_connection_http_400_maps_to_400_with_detail(
        self, manager, mock_connections_client
    ):
        """Upstream 4xx (non-404) maps to 400 with upstream detail when present."""
        mock_connections_client.get_connection.side_effect = _http_status_error(
            400, {"detail": "bad request upstream"}
        )

        with pytest.raises(HTTPException) as exc:
            await manager._load_sqlalchemy_connection_info("conn-123")

        assert exc.value.status_code == 400
        assert "bad request upstream" in exc.value.detail

    async def test_load_connection_http_403_maps_to_400_default_detail(
        self, manager, mock_connections_client
    ):
        """Upstream 4xx (non-404) maps to 400 with default message if no detail."""
        mock_connections_client.get_connection.side_effect = _http_status_error(403, {})

        with pytest.raises(HTTPException) as exc:
            await manager._load_sqlalchemy_connection_info("conn-123")

        assert exc.value.status_code == 400
        assert "invalid request" in exc.value.detail.lower()

    async def test_load_connection_http_500_maps_to_502(
        self, manager, mock_connections_client
    ):
        """Upstream 5xx maps to 502."""
        mock_connections_client.get_connection.side_effect = _http_status_error(
            500, {"detail": "boom"}
        )

        with pytest.raises(HTTPException) as exc:
            await manager._load_sqlalchemy_connection_info("conn-123")

        assert exc.value.status_code == 502
        assert "Connections service error" in exc.value.detail

    async def test_load_connection_unexpected_exception_maps_to_502(
        self, manager, mock_connections_client
    ):
        """Unexpected exceptions map to 502."""
        mock_connections_client.get_connection.side_effect = RuntimeError("weird")

        with pytest.raises(HTTPException) as exc:
            await manager._load_sqlalchemy_connection_info("conn-123")

        assert exc.value.status_code == 502
        assert "Connections service unavailable" in exc.value.detail


# -----------------------
# SQL validation helpers
# -----------------------


class TestValidateSingleReadonlyStatement:
    """Tests for _validate_single_readonly_statement method."""

    def test_reject_too_large(self, manager):
        """Test that overly large SQL is rejected."""
        big_sql = "S" * (manager._policy.max_sql_chars + 1)
        with pytest.raises(SQLValidationError) as exc:
            manager._validate_single_readonly_statement(big_sql, read_dialect="tsql")
        assert "too large" in str(exc.value).lower()

    def test_reject_parse_error(self, manager):
        """Test that SQL with parse errors is rejected."""
        with pytest.raises(SQLValidationError) as exc:
            manager._validate_single_readonly_statement(
                "SELECT FROM", read_dialect="tsql"
            )
        assert "parse error" in str(exc.value).lower()

    def test_reject_multiple_statements(self, manager):
        """Test that multiple statements are rejected."""
        with pytest.raises(SQLValidationError) as exc:
            manager._validate_single_readonly_statement(
                "SELECT 1; SELECT 2", read_dialect="tsql"
            )
        assert "only one" in str(exc.value).lower()

    def test_reject_non_select(self, manager):
        """Test that non-SELECT statements are rejected."""
        with pytest.raises(SQLValidationError) as exc:
            manager._validate_single_readonly_statement(
                "CREATE TABLE x (a INT)", read_dialect="tsql"
            )
        assert "only read-only select" in str(exc.value).lower()

    def test_reject_disallowed_dml(self, manager):
        """Test that disallowed DML statements are rejected."""
        with pytest.raises(SQLValidationError) as exc:
            manager._validate_single_readonly_statement(
                "DELETE FROM t", read_dialect="tsql"
            )
        assert "only read-only select" in str(exc.value).lower()

    def test_reject_select_into(self, manager):
        """Test that SELECT INTO is rejected."""
        with pytest.raises(SQLValidationError) as exc:
            manager._validate_single_readonly_statement(
                "SELECT 1 INTO temp_table", read_dialect="tsql"
            )
        assert "select into" in str(exc.value).lower()


# -----------------------
# Helper methods coverage
# -----------------------


class TestHelpers:
    """Tests for various helper methods."""

    def test_dialect_for_sqlglot_mappings(self, manager):
        """Test _dialect_for_sqlglot mappings."""
        assert manager._dialect_for_sqlglot("mssql+aioodbc") == "tsql"
        assert manager._dialect_for_sqlglot("postgresql+asyncpg") == "postgres"
        assert manager._dialect_for_sqlglot("mysql+aiomysql") == "mysql"
        assert manager._dialect_for_sqlglot("mariadb+aiomysql") == "mysql"
        assert manager._dialect_for_sqlglot("sqlite+aiosqlite") == "sqlite"
        assert manager._dialect_for_sqlglot("something-else") == "ansi"

    def test_has_row_cap_detects_limit(self, manager):
        """Test _has_row_cap detects LIMIT clause."""
        tree = manager._validate_single_readonly_statement(
            "SELECT 1 LIMIT 5", read_dialect="sqlite"
        )
        assert manager._has_row_cap(tree) is True  # LIMIT

    def test_inject_row_cap_tsql_select_distinct_adds_top(self, manager):
        """Test TOP injection for SELECT DISTINCT."""
        tree = manager._validate_single_readonly_statement(
            "SELECT DISTINCT a FROM t", read_dialect="tsql"
        )
        sql = manager._inject_row_cap(tree, read_dialect="tsql", limit=7)
        assert "TOP (7)" in sql.upper()
        # ensures DISTINCT stays present
        assert "DISTINCT" in sql.upper()

    def test_inject_row_cap_tsql_noop_when_top_present(self, manager):
        """Test TOP detection prevents double-injection."""
        tree = manager._validate_single_readonly_statement(
            "SELECT TOP (3) 1 AS a", read_dialect="tsql"
        )
        sql = manager._inject_row_cap(tree, read_dialect="tsql", limit=7)
        # should not override the existing TOP
        assert "TOP 3" in sql.upper()

    def test_inject_row_cap_non_tsql_sets_limit(self, manager):
        """Test LIMIT injection for non-TSQL dialects."""
        tree = manager._validate_single_readonly_statement(
            "SELECT 1", read_dialect="sqlite"
        )
        sql = manager._inject_row_cap(tree, read_dialect="sqlite", limit=9)

        # Don't assert exact formatting; assert we added a row-cap construct.
        assert "LIMIT" in sql.upper()

        # And validate the injected SQL still parses as a single read-only statement.
        tree2 = manager._validate_single_readonly_statement(sql, read_dialect="sqlite")
        assert manager._has_row_cap(tree2) is True


# -----------------------
# run() behavior
# -----------------------


@pytest.mark.asyncio
class TestRun:
    """Tests for run method."""

    async def test_run_success_with_existing_row_cap(
        self, manager, mock_sql_service, mock_connections_client
    ):
        """Successful run with existing row cap in SQL."""
        mock_connections_client.get_connection.return_value = _sql_connection_payload()

        mock_conn = MagicMock()

        @asynccontextmanager
        async def _begin():
            yield

        mock_conn.begin = MagicMock(return_value=_begin())

        async def _connect(_engine):
            yield mock_conn

        mock_sql_service.connect = _connect

        req = SQLRunRequest(
            connection_id="conn-123",
            sql="SELECT TOP (10) 1 AS a",
            params={},
            limit=10,
            timeout_ms=1000,
            explain=False,
        )

        resp = await manager.run(req)

        assert resp.rowcount == 1
        assert resp.columns == ["a"]
        assert resp.rows == [{"a": 1}]
        assert resp.truncated is False

        mock_sql_service.get_or_create_engine.assert_called_once()
        mock_sql_service.apply_session_guardrails.assert_awaited_once_with(
            mock_conn, dialect_name="mssql+aioodbc", timeout_ms=1000
        )
        mock_sql_service.execute_text.assert_awaited_once()
        _, kwargs = mock_sql_service.execute_text.call_args
        assert kwargs["params"] == {}
        assert kwargs["limit"] == 10
        assert "TOP" in kwargs["sql"].upper()

    async def test_run_injects_row_cap_when_missing(
        self, manager, mock_sql_service, mock_connections_client
    ):
        """Test that run() injects row cap when missing from SQL."""
        mock_connections_client.get_connection.return_value = _sql_connection_payload()

        mock_conn = MagicMock()

        @asynccontextmanager
        async def _begin():
            yield

        mock_conn.begin = MagicMock(return_value=_begin())

        async def _connect(_engine):
            yield mock_conn

        mock_sql_service.connect = _connect

        req = SQLRunRequest(
            connection_id="conn-123",
            sql="SELECT 1 AS a",
            params={},
            limit=7,
            timeout_ms=1000,
            explain=False,
        )

        await manager.run(req)

        _, kwargs = mock_sql_service.execute_text.call_args
        assert kwargs["limit"] == 7
        sql_up = kwargs["sql"].upper()
        assert ("TOP" in sql_up) or ("LIMIT" in sql_up) or ("FETCH" in sql_up)

    async def test_run_explain_mssql_raises_400(self, manager, mock_connections_client):
        """EXPLAIN for SQL Server raises 400 as unsupported."""
        mock_connections_client.get_connection.return_value = _sql_connection_payload()

        req = SQLRunRequest(
            connection_id="conn-123",
            sql="SELECT 1",
            params={},
            limit=10,
            timeout_ms=1000,
            explain=True,
        )

        with pytest.raises(HTTPException) as exc:
            await manager.run(req)

        assert exc.value.status_code == 400
        assert "EXPLAIN is not supported for SQL Server" in exc.value.detail

    async def test_run_requires_row_cap_if_injection_fails(
        self, manager, mock_connections_client, mock_sql_service, monkeypatch
    ):
        """If row cap injection fails to add a cap, run() raises 400 if required."""
        mock_connections_client.get_connection.return_value = _sql_connection_payload()

        # Make injection "fail" by returning cap-less SQL
        monkeypatch.setattr(
            manager, "_inject_row_cap", lambda *args, **kwargs: "SELECT 1"
        )

        req = SQLRunRequest(
            connection_id="conn-123",
            sql="SELECT 1",
            params={},
            limit=10,
            timeout_ms=1000,
            explain=False,
        )

        with pytest.raises(HTTPException) as exc:
            await manager.run(req)

        assert exc.value.status_code == 400
        assert "row cap required" in exc.value.detail.lower()

        mock_sql_service.get_or_create_engine.assert_not_called()
        mock_sql_service.execute_text.assert_not_called()

    async def test_run_returns_500_if_no_connection_yielded(
        self, manager, mock_connections_client, mock_sql_service
    ):
        """If the service connect() generator yields nothing, run() returns 500."""
        mock_connections_client.get_connection.return_value = _sql_connection_payload()

        async def _connect(_engine):
            if False:  # pragma: no cover
                yield None

        mock_sql_service.connect = _connect

        req = SQLRunRequest(
            connection_id="conn-123",
            sql="SELECT TOP (1) 1",
            params={},
            limit=10,
            timeout_ms=1000,
            explain=False,
        )

        with pytest.raises(HTTPException) as exc:
            await manager.run(req)

        assert exc.value.status_code == 500
        assert "Failed to acquire a database connection" in exc.value.detail
