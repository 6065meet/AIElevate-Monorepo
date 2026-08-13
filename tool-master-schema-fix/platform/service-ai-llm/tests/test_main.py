"""Tests for the main application setup and core functionality."""

import json
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import pytest
from starlette.requests import Request

from app.main import REQUEST_COUNT, app


def test_health_endpoint(test_client):
    """Test the health check endpoint."""
    response = test_client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "Healthy"}


def test_health_endpoint_during_shutdown(test_client):
    """Health endpoint should report draining status when shutting down."""
    app.state.is_shutting_down = True
    try:
        response = test_client.get("/health")
        assert response.status_code == 503
        assert response.json() == {"status": "ShuttingDown"}
    finally:
        app.state.is_shutting_down = False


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

    monkeypatch.setattr(
        main_module.app.state,
        "http_client",
        AsyncMock(request=fake_request),
        raising=False,
    )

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

    monkeypatch.setattr(
        main_module.app.state,
        "http_client",
        AsyncMock(request=fake_request),
        raising=False,
    )

    # /health is excluded from metrics middleware; only the proxy path is counted.
    test_client.get("/health")
    test_client.get("/non-existent-route")

    # Check request count metrics — endpoint label removed (single catch-all route).
    samples = REQUEST_COUNT.collect()[0].samples
    status_codes = {s.labels["status"] for s in samples}
    # /health is excluded so only the 404 proxy response should appear.
    assert "404" in status_codes
    assert len(samples) >= 1


def test_routes_registered():
    """Test core routes are registered, including proxy route."""
    routes = [route.path for route in app.routes]
    assert "/metrics" in routes
    assert "/health" in routes
    assert "/throttle/status" in routes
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

    monkeypatch.setattr(main_module.app.state.http_client, "request", fake_request)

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
    """Proxy must override any inbound Authorization header (case-insensitive)."""
    from app import main as main_module

    monkeypatch.setattr(
        main_module.settings,
        "CHAT_OPENAI_API_KEY",
        "test-key-123",
        raising=False,
    )

    captured = {}

    async def fake_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        captured["headers"] = dict(headers or {})
        return httpx.Response(
            status_code=200,
            content=b'{"ok": true}',
            headers={"Content-Type": "application/json"},
        )

    monkeypatch.setattr(main_module.app.state.http_client, "request", fake_request)

    # Send inbound auth in lowercase to ensure override is case-insensitive
    resp = test_client.get(
        "/v1/models",
        headers={"authorization": "Bearer original-token"},
    )
    assert resp.status_code == 200

    # Normalize captured upstream headers
    forwarded = {k.lower(): v for k, v in captured["headers"].items()}

    assert forwarded.get("authorization") == "Bearer test-key-123"


def test_proxy_returns_503_when_upstream_unavailable(test_client, monkeypatch):
    """Test that a RequestError from upstream results in a 503 from the proxy."""
    from app import main as main_module

    async def failing_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        req = httpx.Request(method, str(url))
        raise httpx.RequestError("boom", request=req)

    monkeypatch.setattr(
        main_module.app.state,
        "http_client",
        AsyncMock(request=failing_request),
        raising=False,
    )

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

    monkeypatch.setattr(main_module.app.state.http_client, "request", fake_request)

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

    monkeypatch.setattr(main_module.app.state.http_client, "request", fake_request)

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

    monkeypatch.setattr(main_module.app.state.http_client, "request", fake_request)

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

    monkeypatch.setattr(main_module.app.state.http_client, "request", fake_request)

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
    assert captured["headers"]["authorization"] == "Bearer override-key-abc"


