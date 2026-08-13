"""Unit tests for the DifyService class."""

from unittest.mock import ANY, AsyncMock, MagicMock, patch

import httpx
import pytest

from app.services.dify import DifyService


@pytest.fixture
def mock_api_client():
    """Patch APIClient where DifyService uses it."""
    with patch("app.services.dify.APIClient") as MockClient:
        instance = MockClient.return_value
        instance.get = AsyncMock()
        instance.post = AsyncMock()
        instance.delete = AsyncMock()
        yield instance


@pytest.fixture
def dify_service(mock_api_client):
    """Create a DifyService instance for testing."""
    with patch("app.services.dify.DifyLoginAuth"):
        return DifyService()


@pytest.mark.asyncio
async def test_get_app_returns_data(dify_service, mock_api_client):
    """Test that get_app returns the expected data."""
    mock_api_client.get.return_value.json = MagicMock(return_value={"app": "data"})
    result = await dify_service.get_app("app123")
    mock_api_client.get.assert_awaited_once_with("/console/api/apps/app123")
    assert result == {"app": "data"}


@pytest.mark.asyncio
async def test_get_tags_returns_list(dify_service, mock_api_client):
    """Test that get_tags returns the expected list of tags."""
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
    """Test that create_tag calls the correct endpoint with proper payload."""
    expected_response = {
        "id": "new-tag-id",
        "name": "foo",
        "type": "app",
        "binding_count": "0",
    }
    mock_api_client.post.return_value.json = MagicMock(return_value=expected_response)

    result = await dify_service.create_tag("foo")

    expected_payload = {"name": "foo", "type": "app"}
    mock_api_client.post.assert_awaited_once_with(
        "/console/api/tags", data=expected_payload
    )
    assert result == expected_response


@pytest.mark.asyncio
async def test_delete_app_calls_delete(dify_service, mock_api_client):
    """Test that delete_app calls the correct endpoint and handles 204 response."""
    # Mock a 204 response with no content
    mock_response = MagicMock()
    mock_response.status_code = 204
    mock_response.json.return_value = {}  # Empty response for 204
    mock_api_client.delete.return_value = mock_response

    result = await dify_service.delete_app("app123")
    mock_api_client.delete.assert_awaited_once_with("/console/api/apps/app123")
    assert result == {}  # Should return empty dict for 204 response


@pytest.mark.asyncio
async def test_import_app_calls_post(dify_service, mock_api_client):
    """Test that import_app calls the correct endpoint and returns the expected data."""
    mock_api_client.post.return_value.json = MagicMock(return_value={"imported": True})
    payload = {"yaml_content": "..."}
    result = await dify_service.import_app(payload)
    mock_api_client.post.assert_awaited_once_with(
        "/console/api/apps/imports", data=payload
    )
    assert result == {"imported": True}


@pytest.mark.asyncio
async def test_confirm_import_calls_post(dify_service, mock_api_client):
    """Test that confirm_import calls the correct endpoint and returns expected data."""
    mock_api_client.post.return_value.json = MagicMock(return_value={"confirmed": True})
    result = await dify_service.confirm_import("import-id")
    mock_api_client.post.assert_awaited_once_with(
        "/console/api/apps/imports/import-id/confirm"
    )
    assert result == {"confirmed": True}


@pytest.mark.asyncio
async def test_publish_workflow_calls_post(dify_service, mock_api_client):
    """Test that publish_workflow calls correct endpoint and returns expected data."""
    mock_api_client.post.return_value.json = MagicMock(return_value={"published": True})
    payload = {"meta": "info"}
    result = await dify_service.publish_workflow("app123", payload)
    mock_api_client.post.assert_awaited_once_with(
        "/console/api/apps/app123/workflows/publish", data=payload
    )
    assert result == {"published": True}


