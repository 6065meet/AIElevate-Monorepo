"""Tests for the main application setup and core functionality."""

import json
from typing import Any

import httpx
import pytest
from starlette.requests import Request

from app.main import REQUEST_COUNT, REQUEST_LATENCY, app


def test_health_endpoint(test_client):
    """Test the health check endpoint."""
    response = test_client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "Healthy"}


def test_cors_configuration(test_client, monkeypatch):
    """Test CORS headers are properly configured."""
    # Mock upstream client.request so OPTIONS to / doesn't try to hit the real upstream
    from app import main as main_module

    async def fake_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        return httpx.Response(
            status_code=200,
            content=b"{}",
            headers={"Content-Type": "application/json"},
        )

    monkeypatch.setattr(main_module.client, "request", fake_request)

    origin = "http://test-origin.com"
    response = test_client.options(
        "/",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.status_code == 200
    assert "access-control-allow-origin" in response.headers
    assert response.headers["access-control-allow-origin"] == origin


def test_metrics_middleware(test_client, monkeypatch):
    """Test metrics are collected for requests, including proxied ones."""
    from app import main as main_module

    async def fake_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        # Return 404 for this proxied path so we can see a 404 in metrics
        return httpx.Response(
            status_code=404,
            content=b'{"detail":"not found"}',
            headers={"Content-Type": "application/json"},
        )

    monkeypatch.setattr(main_module.client, "request", fake_request)

    # Make test requests: one to health (handled locally), one to proxy
    test_client.get("/health")
    test_client.get("/non-existent-route")

    # Check request count metrics
    samples = REQUEST_COUNT.collect()[0].samples
    status_codes = {s.labels["status_code"] for s in samples}
    assert "200" in status_codes
    assert "404" in status_codes

    # Check latency metrics
    latency_samples = REQUEST_LATENCY.collect()[0].samples
    endpoints = {s.labels["endpoint"] for s in latency_samples}

    # Because of the catch-all route, both /health and /non-existent-route
    # normalize to "/{full_path:path}" in the middleware.
    assert "/{full_path:path}" in endpoints
    assert len(endpoints) >= 1


def test_routes_registered():
    """Test core routes are registered, including proxy route."""
    routes = [route.path for route in app.routes]
    assert "/metrics" in routes
    assert "/health" in routes
    # Catch-all proxy route
    assert "/{full_path:path}" in routes


def test_metrics_endpoint(test_client):
    """Test metrics endpoint returns Prometheus data."""
    # Generate some traffic
    test_client.get("/health")
    response = test_client.get("/metrics")
    assert response.status_code == 200
    assert "http_requests_total" in response.text


def test_proxy_forwards_request_and_strips_hop_by_hop_headers(test_client, monkeypatch):
    """Test that the proxy forwards the request and strips headers on the response."""
    from app import main as main_module

    captured: dict[str, Any] = {}

    async def fake_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        captured["method"] = method
        captured["url"] = str(url)
        captured["params"] = dict(params or {})
        captured["headers"] = dict(headers or {})
        captured["content"] = content

        # Simulate upstream response with hop-by-hop headers that should be stripped
        return httpx.Response(
            status_code=200,
            content=b'{"ok": true}',
            headers={
                "Content-Type": "application/json",
                "Connection": "keep-alive",
                "Transfer-Encoding": "chunked",
            },
        )

    monkeypatch.setattr(main_module.client, "request", fake_request)

    # Make a proxied POST request
    payload = {"x": 1}
    response = test_client.post(
        "/v1/chat/completions?foo=bar",
        data=json.dumps(payload),
        headers={"X-Test": "1"},
    )

    # Response checks
    assert response.status_code == 200
    assert response.json() == {"ok": True}
    # hop-by-hop headers should be stripped from the proxied response
    assert "connection" not in {k.lower() for k in response.headers}
    assert "transfer-encoding" not in {k.lower() for k in response.headers}
    # Content type should still be there
    assert response.headers["content-type"].startswith("application/json")

    # Upstream call checks
    assert captured["method"] == "POST"
    assert captured["url"].endswith("/v1/chat/completions")
    assert captured["params"] == {"foo": "bar"}
    assert json.loads(captured["content"].decode()) == payload

    # Custom header should pass through (case-insensitive)
    captured_headers_lower = {k.lower(): v for k, v in captured["headers"].items()}
    assert captured_headers_lower["x-test"] == "1"


def test_proxy_uses_openai_api_key_override(test_client, monkeypatch):
    """Test that the proxy overrides the Auth header when CHAT_OPENAI_API_KEY is set."""
    from app import main as main_module

    # Force the setting used in main.py to a known value
    monkeypatch.setattr(
        main_module.settings,
        "CHAT_OPENAI_API_KEY",
        "test-key-123",
        raising=False,
    )

    captured: dict[str, Any] = {}

    async def fake_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        captured["headers"] = dict(headers or {})
        return httpx.Response(
            status_code=200,
            content=b'{"ok": true}',
            headers={"Content-Type": "application/json"},
        )

    monkeypatch.setattr(main_module.client, "request", fake_request)

    response = test_client.get(
        "/v1/models",
        headers={"Authorization": "Bearer original-token"},
    )

    assert response.status_code == 200
    # Upstream should see the overridden key, not the original token
    assert captured["headers"]["Authorization"] == "Bearer test-key-123"


def test_proxy_returns_503_when_upstream_unavailable(test_client, monkeypatch):
    """Test that a RequestError from upstream results in a 503 from the proxy."""
    from app import main as main_module

    async def failing_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        req = httpx.Request(method, str(url))
        raise httpx.RequestError("boom", request=req)

    monkeypatch.setattr(main_module.client, "request", failing_request)

    response = test_client.get("/v1/some-endpoint")

    assert response.status_code == 503
    body = response.json()
    assert body["error"] == "llm_unavailable"
    assert "Upstream LLM service not reachable" in body["message"]


def test_proxy_strips_hop_by_hop_request_headers(test_client, monkeypatch):
    """Ensure that hop-by-hop headers on the *incoming* request are stripped."""
    from app import main as main_module

    captured: dict[str, Any] = {}

    async def fake_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        captured["method"] = method
        captured["url"] = str(url)
        captured["params"] = dict(params or {})
        captured["headers"] = dict(headers or {})
        captured["content"] = content
        return httpx.Response(
            status_code=200,
            content=b'{"ok": true}',
            headers={"Content-Type": "application/json"},
        )

    monkeypatch.setattr(main_module.client, "request", fake_request)

    # Send a request with hop-by-hop headers that should be stripped
    response = test_client.get(
        "/v1/test-endpoint?foo=bar",
        headers={
            "Connection": "keep-alive",
            "Keep-Alive": "timeout=5",
            "Proxy-Authenticate": "something",
            "Proxy-Authorization": "secret",
            "TE": "trailers",
            "Trailers": "something",
            "Transfer-Encoding": "chunked",
            "Upgrade": "websocket",
            "X-Custom": "abc",
        },
    )

    assert response.status_code == 200

    # All hop-by-hop headers should be gone when calling upstream
    forwarded = {k.lower(): v for k, v in captured["headers"].items()}
    assert "connection" not in forwarded
    assert "keep-alive" not in forwarded
    assert "proxy-authenticate" not in forwarded
    assert "proxy-authorization" not in forwarded
    assert "te" not in forwarded
    assert "trailers" not in forwarded
    assert "transfer-encoding" not in forwarded
    assert "upgrade" not in forwarded

    # But normal headers should still be forwarded
    assert forwarded["x-custom"] == "abc"


def test_proxy_sets_state_for_upstream_logging_middleware(test_client, monkeypatch):
    """Ensure proxy sets request.state.upstream_path and upstream_status_code."""
    from app import main as main_module

    async def fake_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        return httpx.Response(
            status_code=201,
            content=b'{"created": true}',
            headers={"Content-Type": "application/json"},
        )

    monkeypatch.setattr(main_module.client, "request", fake_request)

    # Capture logger.info calls
    logged: list[tuple[tuple, dict]] = []
    original_info = main_module.logger.info

    def fake_info(*args, **kwargs):
        logged.append((args, kwargs))
        return original_info(*args, **kwargs)

    monkeypatch.setattr(main_module.logger, "info", fake_info)

    response = test_client.post("/v1/items")

    assert response.status_code == 201
    assert response.json() == {"created": True}

    # Find the upstream logging entry
    upstream_logs = [
        args
        for (args, _kwargs) in logged
        if args and isinstance(args[0], str) and "Upstream LLM response" in args[0]
    ]
    assert upstream_logs, "Expected an upstream logging call using request.state.*"

    # The log args should contain the method, path, and status we used
    fmt, method, path, status_code = upstream_logs[0]
    assert "Upstream LLM response" in fmt
    assert method == "POST"
    assert path == "/v1/items"
    assert status_code == 201


def test_proxy_overrides_authorization_header_from_settings(test_client, monkeypatch):
    """Specifically exercise the settings.CHAT_OPENAI_API_KEY branch."""
    from app import main as main_module

    # Force the setting used in main.py to a known value
    monkeypatch.setattr(
        main_module.settings,
        "CHAT_OPENAI_API_KEY",
        "some-chat-key-xyz",
        raising=False,
    )

    captured: dict[str, Any] = {}

    async def fake_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        captured["method"] = method
        captured["url"] = str(url)
        captured["params"] = dict(params or {})
        captured["headers"] = dict(headers or {})
        captured["content"] = content
        return httpx.Response(
            status_code=200,
            content=b'{"ok": true}',
            headers={"Content-Type": "application/json"},
        )

    monkeypatch.setattr(main_module.client, "request", fake_request)

    # Send a request with a "real" Authorization header that should be replaced
    response = test_client.get(
        "/v1/models",
        headers={"Authorization": "Bearer original-token"},
    )

    assert response.status_code == 200

    # Make sure the upstream sees the Authorization header from settings
    assert captured["headers"]["Authorization"] == "Bearer some-chat-key-xyz"


@pytest.mark.asyncio
async def test_proxy_direct_success_path_and_state(monkeypatch):
    """Call proxy() directly to ensure happy path lines are covered."""
    from app import main as main_module

    captured: dict[str, Any] = {}

    async def fake_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        # Capture what the proxy forwards to upstream
        captured["method"] = method
        captured["url"] = str(url)
        captured["params"] = dict(params or {})
        captured["headers"] = dict(headers or {})
        captured["content"] = content

        return httpx.Response(
            status_code=200,
            content=b'{"ok": true}',
            headers={
                "Content-Type": "application/json",
                "Connection": "keep-alive",
                "Transfer-Encoding": "chunked",
            },
        )

    monkeypatch.setattr(main_module.client, "request", fake_request)

    # Build a minimal ASGI scope for a GET request
    scope = {
        "type": "http",
        "method": "GET",
        "scheme": "http",
        "path": "/v1/models",
        "query_string": b"foo=bar",
        "headers": [
            (b"host", b"testserver"),
            (b"x-test", b"1"),
            (b"connection", b"keep-alive"),  # should be stripped before upstream
        ],
        "client": ("testclient", 1234),
        "server": ("testserver", 80),
        "app": main_module.app,
    }

    async def receive():
        # No body for this request
        return {"type": "http.request", "body": b"", "more_body": False}

    request = Request(scope, receive)

    response = await main_module.proxy("v1/models", request)

    # Proxy produced a normal Response
    assert response.status_code == 200
    assert json.loads(response.body.decode()) == {"ok": True}

    # Request state was populated for the logging middleware
    assert request.state.upstream_path == "/v1/models"
    assert request.state.upstream_status_code == 200

    # Hop-by-hop headers from upstream were stripped
    resp_headers_lower = {k.lower(): v for k, v in response.headers.items()}
    assert "connection" not in resp_headers_lower
    assert "transfer-encoding" not in resp_headers_lower

    # Upstream call got the right information
    assert captured["method"] == "GET"
    assert captured["url"].endswith("/v1/models")
    assert captured["params"] == {"foo": "bar"}
    assert captured["headers"]["x-test"] == "1"


@pytest.mark.asyncio
async def test_proxy_direct_authorization_override_branch(monkeypatch):
    """Directly exercise the `if settings.CHAT_OPENAI_API_KEY` branch inside proxy()."""
    from app import main as main_module

    # Ensure the branch is taken
    monkeypatch.setattr(
        main_module.settings,
        "CHAT_OPENAI_API_KEY",
        "override-key-abc",
        raising=False,
    )

    captured: dict[str, Any] = {}

    async def fake_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        captured["headers"] = dict(headers or {})
        return httpx.Response(
            status_code=200,
            content=b"{}",
            headers={"Content-Type": "application/json"},
        )

    monkeypatch.setattr(main_module.client, "request", fake_request)

    scope = {
        "type": "http",
        "method": "GET",
        "scheme": "http",
        "path": "/v1/models",
        "query_string": b"",
        "headers": [
            (b"host", b"testserver"),
            (b"authorization", b"Bearer original-token"),
        ],
        "client": ("testclient", 1234),
        "server": ("testserver", 80),
        "app": main_module.app,
    }

    async def receive():
        return {"type": "http.request", "body": b"", "more_body": False}

    request = Request(scope, receive)

    response = await main_module.proxy("v1/models", request)
    assert response.status_code == 200

    # Upstream sees the overridden Authorization header from settings
    assert captured["headers"]["Authorization"] == "Bearer override-key-abc"


@pytest.mark.asyncio
async def test_proxy_direct_upstream_request_error_sets_state_and_503(monkeypatch):
    """Call proxy() directly and simulate an httpx.RequestError to hit the except."""
    from app import main as main_module

    async def failing_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        req = httpx.Request(method, str(url))
        raise httpx.RequestError("boom", request=req)

    monkeypatch.setattr(main_module.client, "request", failing_request)

    scope = {
        "type": "http",
        "method": "GET",
        "scheme": "http",
        "path": "/v1/failing-endpoint",
        "query_string": b"",
        "headers": [(b"host", b"testserver")],
        "client": ("testclient", 1234),
        "server": ("testserver", 80),
        "app": main_module.app,
    }

    async def receive():
        return {"type": "http.request", "body": b"", "more_body": False}

    request = Request(scope, receive)

    response = await main_module.proxy("v1/failing-endpoint", request)

    # Proxy should convert upstream failure to a 503
    assert response.status_code == 503
    body = json.loads(response.body.decode())
    assert body["error"] == "llm_unavailable"

    # The error string is recorded on request.state for the logging middleware
    assert "boom" in request.state.upstream_error
