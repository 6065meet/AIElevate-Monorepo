"""Manager for filesystem access using Connections Service and SMB."""

import logging
import time
from collections.abc import AsyncGenerator

from fastapi import HTTPException
from httpx import HTTPStatusError
from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
)

from app.services.filesystem_service import FilesystemService

logger = logging.getLogger(__name__)


class FilesystemManager:
    """Manager for retrieving files from secure connections."""

    def __init__(
        self,
        connections_client: ConnectionsServiceClient,
        filesystem_service: FilesystemService,
    ):
        """Initialize the manager."""
        self._connections_client = connections_client
        self._fs = filesystem_service

    async def get_connection_config(self, connection_id: str):
        """Retrieve and validate connection configuration."""
        try:
            conn = await self._connections_client.get_connection(connection_id)
        except HTTPStatusError as exc:
            if exc.response.status_code == 404:
                raise HTTPException(
                    status_code=404, detail=f"Connection '{connection_id}' not found."
                ) from exc
            raise HTTPException(
                status_code=502, detail="Connections service unavailable."
            ) from exc

        conn_type = conn.get("type", "").lower()
        if conn_type != "smb":
            raise HTTPException(
                status_code=400,
                detail=f"""Connection '{connection_id}' is type '{conn.get('type')}',
                only 'smb' is supported.""",
            )

        cfg = conn.get("config", {})
        host = cfg.get("host")
        username = cfg.get("username") or cfg.get("user")
        share = cfg.get("share")

        if not host or not username or not share:
            raise HTTPException(
                status_code=400,
                detail=f"""Connection '{connection_id}' config missing host,
                  username, or share""",
            )

        return cfg

    async def check_path_exists(self, connection_id: str, cfg: dict, path: str) -> None:
        """Check if path exists on SMB share before streaming."""
        host = cfg.get("host")
        username = cfg.get("username") or cfg.get("user")
        share = cfg.get("share")
        port = cfg.get("port", 445)
        password = cfg.get("password")
        domain = cfg.get("domain")

        if port != 445:
            host = f"{host}:{port}"

        if domain:
            username = f"{domain}\\{username}"

        try:
            await self._fs.check_path_exists(
                host=host,
                username=username,
                password=password,
                share=share,
                path=path,
            )
        except Exception as e:
            error_msg = str(e)
            logger.error(f"Error checking file exists: {error_msg}")

            if (
                "STATUS_NO_SUCH_FILE" in error_msg
                or "ENOENT" in error_msg
                or "FILE_NOT_FOUND" in error_msg
                or "STATUS_OBJECT_NAME_NOT_FOUND" in error_msg
                or "STATUS_OBJECT_PATH_NOT_FOUND" in error_msg
                or "No such file or directory" in error_msg
            ):
                raise HTTPException(
                    status_code=404,
                    detail="FILE_NOT_FOUND",
                ) from e

            if (
                "STATUS_LOGON_FAILURE" in error_msg
                or "AUTHENTICATION_FAILED" in error_msg
            ):
                raise HTTPException(
                    status_code=401,
                    detail="AUTHENTICATION_FAILED",
                ) from e

            raise HTTPException(
                status_code=500,
                detail=f"Error checking file: {error_msg}",
            ) from e

    async def stream_file(
        self, connection_id: str, cfg: dict, path: str
    ) -> AsyncGenerator[bytes, None]:
        """Stream file from SMB connection."""
        start_time = time.time()
        success = False

        host = cfg.get("host")
        username = cfg.get("username") or cfg.get("user")
        share = cfg.get("share")
        port = cfg.get("port", 445)
        password = cfg.get("password")
        domain = cfg.get("domain")

        if port != 445:
            host = f"{host}:{port}"

        if domain:
            username = f"{domain}\\{username}"

        try:
            async for chunk in self._fs.stream_file(
                host=host,
                username=username,
                password=password,
                share=share,
                path=path,
            ):
                yield chunk

            success = True

        except Exception as e:
            error_msg = str(e)
            logger.error(f"Error streaming file: {error_msg}")

            if (
                "STATUS_NO_SUCH_FILE" in error_msg
                or "ENOENT" in error_msg
                or "FILE_NOT_FOUND" in error_msg
                or "STATUS_OBJECT_NAME_NOT_FOUND" in error_msg
                or "STATUS_OBJECT_PATH_NOT_FOUND" in error_msg
                or "No such file or directory" in error_msg
            ):
                raise HTTPException(
                    status_code=404,
                    detail="FILE_NOT_FOUND",
                ) from e

            if (
                "STATUS_LOGON_FAILURE" in error_msg
                or "AUTHENTICATION_FAILED" in error_msg
            ):
                raise HTTPException(
                    status_code=401,
                    detail="AUTHENTICATION_FAILED",
                ) from e

            raise HTTPException(
                status_code=500,
                detail=f"Error retrieving file: {error_msg}",
            ) from e

        finally:
            latency = time.time() - start_time

            logger.info(
                "File access attempt",
                extra={
                    "connection_id": connection_id,
                    "path": path,
                    "success": success,
                    "latency": latency,
                },
            )
