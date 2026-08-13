"""Service for interacting with the Dify API."""

import json
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock, patch

import pytest
from httpx import HTTPStatusError, Request, Response, TimeoutException

from app.services.dify import DifyService


def make_stream_cm(resp_obj):
    """Return an AsyncMock that acts as an async context manager yielding `resp_obj`."""
    cm = AsyncMock()
    cm.__aenter__.return_value = resp_obj
    cm.__aexit__.return_value = False
    return cm


def make_sse_response(
    status_code=200,
    headers=None,
    lines=None,
    body=b"",
    url="https://dify/api/v1/workflows/run",
):
    """Create a fake 'response' object with the methods used by DifyService.

    - status_code, headers, request
    - aiter_lines() async generator
    - aread() async method (for non-SSE fallback)
    """
    if headers is None:
        headers = {"content-type": "text/event-stream"}
    if lines is None:
        lines = []

    req = Request("POST", url)

    async def aiter_lines():
        for line in lines:
            yield line

    async def aread():
        return body

    return SimpleNamespace(
        status_code=status_code,
        headers=headers,
        request=req,
        aiter_lines=aiter_lines,
        aread=aread,
    )


@pytest.fixture
def mock_client():
    """Fixture to provide a mocked APIClient."""
    return AsyncMock()


@pytest.fixture
def dify_service(mock_client):
    """Inject the mocked APIClient into DifyService."""
    service = DifyService()
    service.client = mock_client
    return service


@pytest.mark.asyncio
async def test_run_workflow_success(dify_service, mock_client):
    """Streaming success: read first SSE event, return run_id immediately."""
    sse_lines = [
        'data: {"event":"started","workflow_run_id":"run-123"}',
        "data: [DONE]",
    ]
    resp = make_sse_response(lines=sse_lines)
    # IMPORTANT: post_stream must be a regular Mock returning a context manager
    mock_client.post_stream = Mock(return_value=make_stream_cm(resp))

    result = await dify_service.run_workflow(
        api_key="abc123",
        user_id="user-1",
        workflow_id="wf-1",
        workflow_name="test-workflow",
    )

    assert result["status_code"] == 200
    assert result["workflow_run_id"] == "run-123"

    # Verify call shape
    called = mock_client.post_stream.call_args
    assert called is not None
    args, kwargs = called
    assert args[0] == "workflows/run"
    assert kwargs["data"] == {
        "inputs": {},
        "response_mode": "streaming",
        "user": "user-1",
        "files": [],
    }
    hdrs = kwargs["headers"]
    assert hdrs["Authorization"] == "Bearer abc123"
    assert "text/event-stream" in hdrs["Accept"]
    assert hdrs["Content-Type"] == "application/json"


@pytest.mark.asyncio
async def test_run_workflow_raises_http_status_error(dify_service, mock_client, caplog):
    """HTTP 400: the stream CM raises on __aenter__; service logs and re-raises."""
    caplog.set_level("WARNING", logger="service-ai-executor")

    request = Request("POST", "https://dify/api/v1/workflows/run")
    response = Response(status_code=400, request=request, text="Bad Request")

    cm = AsyncMock()
    cm.__aenter__.side_effect = HTTPStatusError(
        "Boom", request=request, response=response
    )
    cm.__aexit__.return_value = False
    mock_client.post_stream = Mock(return_value=cm)

    with pytest.raises(HTTPStatusError):
        await dify_service.run_workflow(
            api_key="bad",
            user_id="fail-user",
            workflow_id="wf-1",
            workflow_name="test-workflow",
        )

    assert "Dify HTTP error [400]" in caplog.text


@pytest.mark.asyncio
async def test_run_workflow_raises_generic_exception(dify_service, mock_client, caplog):
    """Generic failure coming out of the stream CM."""
    caplog.set_level("ERROR", logger="service-ai-executor")

    cm = AsyncMock()
    cm.__aenter__.side_effect = Exception("Something went wrong")
    cm.__aexit__.return_value = False
    mock_client.post_stream = Mock(return_value=cm)

    with pytest.raises(Exception, match="Something went wrong"):
        await dify_service.run_workflow(
            api_key="xyz",
            user_id="oops-user",
            workflow_id="wf-1",
            workflow_name="test-workflow",
        )

    assert "Unexpected error running Dify workflow: test-workflow - wf-1" in caplog.text


@pytest.mark.asyncio
async def test_run_workflow_raises_timeout_exception(dify_service, mock_client, caplog):
    """Timeout while entering the stream CM."""
    caplog.set_level("WARNING", logger="service-ai-executor")

    cm = AsyncMock()
    cm.__aenter__.side_effect = TimeoutException("Timed out")
    cm.__aexit__.return_value = False
    mock_client.post_stream = Mock(return_value=cm)

    with pytest.raises(TimeoutException, match="Timed out"):
        await dify_service.run_workflow(
            api_key="timeout-key",
            user_id="timeout-user",
            workflow_id="wf-timeout",
            workflow_name="test-workflow",
        )

    assert (
        "Dify request timed out for workflow: test-workflow - wf-timeout" in caplog.text
    )