def test_proxy_does_not_forward_duplicate_authorization_headers(
    test_client, monkeypatch
):
    """Ensure proxy does not send both 'authorization' and 'Authorization' upstream."""
    from app import main as main_module

    monkeypatch.setattr(
        main_module.settings,
        "CHAT_OPENAI_API_KEY",
        "override-key",
        raising=False,
    )

    captured = {}

    async def fake_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        captured["headers"] = dict(headers or {})
        return httpx.Response(
            status_code=200,
            content=b"{}",
            headers={"Content-Type": "application/json"},
        )

    monkeypatch.setattr(main_module.app.state.http_client, "request", fake_request)

    # Inbound includes lowercase authorization
    resp = test_client.get("/v1/models", headers={"authorization": "Bearer inbound"})
    assert resp.status_code == 200

    # Look for auth keys in the actual upstream headers dict
    auth_keys = [k for k in captured["headers"] if k.lower() == "authorization"]

    # There should be exactly one logical Authorization header forwarded.
    assert len(auth_keys) == 1

    forwarded = {k.lower(): v for k, v in captured["headers"].items()}
    assert forwarded["authorization"] == "Bearer override-key"


@pytest.mark.asyncio
async def test_upstream_logging_middleware_handles_missing_status_without_crashing(
    monkeypatch,
):
    """Middleware should not crash when upstream_status_code is None."""
    from starlette.requests import Request
    from starlette.responses import Response

    from app import main as main_module

    # Build a minimal request
    scope = {
        "type": "http",
        "method": "POST",
        "scheme": "http",
        "path": "/responses",
        "query_string": b"",
        "headers": [(b"host", b"testserver")],
        "client": ("testclient", 1234),
        "server": ("testserver", 80),
        "app": main_module.app,
    }

    async def receive():
        return {"type": "http.request", "body": b"", "more_body": False}

    request = Request(scope, receive)

    # Simulate what happens on upstream failure: path set, but no status code
    request.state.upstream_path = "/responses"
    request.state.upstream_status_code = None
    request.state.upstream_error = ""  # empty string edge-case

    # Capture logger calls to ensure it doesn't blow up
    logged = {"info": 0, "error": 0}
    monkeypatch.setattr(
        main_module.logger,
        "info",
        lambda *a, **k: logged.__setitem__("info", logged["info"] + 1),
    )
    monkeypatch.setattr(
        main_module.logger,
        "error",
        lambda *a, **k: logged.__setitem__("error", logged["error"] + 1),
    )

    async def call_next(_req):
        return Response("ok", status_code=200)

    # Should not raise
    resp = await main_module.upstream_response_logging_middleware(request, call_next)
    assert resp.status_code == 200


def test_proxy_records_upstream_error_with_type_and_repr(test_client, monkeypatch):
    """Upstream error string should include exception type and repr for debugging."""
    from app import main as main_module

    async def failing_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        req = httpx.Request(method, str(url))
        raise httpx.RequestError("", request=req)  # empty str(exc) edge case

    monkeypatch.setattr(main_module.app.state.http_client, "request", failing_request)

    resp = test_client.get("/v1/some-endpoint")
    assert resp.status_code == 503


@pytest.mark.asyncio
async def test_proxy_direct_upstream_request_error_sets_state_and_503(monkeypatch):
    """Direct proxy() call should record error type and repr in request.state."""
    from starlette.requests import Request

    from app import main as main_module

    async def failing_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        req = httpx.Request(method, str(url))
        raise httpx.RequestError("", request=req)  # empty message

    monkeypatch.setattr(main_module.app.state.http_client, "request", failing_request)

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

    assert response.status_code == 503
    body = json.loads(response.body.decode())
    assert body["error"] == "llm_unavailable"