@pytest.mark.asyncio
async def test_install_marketplace_plugin(dify_service, mock_api_client):
    """Test that install_marketplace_plugin sends correct data and handles response."""
    expected_response = {"all_installed": False, "task_id": "test-task-id"}
    mock_api_client.post.return_value.json = MagicMock(return_value=expected_response)

    plugin_ids = ["langgenius/fish_audio_tool:0.0.6@dd6b3..."]
    result = await dify_service.install_marketplace_plugin(plugin_ids)

    mock_api_client.post.assert_awaited_once_with(
        "/console/api/workspaces/current/plugin/install/marketplace",
        data={"plugin_unique_identifiers": plugin_ids},
    )
    assert result == expected_response


@pytest.mark.asyncio
async def test_get_plugin_install_task(dify_service, mock_api_client):
    """Test that get_plugin_install_task fetches task status properly."""
    expected_response = {
        "task": {
            "id": "test-task-id",
            "status": "running",
        }
    }
    mock_api_client.get.return_value.json = MagicMock(return_value=expected_response)

    result = await dify_service.get_plugin_install_task("test-task-id")

    mock_api_client.get.assert_awaited_once_with(
        "/console/api/workspaces/current/plugin/tasks/test-task-id"
    )
    assert result == expected_response


@pytest.mark.asyncio
async def test_close_calls_client_close():
    """Test that close calls the client's close method."""
    with patch("app.services.dify.APIClient") as MockClient:
        mock_instance = MockClient.return_value
        mock_instance.close = AsyncMock()

        service = DifyService()
        await service.close()
        mock_instance.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_get_installed_plugins(dify_service, mock_api_client):
    """Test that get_installed_plugins calls the correct endpoint."""
    expected_plugins = {"plugins": [{"plugin_unique_identifier": "abc"}]}
    mock_api_client.get.return_value.json = MagicMock(return_value=expected_plugins)

    result = await dify_service.get_installed_plugins()

    mock_api_client.get.assert_awaited_once_with(
        "/console/api/workspaces/current/plugin/list"
    )
    assert result == expected_plugins["plugins"]


@pytest.mark.asyncio
async def test_upload_plugin_package(dify_service, mock_api_client):
    """Test that upload_plugin_package posts file content properly."""
    expected_response = {
        "id": "plugin-id",
        "status": "uploaded",
        "Message": "success",
        "Code": 0,
    }
    mock_api_client.post.return_value.json = MagicMock(return_value=expected_response)

    file_bytes = b"fake-package-bytes"
    filename = "custom.pkg"

    result = await dify_service.upload_plugin_package(file_bytes, filename)

    mock_api_client.post.assert_awaited_once_with(
        "/console/api/workspaces/current/plugin/upload/pkg",
        files={"pkg": (filename, ANY, "application/octet-stream")},
    )
    assert result == expected_response


@pytest.mark.asyncio
async def test_install_plugin_from_uploaded_pkg(dify_service, mock_api_client):
    """Test install_plugin_from_uploaded_pkg sends correct data and handles response."""
    expected_response = {"task_id": "pkg-task-456", "all_installed": False}
    mock_api_client.post.return_value.json = MagicMock(return_value=expected_response)

    plugin_ids = ["plugin/from/pkg:0.1.0@abcd123"]
    result = await dify_service.install_plugin_from_uploaded_pkg(plugin_ids)

    mock_api_client.post.assert_awaited_once_with(
        "/console/api/workspaces/current/plugin/install/pkg",
        data={"plugin_unique_identifiers": plugin_ids},
    )
    assert result == expected_response


@pytest.mark.asyncio
async def test_create_api_key(dify_service, mock_api_client):
    """Test that create_api_key calls the correct endpoint and returns expected data."""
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
    """get_apps builds the correct default querystring."""
    expected_response = {"apps": [{"id": "app1"}, {"id": "app2"}]}
    mock_api_client.get.return_value.json = MagicMock(return_value=expected_response)

    result = await dify_service.get_apps()

    mock_api_client.get.assert_awaited_once_with(
        "/console/api/apps?page=1&limit=100&mode=workflow"
    )
    assert result == expected_response


