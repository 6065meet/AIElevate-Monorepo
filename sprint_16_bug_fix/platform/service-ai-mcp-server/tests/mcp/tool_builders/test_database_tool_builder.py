"""Tests for the DatabaseToolBuilder class."""

from unittest.mock import AsyncMock, MagicMock

import pytest

from app.mcp.tool_builders.database import DatabaseToolBuilder


@pytest.mark.asyncio
async def test_db_tool_executes_and_returns_results(sample_db_tool):
    """Test that the generated tool_fn runs a DB query via helper class."""
    # Create mocks
    db_helper_instance = AsyncMock()
    db_helper_instance.query.return_value = [{"id": 1, "email": "user@test.com"}]
    db_helper_instance.__aenter__.return_value = db_helper_instance

    mock_helper_cls = MagicMock(return_value=db_helper_instance)

    builder = DatabaseToolBuilder(
        db_helper_dispatch=lambda db_type: mock_helper_cls,
        param_model_builder=_mock_model_builder(),
        logger=MagicMock(),
    )

    config = {"type": "postgres"}  # DB type triggers dispatch
    tool_fn, param_model = builder.build_fn_and_model(
        sample_db_tool, config, sample_db_tool["params"]
    )

    result = await tool_fn()
    assert result == [{"id": 1, "email": "user@test.com"}]
    db_helper_instance.query.assert_awaited_once()
    mock_helper_cls.assert_called_once_with(config)


def test_missing_db_type_raises(sample_db_tool):
    """Raise ValueError if 'type' key is missing from DB config."""
    builder = DatabaseToolBuilder(
        db_helper_dispatch=MagicMock(),
        param_model_builder=MagicMock(),
        logger=MagicMock(),
    )

    with pytest.raises(ValueError, match="Missing database type in connection config"):
        builder.build_fn_and_model(
            sample_db_tool, config={}, tool_params=sample_db_tool["params"]
        )


def _mock_model_builder():
    """Return a ParamModelBuilder mock with nested static values."""
    mock_builder = MagicMock()
    MockModel = type("MockModel", (), {"model_fields": {}})
    mock_builder.build.return_value = (
        MockModel,
        {
            "select": ["id"],
            "where": {
                "field": "status",
                "condition": "equals",
                "value": "active",
            },
            "join": {
                "table": "orders",
                "type": "inner",
                "on": {"user_id": "id"},
            },
        },
    )
    return mock_builder


def test_missing_from_param_raises(sample_db_tool):
    """Raise KeyError if 'from' key is missing from tool parameters."""
    bad_params = {**sample_db_tool["params"]}
    bad_params.pop("from")

    builder = DatabaseToolBuilder(
        db_helper_dispatch=MagicMock(),
        param_model_builder=_mock_model_builder(),
        logger=MagicMock(),
    )

    with pytest.raises(KeyError, match="'from'"):
        builder.build_fn_and_model(sample_db_tool, {"type": "postgres"}, bad_params)


def test_ignores_malformed_where_param(sample_db_tool):
    """Test that malformed 'where' parameter does not raise error."""
    bad_params = {
        **sample_db_tool["params"],
        "where": {"value": "not-a-dict"},
    }

    builder = DatabaseToolBuilder(
        db_helper_dispatch=MagicMock(),
        param_model_builder=_mock_model_builder(),
        logger=MagicMock(),
    )

    # Should not raise error; just skip malformed where
    fn, model = builder.build_fn_and_model(
        sample_db_tool, {"type": "postgres"}, bad_params
    )
    assert callable(fn)


@pytest.mark.asyncio
async def test_runtime_param_overrides_static(sample_db_tool):
    """Test that dynamic parameters passed at runtime override static values."""
    db_helper_instance = AsyncMock()
    db_helper_instance.query.return_value = [{"ok": True}]
    db_helper_instance.__aenter__.return_value = db_helper_instance

    helper_cls = MagicMock(return_value=db_helper_instance)
    mock_model = type("MockModel", (), {"model_fields": {"select_fields": None}})
    param_builder = MagicMock()
    param_builder.build.return_value = (
        mock_model,
        {"select": None},
    )  # static is None

    builder = DatabaseToolBuilder(
        db_helper_dispatch=lambda _: helper_cls,
        param_model_builder=param_builder,
        logger=MagicMock(),
    )

    fn, _ = builder.build_fn_and_model(
        sample_db_tool, {"type": "postgres"}, sample_db_tool["params"]
    )
    await fn(select=["id", "email"])  # Only dynamic passed at runtime

    db_helper_instance.query.assert_awaited_once()
    call_args = db_helper_instance.query.call_args.kwargs
    assert call_args["select_fields"] == ["id", "email"]


@pytest.mark.asyncio
async def test_nested_where_merge_applies_runtime_value(sample_db_tool):
    """Test merging of static and dynamic nested 'where' parameter values."""
    db_helper_instance = AsyncMock()
    db_helper_instance.query.return_value = [{"id": 1}]
    db_helper_instance.__aenter__.return_value = db_helper_instance

    builder = DatabaseToolBuilder(
        db_helper_dispatch=lambda _: MagicMock(return_value=db_helper_instance),
        param_model_builder=_mock_model_builder(),
        logger=MagicMock(),
    )

    fn, _ = builder.build_fn_and_model(
        sample_db_tool, {"type": "postgres"}, sample_db_tool["params"]
    )

    # Provide dynamic override only for the "value" field
    await fn(where={"value": "inactive"})

    args = db_helper_instance.query.call_args.kwargs
    assert args["where"] == {
        "field": "status",
        "condition": "equals",
        "value": "inactive",
    }


@pytest.mark.asyncio
async def test_nested_join_merge_runtime_override(sample_db_tool):
    """Test that nested 'join' parameters are properly merged."""
    db_helper_instance = AsyncMock()
    db_helper_instance.query.return_value = [{"result": True}]
    db_helper_instance.__aenter__.return_value = db_helper_instance

    builder = DatabaseToolBuilder(
        db_helper_dispatch=lambda _: MagicMock(return_value=db_helper_instance),
        param_model_builder=_mock_model_builder(),
        logger=MagicMock(),
    )

    fn, _ = builder.build_fn_and_model(
        sample_db_tool, {"type": "postgres"}, sample_db_tool["params"]
    )

    await fn(join={"type": "left"})  # Overrides just one nested value

    join_param = db_helper_instance.query.call_args.kwargs["join"]
    assert join_param == {
        "table": "orders",
        "type": "left",  # dynamic override
        "on": {"user_id": "id"},  # preserved from static
    }
