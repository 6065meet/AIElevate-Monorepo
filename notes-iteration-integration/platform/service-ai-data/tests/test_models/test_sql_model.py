# tests/test_models/test_sql_runner_models.py
"""Unit tests for SQL runner Pydantic models."""

import pytest
from pydantic import ValidationError

from app.models.sql import MessageResponse, SQLRunRequest, SQLRunResponse


class TestSQLRunRequest:
    """Tests for SQLRunRequest model."""

    def test_defaults_applied(self):
        """Test that default values are applied correctly."""
        req = SQLRunRequest(connection_id="conn-1", sql="SELECT 1")

        assert req.connection_id == "conn-1"
        assert req.sql == "SELECT 1"
        assert req.params == {}
        assert req.limit == 5000
        assert req.timeout_ms == 10_000
        assert req.explain is False

    def test_params_default_factory_isolated(self):
        """Test that params default factory creates isolated dicts."""
        req1 = SQLRunRequest(connection_id="conn-1", sql="SELECT 1")
        req2 = SQLRunRequest(connection_id="conn-2", sql="SELECT 2")
        req1.params["x"] = 1
        assert req2.params == {}  # ensure not shared

    def test_connection_id_min_length(self):
        """Test connection_id minimum length validation."""
        with pytest.raises(ValidationError):
            SQLRunRequest(connection_id="", sql="SELECT 1")

    def test_connection_id_max_length(self):
        """Test connection_id maximum length validation."""
        with pytest.raises(ValidationError):
            SQLRunRequest(connection_id="x" * 201, sql="SELECT 1")

    def test_sql_min_length(self):
        """Test sql minimum length validation."""
        with pytest.raises(ValidationError):
            SQLRunRequest(connection_id="conn-1", sql="")

    def test_sql_max_length(self):
        """Test sql maximum length validation."""
        with pytest.raises(ValidationError):
            SQLRunRequest(connection_id="conn-1", sql="S" * 100_001)

    def test_limit_bounds(self):
        """Test limit field bounds validation."""
        with pytest.raises(ValidationError):
            SQLRunRequest(connection_id="conn-1", sql="SELECT 1", limit=0)
        with pytest.raises(ValidationError):
            SQLRunRequest(connection_id="conn-1", sql="SELECT 1", limit=50_001)

        ok = SQLRunRequest(connection_id="conn-1", sql="SELECT 1", limit=1)
        assert ok.limit == 1

    def test_timeout_ms_bounds(self):
        """Test timeout_ms field bounds validation."""
        with pytest.raises(ValidationError):
            SQLRunRequest(connection_id="conn-1", sql="SELECT 1", timeout_ms=99)
        with pytest.raises(ValidationError):
            SQLRunRequest(connection_id="conn-1", sql="SELECT 1", timeout_ms=60_001)

        ok = SQLRunRequest(connection_id="conn-1", sql="SELECT 1", timeout_ms=100)
        assert ok.timeout_ms == 100

    def test_explain_type(self):
        """Test explain field type coercion."""
        req = SQLRunRequest(connection_id="conn-1", sql="SELECT 1", explain=True)
        assert req.explain is True


class TestSQLRunResponse:
    """Tests for SQLRunResponse model."""

    def test_truncated_default_false(self):
        """Test that truncated defaults to False."""
        resp = SQLRunResponse(rowcount=0, columns=[], rows=[])
        assert resp.truncated is False

    def test_response_roundtrip(self):
        """Test SQLRunResponse model dump roundtrip."""
        resp = SQLRunResponse(
            rowcount=2,
            columns=["a"],
            rows=[{"a": 1}, {"a": 2}],
            truncated=True,
        )
        dumped = resp.model_dump()
        assert dumped["rowcount"] == 2
        assert dumped["columns"] == ["a"]
        assert dumped["rows"] == [{"a": 1}, {"a": 2}]
        assert dumped["truncated"] is True


class TestMessageResponse:
    """Tests for MessageResponse model."""

    def test_message_response(self):
        """Test MessageResponse model."""
        msg = MessageResponse(message="ok")
        assert msg.message == "ok"
