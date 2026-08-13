"""Database Tool Builder for the MCP server."""

from collections.abc import Awaitable, Callable
from typing import Any

from app.mcp.tool_builders.base import BaseToolBuilder, ParamModelBuilder
from app.providers.base import BaseConnectionProvider


def merge_nested(static: dict, dynamic: dict) -> dict:
    """Merge nested dicts, preferring dynamic values when present."""
    merged = {}
    for key in set(static) | set(dynamic):
        s = static.get(key)
        d = dynamic.get(key)

        if isinstance(s, dict) and isinstance(d, dict):
            merged[key] = merge_nested(s, d)
        elif d is not None:
            merged[key] = d
        else:
            merged[key] = s
    return merged


class DatabaseToolBuilder(BaseToolBuilder):
    """Builds a database-backed tool callable and its Pydantic model."""

    def __init__(
        self,
        db_helper_dispatch: Callable[[str], type[BaseConnectionProvider]],
        param_model_builder: ParamModelBuilder,
        logger,
    ):
        """Initialize the database tool builder with necessary components."""
        self.db_helper_dispatch = db_helper_dispatch
        self.param_model_builder = param_model_builder
        self.logger = logger

    def build_fn_and_model(
        self, tool_def: dict, config: dict, tool_params: dict
    ) -> tuple[Callable[..., Awaitable[Any]], type]:
        """Build the callable function and the parameter model for a database tool."""
        db_type = config.get("type")
        if not db_type:
            raise ValueError(
                f"Missing database type in connection config for {tool_def['name']}"
            )

        helper_cls: type[BaseConnectionProvider] = self.db_helper_dispatch(db_type)

        merged_params = {
            "select": tool_params.get("select"),
            "limit": tool_params.get("limit"),
            "offset": tool_params.get("offset"),
            "order_by": tool_params.get("order_by"),
            "group_by": tool_params.get("group_by"),
            "join": tool_params.get("join"),
        }

        where = tool_params.get("where")
        if where:
            merged_params["where"] = {
                k: v
                for k, v in where.items()
                if isinstance(v, dict)  # ensure it's a parameter object
            }

        join = tool_params.get("join")
        if join:
            merged_params["join"] = {
                k: v
                for k, v in join.items()
                if isinstance(v, dict)  # ensure it's a parameter object
            }

        param_model, static_values = self.param_model_builder.build(merged_params)
        self.logger.info("Built Pydantic model for tool parameters: %s", param_model)
        self.logger.info("Static values extracted: %s", static_values)
        from_table = tool_params["from"]["value"]

        async def tool_fn(**kwargs):
            self.logger.info(
                f"Executing DB tool: {tool_def['name']} with args: {kwargs}"
            )
            async with helper_cls(config) as db:
                return await db.query(
                    from_table=from_table,
                    select_fields=static_values.get("select") or kwargs.get("select"),
                    where=merge_nested(
                        static_values.get("where") or {}, kwargs.get("where") or {}
                    ),
                    limit=static_values.get("limit") or kwargs.get("limit"),
                    offset=static_values.get("offset") or kwargs.get("offset"),
                    order_by=static_values.get("order_by") or kwargs.get("order_by"),
                    group_by=static_values.get("group_by") or kwargs.get("group_by"),
                    join=merge_nested(
                        static_values.get("join") or {}, kwargs.get("join") or {}
                    ),
                )

        return tool_fn, param_model