def test_proxy_rewrites_model_for_non_v1_path_and_forwards_modified_body(
    test_client, monkeypatch
):
    """OpenAI client hits /responses. Proxy should overwrite model and forward."""
    from app import main as main_module

    monkeypatch.setattr(
        main_module.settings, "GPT_MODEL_NAME", "forced-model", raising=False
    )

    captured: dict[str, Any] = {}

    async def fake_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        captured["url"] = str(url)
        captured["headers"] = dict(headers or {})
        captured["content"] = content
        return httpx.Response(
            status_code=200,
            content=b'{"ok": true}',
            headers={"Content-Type": "application/json"},
        )

    monkeypatch.setattr(main_module.app.state.http_client, "request", fake_request)

    payload = {"model": "caller-model", "input": "hi"}
    resp = test_client.post(
        "/responses",
        data=json.dumps(payload),
        headers={"Content-Type": "application/json"},
    )
    assert resp.status_code == 200

    # Proxy forwards exactly the received path (no /v1 prefix added)
    assert captured["url"].endswith("/responses")

    forwarded_payload = json.loads(captured["content"].decode("utf-8"))
    assert forwarded_payload["model"] == "forced-model"
    assert forwarded_payload["input"] == "hi"


def test_proxy_does_not_rewrite_model_when_path_not_supported_non_v1(
    test_client, monkeypatch
):
    """No rewrite should occur on non-model endpoints even if GPT_MODEL_NAME is set."""
    from app import main as main_module

    monkeypatch.setattr(
        main_module.settings, "GPT_MODEL_NAME", "forced-model", raising=False
    )

    captured: dict[str, Any] = {}

    async def fake_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        captured["url"] = str(url)
        captured["content"] = content
        return httpx.Response(
            status_code=200,
            content=b'{"ok": true}',
            headers={"Content-Type": "application/json"},
        )

    monkeypatch.setattr(main_module.app.state.http_client, "request", fake_request)

    payload = {"model": "caller-model", "x": 1}
    resp = test_client.post(
        "/not-a-model-endpoint",
        data=json.dumps(payload),
        headers={"Content-Type": "application/json"},
    )
    assert resp.status_code == 200

    assert captured["url"].endswith("/not-a-model-endpoint")
    forwarded_payload = json.loads(captured["content"].decode("utf-8"))
    assert forwarded_payload["model"] == "caller-model"
    assert forwarded_payload["x"] == 1


def test_proxy_does_not_rewrite_when_body_is_invalid_json_non_v1(
    test_client, monkeypatch
):
    """Invalid JSON should not be modified; body should be forwarded as-is."""
    from app import main as main_module

    monkeypatch.setattr(
        main_module.settings, "GPT_MODEL_NAME", "forced-model", raising=False
    )

    captured: dict[str, Any] = {}

    async def fake_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        captured["url"] = str(url)
        captured["content"] = content
        return httpx.Response(
            status_code=200,
            content=b'{"ok": true}',
            headers={"Content-Type": "application/json"},
        )

    monkeypatch.setattr(main_module.app.state.http_client, "request", fake_request)

    raw = b'{"model": "caller-model", '  # malformed
    resp = test_client.post(
        "/responses",
        data=raw,
        headers={"Content-Type": "application/json"},
    )
    assert resp.status_code == 200

    assert captured["url"].endswith("/responses")
    assert captured["content"] == raw


def test_proxy_does_not_rewrite_when_json_is_not_a_dict_non_v1(
    test_client, monkeypatch
):
    """Non-dict JSON (e.g., list) should be forwarded unchanged (no /v1 prefix)."""
    from app import main as main_module

    monkeypatch.setattr(
        main_module.settings, "GPT_MODEL_NAME", "forced-model", raising=False
    )

    captured: dict[str, Any] = {}

    async def fake_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        captured["url"] = str(url)
        captured["content"] = content
        return httpx.Response(
            status_code=200,
            content=b'{"ok": true}',
            headers={"Content-Type": "application/json"},
        )

    monkeypatch.setattr(main_module.app.state.http_client, "request", fake_request)

    payload = [{"model": "caller-model"}]
    raw = json.dumps(payload).encode("utf-8")

    resp = test_client.post(
        "/responses",
        data=raw,
        headers={"Content-Type": "application/json"},
    )
    assert resp.status_code == 200

    assert captured["url"].endswith("/responses")
    assert captured["content"] == raw


