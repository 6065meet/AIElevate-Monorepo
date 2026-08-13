"""Unit tests for the PluginManager."""

from unittest.mock import AsyncMock, patch

import httpx
import pytest

from app.managers.plugins import PluginManager


@pytest.fixture
def mock_plugin_manager():
    """Mock PluginManager with a patched DifyServiceClient."""
    with patch("app.managers.plugins.DifyServiceClient") as mock_dify_class:
        mock_dify = AsyncMock()
        mock_dify_class.return_value = mock_dify

        manager = PluginManager()
        manager.client = mock_dify
        yield manager


@pytest.mark.asyncio
async def test_install_plugin_success(mock_plugin_manager):
    """Test successful plugin install returns task ID."""
    plugin_ids = ["plugin/unique:id"]
    mock_plugin_manager.client.install_marketplace_plugin.return_value = {
        "task_id": "task_123",
        "all_installed": False,
    }

    task_id = await mock_plugin_manager.install_plugin(plugin_ids)

    mock_plugin_manager.client.install_marketplace_plugin.assert_awaited_once_with(
        plugin_ids
    )
    assert task_id == "task_123"


@pytest.mark.asyncio
async def test_install_plugin_missing_task_id_raises(mock_plugin_manager):
    """Test error raised if install response lacks task ID."""
    mock_plugin_manager.client.install_marketplace_plugin.return_value = {}

    with pytest.raises(
        ValueError, match="Failed to initiate plugin installation task."
    ):
        await mock_plugin_manager.install_plugin(["invalid/plugin"])


@pytest.mark.asyncio
async def test_check_plugin_install_status_success(mock_plugin_manager):
    """Test check_plugin_install_status returns response."""
    mock_plugin_manager.client.get_plugin_install_task.return_value = {
        "task": {"id": "task_123", "status": "running"}
    }

    result = await mock_plugin_manager.check_plugin_install_status("task_123")

    mock_plugin_manager.client.get_plugin_install_task.assert_awaited_once_with(
        "task_123"
    )
    assert result["task"]["status"] == "running"


@pytest.mark.asyncio
async def test_wait_for_install_completion_succeeds(mock_plugin_manager):
    """Test that wait_for_install_completion returns on success status."""
    with patch.object(
        mock_plugin_manager,
        "check_plugin_install_status",
        new=AsyncMock(
            side_effect=[
                {"task": {"status": "running"}},
                {"task": {"status": "succeeded", "id": "task_123"}},
            ]
        ),
    ):
        result = await mock_plugin_manager.wait_for_install_completion(
            "task_123", timeout=5
        )

    assert result["task"]["status"] == "succeeded"


@pytest.mark.asyncio
async def test_wait_for_install_completion_times_out(mock_plugin_manager):
    """Test that wait_for_install_completion raises after timeout."""
    with (
        patch.object(
            mock_plugin_manager,
            "check_plugin_install_status",
            new=AsyncMock(return_value={"task": {"status": "running"}}),
        ),
        pytest.raises(TimeoutError, match="Plugin installation did not complete"),
    ):
        await mock_plugin_manager.wait_for_install_completion("task_123", timeout=3)


@pytest.mark.asyncio
async def test_check_plugins_installed_mixed(mock_plugin_manager):
    """Test check_plugins_installed returns correct mapping for mixed plugin states."""
    mock_plugin_manager.client.get_installed_plugins.return_value = [
        {"plugin_unique_identifier": "plugin_abc"},
        {"plugin_unique_identifier": "plugin_xyz"},
    ]

    result = await mock_plugin_manager.check_plugins_installed(
        ["plugin_abc", "plugin_def", "plugin_xyz"]
    )

    assert result == {"plugin_abc": True, "plugin_def": False, "plugin_xyz": True}


@pytest.mark.asyncio
async def test_check_plugins_installed_all_missing(mock_plugin_manager):
    """Test check_plugins_installed returns False for all unknown plugins."""
    mock_plugin_manager.client.get_installed_plugins.return_value = []

    result = await mock_plugin_manager.check_plugins_installed(["plugin_1", "plugin_2"])

    assert result == {"plugin_1": False, "plugin_2": False}


@pytest.mark.asyncio
async def test_check_plugins_installed_all_present(mock_plugin_manager):
    """Test check_plugins_installed returns True for all present plugins."""
    mock_plugin_manager.client.get_installed_plugins.return_value = [
        {"plugin_unique_identifier": "a"},
        {"plugin_unique_identifier": "b"},
        {"plugin_unique_identifier": "c"},
    ]

    result = await mock_plugin_manager.check_plugins_installed(["a", "b", "c"])
    assert result == {"a": True, "b": True, "c": True}


