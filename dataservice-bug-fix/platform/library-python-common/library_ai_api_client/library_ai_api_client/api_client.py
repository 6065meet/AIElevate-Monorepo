"""Common API Client for REST communication between services"""

from contextlib import asynccontextmanager
from httpx import USE_CLIENT_DEFAULT, AsyncClient, HTTPError, Auth, Response, Timeout
from typing import Optional, Dict, Any, Union

from library_ai_logging.logging_config import setup_logging

logger = setup_logging("common-api-client")


class APIClient:
    """Client for making authenticated HTTP requests to a REST API."""

    def __init__(self, base_url: str, auth: Optional[Auth] = None):
        self.base_url = base_url.rstrip("/")
        self.client = AsyncClient(auth=auth)

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        await self.close()

    async def close(self):
        await self.client.aclose()

    async def _request(
        self,
        method: str,
        endpoint: str,
        *,
        params: Optional[Dict[str, Any]] = None,
        data: Optional[Union[Dict[str, Any], Any]] = None,
        headers: Optional[Dict[str, str]] = None,
        files: Optional[Dict[str, Any]] = None,
        raise_for_status: bool = True,
        timeout: Optional[int] = USE_CLIENT_DEFAULT,
    ) -> Response:
        url = f"{self.base_url}/{endpoint.lstrip('/')}"
        try:
            response = await self.client.request(
                method,
                url,
                params=params,
                json=data if files is None else None,
                files=files,
                headers=headers,
                timeout=timeout,
            )
            if raise_for_status:
                response.raise_for_status()
            return response
        except HTTPError as exc:
            response = exc.response if hasattr(exc, "response") else None
            error_details = ""

            if response is not None:
                # Try to extract JSON error details from response
                try:
                    error_json = response.json()
                    error_details = f" - Response JSON: {error_json}"
                except (ValueError, AttributeError):
                    # If JSON parsing fails, try to get text content
                    try:
                        error_text = response.text
                        if error_text:
                            error_details = f" - Response Text: {error_text}"
                    except AttributeError:
                        error_details = " - No response content available"

            logger.warning(
                f"HTTP Exception for {exc.request.url} - "
                f"Status: {response.status_code if response else 'Unknown'} - "
                f"Exception: {exc}{error_details}"
            )
            raise

    async def get(
        self,
        endpoint: str,
        *,
        params: Optional[Dict[str, Any]] = None,
        headers: Optional[Dict[str, str]] = None,
        raise_for_status: bool = True,
        timeout: Optional[int] = USE_CLIENT_DEFAULT,
    ) -> Response:
        return await self._request(
            "GET",
            endpoint,
            params=params,
            headers=headers,
            raise_for_status=raise_for_status,
            timeout=timeout,
        )

    async def post(
        self,
        endpoint: str,
        *,
        data: Optional[Dict[str, Any]] = None,
        headers: Optional[Dict[str, str]] = None,
        files: Optional[Dict[str, Any]] = None,
        raise_for_status: bool = True,
        timeout: Optional[int] = USE_CLIENT_DEFAULT,
    ) -> Response:
        return await self._request(
            "POST",
            endpoint,
            data=data,
            headers=headers,
            files=files,
            raise_for_status=raise_for_status,
            timeout=timeout,
        )

    async def put(
        self,
        endpoint: str,
        *,
        data: Optional[Dict[str, Any]] = None,
        headers: Optional[Dict[str, str]] = None,
        raise_for_status: bool = True,
        timeout: Optional[int] = USE_CLIENT_DEFAULT,
    ) -> Response:
        return await self._request(
            "PUT",
            endpoint,
            data=data,
            headers=headers,
            raise_for_status=raise_for_status,
            timeout=timeout,
        )

    async def patch(
        self,
        endpoint: str,
        *,
        data: Optional[Dict[str, Any]] = None,
        headers: Optional[Dict[str, str]] = None,
        raise_for_status: bool = True,
        timeout: Optional[int] = USE_CLIENT_DEFAULT,
    ) -> Response:
        return await self._request(
            "PATCH",
            endpoint,
            data=data,
            headers=headers,
            raise_for_status=raise_for_status,
            timeout=timeout,
        )

    async def delete(
        self,
        endpoint: str,
        *,
        params: Optional[Dict[str, Any]] = None,
        headers: Optional[Dict[str, str]] = None,
        raise_for_status: bool = True,
        timeout: Optional[int] = USE_CLIENT_DEFAULT,
    ) -> Response:
        return await self._request(
            "DELETE",
            endpoint,
            params=params,
            headers=headers,
            raise_for_status=raise_for_status,
            timeout=timeout,
        )

    @asynccontextmanager
    async def stream(
        self,
        method: str,
        endpoint: str,
        *,
        params: Optional[Dict[str, Any]] = None,
        data: Optional[Union[Dict[str, Any], Any]] = None,
        headers: Optional[Dict[str, str]] = None,
        files: Optional[Dict[str, Any]] = None,
        raise_for_status: bool = True,
        timeout: Optional[Union[int, float, Timeout]] = USE_CLIENT_DEFAULT,
    ):
        """
        Open a streaming request. Caller must use:

            async with client.stream(... ) as resp:
                async for line in resp.aiter_lines():
                    ...

        NOTE: We do NOT read the body here. If status >= 400 we log a short preview
        (up to 1KB) and raise.
        """
        url = f"{self.base_url}/{endpoint.lstrip('/')}"
        async with self.client.stream(
            method,
            url,
            params=params,
            json=data if files is None else None,
            files=files,
            headers=headers,
            timeout=timeout,
        ) as resp:
            try:
                if raise_for_status and resp.status_code >= 400:
                    # Read a small preview for diagnostics, without loading entire body
                    preview = b""
                    try:
                        async for chunk in resp.aiter_bytes():
                            preview += chunk
                            if len(preview) >= 1024:
                                break
                    except Exception:
                        pass
                    preview_text = preview.decode(errors="ignore")
                    logger.warning(
                        f"HTTP stream error for {resp.request.url} - "
                        f"Status: {resp.status_code} - First 1KB: {preview_text}"
                    )
                    # Raise the standard httpx error to match non-streaming behavior
                    resp.raise_for_status()
                yield resp
            except HTTPError as exc:
                # Mirror non-streaming exception logging style
                response = exc.response if hasattr(exc, "response") else None
                logger.warning(
                    f"HTTP Exception (stream) for {getattr(exc, 'request', None) and exc.request.url} - "
                    f"Status: {response.status_code if response else 'Unknown'} - Exception: {exc}"
                )
                raise

        # Convenience helpers for common verbs

    def post_stream(
        self,
        endpoint: str,
        *,
        data: Optional[Dict[str, Any]] = None,
        headers: Optional[Dict[str, str]] = None,
        files: Optional[Dict[str, Any]] = None,
        raise_for_status: bool = True,
        timeout: Optional[Union[int, float, Timeout]] = USE_CLIENT_DEFAULT,
    ):
        return self.stream(
            "POST",
            endpoint,
            data=data,
            headers=headers,
            files=files,
            raise_for_status=raise_for_status,
            timeout=timeout,
        )

    def get_stream(
        self,
        endpoint: str,
        *,
        params: Optional[Dict[str, Any]] = None,
        headers: Optional[Dict[str, str]] = None,
        raise_for_status: bool = True,
        timeout: Optional[Union[int, float, Timeout]] = USE_CLIENT_DEFAULT,
    ):
        return self.stream(
            "GET",
            endpoint,
            params=params,
            headers=headers,
            raise_for_status=raise_for_status,
            timeout=timeout,
        )