@pytest.mark.asyncio
async def test_get_apps_with_filters_encodes_query(dify_service, mock_api_client):
    """get_apps correctly encodes page/limit/mode/name/tag_ids."""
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
    """Test that get_api_keys returns API keys for an app."""
    expected_response = {"api_keys": [{"id": "key1"}, {"id": "key2"}]}
    mock_api_client.get.return_value.json = MagicMock(return_value=expected_response)

    app_id = "app123"
    result = await dify_service.get_api_keys(app_id)

    mock_api_client.get.assert_awaited_once_with("/console/api/apps/app123/api-keys")
    assert result == expected_response


@pytest.mark.asyncio
async def test_upload_plugin_package_raises_for_status_on_http_error(
    dify_service, mock_api_client
):
    """Test that upload_plugin_package raises an exception on HTTP error."""
    mock_response = MagicMock()
    mock_response.raise_for_status.side_effect = Exception("HTTP 500")
    mock_response.json.return_value = {"Message": "success", "Code": 0}
    mock_api_client.post.return_value = mock_response

    with pytest.raises(Exception, match="HTTP 500"):
        await dify_service.upload_plugin_package(b"bytes", "file.pkg")


@pytest.mark.asyncio
async def test_get_installed_plugins_missing_key(dify_service, mock_api_client):
    """Test that get_installed_plugins raises KeyError if missing key in response."""
    mock_api_client.get.return_value.json = MagicMock(return_value={})
    with pytest.raises(KeyError):
        await dify_service.get_installed_plugins()


@pytest.mark.asyncio
async def test_add_tag_to_app(dify_service, mock_api_client):
    """Test that add_tag_to_app calls the correct endpoint with proper payload."""
    expected_response = {"success": True}
    mock_api_client.post.return_value.json = MagicMock(return_value=expected_response)

    result = await dify_service.add_tag_to_app("app123", "tag456")

    expected_payload = {"tag_ids": ["tag456"], "target_id": "app123", "type": "app"}
    mock_api_client.post.assert_awaited_once_with(
        "/console/api/tag-bindings/create", data=expected_payload
    )
    assert result == expected_response


@pytest.mark.asyncio
async def test_remove_tag_from_app(dify_service, mock_api_client):
    """Test that remove_tag_from_app calls the correct endpoint with proper payload."""
    expected_response = {"success": True}
    mock_api_client.post.return_value.json = MagicMock(return_value=expected_response)

    result = await dify_service.remove_tag_from_app("app123", "tag456")

    expected_payload = {"tag_id": "tag456", "target_id": "app123", "type": "app"}
    mock_api_client.post.assert_awaited_once_with(
        "/console/api/tag-bindings/remove", data=expected_payload
    )
    assert result == expected_response


@pytest.mark.asyncio
async def test_delete_tag(dify_service, mock_api_client):
    """Test that delete_tag calls the correct endpoint with proper tag_id."""
    expected_response = {"success": True}
    mock_api_client.delete.return_value.json = MagicMock(return_value=expected_response)

    result = await dify_service.delete_tag("tag123")

    mock_api_client.delete.assert_awaited_once_with("/console/api/tags/tag123")
    assert result == expected_response


@pytest.mark.asyncio
async def test_search_tags_returns_list_payload(dify_service, mock_api_client):
    """search_tags passes keyword & type and returns the raw list payload."""
    payload = [{"id": "1", "name": "main", "type": "app"}]
    mock_api_client.get.return_value.json = MagicMock(return_value=payload)

    result = await dify_service.search_tags(keyword="ma")
    mock_api_client.get.assert_awaited_once_with(
        "/console/api/tags?type=app&keyword=ma"
    )
    assert result == payload


@pytest.mark.asyncio
async def test_search_tags_returns_wrapped_payload(dify_service, mock_api_client):
    """search_tags unwraps {'data': [...]} payload shape."""
    payload = {"data": [{"id": "2", "name": "demo", "type": "app"}]}
    mock_api_client.get.return_value.json = MagicMock(return_value=payload)

    result = await dify_service.search_tags(keyword="demo")
    mock_api_client.get.assert_awaited_once_with(
        "/console/api/tags?type=app&keyword=demo"
    )
    assert result == payload["data"]


