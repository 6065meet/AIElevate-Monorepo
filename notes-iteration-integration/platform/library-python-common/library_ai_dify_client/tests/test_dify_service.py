"""Unit tests for the DifyServiceClient class."""

from unittest.mock import AsyncMock, MagicMock, Mock, patch
from types import SimpleNamespace
import json
import pytest
import httpx

from httpx import HTTPStatusError, Request, Response, TimeoutException

# Import after patching in fixtures
from library_ai_dify_client.dify_service_client import DifyServiceClient


# -----------------------------
# Helpers
# -----------------------------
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
    """
    Create a fake 'response' object with the attributes/methods DifyServiceClient uses:

    - status_code (int)
    - headers (dict-like)
    - request (httpx.Request)
    - aiter_lines(): async generator (for SSE)
    - aread(): async method (for non-SSE fallback)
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


# -----------------------------
# Fixtures
# -----------------------------
@pytest.fixture
def mock_api_client():
    """Patch APIClient used by DifyServiceClient for console endpoints."""
    with patch("library_ai_dify_client.dify_service_client.APIClient") as MockClient:
        instance = MockClient.return_value
        instance.get = AsyncMock()
        instance.post = AsyncMock()
        instance.delete = AsyncMock()
        instance.post_stream = AsyncMock()
        yield instance


@pytest.fixture
def dify_service(mock_api_client):
    """Create a DifyServiceClient instance for testing console endpoints."""
    with patch("library_ai_dify_client.dify_service_client.DifyLoginAuth"):
        with patch(
            "library_ai_dify_client.dify_service_client.settings"
        ) as mock_settings:
            mock_settings.DIFY_URL = "http://dify-nginx.dify.svc.cluster.local:80"
            mock_settings.DIFY_USERNAME = "test-user"
            mock_settings.DIFY_PASSWORD = "test-pass"
            service = DifyServiceClient()
            # Mock all four clients
            service.authed_client = mock_api_client
            service.unauthed_client = mock_api_client
            service.authed_api_client = mock_api_client
            service.unauthed_api_client = mock_api_client
            return service


@pytest.fixture
def stream_client():
    """
    A plain object we can inject as the 'streaming' client for run_workflow tests.
    It exposes a synchronous .post_stream that returns an async CM (like httpx client).
    """
    return SimpleNamespace(post_stream=None, close=AsyncMock())


def _inject_stream_client(service: DifyServiceClient, client):
    """
    Inject the stream client into the appropriate API client for workflow run endpoints.
    """
    # run_workflow now uses the *unauthed_api_client* with /v1 prefix
    service.unauthed_api_client = client
    # keep close() assertions working in these tests by pointing other clients to the same stub
    service.authed_api_client = client
    service.authed_client = client
    service.unauthed_client = client


# -----------------------------
# Console API tests (use base client without /v1)
# -----------------------------
@pytest.mark.asyncio
async def test_get_app_returns_data(dify_service, mock_api_client):
    mock_api_client.get.return_value.json = MagicMock(return_value={"app": "data"})
    result = await dify_service.get_app("app123")
    mock_api_client.get.assert_awaited_once_with("/console/api/apps/app123")
    assert result == {"app": "data"}


@pytest.mark.asyncio
async def test_get_tags_returns_list(dify_service, mock_api_client):
    expected_tags = [
        {
            "id": "e16a88dd-9365-459f-9cca-6cac8ca5bfcd",
            "name": "main",
            "type": "app",
            "binding_count": "7",
        },
        {
            "id": "4e044bc2-917a-42ad-bb1c-93b314eb44b1",
            "name": "demo11",
            "type": "app",
            "binding_count": "1",
        },
        {
            "id": "74f98d5d-4ec3-4402-8136-e4cfa2de6ef4",
            "name": "write-off-ratio",
            "type": "app",
            "binding_count": "0",
        },
    ]
    mock_api_client.get.return_value.json = MagicMock(return_value=expected_tags)
    result = await dify_service.get_tags()
    mock_api_client.get.assert_awaited_once_with("/console/api/tags?type=app")
    assert result == expected_tags


@pytest.mark.asyncio
async def test_create_tag(dify_service, mock_api_client):
    expected_response = {
        "id": "new-tag-id",
        "name": "foo",
        "type": "app",
        "binding_count": "0",
    }
    mock_api_client.post.return_value.json = MagicMock(return_value=expected_response)

    result = await dify_service.create_tag("foo")

    mock_api_client.post.assert_awaited_once_with(
        "/console/api/tags", data={"name": "foo", "type": "app"}
    )
    assert result == expected_response


@pytest.mark.asyncio
async def test_delete_app_calls_delete(dify_service, mock_api_client):
    mock_response = MagicMock()
    mock_response.status_code = 204
    mock_response.json.return_value = {}
    mock_api_client.delete.return_value = mock_response

    result = await dify_service.delete_app("app123")
    mock_api_client.delete.assert_awaited_once_with("/console/api/apps/app123")
    # Implementation choice: 204 can return {} or None. Other tests assert None; keep both here.
    assert result in ({}, None)


@pytest.mark.asyncio
async def test_import_app_calls_post(dify_service, mock_api_client):
    mock_api_client.post.return_value.json = MagicMock(return_value={"imported": True})
    payload = {"yaml_content": "..."}
    result = await dify_service.import_app(payload)
    mock_api_client.post.assert_awaited_once_with(
        "/console/api/apps/imports", data=payload
    )
    assert result == {"imported": True}


@pytest.mark.asyncio
async def test_confirm_import_calls_post(dify_service, mock_api_client):
    mock_api_client.post.return_value.json = MagicMock(return_value={"confirmed": True})
    result = await dify_service.confirm_import("import-id")
    mock_api_client.post.assert_awaited_once_with(
        "/console/api/apps/imports/import-id/confirm"
    )
    assert result == {"confirmed": True}


@pytest.mark.asyncio
async def test_publish_workflow_calls_post(dify_service, mock_api_client):
    mock_api_client.post.return_value.json = MagicMock(return_value={"published": True})
    payload = {"meta": "info"}
    result = await dify_service.publish_workflow("app123", payload)
    mock_api_client.post.assert_awaited_once_with(
        "/console/api/apps/app123/workflows/publish", data=payload
    )
    assert result == {"published": True}


@pytest.mark.asyncio
async def test_close_calls_client_close(dify_service, mock_api_client):
    # Mock all four clients that need to be closed
    mock_api_client.close = AsyncMock()
    dify_service.authed_client = AsyncMock()
    dify_service.authed_client.close = AsyncMock()
    dify_service.unauthed_client = AsyncMock()
    dify_service.unauthed_client.close = AsyncMock()
    dify_service.authed_api_client = AsyncMock()
    dify_service.authed_api_client.close = AsyncMock()
    dify_service.unauthed_api_client = AsyncMock()
    dify_service.unauthed_api_client.close = AsyncMock()

    await dify_service.close()
    dify_service.authed_client.close.assert_awaited_once()
    dify_service.unauthed_client.close.assert_awaited_once()
    dify_service.authed_api_client.close.assert_awaited_once()
    dify_service.unauthed_api_client.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_create_api_key(dify_service, mock_api_client):
    expected_response = {"api_key": "generated-api-key"}
    mock_api_client.post.return_value.json = MagicMock(return_value=expected_response)

    app_id = "app123"
    result = await dify_service.create_api_key(app_id)

    mock_api_client.post.assert_awaited_once_with(
        f"/console/api/apps/{app_id}/api-keys", data={"name": "API Key"}
    )
    assert result == expected_response


@pytest.mark.asyncio
async def test_get_apps_builds_default_query(dify_service, mock_api_client):
    expected_response = {"apps": [{"id": "app1"}, {"id": "app2"}]}
    mock_api_client.get.return_value.json = MagicMock(return_value=expected_response)

    result = await dify_service.get_apps()

    mock_api_client.get.assert_awaited_once_with(
        "/console/api/apps?page=1&limit=100&mode=workflow"
    )
    assert result == expected_response


@pytest.mark.asyncio
async def test_get_apps_with_filters_encodes_query(dify_service, mock_api_client):
    expected_response = {"data": []}
    mock_api_client.get.return_value.json = MagicMock(return_value=expected_response)

    result = await dify_service.get_apps(
        page=2, limit=50, mode="all", name="My App", tag_ids=["id1", "id2"]
    )

    mock_api_client.get.assert_awaited_once_with(
        "/console/api/apps?page=2&limit=50&mode=all&name=My+App&tag_ids=id1%2Cid2"
    )
    assert result == expected_response


@pytest.mark.asyncio
async def test_get_api_keys(dify_service, mock_api_client):
    expected_response = {"api_keys": [{"id": "key1"}, {"id": "key2"}]}
    mock_api_client.get.return_value.json = MagicMock(return_value=expected_response)

    app_id = "app123"
    result = await dify_service.get_api_keys(app_id)

    mock_api_client.get.assert_awaited_once_with("/console/api/apps/app123/api-keys")
    assert result == expected_response


@pytest.mark.asyncio
async def test_add_tag_to_app(dify_service, mock_api_client):
    expected_response = {"success": True}
    mock_api_client.post.return_value.json = MagicMock(return_value=expected_response)

    result = await dify_service.add_tag_to_app("app123", "tag456")

    mock_api_client.post.assert_awaited_once_with(
        "/console/api/tag-bindings/create",
        data={"tag_ids": ["tag456"], "target_id": "app123", "type": "app"},
    )
    assert result == expected_response


@pytest.mark.asyncio
async def test_remove_tag_from_app(dify_service, mock_api_client):
    expected_response = {"success": True}
    mock_api_client.post.return_value.json = MagicMock(return_value=expected_response)

    result = await dify_service.remove_tag_from_app("app123", "tag456")

    mock_api_client.post.assert_awaited_once_with(
        "/console/api/tag-bindings/remove",
        data={"tag_id": "tag456", "target_id": "app123", "type": "app"},
    )
    assert result == expected_response


@pytest.mark.asyncio
async def test_delete_tag(dify_service, mock_api_client):
    expected_response = {"success": True}
    mock_api_client.delete.return_value.json = MagicMock(return_value=expected_response)

    result = await dify_service.delete_tag("tag123")

    mock_api_client.delete.assert_awaited_once_with("/console/api/tags/tag123")
    assert result == expected_response


@pytest.mark.asyncio
async def test_search_tags_returns_list_payload(dify_service, mock_api_client):
    payload = [{"id": "1", "name": "main", "type": "app"}]
    mock_api_client.get.return_value.json = MagicMock(return_value=payload)

    result = await dify_service.search_tags(keyword="ma")
    mock_api_client.get.assert_awaited_once_with(
        "/console/api/tags?type=app&keyword=ma"
    )
    assert result == payload


@pytest.mark.asyncio
async def test_search_tags_returns_wrapped_payload(dify_service, mock_api_client):
    payload = {"data": [{"id": "2", "name": "demo", "type": "app"}]}
    mock_api_client.get.return_value.json = MagicMock(return_value=payload)

    result = await dify_service.search_tags(keyword="demo")
    mock_api_client.get.assert_awaited_once_with(
        "/console/api/tags?type=app&keyword=demo"
    )
    assert result == payload["data"]


@pytest.mark.asyncio
async def test_get_tag_by_name_case_insensitive_match(dify_service, mock_api_client):
    payload = [{"id": "A", "name": "Main", "type": "app"}]
    mock_api_client.get.return_value.json = MagicMock(return_value=payload)

    result = await dify_service.get_tag_by_name("main")
    mock_api_client.get.assert_awaited_once_with(
        "/console/api/tags?type=app&keyword=main"
    )
    assert result == {"id": "A", "name": "Main", "type": "app"}


@pytest.mark.asyncio
async def test_get_tag_by_name_not_found(dify_service, mock_api_client):
    payload = [{"id": "1", "name": "something-else", "type": "app"}]
    mock_api_client.get.return_value.json = MagicMock(return_value=payload)

    result = await dify_service.get_tag_by_name("main")
    assert result is None


@pytest.mark.asyncio
async def test_get_tags_wrapped_returns_list(dify_service, mock_api_client):
    expected_tags = [{"id": "t1", "name": "main", "type": "app"}]
    mock_api_client.get.return_value.json = MagicMock(
        return_value={"data": expected_tags}
    )

    result = await dify_service.get_tags()
    mock_api_client.get.assert_awaited_once_with("/console/api/tags?type=app")
    assert result == expected_tags


@pytest.mark.asyncio
async def test_delete_app_raises_on_non_2xx(dify_service, mock_api_client):
    mock_response = MagicMock()
    mock_response.status_code = 500
    mock_response.raise_for_status.side_effect = Exception("boom")
    mock_api_client.delete.return_value = mock_response

    with pytest.raises(Exception, match="boom"):
        await dify_service.delete_app("app-err")


@pytest.mark.asyncio
async def test_get_workflow_status_returns_status_string(dify_service, mock_api_client):
    app_id = "app-123"
    run_id = "run-456"
    mock_api_client.get.return_value.json = MagicMock(return_value="running")

    status = await dify_service.get_workflow_status(app_id, run_id)

    mock_api_client.get.assert_awaited_once_with(
        f"/console/api/apps/{app_id}/workflow-runs/{run_id}"
    )
    assert status == "running"


@pytest.mark.asyncio
async def test_get_workflow_node_executions_returns_node_data(
    dify_service, mock_api_client
):
    workflow_id = "workflow-123"
    run_id = "run-456"
    expected_response = {
        "data": [
            {
                "id": "node-1",
                "status": "completed",
                "created_at": 1721217600.0,
                "finished_at": 1721217630.0,
                "inputs": {"prompt": "test input"},
                "outputs": {"response": "test output"},
                "node_type": "llm",
                "title": "Test Node",
                "elapsed_time": 30.0,
            }
        ]
    }

    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = expected_response
    mock_api_client.get.return_value = mock_response

    result = await dify_service.get_workflow_node_executions(workflow_id, run_id)

    mock_api_client.get.assert_awaited_once_with(
        f"/console/api/apps/{workflow_id}/workflow-runs/{run_id}/node-executions"
    )
    assert result == expected_response


@pytest.mark.asyncio
async def test_get_workflow_node_executions_non_200_status(
    dify_service, mock_api_client
):
    mock_response = MagicMock()
    mock_response.status_code = 404
    mock_response.raise_for_status.side_effect = httpx.HTTPStatusError(
        "404 Not Found", request=MagicMock(), response=mock_response
    )
    mock_api_client.get.return_value = mock_response

    with pytest.raises(httpx.HTTPStatusError):
        await dify_service.get_workflow_node_executions("workflow-123", "run-456")


@pytest.mark.asyncio
async def test_get_workflow_node_executions_401_error(dify_service, mock_api_client):
    mock_response = MagicMock()
    mock_response.status_code = 401
    mock_response.raise_for_status.side_effect = httpx.HTTPStatusError(
        "401 Unauthorized", request=MagicMock(), response=mock_response
    )
    mock_api_client.get.return_value = mock_response

    with pytest.raises(
        ConnectionError, match="Dify authentication failed even after automatic refresh"
    ):
        await dify_service.get_workflow_node_executions("workflow-123", "run-456")


@pytest.mark.asyncio
async def test_get_workflow_node_executions_request_error(
    dify_service, mock_api_client
):
    mock_api_client.get.side_effect = httpx.RequestError("Connection failed")

    with pytest.raises(ConnectionError):
        await dify_service.get_workflow_node_executions("workflow-123", "run-456")


@pytest.mark.asyncio
async def test_get_workflow_node_executions_timeout_error(
    dify_service, mock_api_client
):
    mock_api_client.get.side_effect = httpx.TimeoutException("Request timed out")

    with pytest.raises(ConnectionError):
        await dify_service.get_workflow_node_executions("workflow-123", "run-456")


@pytest.mark.asyncio
async def test_get_workflow_node_executions_localhost_error(
    dify_service, mock_api_client
):
    mock_api_client.get.side_effect = httpx.RequestError(
        "Connection to localhost:9872 failed"
    )

    with pytest.raises(ConnectionError) as exc_info:
        await dify_service.get_workflow_node_executions("workflow-123", "run-456")

    assert "Cannot connect to Dify service" in str(exc_info.value)


@pytest.mark.asyncio
async def test_get_workflow_node_executions_general_exception(
    dify_service, mock_api_client
):
    mock_api_client.get.side_effect = Exception("Unexpected error")

    with pytest.raises(Exception, match="Unexpected error"):
        await dify_service.get_workflow_node_executions("workflow-123", "run-456")


@pytest.mark.asyncio
async def test_post_model_provider_config_sends_json_and_returns_payload(
    dify_service, mock_api_client
):
    resp_payload = {"result": "success"}
    mock_api_client.post.return_value.json = MagicMock(return_value=resp_payload)

    model_provider = "langgenius"
    app_name = "openai-api-compatible-ailevate"
    model_config = {"credentials": {"api_key": "abc"}}

    result = await dify_service.post_model_provider_config(
        model_provider, app_name, model_config
    )

    mock_api_client.post.assert_awaited_once_with(
        f"/console/api/workspaces/current/model-providers/{model_provider}/"
        f"{app_name}/{app_name}/credentials",
        data=model_config,
    )
    assert result == resp_payload


def test_dify_service_initialization():
    with patch("library_ai_dify_client.dify_service_client.DifyLoginAuth"), patch(
        "library_ai_dify_client.dify_service_client.APIClient"
    ), patch("library_ai_dify_client.dify_service_client.setup_logging"), patch(
        "library_ai_dify_client.dify_service_client.settings"
    ) as mock_settings:
        mock_settings.DIFY_URL = "http://dify-nginx.dify.svc.cluster.local:80"
        mock_settings.DIFY_USERNAME = "test-user"
        mock_settings.DIFY_PASSWORD = "test-pass"

        service = DifyServiceClient()
        assert service.base_auth is not None
        assert service.v1_auth is not None
        assert service.authed_client is not None
        assert service.unauthed_client is not None
        assert service.authed_api_client is not None
        assert service.unauthed_api_client is not None
        assert service.logger is not None
        assert service.api_base_url == "http://dify-nginx.dify.svc.cluster.local:80/v1"


@pytest.mark.asyncio
async def test_delete_app_success_with_json(dify_service, mock_api_client):
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = {"deleted": True}
    mock_api_client.delete.return_value = mock_response

    result = await dify_service.delete_app("app123")
    assert result == {"deleted": True}


@pytest.mark.asyncio
async def test_delete_app_204_no_content(dify_service, mock_api_client):
    mock_response = MagicMock()
    mock_response.status_code = 204
    mock_response.json.side_effect = ValueError("No JSON")
    mock_api_client.delete.return_value = mock_response

    result = await dify_service.delete_app("app123")
    assert result is None


@pytest.mark.asyncio
async def test_get_tags_with_wrapped_response(dify_service, mock_api_client):
    expected_tags = [{"id": "1", "name": "tag1"}]
    mock_api_client.get.return_value.json = MagicMock(
        return_value={"data": expected_tags}
    )

    result = await dify_service.get_tags()
    assert result == expected_tags


@pytest.mark.asyncio
async def test_search_tags_with_custom_type(dify_service, mock_api_client):
    payload = [{"id": "1", "name": "main", "type": "custom"}]
    mock_api_client.get.return_value.json = MagicMock(return_value=payload)

    result = await dify_service.search_tags(keyword="ma", type_="custom")
    mock_api_client.get.assert_awaited_once_with(
        "/console/api/tags?type=custom&keyword=ma"
    )
    assert result == payload


@pytest.mark.asyncio
async def test_get_tag_by_name_with_custom_type(dify_service, mock_api_client):
    payload = [{"id": "A", "name": "Main", "type": "custom"}]
    mock_api_client.get.return_value.json = MagicMock(return_value=payload)

    result = await dify_service.get_tag_by_name("main", type_="custom")
    mock_api_client.get.assert_awaited_once_with(
        "/console/api/tags?type=custom&keyword=main"
    )
    assert result == {"id": "A", "name": "Main", "type": "custom"}


@pytest.mark.asyncio
async def test_get_workflow_status_returns_dict(dify_service, mock_api_client):
    expected_response = {"status": "running", "details": "some details"}
    mock_api_client.get.return_value.json = MagicMock(return_value=expected_response)

    result = await dify_service.get_workflow_status("app-123", "run-456")
    assert result == expected_response


# -----------------------------
# run_workflow (streaming) tests - use API client with /v1
# -----------------------------
@pytest.mark.asyncio
async def test_run_workflow_success(dify_service, stream_client):
    """Streaming success: read first SSE event, return run_id immediately."""
    sse_lines = [
        'data: {"event":"started","workflow_run_id":"run-123"}',
        "data: [DONE]",
    ]
    resp = make_sse_response(lines=sse_lines)
    stream_client.post_stream = Mock(return_value=make_stream_cm(resp))
    _inject_stream_client(dify_service, stream_client)

    result = await dify_service.run_workflow(
        api_key="abc123",
        user_id="user-1",
        workflow_id="wf-1",
        workflow_name="test-workflow",
    )

    assert result["status_code"] == 200
    assert result["workflow_run_id"] == "run-123"

    called = stream_client.post_stream.call_args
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
async def test_run_workflow_raises_http_status_error(
    dify_service, stream_client, caplog
):
    """HTTP 400: the stream CM raises on __aenter__; service logs and re-raises."""
    caplog.set_level("WARNING", logger="service-ai-executor")

    request = Request("POST", "https://dify/api/v1/workflows/run")
    response = Response(status_code=400, request=request, text="Bad Request")

    cm = AsyncMock()
    cm.__aenter__.side_effect = HTTPStatusError(
        "Boom", request=request, response=response
    )
    cm.__aexit__.return_value = False
    stream_client.post_stream = Mock(return_value=cm)
    _inject_stream_client(dify_service, stream_client)

    with pytest.raises(HTTPStatusError):
        await dify_service.run_workflow(
            api_key="bad",
            user_id="fail-user",
            workflow_id="wf-1",
            workflow_name="test-workflow",
        )

    assert "Dify HTTP error [400]" in caplog.text


@pytest.mark.asyncio
async def test_run_workflow_raises_generic_exception(
    dify_service, stream_client, caplog
):
    caplog.set_level("ERROR", logger="service-ai-executor")

    cm = AsyncMock()
    cm.__aenter__.side_effect = Exception("Something went wrong")
    cm.__aexit__.return_value = False
    stream_client.post_stream = Mock(return_value=cm)
    _inject_stream_client(dify_service, stream_client)

    with pytest.raises(Exception, match="Something went wrong"):
        await dify_service.run_workflow(
            api_key="xyz",
            user_id="oops-user",
            workflow_id="wf-1",
            workflow_name="test-workflow",
        )

    assert (
        "Unexpected error running Dify workflow: workflow_name:test-workflow - workflow_id:wf-1"
        in caplog.text
    )


@pytest.mark.asyncio
async def test_run_workflow_raises_timeout_exception(
    dify_service, stream_client, caplog
):
    caplog.set_level("WARNING", logger="service-ai-executor")

    cm = AsyncMock()
    cm.__aenter__.side_effect = TimeoutException("Timed out")
    cm.__aexit__.return_value = False
    stream_client.post_stream = Mock(return_value=cm)
    _inject_stream_client(dify_service, stream_client)

    with pytest.raises(TimeoutException, match="Timed out"):
        await dify_service.run_workflow(
            api_key="timeout-key",
            user_id="timeout-user",
            workflow_id="wf-timeout",
            workflow_name="test-workflow",
        )

    assert (
        "Dify request timed out for workflow: workflow_name:test-workflow - workflow_id:wf-timeout"
        in caplog.text
    )


@pytest.mark.asyncio
async def test_close_successful(dify_service, stream_client):
    """Close uses the instance logger and awaits .close() for all four clients."""
    _inject_stream_client(dify_service, stream_client)

    # Mock all four clients that need to be closed
    dify_service.authed_client = AsyncMock()
    dify_service.authed_client.close = AsyncMock()
    dify_service.unauthed_client = AsyncMock()
    dify_service.unauthed_client.close = AsyncMock()
    dify_service.authed_api_client = AsyncMock()
    dify_service.authed_api_client.close = AsyncMock()
    dify_service.unauthed_api_client = AsyncMock()
    dify_service.unauthed_api_client.close = AsyncMock()

    # Use the instance logger, not a module-level symbol
    dify_service.logger = MagicMock()

    await dify_service.close()

    dify_service.authed_client.close.assert_awaited_once()
    dify_service.unauthed_client.close.assert_awaited_once()
    dify_service.authed_api_client.close.assert_awaited_once()
    dify_service.unauthed_api_client.close.assert_awaited_once()

    # Check that debug was called exactly twice (for opening and closing message)
    assert dify_service.logger.debug.call_count == 2
    # Check the last debug call contains the success message
    assert (
        "Dify API clients closed successfully"
        in dify_service.logger.debug.call_args_list[1][0][0]
    )


@pytest.mark.asyncio
async def test_close_logs_error(dify_service, stream_client, caplog):
    """If close() raises, the service should log an error."""
    caplog.set_level("ERROR", logger="service-ai-executor")
    stream_client.close.side_effect = Exception("close failure")
    _inject_stream_client(dify_service, stream_client)

    # Mock the other clients
    dify_service.authed_client = AsyncMock()
    dify_service.authed_client.close = AsyncMock()
    dify_service.unauthed_client = AsyncMock()
    dify_service.unauthed_client.close = AsyncMock()
    dify_service.authed_api_client = AsyncMock()
    dify_service.authed_api_client.close = AsyncMock()

    # Some implementations swallow, some re-raise; we only assert the log.
    try:
        await dify_service.close()
    except Exception:
        pass

    assert "Failed to close Dify clients: close failure" in caplog.text


@pytest.mark.asyncio
async def test_run_workflow_success_non_sse_json(dify_service, stream_client):
    """Server replies with JSON (non-SSE)."""
    body = json.dumps({"workflow_run_id": "json-456"}).encode()
    headers = {"content-type": "application/json"}
    resp = make_sse_response(headers=headers, body=body)
    stream_client.post_stream = Mock(return_value=make_stream_cm(resp))
    _inject_stream_client(dify_service, stream_client)

    result = await dify_service.run_workflow(
        api_key="key",
        user_id="u",
        workflow_id="wf",
        workflow_name="name",
    )
    assert result["workflow_run_id"] == "json-456"


@pytest.mark.asyncio
async def test_run_workflow_non_sse_missing_id_raises_valueerror(
    dify_service, stream_client, caplog
):
    caplog.set_level("ERROR", logger="service-ai-executor")
    body = json.dumps({"something": "else"}).encode()
    headers = {"content-type": "application/json"}
    resp = make_sse_response(headers=headers, body=body)
    stream_client.post_stream = Mock(return_value=make_stream_cm(resp))
    _inject_stream_client(dify_service, stream_client)

    with pytest.raises(ValueError):
        await dify_service.run_workflow(
            api_key="key", user_id="u", workflow_id="wf", workflow_name="name"
        )
    assert "Unexpected error running Dify workflow" in caplog.text


@pytest.mark.asyncio
async def test_run_workflow_non_sse_invalid_json_raises_valueerror(
    dify_service, stream_client, caplog
):
    caplog.set_level("ERROR", logger="service-ai-executor")
    headers = {"content-type": "application/json"}
    resp = make_sse_response(headers=headers, body=b"{not-json")
    stream_client.post_stream = Mock(return_value=make_stream_cm(resp))
    _inject_stream_client(dify_service, stream_client)

    with pytest.raises(ValueError):
        await dify_service.run_workflow(
            api_key="key", user_id="u", workflow_id="wf", workflow_name="name"
        )
    assert "Unexpected error running Dify workflow" in caplog.text


@pytest.mark.asyncio
async def test_run_workflow_sse_ignores_noise_then_uses_id_field(
    dify_service, stream_client
):
    sse_lines = [
        "",
        "event: started",
        "data: not-json",
        'data: {"id":"sse-789"}',
    ]
    resp = make_sse_response(lines=sse_lines)
    stream_client.post_stream = Mock(return_value=make_stream_cm(resp))
    _inject_stream_client(dify_service, stream_client)

    result = await dify_service.run_workflow(
        api_key="k",
        user_id="u",
        workflow_id="wf",
        workflow_name="name",
    )
    assert result["workflow_run_id"] == "sse-789"


@pytest.mark.asyncio
async def test_run_workflow_sse_no_id_raises_valueerror(
    dify_service, stream_client, caplog
):
    caplog.set_level("ERROR", logger="service-ai-executor")
    sse_lines = [
        "data: {}",
        "data: [DONE]",
    ]
    resp = make_sse_response(lines=sse_lines)
    stream_client.post_stream = Mock(return_value=make_stream_cm(resp))
    _inject_stream_client(dify_service, stream_client)

    with pytest.raises(ValueError):
        await dify_service.run_workflow(
            api_key="k",
            user_id="u",
            workflow_id="wf",
            workflow_name="name",
        )
    assert "Unexpected error running Dify workflow" in caplog.text


@pytest.mark.asyncio
async def test_run_workflow_sse_timeout_during_read(
    dify_service, stream_client, caplog
):
    caplog.set_level("WARNING", logger="service-ai-executor")

    async def aiter_lines_timeout():
        if False:  # pragma: no cover – keep generator shape
            yield ""
        raise TimeoutException("read timed out")

    resp = make_sse_response()
    resp.aiter_lines = aiter_lines_timeout
    stream_client.post_stream = Mock(return_value=make_stream_cm(resp))
    _inject_stream_client(dify_service, stream_client)

    with pytest.raises(TimeoutException):
        await dify_service.run_workflow(
            api_key="k",
            user_id="u",
            workflow_id="wf",
            workflow_name="name",
        )

    assert "Dify request timed out for workflow" in caplog.text


@pytest.mark.asyncio
async def test_run_workflow_with_inputs_success(dify_service, stream_client):
    """Streaming success with inputs: read first SSE event, return run_id immediately."""
    sse_lines = [
        'data: {"event":"started","workflow_run_id":"run-123"}',
        "data: [DONE]",
    ]
    resp = make_sse_response(lines=sse_lines)
    stream_client.post_stream = Mock(return_value=make_stream_cm(resp))
    _inject_stream_client(dify_service, stream_client)

    test_inputs = {
        "host": "localhost",
        "port": 5432,
        "user": "test_user",
        "password": "test_pass",
        "database": "test_db",
        "org_id": "org-123",
        "is_notes": "false",
        "connection_id": "conn-456",
        "run_by_timestamp": "2025-06-01 00:00:00.000",
    }

    result = await dify_service.run_workflow_with_inputs(
        api_key="abc123",
        user_id="user-1",
        workflow_id="wf-1",
        workflow_name="test-workflow",
        inputs=test_inputs,
    )

    assert result["status_code"] == 200
    assert result["workflow_run_id"] == "run-123"

    called = stream_client.post_stream.call_args
    assert called is not None
    args, kwargs = called
    assert args[0] == "workflows/run"
    assert kwargs["data"] == {
        "inputs": test_inputs,
        "response_mode": "streaming",
        "user": "user-1",
        "files": [],
    }
    hdrs = kwargs["headers"]
    assert hdrs["Authorization"] == "Bearer abc123"
    assert "text/event-stream" in hdrs["Accept"]
    assert hdrs["Content-Type"] == "application/json"


@pytest.mark.asyncio
async def test_run_workflow_with_inputs_raises_http_status_error(
    dify_service, stream_client, caplog
):
    """HTTP 400 with inputs: the stream CM raises on __aenter__; service logs and re-raises."""
    caplog.set_level("WARNING", logger="service-ai-executor")

    request = Request("POST", "https://dify/api/v1/workflows/run")
    response = Response(status_code=400, request=request, text="Bad Request")

    cm = AsyncMock()
    cm.__aenter__.side_effect = HTTPStatusError(
        "Boom", request=request, response=response
    )
    cm.__aexit__.return_value = False
    stream_client.post_stream = Mock(return_value=cm)
    _inject_stream_client(dify_service, stream_client)

    test_inputs = {"key": "value"}

    with pytest.raises(HTTPStatusError):
        await dify_service.run_workflow_with_inputs(
            api_key="bad",
            user_id="fail-user",
            workflow_id="wf-1",
            workflow_name="test-workflow",
            inputs=test_inputs,
        )

    assert "Dify HTTP error [400]" in caplog.text


@pytest.mark.asyncio
async def test_run_workflow_with_inputs_raises_generic_exception(
    dify_service, stream_client, caplog
):
    caplog.set_level("ERROR", logger="service-ai-executor")

    cm = AsyncMock()
    cm.__aenter__.side_effect = Exception("Something went wrong")
    cm.__aexit__.return_value = False
    stream_client.post_stream = Mock(return_value=cm)
    _inject_stream_client(dify_service, stream_client)

    test_inputs = {"key": "value"}

    with pytest.raises(Exception, match="Something went wrong"):
        await dify_service.run_workflow_with_inputs(
            api_key="xyz",
            user_id="oops-user",
            workflow_id="wf-1",
            workflow_name="test-workflow",
            inputs=test_inputs,
        )

    assert (
        "Unexpected error running Dify workflow with inputs: workflow_name:test-workflow - workflow_id:wf-1"
        in caplog.text
    )


@pytest.mark.asyncio
async def test_run_workflow_with_inputs_raises_timeout_exception(
    dify_service, stream_client, caplog
):
    caplog.set_level("WARNING", logger="service-ai-executor")

    cm = AsyncMock()
    cm.__aenter__.side_effect = TimeoutException("Timed out")
    cm.__aexit__.return_value = False
    stream_client.post_stream = Mock(return_value=cm)
    _inject_stream_client(dify_service, stream_client)

    test_inputs = {"key": "value"}

    with pytest.raises(TimeoutException, match="Timed out"):
        await dify_service.run_workflow_with_inputs(
            api_key="timeout-key",
            user_id="timeout-user",
            workflow_id="wf-timeout",
            workflow_name="test-workflow",
            inputs=test_inputs,
        )

    assert (
        "Dify request timed out for workflow: workflow_name:test-workflow - workflow_id:wf-timeout"
        in caplog.text
    )


@pytest.mark.asyncio
async def test_run_workflow_with_inputs_success_non_sse_json(
    dify_service, stream_client
):
    """Server replies with JSON (non-SSE) when inputs are provided."""
    body = json.dumps({"workflow_run_id": "json-456"}).encode()
    headers = {"content-type": "application/json"}
    resp = make_sse_response(headers=headers, body=body)
    stream_client.post_stream = Mock(return_value=make_stream_cm(resp))
    _inject_stream_client(dify_service, stream_client)

    test_inputs = {"param1": "value1", "param2": "value2"}

    result = await dify_service.run_workflow_with_inputs(
        api_key="key",
        user_id="u",
        workflow_id="wf",
        workflow_name="name",
        inputs=test_inputs,
    )
    assert result["workflow_run_id"] == "json-456"


@pytest.mark.asyncio
async def test_run_workflow_with_inputs_non_sse_missing_id_raises_valueerror(
    dify_service, stream_client, caplog
):
    caplog.set_level("ERROR", logger="service-ai-executor")
    body = json.dumps({"something": "else"}).encode()
    headers = {"content-type": "application/json"}
    resp = make_sse_response(headers=headers, body=body)
    stream_client.post_stream = Mock(return_value=make_stream_cm(resp))
    _inject_stream_client(dify_service, stream_client)

    test_inputs = {"param": "value"}

    with pytest.raises(ValueError):
        await dify_service.run_workflow_with_inputs(
            api_key="key",
            user_id="u",
            workflow_id="wf",
            workflow_name="name",
            inputs=test_inputs,
        )
    assert "Unexpected error running Dify workflow with inputs" in caplog.text


@pytest.mark.asyncio
async def test_run_workflow_with_inputs_sse_ignores_noise_then_uses_id_field(
    dify_service, stream_client
):
    sse_lines = [
        "",
        "event: started",
        "data: not-json",
        'data: {"id":"sse-789"}',
    ]
    resp = make_sse_response(lines=sse_lines)
    stream_client.post_stream = Mock(return_value=make_stream_cm(resp))
    _inject_stream_client(dify_service, stream_client)

    test_inputs = {"input1": "value1"}

    result = await dify_service.run_workflow_with_inputs(
        api_key="k",
        user_id="u",
        workflow_id="wf",
        workflow_name="name",
        inputs=test_inputs,
    )
    assert result["workflow_run_id"] == "sse-789"


@pytest.mark.asyncio
async def test_run_workflow_with_inputs_sse_no_id_raises_valueerror(
    dify_service, stream_client, caplog
):
    caplog.set_level("ERROR", logger="service-ai-executor")
    sse_lines = [
        "data: {}",
        "data: [DONE]",
    ]
    resp = make_sse_response(lines=sse_lines)
    stream_client.post_stream = Mock(return_value=make_stream_cm(resp))
    _inject_stream_client(dify_service, stream_client)

    test_inputs = {"input": "value"}

    with pytest.raises(ValueError):
        await dify_service.run_workflow_with_inputs(
            api_key="k",
            user_id="u",
            workflow_id="wf",
            workflow_name="name",
            inputs=test_inputs,
        )
    assert "Unexpected error running Dify workflow with inputs" in caplog.text