@pytest.mark.asyncio
async def test_upload_plugin_package_success(mock_plugin_manager):
    """Test successful plugin package upload."""
    file_bytes = b"pkg-bytes"
    filename = "test.pkg"
    expected_response = {"unique_identifier": "plugin-123"}

    mock_plugin_manager.client.upload_plugin_package.return_value = expected_response

    result = await mock_plugin_manager.upload_plugin_package(file_bytes, filename)

    mock_plugin_manager.client.upload_plugin_package.assert_awaited_once_with(
        file_bytes, filename
    )
    assert result == expected_response


@pytest.mark.asyncio
async def test_upload_plugin_package_failure_logs_and_raises(
    mock_plugin_manager, caplog
):
    """Test upload_plugin_package logs and raises on error."""
    file_bytes = b"pkg-bytes"
    filename = "bad.pkg"

    mock_plugin_manager.client.upload_plugin_package.side_effect = RuntimeError(
        "upload failed"
    )

    with pytest.raises(RuntimeError, match="upload failed"):
        await mock_plugin_manager.upload_plugin_package(file_bytes, filename)

    assert "Plugin package upload failed" in caplog.text


@pytest.mark.asyncio
async def test_install_plugin_from_uploaded_pkg_success(mock_plugin_manager):
    """Test successful install of uploaded plugin returns task ID."""
    plugin_ids = ["plugin/from/pkg:0.1.0@abcd123"]
    mock_plugin_manager.client.install_plugin_from_uploaded_pkg.return_value = {
        "task_id": "pkg-task-123"
    }

    task_id = await mock_plugin_manager.install_plugin_from_uploaded_pkg(plugin_ids)

    mock_plugin_manager.client.install_plugin_from_uploaded_pkg.assert_awaited_once_with(
        plugin_ids
    )
    assert task_id == "pkg-task-123"


@pytest.mark.asyncio
async def test_install_plugin_from_uploaded_pkg_missing_task_id_raises(
    mock_plugin_manager,
):
    """Test error raised if uploaded install response lacks task ID."""
    mock_plugin_manager.client.install_plugin_from_uploaded_pkg.return_value = {}

    with pytest.raises(
        ValueError, match="Failed to initiate uploaded plugin installation task."
    ):
        await mock_plugin_manager.install_plugin_from_uploaded_pkg(["invalid/pkg"])


def _http_error(status: int, body) -> httpx.HTTPStatusError:
    """Build an HTTPStatusError with either JSON or text body."""
    req = httpx.Request("POST", "http://example.test")
    if isinstance(body, dict):
        resp = httpx.Response(status_code=status, json=body, request=req)
    else:
        resp = httpx.Response(status_code=status, text=str(body), request=req)
    return httpx.HTTPStatusError("boom", request=req, response=resp)


@pytest.mark.asyncio
async def test_is_already_installed_error_true_json(mock_plugin_manager):
    """Test _is_already_installed_error with JSON error response."""
    err = _http_error(400, {"message": "Plugin already installed\nfailed"})
    assert mock_plugin_manager._is_already_installed_error(err) is True


@pytest.mark.asyncio
async def test_is_already_installed_error_true_text(mock_plugin_manager):
    """Test _is_already_installed_error with text error response."""
    err = _http_error(400, "PluginDaemonBadRequestError: plugin ALREADY installed")
    assert mock_plugin_manager._is_already_installed_error(err) is True


@pytest.mark.asyncio
async def test_is_already_installed_error_false_non_httpx(mock_plugin_manager):
    """Test _is_already_installed_error with non-httpx error."""
    assert (
        mock_plugin_manager._is_already_installed_error(RuntimeError("nope")) is False
    )


@pytest.mark.asyncio
async def test_install_uploaded_with_retry_immediate_success(
    mock_plugin_manager, monkeypatch
):
    """Test install_uploaded_with_retry behavior on immediate success."""
    # No sleep on success
    monkeypatch.setattr("asyncio.sleep", AsyncMock())

    with patch.object(
        mock_plugin_manager,
        "install_plugin_from_uploaded_pkg",
        new=AsyncMock(return_value="task-1"),
    ) as install_call:
        task_id = await mock_plugin_manager.install_uploaded_with_retry(
            "u-1", timeout=9
        )

    install_call.assert_awaited_once_with(["u-1"])
    assert task_id == "task-1"