@pytest.mark.asyncio
async def test_get_tag_by_name_case_insensitive_match(dify_service, mock_api_client):
    """get_tag_by_name matches by lower-cased name when exact case differs."""
    payload = [{"id": "A", "name": "Main", "type": "app"}]
    mock_api_client.get.return_value.json = MagicMock(return_value=payload)

    # Looking for 'main' should still find 'Main'
    result = await dify_service.get_tag_by_name("main")
    mock_api_client.get.assert_awaited_once_with(
        "/console/api/tags?type=app&keyword=main"
    )
    assert result == {"id": "A", "name": "Main", "type": "app"}


@pytest.mark.asyncio
async def test_get_tag_by_name_not_found(dify_service, mock_api_client):
    """get_tag_by_name returns None when there is no matching tag."""
    payload = [{"id": "1", "name": "something-else", "type": "app"}]
    mock_api_client.get.return_value.json = MagicMock(return_value=payload)

    result = await dify_service.get_tag_by_name("main")
    assert result is None


@pytest.mark.asyncio
async def test_get_tags_wrapped_returns_list(dify_service, mock_api_client):
    """get_tags returns the 'data' list when server wraps response."""
    expected_tags = [{"id": "t1", "name": "main", "type": "app"}]
    mock_api_client.get.return_value.json = MagicMock(
        return_value={"data": expected_tags}
    )

    result = await dify_service.get_tags()
    mock_api_client.get.assert_awaited_once_with("/console/api/tags?type=app")
    assert result == expected_tags


@pytest.mark.asyncio
async def test_delete_app_raises_on_non_2xx(dify_service, mock_api_client):
    """delete_app should propagate raise_for_status on non-success."""
    mock_response = MagicMock()
    mock_response.status_code = 500
    mock_response.raise_for_status.side_effect = Exception("boom")
    mock_api_client.delete.return_value = mock_response

    with pytest.raises(Exception, match="boom"):
        await dify_service.delete_app("app-err")


@pytest.mark.asyncio
async def test_get_workflow_status_returns_status_string(dify_service, mock_api_client):
    """Test that get_workflow_status returns the status string."""
    app_id = "app-123"
    run_id = "run-456"
    # The service extracts and returns the "status" field (a string)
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
    """Test that get_workflow_node_executions returns node execution data."""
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

    # Create a proper mock response with status code 200
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = expected_response
    mock_api_client.get.return_value = mock_response

    result = await dify_service.get_workflow_node_executions(workflow_id, run_id)

    mock_api_client.get.assert_awaited_once_with(
        f"/console/api/apps/{workflow_id}/workflow-runs/{run_id}/node-executions"
    )
    # The actual implementation returns the JSON response directly for 200 status
    assert result == expected_response


@pytest.mark.asyncio
async def test_get_workflow_node_executions_non_200_status(
    dify_service, mock_api_client
):
    """Test get_workflow_node_executions with non-200 status code."""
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
    """Test get_workflow_node_executions with 401 error."""
    mock_response = MagicMock()
    mock_response.status_code = 401
    mock_response.raise_for_status.side_effect = httpx.HTTPStatusError(
        "401 Unauthorized", request=MagicMock(), response=mock_response
    )
    mock_api_client.get.return_value = mock_response

    # The actual implementation converts 401 to ConnectionError
    with pytest.raises(
        ConnectionError, match="Dify authentication failed even after automatic refresh"
    ):
        await dify_service.get_workflow_node_executions("workflow-123", "run-456")


@pytest.mark.asyncio
async def test_get_workflow_node_executions_request_error(
    dify_service, mock_api_client
):
    """Test get_workflow_node_executions with request error."""
    mock_api_client.get.side_effect = httpx.RequestError("Connection failed")

    with pytest.raises(ConnectionError):
        await dify_service.get_workflow_node_executions("workflow-123", "run-456")


@pytest.mark.asyncio
async def test_get_workflow_node_executions_timeout_error(
    dify_service, mock_api_client
):
    """Test get_workflow_node_executions with timeout error."""
    mock_api_client.get.side_effect = httpx.TimeoutException("Request timed out")

    with pytest.raises(ConnectionError):
        await dify_service.get_workflow_node_executions("workflow-123", "run-456")


