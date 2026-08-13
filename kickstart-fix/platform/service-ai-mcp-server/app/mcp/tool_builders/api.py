"""Builds API-based tools from tool definitions."""

from collections.abc import Awaitable, Callable

from library_ai_api_client.api_client import APIClient
from library_ai_logging.logging_config import setup_logging
from pydantic import create_model

from app.mcp.tool_builders.base import BaseToolBuilder, ParamModelBuilder


class ApiToolBuilder(BaseToolBuilder):
    """Builds API-based tools from tool definitions."""

    def __init__(self):
        """Initialize the API tool builder with necessary components."""
        self.logger = setup_logging("service-ai-mcp-api-tool-builder")
        self.param_model_builder = ParamModelBuilder()

    def build_fn_and_model(
        self, tool_def: dict, config: dict, tool_params: dict
    ) -> tuple[Callable[..., Awaitable[dict]], type]:
        """Build the callable function and the parameter model for an API tool."""
        base_url = config.get("url")
        if not base_url:
            raise ValueError(f"Missing 'url' in API config for {tool_def['name']}")

        # Require method and uri to be static for now
        uri_def = tool_params.get("uri", {})
        method_def = tool_params.get("method", {})
        if uri_def.get("dynamic", False) or method_def.get("dynamic", False):
            raise NotImplementedError("Dynamic 'uri' or 'method' is not supported yet.")

        uri = uri_def.get("value", "")
        method = method_def.get("value", "POST")
        headers = config.get("headers", {})

        body_model, body_statics = self.param_model_builder.build(
            tool_params.get("body", {})
        )
        query_model, query_statics = self.param_model_builder.build(
            tool_params.get("params", {})
        )

        fields = {}

        for name, field in body_model.model_fields.items():
            fields[name] = (field.annotation, field)

        for name, field in query_model.model_fields.items():
            fields[name] = (field.annotation, field)

        CombinedParams = create_model(
            f"{tool_def['name'].title().replace('_', '')}Params",
            **fields,
        )

        async def tool_fn(**kwargs):
            self.logger.info(
                f"Executing API tool: {tool_def['name']} with args: {kwargs}"
            )

            _ = f"{base_url.rstrip('/')}/{uri.lstrip('/')}"
            payload = {**body_statics}
            query = {**query_statics}

            for k in body_model.model_fields:
                if k in kwargs:
                    payload[k] = kwargs[k]
            for k in query_model.model_fields:
                if k in kwargs:
                    query[k] = kwargs[k]

            async with APIClient(base_url=base_url) as client:
                resp = await client._request(
                    method=method,
                    endpoint=uri,
                    headers=headers,
                    params=query,
                    data=payload,
                    timeout=10,
                )
                return resp.json()

        return tool_fn, CombinedParams
