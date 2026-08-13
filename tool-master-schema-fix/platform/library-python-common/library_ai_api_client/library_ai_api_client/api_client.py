"""Common API Client for REST communication between services"""

import asyncio
import random
from collections.abc import Awaitable, Callable
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from typing import Optional, Dict, Any, Union

from httpx import (
    USE_CLIENT_DEFAULT,
    AsyncClient,
    Auth,
    HTTPError,
    Response,
    Timeout,
    TimeoutException,
)

from library_ai_logging.logging_config import setup_logging

from .config import settings

logger = setup_logging()


class APIClient:
    """Client for making authenticated HTTP requests to a REST API."""

    def __init__(
        self,
        base_url: str,
        auth: Optional[Auth] = None,
        timeout: Optional[Union[float, Timeout]] = None,
        throttle_hook: Callable[[], Awaitable[None]] | None = None,
    ):
        self.base_url = base_url.rstrip("/")
        self.client = AsyncClient(auth=auth)
        self.throttle_hook = throttle_hook
        
        # Retry configuration from settings
        self.retry_enabled = settings.API_CLIENT_RETRY_ENABLED
        self.max_retries = settings.API_CLIENT_MAX_RETRIES
        self.retry_wait_time = settings.API_CLIENT_RETRY_WAIT_TIME
        self.retry_backoff_base = settings.API_CLIENT_RETRY_BACKOFF_BASE
        self.retry_backoff_max = settings.API_CLIENT_RETRY_BACKOFF_MAX
        self.retry_jitter = settings.API_CLIENT_RETRY_JITTER
        self.retryable_status_codes = {429, 500, 502, 503, 504}
        
        # Timeout configuration - default to 300 seconds for long-running operations
        if timeout is None:
            self.default_timeout = Timeout(300.0)
        elif isinstance(timeout, Timeout):
            self.default_timeout = timeout
        else:
            # If timeout is a float, wrap it in a Timeout object
            self.default_timeout = Timeout(timeout)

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
        form_data: Optional[Dict[str, Any]] = None,
        headers: Optional[Dict[str, str]] = None,
        files: Optional[Dict[str, Any]] = None,
        raise_for_status: bool = True,
        timeout: Optional[Union[float, Timeout]] = USE_CLIENT_DEFAULT,
    ) -> Response:
        url = f"{self.base_url}/{endpoint.lstrip('/')}"
        
        # Use configured default timeout if not explicitly provided
        if timeout is USE_CLIENT_DEFAULT:
            timeout = self.default_timeout
        
        attempt = 0
        max_attempts = self.max_retries + 1 if self.retry_enabled else 1
        
        while attempt < max_attempts:
            try:
                if self.throttle_hook is not None:
                    await self.throttle_hook()

                response = await self.client.request(
                    method,
                    url,
                    params=params,
                    json=data if files is None and form_data is None else None,
                    data=form_data,
                    files=files,
                    headers=headers,
                    timeout=timeout,
                )
                if self._should_retry_response(response, attempt, max_attempts):
                    attempt += 1
                    wait_time = self._retry_wait_time(response, attempt)
                    logger.info(
                        f"HTTP {response.status_code} for {url} - "
                        f"Retrying in {wait_time}s "
                        f"(attempt {attempt}/{max_attempts - 1})"
                    )
                    await asyncio.sleep(wait_time)
                    continue

                if raise_for_status:
                    response.raise_for_status()
                return response
            except TimeoutException as exc:
                attempt += 1
                is_last_attempt = attempt >= max_attempts
                
                response = exc.response if hasattr(exc, "response") else None
                request_url = exc.request.url if hasattr(exc, "request") and hasattr(exc.request, "url") else url
                status_code = response.status_code if response is not None else "Unknown"
                exception_type = type(exc).__name__
                exception_message = str(exc) if str(exc) else "No exception message"
                
                if is_last_attempt:
                    logger.warning(
                        f"HTTP Timeout for {request_url} - "
                        f"Status: {status_code} - "
                        f"Exception Type: {exception_type} - "
                        f"Exception Message: {exception_message} - "
                        f"Failed after {attempt} attempt(s)"
                    )
                    raise
                else:
                    logger.info(
                        f"HTTP Timeout for {request_url} - "
                        f"Status: {status_code} - "
                        f"Exception Type: {exception_type} - "
                        f"Exception Message: {exception_message} - "
                        f"Retrying in {self.retry_wait_time}s (attempt {attempt}/{max_attempts - 1})"
                    )
                    await asyncio.sleep(self.retry_wait_time)
            except HTTPError as exc:
                response = exc.response if hasattr(exc, "response") else None
                request_url = exc.request.url if hasattr(exc, "request") and hasattr(exc.request, "url") else url
                status_code = response.status_code if response is not None else "Unknown"
                exception_type = type(exc).__name__
                exception_message = str(exc) if str(exc) else "No exception message"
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
                else:
                    error_details = " - No response object available (likely connection error)"

                logger.warning(
                    f"HTTP Exception for {request_url} - "
                    f"Status: {status_code} - "
                    f"Exception Type: {exception_type} - "
                    f"Exception Message: {exception_message}{error_details}"
                )
                raise

    def _should_retry_response(
        self,
        response: Response,
        attempt: int,
        max_attempts: int,
    ) -> bool:
        if not self.retry_enabled or attempt >= max_attempts - 1:
            return False

        status_code = getattr(response, "status_code", None)
        return (
            isinstance(status_code, int)
            and status_code in self.retryable_status_codes
        )

    def _retry_wait_time(self, response: Response, attempt: int) -> float:
        retry_after = self._parse_retry_after(response)
        if retry_after is not None:
            return retry_after

        delay = min(
            self.retry_backoff_max,
            self.retry_backoff_base * (2 ** max(attempt - 1, 0)),
        )
        if self.retry_jitter > 0 and delay > 0:
            delay += random.uniform(0, delay * self.retry_jitter)
        return delay

    def _parse_retry_after(self, response: Response) -> float | None:
        retry_after = response.headers.get("Retry-After")
        if not retry_after:
            return None

        try:
            return max(float(retry_after), 0.0)
        except ValueError:
            pass

        try:
            retry_at = parsedate_to_datetime(retry_after)
            if retry_at.tzinfo is None:
                retry_at = retry_at.replace(tzinfo=timezone.utc)
            return max((retry_at - datetime.now(timezone.utc)).total_seconds(), 0.0)
        except (TypeError, ValueError):
            return None

    async def get(
        self,
        endpoint: str,
        *,
        params: Optional[Dict[str, Any]] = None,
        headers: Optional[Dict[str, str]] = None,
        raise_for_status: bool = True,
        timeout: Optional[Union[float, Timeout]] = USE_CLIENT_DEFAULT,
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
        timeout: Optional[Union[float, Timeout]] = USE_CLIENT_DEFAULT,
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

    async def post_form(
        self,
        endpoint: str,
        *,
        data: Optional[Dict[str, Any]] = None,
        headers: Optional[Dict[str, str]] = None,
        raise_for_status: bool = True,
        timeout: Optional[Union[float, Timeout]] = USE_CLIENT_DEFAULT,
    ) -> Response:
        request_headers = {
            "Content-Type": "application/x-www-form-urlencoded",
            **(headers or {}),
        }
        return await self._request(
            "POST",
            endpoint,
            form_data=data,
            headers=request_headers,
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
        timeout: Optional[Union[float, Timeout]] = USE_CLIENT_DEFAULT,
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
        timeout: Optional[Union[float, Timeout]] = USE_CLIENT_DEFAULT,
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
        data: Optional[Dict[str, Any]] = None,
        params: Optional[Dict[str, Any]] = None,
        headers: Optional[Dict[str, str]] = None,
        raise_for_status: bool = True,
        timeout: Optional[Union[float, Timeout]] = USE_CLIENT_DEFAULT,
    ) -> Response:
        return await self._request(
            "DELETE",
            endpoint,
            data=data,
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
                request_url = exc.request.url if hasattr(exc, "request") and hasattr(exc.request, "url") else url
                status_code = response.status_code if response is not None else "Unknown"
                exception_type = type(exc).__name__
                exception_message = str(exc) if str(exc) else "No exception message"
                
                logger.warning(
                    f"HTTP Exception (stream) for {request_url} - "
                    f"Status: {status_code} - "
                    f"Exception Type: {exception_type} - "
                    f"Exception Message: {exception_message}"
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