@pytest.mark.asyncio
async def test_close_successful(dify_service, mock_client):
    """Closing the client logs cleanly."""
    with patch("app.services.dify.logger") as mock_logger:
        await dify_service.close()

    mock_client.close.assert_awaited_once()
    mock_logger.debug.assert_called_once_with("Closed Dify API client.")


@pytest.mark.asyncio
async def test_close_logs_error(dify_service, mock_client, caplog):
    """Error handling during close."""
    caplog.set_level("ERROR", logger="service-ai-executor")
    mock_client.close.side_effect = Exception("close failure")

    await dify_service.close()
    assert "Failed to close Dify client: close failure" in caplog.text


@pytest.mark.asyncio
async def test_run_workflow_success_non_sse_json(dify_service, mock_client):
    """Server replies with JSON (non-SSE)."""
    body = json.dumps({"workflow_run_id": "json-456"}).encode()
    headers = {"content-type": "application/json"}
    resp = make_sse_response(headers=headers, body=body)
    mock_client.post_stream = Mock(return_value=make_stream_cm(resp))

    result = await dify_service.run_workflow(
        api_key="key",
        user_id="u",
        workflow_id="wf",
        workflow_name="name",
    )
    assert result["workflow_run_id"] == "json-456"


@pytest.mark.asyncio
async def test_run_workflow_non_sse_missing_id_raises_valueerror(
    dify_service, mock_client, caplog
):
    """JSON body without workflow_run_id triggers ValueError -> logged as Unexpected error."""  # noqa
    caplog.set_level("ERROR", logger="service-ai-executor")
    body = json.dumps({"something": "else"}).encode()
    headers = {"content-type": "application/json"}
    resp = make_sse_response(headers=headers, body=body)
    mock_client.post_stream = Mock(return_value=make_stream_cm(resp))

    with pytest.raises(ValueError):
        await dify_service.run_workflow(
            api_key="key", user_id="u", workflow_id="wf", workflow_name="name"
        )
    assert "Unexpected error running Dify workflow" in caplog.text


@pytest.mark.asyncio
async def test_run_workflow_non_sse_invalid_json_raises_valueerror(
    dify_service, mock_client, caplog
):
    """Non-SSE with invalid JSON triggers ValueError."""
    caplog.set_level("ERROR", logger="service-ai-executor")
    headers = {"content-type": "application/json"}
    # deliberately invalid JSON
    resp = make_sse_response(headers=headers, body=b"{not-json")
    mock_client.post_stream = Mock(return_value=make_stream_cm(resp))

    with pytest.raises(ValueError):
        await dify_service.run_workflow(
            api_key="key", user_id="u", workflow_id="wf", workflow_name="name"
        )
    assert "Unexpected error running Dify workflow" in caplog.text


@pytest.mark.asyncio
async def test_run_workflow_sse_ignores_noise_then_uses_id_field(
    dify_service, mock_client
):
    """SSE can send noise; run id might appear as 'id' instead of 'workflow_run_id'."""
    sse_lines = [
        "",  # empty line
        "event: started",  # not a data: line
        "data: not-json",  # JSONDecodeError -> continue
        'data: {"id":"sse-789"}',
    ]
    resp = make_sse_response(lines=sse_lines)
    mock_client.post_stream = Mock(return_value=make_stream_cm(resp))

    result = await dify_service.run_workflow(
        api_key="k",
        user_id="u",
        workflow_id="wf",
        workflow_name="name",
    )
    assert result["workflow_run_id"] == "sse-789"


@pytest.mark.asyncio
async def test_run_workflow_sse_no_id_raises_valueerror(
    dify_service, mock_client, caplog
):
    """Stream ends without any event carrying an id."""
    caplog.set_level("ERROR", logger="service-ai-executor")
    sse_lines = [
        "data: {}",  # valid JSON but no ids
        "data: [DONE]",
    ]
    resp = make_sse_response(lines=sse_lines)
    mock_client.post_stream = Mock(return_value=make_stream_cm(resp))

    with pytest.raises(ValueError):
        await dify_service.run_workflow(
            api_key="k",
            user_id="u",
            workflow_id="wf",
            workflow_name="name",
        )
    assert "Unexpected error running Dify workflow" in caplog.text


@pytest.mark.asyncio
async def test_run_workflow_sse_timeout_during_read(dify_service, mock_client, caplog):
    """TimeoutException raised while consuming SSE lines should be logged, re-raised."""
    caplog.set_level("WARNING", logger="service-ai-executor")

    # Must be an async *generator* so `async for` can iterate it
    async def aiter_lines_timeout():
        if False:  # ensure generator shape
            yield ""  # pragma: no cover
        raise TimeoutException("read timed out")

    resp = make_sse_response()  # use default helper signature
    resp.aiter_lines = aiter_lines_timeout  # override the method
    mock_client.post_stream = Mock(return_value=make_stream_cm(resp))

    with pytest.raises(TimeoutException):
        await dify_service.run_workflow(
            api_key="k",
            user_id="u",
            workflow_id="wf",
            workflow_name="name",
        )

    assert "Dify request timed out for workflow" in caplog.text