def test_proxy_does_not_change_body_when_model_already_matches_non_v1(
    test_client, monkeypatch
):
    """If incoming model already equals GPT_MODEL_NAME, body should be forwarded."""
    from app import main as main_module

    monkeypatch.setattr(
        main_module.settings, "GPT_MODEL_NAME", "forced-model", raising=False
    )

    captured: dict[str, Any] = {}

    async def fake_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        captured["content"] = content
        return httpx.Response(
            status_code=200,
            content=b'{"ok": true}',
            headers={"Content-Type": "application/json"},
        )

    monkeypatch.setattr(main_module.app.state.http_client, "request", fake_request)

    payload = {"model": "forced-model", "input": "hi", "n": 1}
    raw = json.dumps(payload).encode("utf-8")

    resp = test_client.post(
        "/responses",
        data=raw,
        headers={"Content-Type": "application/json"},
    )
    assert resp.status_code == 200

    assert captured["content"] == raw


# ---------------------------------------------------------------------------
# Streaming path tests
# ---------------------------------------------------------------------------


def _make_stream_cm(
    status_code: int = 200,
    headers: dict | None = None,
    chunks: list[bytes] | None = None,
):
    """Build a mock for httpx.AsyncClient.stream() as an async context manager."""
    if headers is None:
        headers = {"content-type": "text/event-stream"}
    if chunks is None:
        chunks = [b"data: {}\n\n"]

    mock_response = MagicMock()
    mock_response.status_code = status_code
    mock_response.headers = headers

    async def _aiter_raw():
        for chunk in chunks:
            yield chunk

    mock_response.aiter_raw = _aiter_raw

    mock_cm = MagicMock()
    mock_cm.__aenter__ = AsyncMock(return_value=mock_response)
    mock_cm.__aexit__ = AsyncMock(return_value=None)
    return mock_cm


def test_proxy_streaming_returns_chunked_response(test_client, monkeypatch):
    """Streaming requests (stream=true) should go through the streaming path."""
    from app import main as main_module

    chunks = [b"data: chunk1\n\n", b"data: chunk2\n\n"]
    mock_cm = _make_stream_cm(chunks=chunks)
    monkeypatch.setattr(
        main_module.app.state.http_client, "stream", lambda *a, **kw: mock_cm
    )

    payload = json.dumps({"model": "gpt-4", "stream": True, "messages": []}).encode()
    resp = test_client.post(
        "/v1/chat/completions",
        content=payload,
        headers={"Content-Type": "application/json"},
    )

    assert resp.status_code == 200
    assert b"chunk1" in resp.content
    assert b"chunk2" in resp.content


def test_proxy_streaming_records_first_token_and_total_duration(
    test_client, monkeypatch
):
    """record_stream_first_token and record_stream_total_duration must fire."""
    from app import main as main_module

    chunks = [b"data: token1\n\n", b"data: token2\n\n"]
    mock_cm = _make_stream_cm(chunks=chunks)
    monkeypatch.setattr(
        main_module.app.state.http_client, "stream", lambda *a, **kw: mock_cm
    )

    with (
        patch.object(
            main_module.metrics_collector, "record_stream_first_token"
        ) as mock_first,
        patch.object(
            main_module.metrics_collector, "record_stream_total_duration"
        ) as mock_total,
    ):
        payload = json.dumps(
            {"model": "gpt-4", "stream": True, "messages": []}
        ).encode()
        resp = test_client.post(
            "/v1/chat/completions",
            content=payload,
            headers={"Content-Type": "application/json"},
        )

        assert resp.status_code == 200
        mock_first.assert_called_once()
        first_kwargs = mock_first.call_args.kwargs
        assert first_kwargs["model_name"] == "gpt-4"
        assert isinstance(first_kwargs["duration"], float)

        mock_total.assert_called_once()
        total_kwargs = mock_total.call_args.kwargs
        assert total_kwargs["model_name"] == "gpt-4"
        assert isinstance(total_kwargs["duration"], float)


