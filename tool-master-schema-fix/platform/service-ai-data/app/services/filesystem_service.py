"""Service for interacting with SMB filesystems."""

import asyncio
import logging
from collections.abc import AsyncGenerator

import smbclient

logger = logging.getLogger(__name__)

_EXHAUSTED = object()


class FilesystemService:
    """Service to access files from SMB shares."""

    def __init__(self, chunk_size: int = 1 * 1024 * 1024):
        """Initialize the service. Default chunk size is 1MB."""
        self.chunk_size = chunk_size

    async def stream_file(
        self, host: str, username: str, password: str, share: str, path: str
    ) -> AsyncGenerator[bytes, None]:
        """Stream file content from an SMB share."""
        try:

            def register():
                smbclient.register_session(host, username=username, password=password)

            await asyncio.to_thread(register)
            unc_path = f"\\\\{host}\\{share}\\{path.replace('/', '\\\\')}"

            def read_chunks():
                with smbclient.open_file(unc_path, mode="rb") as f:
                    while True:
                        chunk = f.read(self.chunk_size)
                        if not chunk:
                            break
                        yield chunk

            iterator = read_chunks()

            def _next_chunk():
                """Return next chunk or _EXHAUSTED; never raises StopIteration."""
                try:
                    return next(iterator)
                except StopIteration:
                    return _EXHAUSTED

            while True:
                chunk = await asyncio.to_thread(_next_chunk)
                if chunk is _EXHAUSTED:
                    break
                yield chunk

        except Exception as e:
            logger.error(f"Error in SMB stream_file: {str(e)}")
            raise e
        finally:
            pass

    async def check_path_exists(
        self, host: str, username: str, password: str, share: str, path: str
    ) -> None:
        """Check if a path exists on the SMB share."""

        def check():
            smbclient.register_session(host, username=username, password=password)
            unc_path = f"\\\\{host}\\{share}\\{path.replace('/', '\\\\')}"
            return smbclient.stat(unc_path)

        await asyncio.to_thread(check)
