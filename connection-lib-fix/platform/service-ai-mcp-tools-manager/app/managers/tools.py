"""Manages Handling of Tools."""

import asyncio
import datetime

from fastapi import HTTPException
from httpx import HTTPStatusError
from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
    ConnectionsServiceUnavailable,
)
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging  # type: ignore

from app.core.config import settings
from app.models.tools import (
    ExportedTool,
    ExportedToolListResponse,
    Tool,
    ToolCreateRequest,
    ToolListResponse,
)


class ToolManager:
    """Manages Interactions with Dify Tools."""

    def __init__(self):
        """Initialize ToolManager."""
        self.index_name = "tools"
        self.data = DataServiceClient(
            base_url=settings.DATA_SERVICE_URL,
            service_name="service-ai-mcp-tools-manager"
        )
        self.connections_client = ConnectionsServiceClient(
            base_url=settings.CONNECTIONS_SERVICE_URL,
            service_name="service-ai-mcp-tools-manager"
        )
        self.logger = setup_logging("service-ai-tool")
        self.logger.info("ToolManager initialized")

    async def create_tool(self, tool: ToolCreateRequest) -> Tool:
        """Create a new tool document in the data service."""
        self.logger.info(f"Creating tool: {tool.name}")

        await self._validate_connection_id(tool.connection_id)

        # Add timestamps
        now = datetime.datetime.now(datetime.timezone.utc).isoformat()
        tool_data = tool.model_dump(mode="json", exclude_none=True)
        tool_data["metadata"]["created_at"] = now
        tool_data["metadata"]["updated_at"] = now

        # Ensure 'type' is present inside params for correct deserialization
        tool_data["params"]["type"] = tool.type

        # Create the document in the data service
        response = await self.data.create_document(self.index_name, tool_data)

        # Return the created tool with its ID
        return Tool(id=response["doc_id"], **tool_data)

    async def get_tool(self, doc_id: str) -> Tool:
        """Fetch a specific tool document by ID from the data service."""
        raw_doc = await self.data.get_doc_properties(self.index_name, doc_id)
        self.logger.info(f"Retrieved tool: {doc_id}")
        properties = raw_doc["properties"]

        # Ensure no duplicate 'id' field
        properties.pop("id", None)
        return Tool(id=doc_id, **properties)

    async def get_all_tools(self, size) -> ToolListResponse:
        """Fetch all tool documents and return them as a ToolListResponse."""
        try:
            raw_response = await self.data.get_all_docs(self.index_name, size)
            raw_docs = raw_response.get("docs", [])
            tools = [Tool(**doc) for doc in raw_docs]
            return ToolListResponse(tools=tools)
        except Exception as e:
            self.logger.exception(f"Error fetching all tools: {e}", exc_info=True)
            raise

    async def export_tools(self) -> ExportedToolListResponse:
        """Export all tools as stripped-down ExportedTool objects."""
        raw_response = await self.data.get_all_docs(self.index_name, size=1000)
        raw_docs = raw_response.get("docs", [])
        tools = [ExportedTool(**doc) for doc in raw_docs]
        return ExportedToolListResponse(tools=tools)

    async def update_tool(self, doc_id: str, tool_update: ToolCreateRequest) -> Tool:
        """Update an existing tool document in the data service."""
        self.logger.info(f"Updating tool: {doc_id}")
        update_data = tool_update.model_dump(mode="json", exclude_none=True)

        # Ensure 'type' is injected into params for proper rehydration
        update_data["params"]["type"] = tool_update.type

        if "metadata" not in update_data or update_data["metadata"] is None:
            update_data["metadata"] = {}

        update_data["metadata"]["updated_at"] = datetime.datetime.now(
            datetime.timezone.utc
        ).isoformat()

        await self.data.update_document(self.index_name, doc_id, update_data)
        return await self.get_tool(doc_id)

    async def delete_tool(self, doc_id: str) -> None:
        """Delete a tool document by ID from the data service."""
        self.logger.info(f"Deleting tool: {doc_id}")
        await self.data.delete_document(self.index_name, doc_id)
        self.logger.info(f"Tool {doc_id} deleted successfully")

    async def _validate_connection_id(self, connection_id: str) -> None:
        """Validate that the connection ID exists in the connections service."""
        retries = 3
        last_exception = None

        for attempt in range(1, retries + 1):
            try:
                await self.connections_client.get_connection(connection_id)
                return
            except ConnectionsServiceUnavailable as e:
                self.logger.warning(
                    f"Attempt {attempt}: connection service unavailable."
                )
                last_exception = e
            except HTTPStatusError as he:
                if he.response.status_code == 404:
                    self.logger.info(f"Connection ID not found: {connection_id}")
                    raise HTTPException(
                        status_code=422,
                        detail=[
                            {
                                "loc": ["connection_id"],
                                "msg": f"Connection with ID '{connection_id}' "
                                       "does not exist.",
                                "type": "value_error.connection_id_does_not_exist",
                            }
                        ],
                    ) from he
                else:
                    self.logger.warning(
                        f"HTTP error {he.response.status_code} on attempt {attempt}"
                    )
                    last_exception = he
            except Exception as e:
                self.logger.warning(f"Unexpected error on attempt {attempt}: {e}")
                last_exception = e

            await asyncio.sleep(0.5)

        self.logger.error(
            "Failed to reach the connection service after multiple attempts."
        )
        raise HTTPException(
            status_code=503,
            detail="Failed to reach the connections service. Please try again later.",
        ) from last_exception