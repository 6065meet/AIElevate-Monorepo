"""Builder for document/search tools (Elasticsearch, MongoDB)."""

from collections.abc import Callable

from app.mcp.tool_builders.base import ParamModelBuilder
from app.providers.base import BaseConnectionProvider


class NoSQLToolBuilder:
    """Builder for provider-specific document/search tools (Elasticsearch, MongoDB).

    The registrar resolves the connection and passes `connection_config` here.
    """

    def __init__(
        self,
        db_helper_dispatch: Callable[[str], type[BaseConnectionProvider]],
        param_model_builder: ParamModelBuilder,
        logger,
    ):
        """Initialize the DocumentToolBuilder."""
        self.db_helper_dispatch = db_helper_dispatch
        self.param_model_builder = param_model_builder
        self.logger = logger

    def build_fn_and_model(
        self, tool_def: dict, connection_config: dict, tool_params: dict
    ):
        """Build the tool function and parameter model.

        tool_def expected keys:
          - name
          - description
          - operation: str (e.g., 'search_docs', 'find', 'aggregate', etc.)
        connection_config: from ConnectionsServiceClient.get_connection(...).config
        tool_params: JSON schema-like spec for parameters
        """
        operation = tool_def.get("operation")
        if not operation:
            raise ValueError(f"{tool_def.get('name','<unnamed>')} missing 'operation'")

        param_model = self.param_model_builder.build_params_model(
            tool_def["name"], tool_params
        )

        async def tool_fn(**kwargs):
            cfg = dict(connection_config or {})
            cfg["type"] = cfg.get("type", "")
            provider_cls = self.db_helper_dispatch(cfg["type"])
            self.logger.info(
                f"[{tool_def['name']}] op={operation} provider={cfg['type']}"
            )
            async with provider_cls(cfg) as provider:
                return await self._dispatch(provider, operation, kwargs)

        return tool_fn, param_model

    async def _dispatch(
        self, provider: BaseConnectionProvider, operation: str, kwargs: dict
    ):
        # Elasticsearch ops
        if hasattr(provider, "list_indices") and operation == "list_indices":
            return await provider.list_indices()
        if hasattr(provider, "get_docs") and operation == "get_docs":
            return await provider.get_docs(**kwargs)
        if (
            hasattr(provider, "get_doc_properties")
            and operation == "get_doc_properties"
        ):
            return await provider.get_doc_properties(**kwargs)
        if hasattr(provider, "create_document") and operation == "create_document":
            return await provider.create_document(**kwargs)
        if hasattr(provider, "update_document") and operation == "update_document":
            return await provider.update_document(**kwargs)
        if hasattr(provider, "delete_document") and operation == "delete_document":
            return await provider.delete_document(**kwargs)
        if (
            hasattr(provider, "bulk_update_documents")
            and operation == "bulk_update_documents"
        ):
            return await provider.bulk_update_documents(**kwargs)
        if (
            hasattr(provider, "bulk_delete_documents")
            and operation == "bulk_delete_documents"
        ):
            return await provider.bulk_delete_documents(**kwargs)
        if hasattr(provider, "search_docs") and operation == "search_docs":
            return await provider.search_docs(**kwargs)
        if hasattr(provider, "search_field") and operation == "search_field":
            return await provider.search_field(**kwargs)
        if hasattr(provider, "get_index_mapping") and operation == "get_index_mapping":
            return await provider.get_index_mapping(**kwargs)

        # Mongo ops
        if hasattr(provider, "list_collections") and operation == "list_collections":
            return await provider.list_collections()
        if hasattr(provider, "find") and operation == "find":
            return await provider.find(**kwargs)
        if hasattr(provider, "aggregate") and operation == "aggregate":
            return await provider.aggregate(**kwargs)
        if hasattr(provider, "insert_one") and operation == "insert_one":
            return await provider.insert_one(**kwargs)
        if hasattr(provider, "update_one") and operation == "update_one":
            return await provider.update_one(**kwargs)
        if hasattr(provider, "delete_one") and operation == "delete_one":
            return await provider.delete_one(**kwargs)
        if hasattr(provider, "bulk_write") and operation == "bulk_write":
            return await provider.bulk_write(**kwargs)

        # Fallback to generic query
        return await provider.query(**kwargs)
