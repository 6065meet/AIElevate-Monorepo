"""Shared Async HTTP client for connection reuse across the gateway."""

import httpx

shared_http_client = httpx.AsyncClient(
    timeout=httpx.Timeout(1800.0), follow_redirects=True
)