@pytest.mark.asyncio
async def test_install_uploaded_with_retry_transient_then_success(
    mock_plugin_manager, monkeypatch
):
    """Test install_uploaded_with_retry behavior on transient errors."""
    # Two transient errors (400, 404), then success
    sleep_mock = AsyncMock()
    monkeypatch.setattr("asyncio.sleep", sleep_mock)

    err1 = _http_error(400, {"message": "not ready yet"})
    err2 = _http_error(404, {"message": "indexing"})
    with patch.object(
        mock_plugin_manager,
        "install_plugin_from_uploaded_pkg",
        new=AsyncMock(side_effect=[err1, err2, "task-xyz"]),
    ) as install_call:
        task_id = await mock_plugin_manager.install_uploaded_with_retry(
            "u-xyz", timeout=9
        )  # 3 attempts

    assert install_call.await_count == 3
    sleep_mock.assert_awaited()  # we did wait between retries
    assert task_id == "task-xyz"


@pytest.mark.asyncio
async def test_install_uploaded_with_retry_already_installed_returns_none(
    mock_plugin_manager, monkeypatch
):
    """Test install_uploaded_with_retry behavior when plugin is already installed."""
    monkeypatch.setattr("asyncio.sleep", AsyncMock())

    err = _http_error(400, {"message": "plugin already installed"})
    with patch.object(
        mock_plugin_manager,
        "install_plugin_from_uploaded_pkg",
        new=AsyncMock(side_effect=[err]),
    ) as install_call:
        task_id = await mock_plugin_manager.install_uploaded_with_retry(
            "u-dupe", timeout=9
        )

    install_call.assert_awaited_once()  # no further attempts
    assert task_id is None


@pytest.mark.asyncio
async def test_install_uploaded_with_retry_non_retriable_raises(
    mock_plugin_manager, monkeypatch
):
    """Test install_uploaded_with_retry behavior when plugin is already installed."""
    monkeypatch.setattr("asyncio.sleep", AsyncMock())
    err = _http_error(500, {"message": "server kaboom"})

    with (
        patch.object(
            mock_plugin_manager,
            "install_plugin_from_uploaded_pkg",
            new=AsyncMock(side_effect=[err]),
        ),
        pytest.raises(httpx.HTTPStatusError),
    ):
        await mock_plugin_manager.install_uploaded_with_retry("u-err", timeout=6)


@pytest.mark.asyncio
async def test_wait_for_install_completion_success_word_variant(mock_plugin_manager):
    """Test wait_for_install_completion behavior with success word variant."""
    # Dify sometimes uses "success"
    with patch.object(
        mock_plugin_manager,
        "check_plugin_install_status",
        new=AsyncMock(return_value={"task": {"status": "success"}}),
    ):
        res = await mock_plugin_manager.wait_for_install_completion("t-1", timeout=2)
    assert res["task"]["status"] == "success"


@pytest.mark.asyncio
async def test_wait_for_install_completion_failed_exits_early(mock_plugin_manager):
    """Test wait_for_install_completion behavior with failed status."""
    with patch.object(
        mock_plugin_manager,
        "check_plugin_install_status",
        new=AsyncMock(return_value={"task": {"status": "failed"}}),
    ):
        res = await mock_plugin_manager.wait_for_install_completion("t-2", timeout=5)
    assert res["task"]["status"] == "failed"


@pytest.mark.asyncio
async def test_configure_plugin_success(mock_plugin_manager):
    """Test successful plugin configuration."""
    mock_plugin_manager.client.post_model_provider_config.return_value = {
        "result": "success"
    }

    await mock_plugin_manager.configure_plugin("langgenius", "my-app", {"k": "v"})

    mock_plugin_manager.client.post_model_provider_config.assert_awaited_once_with(
        "langgenius", "my-app", {"k": "v"}
    )


@pytest.mark.asyncio
async def test_configure_plugin_failure_raises(mock_plugin_manager):
    """Test plugin configuration failure raises an error."""
    mock_plugin_manager.client.post_model_provider_config.return_value = {
        "result": "error",
        "error": "bad",
    }

    with pytest.raises(ValueError, match="Plugin configuration failed."):
        await mock_plugin_manager.configure_plugin("langgenius", "my-app", {"k": "v"})


@pytest.mark.asyncio
async def test_configure_plugin_client_exception_bubbles(mock_plugin_manager):
    """Test that client exceptions bubble up."""
    mock_plugin_manager.client.post_model_provider_config.side_effect = RuntimeError(
        "explode"
    )

    with pytest.raises(RuntimeError, match="explode"):
        await mock_plugin_manager.configure_plugin("p", "a", {})