@pytest.mark.asyncio
async def test_get_workflow_node_executions_localhost_error(
    dify_service, mock_api_client
):
    """Test get_workflow_node_executions with localhost connection error."""
    mock_api_client.get.side_effect = httpx.RequestError(
        "Connection to localhost:9872 failed"
    )

    with pytest.raises(ConnectionError) as exc_info:
        await dify_service.get_workflow_node_executions("workflow-123", "run-456")

    # Check for part of the expected error message
    assert "Cannot connect to Dify service" in str(exc_info.value)


@pytest.mark.asyncio
async def test_get_workflow_node_executions_general_exception(
    dify_service, mock_api_client
):
    """Test get_workflow_node_executions with general exception."""
    mock_api_client.get.side_effect = Exception("Unexpected error")

    with pytest.raises(Exception, match="Unexpected error"):
        await dify_service.get_workflow_node_executions("workflow-123", "run-456")


@pytest.mark.asyncio
async def test_post_model_provider_config_sends_json_and_returns_payload(
    dify_service, mock_api_client
):
    """Test posting model provider configuration."""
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
    """Test DifyService initialization."""
    with patch("app.services.dify.DifyLoginAuth"), patch(
        "app.services.dify.APIClient"
    ), patch("app.services.dify.setup_logging"):
        service = DifyService()

        assert service.auth is not None
        assert service.client is not None
        assert service.logger is not None


@pytest.mark.asyncio
async def test_delete_app_success_with_json(dify_service, mock_api_client):
    """Test delete_app with successful response containing JSON."""
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = {"deleted": True}
    mock_api_client.delete.return_value = mock_response

    result = await dify_service.delete_app("app123")
    assert result == {"deleted": True}


@pytest.mark.asyncio
async def test_delete_app_204_no_content(dify_service, mock_api_client):
    """Test delete_app with 204 No Content response."""
    mock_response = MagicMock()
    mock_response.status_code = 204
    mock_response.json.side_effect = ValueError("No JSON")  # Simulate no content
    mock_api_client.delete.return_value = mock_response

    result = await dify_service.delete_app("app123")
    assert result is None


@pytest.mark.asyncio
async def test_get_tags_with_wrapped_response(dify_service, mock_api_client):
    """Test get_tags with wrapped response format."""
    expected_tags = [{"id": "1", "name": "tag1"}]
    mock_api_client.get.return_value.json = MagicMock(
        return_value={"data": expected_tags}
    )

    result = await dify_service.get_tags()
    assert result == expected_tags


@pytest.mark.asyncio
async def test_search_tags_with_custom_type(dify_service, mock_api_client):
    """Test search_tags with custom type parameter."""
    payload = [{"id": "1", "name": "main", "type": "custom"}]
    mock_api_client.get.return_value.json = MagicMock(return_value=payload)

    result = await dify_service.search_tags(keyword="ma", type_="custom")
    mock_api_client.get.assert_awaited_once_with(
        "/console/api/tags?type=custom&keyword=ma"
    )
    assert result == payload


@pytest.mark.asyncio
async def test_get_tag_by_name_with_custom_type(dify_service, mock_api_client):
    """Test get_tag_by_name with custom type parameter."""
    payload = [{"id": "A", "name": "Main", "type": "custom"}]
    mock_api_client.get.return_value.json = MagicMock(return_value=payload)

    result = await dify_service.get_tag_by_name("main", type_="custom")
    mock_api_client.get.assert_awaited_once_with(
        "/console/api/tags?type=custom&keyword=main"
    )
    assert result == {"id": "A", "name": "Main", "type": "custom"}


@pytest.mark.asyncio
async def test_get_workflow_status_returns_dict(dify_service, mock_api_client):
    """Test that get_workflow_status returns dict when response is not string."""
    expected_response = {"status": "running", "details": "some details"}
    mock_api_client.get.return_value.json = MagicMock(return_value=expected_response)

    result = await dify_service.get_workflow_status("app-123", "run-456")
    assert result == expected_response