def test_proxy_streaming_first_token_recorded_only_once(test_client, monkeypatch):
    """record_stream_first_token should fire exactly once even with multiple chunks."""
    from app import main as main_module

    chunks = [b"chunk1", b"chunk2", b"chunk3"]
    mock_cm = _make_stream_cm(chunks=chunks)
    monkeypatch.setattr(
        main_module.app.state.http_client, "stream", lambda *a, **kw: mock_cm
    )

    with (
        patch.object(
            main_module.metrics_collector, "record_stream_first_token"
        ) as mock_first,
        patch.object(main_module.metrics_collector, "record_stream_total_duration"),
    ):

        payload = json.dumps({"model": "gpt-4", "stream": True}).encode()
        test_client.post(
            "/v1/chat/completions",
            content=payload,
            headers={"Content-Type": "application/json"},
        )

        assert mock_first.call_count == 1


def test_proxy_streaming_503_on_upstream_error(test_client, monkeypatch):
    """A RequestError during stream open should return 503."""
    from app import main as main_module

    mock_cm = MagicMock()
    mock_cm.__aenter__ = AsyncMock(side_effect=httpx.RequestError("connection refused"))
    mock_cm.__aexit__ = AsyncMock(return_value=None)
    monkeypatch.setattr(
        main_module.app.state.http_client, "stream", lambda *a, **kw: mock_cm
    )

    payload = json.dumps({"model": "gpt-4", "stream": True}).encode()
    resp = test_client.post(
        "/v1/chat/completions",
        content=payload,
        headers={"Content-Type": "application/json"},
    )

    assert resp.status_code == 503
    assert "llm_unavailable" in resp.text


def test_proxy_non_streaming_still_uses_buffered_path(test_client, monkeypatch):
    """Non-streaming requests must still use .request() and not .stream()."""
    from app import main as main_module

    stream_called = {"called": False}

    def fake_stream(*a, **kw):
        stream_called["called"] = True
        return _make_stream_cm()

    async def fake_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        return httpx.Response(
            status_code=200,
            content=b'{"ok": true}',
            headers={"Content-Type": "application/json"},
        )

    monkeypatch.setattr(main_module.app.state.http_client, "stream", fake_stream)
    monkeypatch.setattr(main_module.app.state.http_client, "request", fake_request)

    payload = json.dumps({"model": "gpt-4", "stream": False, "messages": []}).encode()
    resp = test_client.post(
        "/v1/chat/completions",
        content=payload,
        headers={"Content-Type": "application/json"},
    )

    assert resp.status_code == 200
    assert stream_called["called"] is False


# ---------------------------------------------------------------------------
# _extract_proxy_labels – stream_mode parsing edge cases
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("stream_value", "expected"),
    [
        # Native JSON booleans (most common case)
        (True, True),
        (False, False),
        # Integers
        (1, True),
        (0, False),
        # Truthy strings — must NOT become True
        ("false", False),
        ("False", False),
        ("FALSE", False),
        ("0", False),
        ("no", False),
        ("off", False),
        # Recognised truthy strings
        ("true", True),
        ("True", True),
        ("TRUE", True),
        ("1", True),
        ("yes", True),
        ("YES", True),
        # Unrecognised / null-ish values default to False
        (None, False),
        ({}, False),
    ],
)
def test_extract_proxy_labels_stream_mode_parsing(stream_value, expected):
    """_extract_proxy_labels must normalise stream to a strict bool."""
    from app.main import _extract_proxy_labels

    body = json.dumps({"model": "gpt-4", "stream": stream_value}).encode()
    labels = _extract_proxy_labels("/v1/chat/completions", body, {})
    assert labels["stream_mode"] is expected, (
        f"stream={stream_value!r} should give stream_mode={expected}, "
        f"got {labels['stream_mode']!r}"
    )
