"""Base class for tool builders in the MCP server."""

from abc import ABC, abstractmethod
from collections.abc import Awaitable, Callable
from typing import Any

from pydantic import Field, create_model


class BaseToolBuilder(ABC):
    """Abstract base class for tool builders."""

    @abstractmethod
    def build_fn_and_model(
        self, tool_def: dict, config: dict, tool_params: dict
    ) -> tuple[Callable[..., Awaitable[Any]], type]:
        """Build the callable function and the parameter model for a tool.

        Args:
            tool_def (dict): The full tool definition from the tools service.
            config (dict): Connection configuration resolved by the registrar.
            tool_params (dict): The parameter block from the tool definition.

        Returns:
            tuple: (async function to call, Pydantic model class)

        """
        pass


class ParamModelBuilder:
    """Constructs a Pydantic model from param definition and extracts static values."""

    def build(self, param_container: dict) -> tuple[type, dict[str, Any]]:
        """Build a Pydantic model from a parameter container."""
        fields = {}
        static_values = {}

        for key, param in param_container.items():
            if not isinstance(param, dict):
                continue  # Skip malformed

            # CASE: standard param (has value, type, dynamic)
            if "type" in param:
                if param.get("dynamic", True):
                    py_type = self._infer_type(param.get("type"))
                    default = (
                        ...
                        if param.get("required", True) and param.get("value") is None
                        else param.get("value")
                    )
                    fields[key] = (
                        py_type,
                        Field(default, description=param.get("description")),
                    )
                else:
                    static_values[key] = param.get("value")

            # CASE: nested object (like 'where', or future complex types)
            elif all(isinstance(v, dict) for v in param.values()):
                sub_model, sub_statics = self.build(param)
                if sub_model.__fields__:
                    fields[key] = (
                        sub_model,
                        Field(..., description="Nested dynamic fields"),
                    )
                if sub_statics:
                    static_values[key] = sub_statics

            # CASE: raw value object (non-schema'd container)
            elif "value" in param and "type" not in param:
                nested_value = param["value"]
                if isinstance(nested_value, dict):
                    _, nested_statics = self.build(nested_value)
                    static_values[key] = nested_statics

        model = create_model("DynamicParams", **fields)
        return model, static_values

    def _infer_type(self, json_type: str):
        """Map JSON Schema types to Python types."""
        mapping = {
            "string": str,
            "number": float,
            "integer": int,
            "boolean": bool,
            "object": dict,
            "array": list,
        }
        return mapping.get(json_type, str)
