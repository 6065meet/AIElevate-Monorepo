"""Filesystem MCP tools: retrieve files securely using connection_id."""

import base64
import json
import logging
from typing import Any

from library_ai_api_client.api_client import APIClient

from app.core.config import settings

from .base import BaseLocalToolSet, JsonToolMixin

logger = logging.getLogger(__name__)


class FilesystemTools(BaseLocalToolSet, JsonToolMixin):
    """Tools for retrieving files from SMB via service-ai-data."""

    def register(self) -> None:
        """Register filesystem tools with the MCP server."""
        self._register_retrieve_smb_file()

    def _register_retrieve_smb_file(self) -> None:
        
        mcp = self.mcp

        @mcp.tool(name="retrieve_smb_file")
        async def retrieve_smb_file(
            connection_id: str,
            path: str,
        ) -> dict[str, Any]:

            connection_id = connection_id.strip()
            path = path.strip()

            params = {
                "connection_id": connection_id,
                "path": path,
            }

            logger.info(
                "Retrieving SMB file",
                extra={
                    "connection_id": connection_id,
                    "path": path,
                },
            )

            try:
                async with APIClient(base_url=settings.DATA_SERVICE_URL) as client:
                    endpoint = "api/v1/filesystem/retrieve-smb-data"
                    
                    async with client.get_stream(
                        endpoint, params=params, raise_for_status=False
                    ) as response:
                        if response.status_code != 200:
                            error_body = await response.aread()
                            try:
                                error_json = json.loads(error_body)
                                error_message = error_json.get(
                                    "detail", f"Error: {response.status_code}"
                                )
                            except (json.JSONDecodeError, UnicodeDecodeError):
                                error_message = (
                                    error_body.decode("utf-8", errors="replace")
                                    or f"Unexpected response: {response.status_code}"
                                )

                            return self._failure(path, Exception(error_message))

                        pdf_bytes = await response.aread()   
                        file_content = base64.b64encode(pdf_bytes).decode('ascii')

                result = {
                    "connection_id": connection_id,
                    "path": path,
                    "size_chars": len(file_content),
                    "file_content": file_content,
                }

                return self._success(result)

            except TimeoutError:
                return self._failure(path, Exception("NETWORK_TIMEOUT"))

            except Exception as exc:
                logger.exception("Unexpected error retrieving SMB file")
                return self._failure(path, exc)
