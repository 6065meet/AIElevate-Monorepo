"""Tests for the StartupManager."""

import asyncio
import datetime
import json
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import httpx
import pytest
from httpx import HTTPError

from app.managers.startup import StartupManager
from app.models.workflows import WorkflowListResponse


def _touch(p: Path, content: str = "content") -> Path:
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(content, encoding="utf-8")
    return p


@pytest.mark.asyncio
async def test_run_skips_when_no_dirs(tmp_path: Path):
    """If resources/plugins and resources/workflows are missing, no external calls."""
    resources = tmp_path / "resources"
    resources.mkdir()

    m = StartupManager(resources_root=resources)
    m._get_last_claim_activity_at = AsyncMock(return_value=None)
    # replace managers with mocks
    m.plugin_manager = MagicMock()
    m.plugin_manager.upload_plugin_package = AsyncMock()
    m.plugin_manager.install_plugin_from_uploaded_pkg = AsyncMock()
    m.plugin_manager.wait_for_install_completion = AsyncMock()
    m.plugin_manager.check_plugins_installed = AsyncMock()
    m.plugin_manager.install_plugin = AsyncMock()

    m.workflow_manager = MagicMock()
    m.workflow_manager.import_workflow = AsyncMock()
    # NEW: _check_running_workflows awaits these
    m.workflow_manager.get_all_workflows = AsyncMock(
        return_value=WorkflowListResponse(workflows=[])
    )
    m.workflow_manager.is_workflow_running = AsyncMock(return_value=False)

    await m.run()

    m.plugin_manager.upload_plugin_package.assert_not_called()
    m.plugin_manager.install_plugin_from_uploaded_pkg.assert_not_called()
    m.plugin_manager.wait_for_install_completion.assert_not_called()
    m.plugin_manager.check_plugins_installed.assert_not_called()
    m.plugin_manager.install_plugin.assert_not_called()
    m.workflow_manager.import_workflow.assert_not_called()


@pytest.mark.asyncio
async def test_install_plugins_packages_only_sequential(tmp_path: Path):
    """Uploaded packages are processed one-by-one in sorted filename order,via retry."""
    resources = tmp_path / "resources"
    pkg_dir = resources / "plugins" / "packages"
    resources.mkdir()
    (resources / "plugins").mkdir()
    pkg_dir.mkdir(parents=True)

    # create packages (with a space in one name)
    _touch(pkg_dir / "db_query.difypkg", "A")
    _touch(pkg_dir / "hf-tei.difypkg", "B")
    _touch(pkg_dir / "vllm-so 1.difypkg", "C")

    # Create local.json to match the packages we want to test
    local_plugins = {"db_query": "u-db", "hf-tei": "u-hf", "vllm-so 1": "u-vllm"}
    _touch(resources / "plugins" / "local.json", json.dumps(local_plugins))

    m = StartupManager(resources_root=resources)

    # mock plugin manager
    m.plugin_manager = MagicMock()
    m.plugin_manager.client = MagicMock()
    m.plugin_manager.client.get_installed_plugins = AsyncMock(return_value=[])
    m.plugin_manager.upload_plugin_package = AsyncMock(
        side_effect=[
            {"unique_identifier": "u-db"},
            {"unique_identifier": "u-hf"},
            {"unique_identifier": "u-vllm"},
        ]
    )

    # Each check reports "not installed" so we proceed to install
    m.plugin_manager.check_plugins_installed = AsyncMock(
        side_effect=[
            {"u-db": False},
            {"u-hf": False},
            {"u-vllm": False},
        ]
    )

    # New path: retry helper returns task ids in order
    m.plugin_manager.install_uploaded_with_retry = AsyncMock(
        side_effect=["t-db", "t-hf", "t-vllm"]
    )
    m.plugin_manager.wait_for_install_completion = AsyncMock()

    # run only plugin step
    await m._install_plugins()

    # Assert upload order is sorted by filename (db_query, hf-tei, vllm-so 1)
    uploaded_names: list[str] = [
        call.args[1] for call in m.plugin_manager.upload_plugin_package.call_args_list
    ]
    assert uploaded_names == ["db_query.difypkg", "hf-tei.difypkg", "vllm-so 1.difypkg"]

    # Each unique_identifier is installed individually via retry helper
    retry_calls = [
        c.args[0] for c in m.plugin_manager.install_uploaded_with_retry.call_args_list
    ]
    assert retry_calls == ["u-db", "u-hf", "u-vllm"]

    # Each task is awaited with timeout=60 in the same sequence
    waited_task_ids = [
        (call.args[0], call.kwargs.get("timeout"))
        for call in m.plugin_manager.wait_for_install_completion.call_args_list
    ]
    assert waited_task_ids == [("t-db", 60), ("t-hf", 60), ("t-vllm", 60)]


@pytest.mark.asyncio
async def test_install_plugins_marketplace_only_missing(tmp_path: Path):
    """Marketplace install runs one-by-one only for missing plugins."""
    resources = tmp_path / "resources"
    plugins_dir = resources / "plugins"
    resources.mkdir()
    plugins_dir.mkdir()

    # marketplace.json as dict (labels -> ids)
    mp = {
        "db_query": "id-db",
        "retriever": "id-ret",
        "already": "id-already",
    }
    _touch(plugins_dir / "marketplace.json", json.dumps(mp))

    m = StartupManager(resources_root=resources)
    m.plugin_manager = MagicMock()
    m.plugin_manager.upload_plugin_package = AsyncMock()
    m.plugin_manager.install_uploaded_with_retry = AsyncMock()
    m.plugin_manager.wait_for_install_completion = AsyncMock()

    # Expect call with ids sorted by key: ['already','db_query','retriever']
    expected_ids = [mp[k] for k in sorted(mp.keys())]
    # missing for id-db and id-already; installed for id-ret
    m.plugin_manager.check_plugins_installed = AsyncMock(
        return_value={
            expected_ids[0]: False,
            expected_ids[1]: False,
            expected_ids[2]: True,
        }
    )
    m.plugin_manager.install_plugin = AsyncMock(side_effect=["task-db", "task-already"])

    await m._install_plugins()

    # Called once, with sorted-by-key values
    m.plugin_manager.check_plugins_installed.assert_awaited_once_with(expected_ids)

    # Only the missing ones are installed, one-by-one, in that discovered order
    install_calls = [c.args[0] for c in m.plugin_manager.install_plugin.call_args_list]
    # missing ones in expected_ids are at indexes 0 and 1 per return_value above
    assert install_calls == [[expected_ids[0]], [expected_ids[1]]]

    # And we waited for each corresponding task
    waits = [
        (c.args[0], c.kwargs.get("timeout"))
        for c in m.plugin_manager.wait_for_install_completion.call_args_list
    ]
    assert waits == [("task-db", 60), ("task-already", 60)]


@pytest.mark.asyncio
async def test_install_plugins_marketplace_invalid_shape_raises(tmp_path: Path):
    """If marketplace.json is neither dict nor list, a ValueError is raised."""
    resources = tmp_path / "resources"
    plugins_dir = resources / "plugins"
    resources.mkdir()
    plugins_dir.mkdir()

    # Invalid: JSON string (not dict or list)
    _touch(plugins_dir / "marketplace.json", json.dumps("not-a-list-or-dict"))

    m = StartupManager(resources_root=resources)
    m.plugin_manager = MagicMock()
    m.plugin_manager.check_plugins_installed = AsyncMock(return_value={})

    with pytest.raises(ValueError):
        await m._install_plugins()

    # Should fail before any external checks
    m.plugin_manager.check_plugins_installed.assert_not_awaited()


@pytest.mark.asyncio
async def test_install_plugins_local_only_missing(tmp_path: Path):
    """Local plugins install only missing ones based on local.json comparison."""
    resources = tmp_path / "resources"
    plugins_dir = resources / "plugins"
    pkg_dir = plugins_dir / "packages"
    resources.mkdir()
    plugins_dir.mkdir()
    pkg_dir.mkdir()

    # local.json with plugin mappings
    local_plugins = {
        "db_query": "junjiem/db_query:0.0.9@abc123",
        "hf-tei": "mf/hf-tei:0.0.3@def456",
        "already_installed": "existing/plugin:1.0.0@xyz789",
    }
    _touch(plugins_dir / "local.json", json.dumps(local_plugins))

    # Create corresponding package files
    _touch(pkg_dir / "db_query.difypkg", "db_query_content")
    _touch(pkg_dir / "hf-tei.difypkg", "hf_tei_content")
    _touch(pkg_dir / "already_installed.difypkg", "already_content")

    m = StartupManager(resources_root=resources)
    m.plugin_manager = MagicMock()

    # Mock installed plugins (only "already_installed" is present)
    mock_installed_plugins = [
        {"plugin_unique_identifier": "existing/plugin:1.0.0@xyz789"}
    ]
    m.plugin_manager.client = MagicMock()
    m.plugin_manager.client.get_installed_plugins = AsyncMock(
        return_value=mock_installed_plugins
    )

    # Mock upload responses
    m.plugin_manager.upload_plugin_package = AsyncMock(
        side_effect=[
            {"unique_identifier": "junjiem/db_query:0.0.9@abc123"},
            {"unique_identifier": "mf/hf-tei:0.0.3@def456"},
        ]
    )
    m.plugin_manager.install_uploaded_with_retry = AsyncMock(
        side_effect=["task-db", "task-hf"]
    )
    m.plugin_manager.wait_for_install_completion = AsyncMock()

    await m._install_plugins()

    # Should only upload and install the 2 missing packages (not already_installed)
    assert m.plugin_manager.upload_plugin_package.call_count == 2

    # Check upload calls in sorted order (db_query, hf-tei)
    upload_calls = m.plugin_manager.upload_plugin_package.call_args_list
    assert upload_calls[0].args[1] == "db_query.difypkg"
    assert upload_calls[1].args[1] == "hf-tei.difypkg"

    # Check install calls
    install_calls = [
        c.args[0] for c in m.plugin_manager.install_uploaded_with_retry.call_args_list
    ]
    assert install_calls == ["junjiem/db_query:0.0.9@abc123", "mf/hf-tei:0.0.3@def456"]


@pytest.mark.asyncio
async def test_install_plugins_local_all_installed(tmp_path: Path):
    """When all local plugins are already installed, skip installation."""
    resources = tmp_path / "resources"
    plugins_dir = resources / "plugins"
    resources.mkdir()
    plugins_dir.mkdir()

    # local.json with plugin mappings
    local_plugins = {
        "plugin1": "author/plugin1:1.0.0@hash1",
        "plugin2": "author/plugin2:2.0.0@hash2",
    }
    _touch(plugins_dir / "local.json", json.dumps(local_plugins))

    m = StartupManager(resources_root=resources)
    m.plugin_manager = MagicMock()

    # Mock all plugins as already installed
    mock_installed_plugins = [
        {"plugin_unique_identifier": "author/plugin1:1.0.0@hash1"},
        {"plugin_unique_identifier": "author/plugin2:2.0.0@hash2"},
    ]
    m.plugin_manager.client = MagicMock()
    m.plugin_manager.client.get_installed_plugins = AsyncMock(
        return_value=mock_installed_plugins
    )
    m.plugin_manager.upload_plugin_package = AsyncMock()
    m.plugin_manager.install_uploaded_with_retry = AsyncMock()

    await m._install_plugins()

    # No uploads or installs should happen
    m.plugin_manager.upload_plugin_package.assert_not_called()
    m.plugin_manager.install_uploaded_with_retry.assert_not_called()


@pytest.mark.asyncio
async def test_install_plugins_local_missing_package_file(tmp_path: Path):
    """When package file is missing, log warning and continue."""
    resources = tmp_path / "resources"
    plugins_dir = resources / "plugins"
    pkg_dir = plugins_dir / "packages"
    resources.mkdir()
    plugins_dir.mkdir()
    pkg_dir.mkdir()

    # local.json with plugin mappings
    local_plugins = {
        "missing_pkg": "author/missing:1.0.0@hash1",
        "existing_pkg": "author/existing:1.0.0@hash2",
    }
    _touch(plugins_dir / "local.json", json.dumps(local_plugins))

    # Only create one package file (missing_pkg.difypkg is intentionally absent)
    _touch(pkg_dir / "existing_pkg.difypkg", "existing_content")

    m = StartupManager(resources_root=resources)
    m.plugin_manager = MagicMock()

    # Mock no plugins installed
    m.plugin_manager.client = MagicMock()
    m.plugin_manager.client.get_installed_plugins = AsyncMock(return_value=[])

    m.plugin_manager.upload_plugin_package = AsyncMock(
        return_value={"unique_identifier": "author/existing:1.0.0@hash2"}
    )
    m.plugin_manager.install_uploaded_with_retry = AsyncMock(return_value="task-1")
    m.plugin_manager.wait_for_install_completion = AsyncMock()

    await m._install_plugins()

    # Should only upload the existing package, not the missing one
    assert m.plugin_manager.upload_plugin_package.call_count == 1
    upload_calls = m.plugin_manager.upload_plugin_package.call_args_list
    assert upload_calls[0].args[1] == "existing_pkg.difypkg"


@pytest.mark.asyncio
async def test_import_workflows_order_and_payload(tmp_path: Path):
    """Workflows import honors numeric dir order then root files."""
    resources = tmp_path / "resources"
    wf_dir = resources / "workflows"
    (wf_dir / "00").mkdir(parents=True)
    (wf_dir / "01").mkdir(parents=True)
    resources.mkdir(exist_ok=True)

    _touch(wf_dir / "00" / "a.yml", "a-contents")
    _touch(wf_dir / "00" / "b.yaml", "b-contents")
    _touch(wf_dir / "01" / "c.yml", "c-contents")
    _touch(wf_dir / "root.yaml", "root-contents")

    m = StartupManager(resources_root=resources)
    m.workflow_manager = MagicMock()
    m.workflow_manager.import_workflow = AsyncMock()
    m.workflow_manager.delete_all_apps_by_tag_name = AsyncMock()
    m.workflow_manager.deactivate_all_workflows = AsyncMock()
    await m._import_workflows()

    m.workflow_manager.delete_all_apps_by_tag_name.assert_awaited_once_with("main")
    m.workflow_manager.deactivate_all_workflows.assert_awaited_once()

    calls = m.workflow_manager.import_workflow.call_args_list
    # Expected order: 00/a, 00/b, 01/c (root files are not processed by current logic)
    expected_contents = ["a-contents", "b-contents", "c-contents"]
    assert len(calls) == 3

    for i, call in enumerate(calls):
        (req,) = call.args
        assert isinstance(req, dict)
        assert req["mode"] == "yaml-content"
        assert req["yaml_content"] == expected_contents[i]


@pytest.mark.asyncio
async def test_import_workflows_missing_dir_is_noop(tmp_path: Path):
    """If workflows dir does not exist, nothing is imported."""
    resources = tmp_path / "resources"
    resources.mkdir()

    m = StartupManager(resources_root=resources)
    m.workflow_manager = MagicMock()
    m.workflow_manager.import_workflow = AsyncMock()
    m.workflow_manager.delete_all_apps_by_tag_name = AsyncMock()
    m.workflow_manager.deactivate_all_workflows = AsyncMock()
    await m._import_workflows()
    m.workflow_manager.import_workflow.assert_not_called()
    m.workflow_manager.delete_all_apps_by_tag_name.assert_not_called()
    m.workflow_manager.deactivate_all_workflows.assert_not_called()


# @pytest.mark.asyncio
# async def test_run_end_to_end_sequential(tmp_path: Path):
#     """End-to-end: packages first, then marketplace, then workflows; all sequential.""" # noqa
#     resources = tmp_path / "resources"
#     pkg_dir = resources / "plugins" / "packages"
#     wf_dir = resources / "workflows" / "00"
#     pkg_dir.mkdir(parents=True)
#     wf_dir.mkdir(parents=True)

#     # Uploaded package + marketplace
#     _touch(pkg_dir / "alpha.difypkg", "pkg")
#     _touch(resources / "plugins" / "marketplace.json", json.dumps({"p1": "id-1"}))
#     _touch(wf_dir / "wf.yaml", "wf")

#     # Add local.json for the alpha package
#     local_plugins = {"alpha": "u-1"}
#     _touch(resources / "plugins" / "local.json", json.dumps(local_plugins))

#     # Plugin configurations file with placeholders (one missing env should remain)
#     config_payload = [
#         {
#             "model_provider": "langgenius",
#             "app_name": "openai-api-compatible-ailevate",
#             "model_config": {
#                 "config_from": "predefined-model",
#                 "credentials": {
#                     "api_key": "DIFY_LLM_API_KEY",
#                     "endpoint_model_name": "DIFY_LLM_ENDPOINT_MODEL_NAME",
#                     "endpoint_url": "DIFY_LLM_ENDPOINT_URL",
#                     "unknown_key": "not_an_env_var",
#                 },
#             },
#         }
#     ]
#     _touch(
#         resources / "plugins" / "configurations.json",
#         json.dumps(config_payload),
#     )

#     m = StartupManager(resources_root=resources)
#     m._get_last_claim_activity_at = AsyncMock(return_value=None)

#     # plugin manager mock
#     m.plugin_manager = MagicMock()
#     m.plugin_manager.client = MagicMock()
#     m.plugin_manager.client.get_installed_plugins = AsyncMock(return_value=[])
#     m.plugin_manager.upload_plugin_package = AsyncMock(
#         return_value={"unique_identifier": "u-1"}
#     )
#     m.plugin_manager.check_plugins_installed = AsyncMock(
#         side_effect=[{"u-1": False}, {"id-1": False}]
#     )
#     m.plugin_manager.install_uploaded_with_retry = AsyncMock(return_value="t-1")
#     m.plugin_manager.wait_for_install_completion = AsyncMock()
#     m.plugin_manager.install_plugin = AsyncMock(return_value="t-2")
#     m.plugin_manager.configure_plugin = AsyncMock()

#     # workflow manager mock
#     m.workflow_manager = MagicMock()
#     m.workflow_manager.import_workflow = AsyncMock()
#     m.workflow_manager.delete_all_apps_by_tag_name = AsyncMock()
#     m.workflow_manager.deactivate_all_workflows = AsyncMock()
#     m.workflow_manager.get_all_workflows = AsyncMock(
#         return_value=WorkflowListResponse(workflows=[])
#     )
#     m.workflow_manager.is_workflow_running = AsyncMock(return_value=False)

#     await m.run()

#     # Uploaded + marketplace flows
#     m.plugin_manager.upload_plugin_package.assert_awaited_once()
#     m.plugin_manager.install_uploaded_with_retry.assert_awaited_once_with(
#         "u-1", timeout=90
#     )
#     waits = [
#         c.args[0] for c in m.plugin_manager.wait_for_install_completion.call_args_list
#     ]
#     assert waits == ["t-1", "t-2"]

#     # Workflows imported and cleaned
#     m.workflow_manager.import_workflow.assert_awaited()
#     m.workflow_manager.delete_all_apps_by_tag_name.assert_awaited_once_with("main")
#     m.workflow_manager.deactivate_all_workflows.assert_awaited_once()

#     # Configure step invoked with substituted credentials
#     m.plugin_manager.configure_plugin.assert_awaited_once()
#     args = m.plugin_manager.configure_plugin.await_args.args
#     assert args[0] == "langgenius"
#     assert args[1] == "openai-api-compatible-ailevate"
#     cfg = args[2]
#     # These values should be substituted from settings defaults:
#     # DIFY_LLM_API_KEY default in Settings is "your_api_key"
#     assert cfg["credentials"]["api_key"] == "your_api_key"
#     # DIFY_LLM_ENDPOINT_MODEL_NAME default in Settings is "Qwen/Qwen3-32B"
#     assert cfg["credentials"]["endpoint_model_name"] == "Qwen/Qwen3-32B"
#     # DIFY_LLM_ENDPOINT_URL default in Settings is "http://localhost:8000/v1/models"
#     assert cfg["credentials"]["endpoint_url"] == "http://localhost:8000/v1/models"
#     # Missing env remains unchanged
#     assert cfg["credentials"]["unknown_key"] == "not_an_env_var"


@pytest.mark.asyncio
async def test_import_workflows_cleanup_even_when_no_yaml(tmp_path: Path):
    """Cleanup should run even if there are no importable YAML files."""
    resources = tmp_path / "resources"
    wf_dir = resources / "workflows"
    (wf_dir / "00").mkdir(parents=True)
    resources.mkdir(exist_ok=True)

    # Non-YAML file in numbered dir -> should be ignored
    _touch(wf_dir / "00" / "notes.txt", "ignore-me")

    m = StartupManager(resources_root=resources)
    m.workflow_manager = MagicMock()
    m.workflow_manager.import_workflow = AsyncMock()
    m.workflow_manager.delete_all_apps_by_tag_name = AsyncMock()
    m.workflow_manager.deactivate_all_workflows = AsyncMock()
    await m._import_workflows()

    m.workflow_manager.delete_all_apps_by_tag_name.assert_awaited_once_with("main")
    m.workflow_manager.deactivate_all_workflows.assert_awaited_once()
    m.workflow_manager.import_workflow.assert_not_awaited()


@pytest.mark.asyncio
async def test_import_workflows_only_yaml_extensions_and_payload_fields(tmp_path: Path):
    """Only *.yml/*.yaml are imported; payload includes interval and max_retries."""
    resources = tmp_path / "resources"
    wf_dir = resources / "workflows"
    (wf_dir / "01").mkdir(parents=True)
    resources.mkdir(exist_ok=True)

    _touch(wf_dir / "01" / "keep.yml", "YML")
    _touch(wf_dir / "01" / "keep.yaml", "YAML")
    _touch(wf_dir / "01" / "skip.json", "{}")
    _touch(wf_dir / "01" / "skip.txt", "nope")

    m = StartupManager(resources_root=resources)
    m.workflow_manager = MagicMock()
    m.workflow_manager.import_workflow = AsyncMock()
    m.workflow_manager.delete_all_apps_by_tag_name = AsyncMock()
    m.workflow_manager.deactivate_all_workflows = AsyncMock()

    await m._import_workflows()

    m.workflow_manager.deactivate_all_workflows.assert_awaited_once()
    calls = m.workflow_manager.import_workflow.call_args_list
    assert len(calls) == 2

    # Extract the dict payloads from each call
    req0 = calls[0].args[0]
    req1 = calls[1].args[0]

    for req in (req0, req1):
        assert req["mode"] == "yaml-content"
        assert req["interval"] == "1h"
        assert req["max_retries"] == 3

    # We don't enforce filename order here; just verify both YAML contents made it
    yaml_contents = {req0["yaml_content"], req1["yaml_content"]}
    assert yaml_contents == {"YML", "YAML"}


@pytest.mark.asyncio
async def test_import_workflows_ignores_non_directory_numeric_matches(tmp_path: Path):
    """A file named like 02 should not be treated as a dir; only real dirs are used."""
    resources = tmp_path / "resources"
    wf_dir = resources / "workflows"
    resources.mkdir(exist_ok=True)
    (wf_dir / "03").mkdir(parents=True)

    # Create a FILE named "02" (matches glob but is not a directory)
    _touch(wf_dir / "02", "not-a-dir")
    _touch(wf_dir / "03" / "real.yml", "real-contents")

    m = StartupManager(resources_root=resources)
    m.workflow_manager = MagicMock()
    m.workflow_manager.import_workflow = AsyncMock()
    m.workflow_manager.delete_all_apps_by_tag_name = AsyncMock()
    m.workflow_manager.deactivate_all_workflows = AsyncMock()

    await m._import_workflows()

    m.workflow_manager.deactivate_all_workflows.assert_awaited_once()

    # Only the file in the real directory should be imported
    calls = m.workflow_manager.import_workflow.call_args_list
    assert len(calls) == 1
    (req,) = calls[0].args
    assert req["yaml_content"] == "real-contents"
    # And cleanup still happened
    m.workflow_manager.delete_all_apps_by_tag_name.assert_awaited_once_with("main")


@pytest.mark.asyncio
async def test_import_workflows_no_numbered_dirs_but_root_present_is_noop(
    tmp_path: Path,
):
    """Root-level YAML files are intentionally ignored by current logic."""
    resources = tmp_path / "resources"
    wf_dir = resources / "workflows"
    wf_dir.mkdir(parents=True)
    resources.mkdir(exist_ok=True)

    # Root YAML that should be ignored by current implementation
    _touch(wf_dir / "root.yml", "root-contents")

    m = StartupManager(resources_root=resources)
    m.workflow_manager = MagicMock()
    m.workflow_manager.import_workflow = AsyncMock()
    m.workflow_manager.delete_all_apps_by_tag_name = AsyncMock()
    m.workflow_manager.deactivate_all_workflows = AsyncMock()

    await m._import_workflows()

    m.workflow_manager.deactivate_all_workflows.assert_awaited_once()

    # Cleanup still occurs when workflows dir exists
    m.workflow_manager.delete_all_apps_by_tag_name.assert_awaited_once_with("main")
    # No imports because there are no numbered subdirectories
    m.workflow_manager.import_workflow.assert_not_awaited()


@pytest.mark.asyncio
async def test_import_workflows_applies_expected_defaults_each_call(tmp_path: Path):
    """Every import call includes the expected defaults."""
    resources = tmp_path / "resources"
    wf_dir = resources / "workflows" / "00"
    wf_dir.mkdir(parents=True)
    resources.mkdir(exist_ok=True)

    _touch(wf_dir / "a.yml", "A")
    _touch(wf_dir / "b.yaml", "B")

    m = StartupManager(resources_root=resources)
    m.workflow_manager = MagicMock()
    m.workflow_manager.import_workflow = AsyncMock()
    m.workflow_manager.delete_all_apps_by_tag_name = AsyncMock()
    m.workflow_manager.deactivate_all_workflows = AsyncMock()

    await m._import_workflows()

    m.workflow_manager.deactivate_all_workflows.assert_awaited_once()

    calls = m.workflow_manager.import_workflow.call_args_list
    assert len(calls) == 2

    for call in calls:
        (req,) = call.args
        # Assert only the exact keys we expect
        assert set(req.keys()) == {
            "mode",
            "yaml_content",
            "interval",
            "max_retries",
            "terminate_after",
        }
        assert req["mode"] == "yaml-content"
        assert req["interval"] == "1h"
        assert req["max_retries"] == 3
        # Sanity: content is from the file
        assert req["yaml_content"] in {"A", "B"}


@pytest.mark.asyncio
async def test_import_workflows_uses_distinct_request_objects_and_defaults(
    tmp_path: Path,
):
    """Each import receives a fresh dict (no shared mutations)."""
    resources = tmp_path / "resources"
    wf_dir = resources / "workflows" / "01"
    wf_dir.mkdir(parents=True)
    resources.mkdir(exist_ok=True)

    _touch(wf_dir / "one.yml", "ONE")
    _touch(wf_dir / "two.yml", "TWO")
    _touch(wf_dir / "skip.txt", "nope")  # ignored

    m = StartupManager(resources_root=resources)
    m.workflow_manager = MagicMock()
    m.workflow_manager.import_workflow = AsyncMock()
    m.workflow_manager.delete_all_apps_by_tag_name = AsyncMock()
    m.workflow_manager.deactivate_all_workflows = AsyncMock()

    await m._import_workflows()

    m.workflow_manager.deactivate_all_workflows.assert_awaited_once()

    calls = m.workflow_manager.import_workflow.call_args_list
    assert len(calls) == 2

    req0 = calls[0].args[0]
    req1 = calls[1].args[0]

    # Distinct dict objects (no re-use)
    assert req0 is not req1

    # Defaults identical for each call
    for req in (req0, req1):
        assert req["mode"] == "yaml-content"
        assert req["interval"] == "1h"
        assert req["max_retries"] == 3


@pytest.mark.asyncio
async def test_import_workflows_handles_tag_not_found_gracefully(tmp_path: Path):
    """When 'main' tag is not found, log info message and continue with imports."""
    resources = tmp_path / "resources"
    wf_dir = resources / "workflows" / "00"
    wf_dir.mkdir(parents=True)
    resources.mkdir(exist_ok=True)

    _touch(wf_dir / "test.yml", "test-content")

    m = StartupManager(resources_root=resources)
    m.workflow_manager = MagicMock()
    m.workflow_manager.import_workflow = AsyncMock()
    m.workflow_manager.deactivate_all_workflows = AsyncMock()

    # Mock delete_all_apps_by_tag_name to raise "Tag not found" ValueError
    m.workflow_manager.delete_all_apps_by_tag_name = AsyncMock(
        side_effect=ValueError("Tag not found: main")
    )

    await m._import_workflows()

    # Verify deletion was attempted
    m.workflow_manager.delete_all_apps_by_tag_name.assert_awaited_once_with("main")
    m.workflow_manager.deactivate_all_workflows.assert_awaited_once()

    # Verify workflow import continued despite the error
    m.workflow_manager.import_workflow.assert_awaited_once()
    call_args = m.workflow_manager.import_workflow.call_args_list[0].args[0]
    assert call_args["yaml_content"] == "test-content"


@pytest.mark.asyncio
async def test_import_workflows_re_raises_non_tag_not_found_value_errors(
    tmp_path: Path,
):
    """ValueError exceptions other than 'Tag not found' should be re-raised."""
    resources = tmp_path / "resources"
    wf_dir = resources / "workflows" / "00"
    wf_dir.mkdir(parents=True)
    resources.mkdir(exist_ok=True)

    _touch(wf_dir / "test.yml", "test-content")

    m = StartupManager(resources_root=resources)
    m.workflow_manager = MagicMock()
    m.workflow_manager.import_workflow = AsyncMock()

    # Mock delete_all_apps_by_tag_name to raise a different ValueError
    m.workflow_manager.delete_all_apps_by_tag_name = AsyncMock(
        side_effect=ValueError("Some other validation error")
    )

    # The ValueError should be re-raised
    with pytest.raises(ValueError, match="Some other validation error"):
        await m._import_workflows()

    # Verify deletion was attempted
    m.workflow_manager.delete_all_apps_by_tag_name.assert_awaited_once_with("main")

    # Verify workflow import was not called due to the exception
    m.workflow_manager.import_workflow.assert_not_called()


@pytest.mark.asyncio
async def test_import_workflows_re_raises_non_value_errors(tmp_path: Path):
    """Non-ValueError exceptions should be re-raised."""
    resources = tmp_path / "resources"
    wf_dir = resources / "workflows" / "00"
    wf_dir.mkdir(parents=True)
    resources.mkdir(exist_ok=True)

    _touch(wf_dir / "test.yml", "test-content")

    m = StartupManager(resources_root=resources)
    m.workflow_manager = MagicMock()
    m.workflow_manager.import_workflow = AsyncMock()

    # Mock delete_all_apps_by_tag_name to raise a different exception type
    m.workflow_manager.delete_all_apps_by_tag_name = AsyncMock(
        side_effect=RuntimeError("Connection failed")
    )

    # The RuntimeError should be re-raised
    with pytest.raises(RuntimeError, match="Connection failed"):
        await m._import_workflows()

    # Verify deletion was attempted
    m.workflow_manager.delete_all_apps_by_tag_name.assert_awaited_once_with("main")

    # Verify workflow import was not called due to the exception
    m.workflow_manager.import_workflow.assert_not_called()


@pytest.mark.asyncio
async def test_import_workflows_successful_deletion_continues_normally(tmp_path: Path):
    """When tag deletion succeeds, workflow import continues normally."""
    resources = tmp_path / "resources"
    wf_dir = resources / "workflows" / "00"
    wf_dir.mkdir(parents=True)
    resources.mkdir(exist_ok=True)

    _touch(wf_dir / "test.yml", "test-content")

    m = StartupManager(resources_root=resources)
    m.workflow_manager = MagicMock()
    m.workflow_manager.import_workflow = AsyncMock()
    m.workflow_manager.deactivate_all_workflows = AsyncMock()

    # Mock successful deletion
    m.workflow_manager.delete_all_apps_by_tag_name = AsyncMock(
        return_value={
            "tag_id": "tag-main-123",
            "deleted_count": 2,
            "deleted_app_ids": ["app1", "app2"],
            "not_found_app_ids": [],
            "errors": [],
        }
    )

    await m._import_workflows()

    # Verify deletion was attempted
    m.workflow_manager.delete_all_apps_by_tag_name.assert_awaited_once_with("main")
    m.workflow_manager.deactivate_all_workflows.assert_awaited_once()

    # Verify workflow import continued
    m.workflow_manager.import_workflow.assert_awaited_once()
    call_args = m.workflow_manager.import_workflow.call_args_list[0].args[0]
    assert call_args["yaml_content"] == "test-content"


@pytest.mark.asyncio
async def test_check_running_workflows_calls_with_size_and_skips_missing_run_id(
    tmp_path,
):
    """Requests size=1000, skips workflows with no run_id, and uses (app_id, run_id)."""
    m = StartupManager(resources_root=tmp_path / "resources")
    m.logger = MagicMock()
    m._get_last_claim_activity_at = AsyncMock(return_value=None)

    wf_without_run = SimpleNamespace(
        doc_id="wf-no-run", last_workflow_run_id=None, app_id="123"
    )
    wf_with_run = SimpleNamespace(
        doc_id="wf-has-run", last_workflow_run_id="run-123", app_id="123"
    )

    m.workflow_manager = MagicMock()
    m.workflow_manager.get_all_workflows = AsyncMock(
        return_value=SimpleNamespace(workflows=[wf_without_run, wf_with_run])
    )
    m.workflow_manager.is_workflow_running = AsyncMock(return_value=False)

    await m._check_running_workflows()

    m.workflow_manager.get_all_workflows.assert_awaited_once_with(size=1000)
    m.workflow_manager.is_workflow_running.assert_awaited_once_with("123", "run-123")
    m.logger.error.assert_not_called()


@pytest.mark.asyncio
async def test_check_running_workflows_warns_and_skips_on_status_check_http_error(
    tmp_path,
):
    """On non-404 HTTP error from status check, warn and set skip_startup=True."""
    m = StartupManager(resources_root=tmp_path / "resources")
    m.logger = MagicMock()
    m._get_last_claim_activity_at = AsyncMock(return_value=None)

    wf = SimpleNamespace(
        doc_id="wf-problem", last_workflow_run_id="run-bad", app_id="123"
    )

    m.workflow_manager = MagicMock()
    m.workflow_manager.get_all_workflows = AsyncMock(
        return_value=SimpleNamespace(workflows=[wf])
    )
    err = HTTPError("500 Server Error")
    err.response = MagicMock(status_code=500)
    m.workflow_manager.is_workflow_running = AsyncMock(side_effect=err)

    # No exception raised
    await m._check_running_workflows()

    m.workflow_manager.is_workflow_running.assert_awaited_once_with("123", "run-bad")
    assert m.skip_startup is True

    # Warns that status check failed and that we skip startup
    warn_msgs = [c.args[0] for c in m.logger.warning.call_args_list]
    assert any(
        "HTTP error checking workflow status for wf-problem" in msg for msg in warn_msgs
    )


@pytest.mark.asyncio
async def test_check_running_workflows_does_not_raise_on_404(tmp_path):
    """On exception from status check, logs a WARNING and continues."""
    m = StartupManager(resources_root=tmp_path / "resources")
    m.logger = MagicMock()
    m._get_last_claim_activity_at = AsyncMock(return_value=None)

    wf = SimpleNamespace(
        doc_id="wf-problem", last_workflow_run_id="run-bad", app_id="123"
    )

    m.workflow_manager = MagicMock()
    m.workflow_manager.get_all_workflows = AsyncMock(
        return_value=SimpleNamespace(workflows=[wf])
    )
    mock_404 = HTTPError("404 Client Error: Not Found for url")
    mock_404.response = MagicMock(status_code=404)
    m.workflow_manager.is_workflow_running = AsyncMock(side_effect=mock_404)

    await m._check_running_workflows()

    m.workflow_manager.is_workflow_running.assert_awaited_once_with("123", "run-bad")

    # Logged as error and references workflow + cause
    assert any(
        "HTTP error checking workflow status for" in call.args[0]
        and "404" in call.args[0]
        for call in m.logger.warning.call_args_list
    ), "Expected a warning log when status check raises"


@pytest.mark.asyncio
async def test_check_running_workflows_no_running_no_error_logs(tmp_path):
    """No logs at error level when nothing is running; uses (app_id, run_id)."""
    m = StartupManager(resources_root=tmp_path / "resources")
    m.logger = MagicMock()
    m._get_last_claim_activity_at = AsyncMock(return_value=None)

    wf = SimpleNamespace(
        doc_id="wf-quiet", last_workflow_run_id="run-quiet", app_id="123"
    )

    m.workflow_manager = MagicMock()
    m.workflow_manager.get_all_workflows = AsyncMock(
        return_value=SimpleNamespace(workflows=[wf])
    )
    m.workflow_manager.is_workflow_running = AsyncMock(return_value=False)

    await m._check_running_workflows()

    m.workflow_manager.is_workflow_running.assert_awaited_once_with("123", "run-quiet")
    m.logger.error.assert_not_called()


# @pytest.mark.asyncio
# async def test_run_raises_and_logs_when_first_step_fails(tmp_path):
#     """Raises and logs when the first step fails; later steps do not run."""
#     resources = tmp_path / "resources"
#     resources.mkdir()

#     m = StartupManager(resources_root=resources)
#     m.logger = MagicMock()

#     # Fail only the first step; the rest are no-ops (and should not be called)
#     m._check_running_workflows = AsyncMock(side_effect=RuntimeError("boom"))
#     m._install_plugins = AsyncMock()
#     m._import_workflows = AsyncMock()

#     # Now that run() re-raises, we expect the error
#     with pytest.raises(RuntimeError, match="boom"):
#         await m.run()

#     # Exception is logged
#     assert any(
#         "Checking For Running Workflows failed" in c.args[0]
#         for c in m.logger.exception.call_args_list
#     )

#     # Later steps should not have been called
#     m._install_plugins.assert_not_called()
#     m._import_workflows.assert_not_called()

#     # Should not log successful completion now that it raises early
#     assert not any(
#         "Bootstrap completed successfully" in c.args[0]
#         for c in m.logger.info.call_args_list
#   )


@pytest.mark.asyncio
async def test_run_logs_success_with_no_errors(tmp_path):
    """Logs success with no errors."""
    resources = tmp_path / "resources"
    resources.mkdir()

    m = StartupManager(resources_root=resources)
    m.logger = MagicMock()

    m._check_running_workflows = AsyncMock()
    m._install_plugins = AsyncMock()
    m._import_workflows = AsyncMock()

    await m.run()

    # No error summary
    assert not any(
        "Bootstrap completed with errors" in c.args[0]
        for c in m.logger.error.call_args_list
    )
    # Success message present
    assert any(
        "Bootstrap completed successfully" in c.args[0]
        for c in m.logger.info.call_args_list
    )


# @pytest.mark.asyncio
# async def test_run_raises_and_logs_when_check_running_workflows_fails(tmp_path):
#     """If the first step fails, run() logs with logger.exception and re-raises; later steps are skipped."""  # noqa
#     m = StartupManager(resources_root=tmp_path / "resources")
#     m.logger = MagicMock()

#     m._check_running_workflows = AsyncMock(side_effect=RuntimeError("boom-1"))
#     m._install_plugins = AsyncMock()
#     m._import_workflows = AsyncMock()

#     with pytest.raises(RuntimeError, match="boom-1"):
#         await m.run()

#     # Only the first step should have been attempted
#     m._check_running_workflows.assert_awaited_once()
#     m._install_plugins.assert_not_called()
#     m._import_workflows.assert_not_called()

#     # Error was logged with logger.exception in this block
#     assert any(
#         "Checking For Running Workflows failed" in call.args[0]
#         and "boom-1" in call.args[0]
#         for call in m.logger.exception.call_args_list
#     )

#     # No success message
#     assert not any(
#         "Bootstrap completed successfully" in call.args[0]
#         for call in m.logger.info.call_args_list
#     )


# @pytest.mark.asyncio
# async def test_run_raises_when_install_plugins_fails_and_skips_import(tmp_path):
#     """If installing plugins fails, run() re-raises; import step is not attempted."""
#     m = StartupManager(resources_root=tmp_path / "resources")
#     m.logger = MagicMock()

#     m._check_running_workflows = AsyncMock()  # succeeds
#     m._install_plugins = AsyncMock(side_effect=ValueError("boom-2"))
#     m._import_workflows = AsyncMock()

#     with pytest.raises(ValueError, match="boom-2"):
#         await m.run()

#     m._check_running_workflows.assert_awaited_once()
#     m._install_plugins.assert_awaited_once()
#     m._import_workflows.assert_not_called()

#     # For the second block you re-raise directly (no logger.exception), but we can still # noqa
#     # assert that the "Installing Plugins" start log happened and the "Finished" log did not. # noqa
#     assert any(
#         "Installing Plugins" in call.args[0] for call in m.logger.info.call_args_list
#     )
#     assert not any(
#         "Finished Installing Plugins" in call.args[0]
#         for call in m.logger.info.call_args_list
#     )
#     assert not any(
#         "Bootstrap completed successfully" in call.args[0]
#         for call in m.logger.info.call_args_list
#     )


# @pytest.mark.asyncio
# async def test_run_raises_when_import_workflows_fails(tmp_path):
#     """If importing workflows fails, run() re-raises and does not log success."""
#     m = StartupManager(resources_root=tmp_path / "resources")
#     m.logger = MagicMock()

#     m._check_running_workflows = AsyncMock()  # succeeds
#     m._install_plugins = AsyncMock()  # succeeds
#     m._import_workflows = AsyncMock(side_effect=RuntimeError("boom-3"))

#     with pytest.raises(RuntimeError, match="boom-3"):
#         await m.run()

#     m._check_running_workflows.assert_awaited_once()
#     m._install_plugins.assert_awaited_once()
#     m._import_workflows.assert_awaited_once()

#     # "Importing Workflows" should be logged, but not "Finished Importing Workflows"
#     assert any(
#         "Importing Workflows" in call.args[0] for call in m.logger.info.call_args_list
#     )
#     assert not any(
#         "Finished Importing Workflows" in call.args[0]
#         for call in m.logger.info.call_args_list
#     )
#     assert not any(
#         "Bootstrap completed successfully" in call.args[0]
#         for call in m.logger.info.call_args_list
#     )


# @pytest.mark.asyncio
# async def test_run_happy_path_logs_success(tmp_path):
#     """All steps succeed and success is logged."""
#     m = StartupManager(resources_root=tmp_path / "resources")
#     m.logger = MagicMock()

#     m._check_running_workflows = AsyncMock()
#     m._install_plugins = AsyncMock()
#     m._import_workflows = AsyncMock()

#     await m.run()

#     m._check_running_workflows.assert_awaited_once()
#     m._install_plugins.assert_awaited_once()
#     m._import_workflows.assert_awaited_once()

#     # Finished logs for each step + final success
#     assert any(
#         "Finished Checking For Running Workflows" in call.args[0]
#         for call in m.logger.info.call_args_list
#     )
#     assert any(
#         "Finished Installing Plugins" in call.args[0]
#         for call in m.logger.info.call_args_list
#     )
#     assert any(
#         "Finished Importing Workflows" in call.args[0]
#         for call in m.logger.info.call_args_list
#     )
#     assert any(
#         "Bootstrap completed successfully" in call.args[0]
#         for call in m.logger.info.call_args_list
#     )


@pytest.mark.asyncio
async def test_check_running_workflows_logs_and_continues_when_stale(tmp_path):
    """Logs an error and continues when a workflow is running but claims are stale."""
    import datetime
    from types import SimpleNamespace
    from unittest.mock import AsyncMock, MagicMock

    m = StartupManager(resources_root=tmp_path / "resources")
    m.logger = MagicMock()

    wf = SimpleNamespace(doc_id="wf-1", last_workflow_run_id="run-xyz", app_id="123")

    m.workflow_manager = MagicMock()
    m.workflow_manager.get_all_workflows = AsyncMock(
        return_value=SimpleNamespace(workflows=[wf])
    )
    m.workflow_manager.is_workflow_running = AsyncMock(return_value=True)

    # Last claim activity 2 hours ago (stale)
    stale_dt = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(
        hours=2
    )
    m._get_last_claim_activity_at = AsyncMock(return_value=stale_dt)

    # Should NOT raise anymore; should log an error that mentions "Continuing startup."
    await m._check_running_workflows()

    m.workflow_manager.is_workflow_running.assert_awaited_once_with("123", "run-xyz")
    assert any(
        "Continuing startup" in (call.args[0] if call.args else "")
        for call in m.logger.info.call_args_list
    ), "Expected an error log indicating continuation of startup when stale >= 1h"


@pytest.mark.asyncio
async def test_check_running_workflows_running_but_fresh_claims_skips(tmp_path):
    """When a workflow is running and claims updated <1h ago, warn and skip startup."""
    import datetime
    from types import SimpleNamespace
    from unittest.mock import AsyncMock, MagicMock

    m = StartupManager(resources_root=tmp_path / "resources")
    m.logger = MagicMock()

    wf = SimpleNamespace(
        doc_id="wf-fresh", last_workflow_run_id="run-new", app_id="789"
    )

    m.workflow_manager = MagicMock()
    m.workflow_manager.get_all_workflows = AsyncMock(
        return_value=SimpleNamespace(workflows=[wf])
    )
    m.workflow_manager.is_workflow_running = AsyncMock(return_value=True)

    # Last claim activity is 10 minutes ago (fresh)
    fresh_dt = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(
        minutes=10
    )
    m._get_last_claim_activity_at = AsyncMock(return_value=fresh_dt)

    await m._check_running_workflows()

    assert m.skip_startup is True
    # A warning should mention running workflow + last_claim_activity / elapsed_seconds
    warn_msgs = [c.args[0] for c in m.logger.warning.call_args_list]
    assert any(
        "is running" in msg and "last_claim_activity" in msg for msg in warn_msgs
    )


@pytest.mark.asyncio
async def test_get_last_claim_activity_at_picks_newest_between_updated_and_created(
    tmp_path,
):
    """When both last-updated and last-created exist, the helper returns the newer."""
    m = StartupManager(resources_root=tmp_path / "resources")
    m.logger = MagicMock()

    latest_updated = SimpleNamespace(updated_at="2025-03-01T10:00:00+00:00")
    latest_created = SimpleNamespace(created_at="2025-03-01T09:00:00+00:00")

    m.claims_manager = MagicMock()
    # get_latest_claim(by="updated") then get_latest_claim(by="created")
    m.claims_manager.get_latest_claim = AsyncMock(
        side_effect=[latest_updated, latest_created]
    )

    result = await m._get_last_claim_activity_at()

    assert isinstance(result, datetime.datetime)
    assert result == datetime.datetime.fromisoformat("2025-03-01T10:00:00+00:00")


@pytest.mark.asyncio
async def test_get_last_claim_activity_at_handles_only_created(tmp_path):
    """If only latest-created exists, that timestamp is returned."""
    m = StartupManager(resources_root=tmp_path / "resources")
    m.logger = MagicMock()

    latest_created = SimpleNamespace(created_at="2025-02-15T12:34:56+00:00")

    m.claims_manager = MagicMock()
    # updated -> None, created -> value
    m.claims_manager.get_latest_claim = AsyncMock(side_effect=[None, latest_created])

    result = await m._get_last_claim_activity_at()

    assert result == datetime.datetime.fromisoformat("2025-02-15T12:34:56+00:00")


@pytest.mark.asyncio
async def test_get_last_claim_activity_at_returns_none_when_no_candidates_or_invalid(
    tmp_path,
):
    """Returns None when there are no claims, or timestamps are invalid."""
    m = StartupManager(resources_root=tmp_path / "resources")
    m.logger = MagicMock()

    # invalid timestamps should be suppressed by contextlib.suppress
    invalid_updated = SimpleNamespace(updated_at="not-an-iso-datetime")

    m.claims_manager = MagicMock()
    # First call: updated -> invalid, created -> None  => None
    m.claims_manager.get_latest_claim = AsyncMock(side_effect=[invalid_updated, None])

    result = await m._get_last_claim_activity_at()
    assert result is None

    # Second call: both None => None
    m.claims_manager.get_latest_claim = AsyncMock(side_effect=[None, None])
    result2 = await m._get_last_claim_activity_at()
    assert result2 is None


@pytest.mark.asyncio
async def test_get_last_claim_activity_at_logs_and_reraises_on_claims_error(tmp_path):
    """If ClaimsManager raises, the helper logs an error and re-raises."""
    m = StartupManager(resources_root=tmp_path / "resources")
    m.logger = MagicMock()

    m.claims_manager = MagicMock()
    # Raise on the first (updated) call
    m.claims_manager.get_latest_claim = AsyncMock(side_effect=RuntimeError("boom"))

    with pytest.raises(RuntimeError, match="boom"):
        await m._get_last_claim_activity_at()

    assert any(
        "Failed to query latest claim timestamps" in (c.args[0] if c.args else "")
        for c in m.logger.error.call_args_list
    )


@pytest.mark.asyncio
async def test_configure_plugins_skips_when_no_file(tmp_path: Path):
    """Test that _configure_plugins skips configuration when no file is present."""
    resources = tmp_path / "resources"
    (resources / "plugins").mkdir(parents=True)
    # Intentionally no configurations.json file
    m = StartupManager(resources_root=resources)
    m.plugin_manager = MagicMock()
    m.plugin_manager.configure_plugin = AsyncMock()

    await m._configure_plugins()

    m.plugin_manager.configure_plugin.assert_not_awaited()


@pytest.mark.asyncio
async def test_configure_plugins_raises_on_invalid_shape(tmp_path: Path):
    """Test that _configure_plugins raises on invalid JSON shape."""
    resources = tmp_path / "resources"
    (resources / "plugins").mkdir(parents=True)
    # Write an object instead of a list
    _touch(resources / "plugins" / "configurations.json", json.dumps({"oops": True}))

    m = StartupManager(resources_root=resources)

    with pytest.raises(ValueError, match="must be a JSON array"):
        await m._configure_plugins()


@pytest.mark.asyncio
async def test_configure_plugins_raises_on_missing_fields(tmp_path: Path):
    """Test that _configure_plugins raises on missing required fields."""
    resources = tmp_path / "resources"
    (resources / "plugins").mkdir(parents=True)
    bad = [
        {"app_name": "no-provider", "model_config": {}},  # missing provider
        {"model_provider": "p", "model_config": {}},  # missing app_name
        {"model_provider": "p", "app_name": "a"},  # missing model_config
    ]
    _touch(resources / "plugins" / "configurations.json", json.dumps(bad))

    m = StartupManager(resources_root=resources)
    m.plugin_manager = MagicMock()
    m.plugin_manager.configure_plugin = AsyncMock()

    with pytest.raises(
        ValueError, match="must include model_provider, app_name, and model_config"
    ):
        await m._configure_plugins()

    m.plugin_manager.configure_plugin.assert_not_awaited()


# @pytest.mark.asyncio
# async def test_run_re_raises_when_configure_plugins_fails(tmp_path: Path):
#     """Test that run() re-raises when _configure_plugins fails."""
#     resources = tmp_path / "resources"
#     (resources / "plugins").mkdir(parents=True)
#     # Minimal structure for earlier steps to no-op quickly
#     (resources / "workflows").mkdir(parents=True)

#     m = StartupManager(resources_root=resources)
#     m.logger = MagicMock()

#     # earlier steps succeed / no-op
#     m._check_running_workflows = AsyncMock(return_value=None)
#     m._install_plugins = AsyncMock(return_value=None)
#     m._import_workflows = AsyncMock(return_value=None)

#     # configure step fails
#     m._configure_plugins = AsyncMock(side_effect=RuntimeError("cfg-bad"))

#     with pytest.raises(RuntimeError, match="cfg-bad"):
#         await m.run()

#     # Ensure configure step was attempted and error logged via exception()
#     m._configure_plugins.assert_awaited_once()
#     assert any(
#         "Configuring Plugins failed" in call.args[0] and "cfg-bad" in call.args[0]
#         for call in m.logger.exception.call_args_list
#     )


@pytest.mark.asyncio
async def test_import_workflows_uses_manifest_overrides(tmp_path: Path):
    """_import_workflows should read manifest.json and override defaults per file."""
    resources = tmp_path / "resources"
    wf_dir = resources / "workflows" / "00"
    wf_dir.mkdir(parents=True)
    resources.mkdir(exist_ok=True)

    # Files to import
    a = wf_dir / "alpha.yml"
    b = wf_dir / "beta.yaml"
    a.write_text("A", encoding="utf-8")
    b.write_text("B", encoding="utf-8")

    # Manifest overrides by filename stem ("alpha", "beta")
    manifest = {
        "alpha": {"interval": "5m", "max_retries": 9, "terminate_after": "2h"},
        "beta": {"interval": "2h", "max_retries": 1, "terminate_after": "30m"},
        # An unknown key should simply be ignored:
        "gamma": {"interval": "10m", "max_retries": 4, "terminate_after": "1h"},
    }

    m = StartupManager(resources_root=resources)
    m.workflow_manager = MagicMock()
    m.workflow_manager.import_workflow = AsyncMock()
    m.workflow_manager.delete_all_apps_by_tag_name = AsyncMock()
    m.workflow_manager.deactivate_all_workflows = AsyncMock()

    # Stub manifest loader to return our dict instead of reading the FS
    m._get_workflow_manifest = AsyncMock(return_value=manifest)

    await m._import_workflows()

    # We expect two imports (alpha, beta), each picking up its overrides
    calls = m.workflow_manager.import_workflow.call_args_list
    assert len(calls) == 2

    # Map filename stem -> payload for easier assertions
    payloads = {}
    for call in calls:
        req = call.args[0]
        content = req["yaml_content"]
        stem = "alpha" if content == "A" else "beta"
        payloads[stem] = req

    assert payloads["alpha"]["interval"] == "5m"
    assert payloads["alpha"]["max_retries"] == 9
    assert payloads["alpha"]["terminate_after"] == "2h"

    assert payloads["beta"]["interval"] == "2h"
    assert payloads["beta"]["max_retries"] == 1
    assert payloads["beta"]["terminate_after"] == "30m"


@pytest.mark.asyncio
async def test_get_workflow_manifest_returns_empty_when_missing_and_logs_info(
    tmp_path: Path,
):
    """If manifest.json is absent, returns {} and logs an info message."""
    resources = tmp_path / "resources"
    (resources / "workflows").mkdir(parents=True)

    m = StartupManager(resources_root=resources)
    m.logger = MagicMock()

    manifest = await m._get_workflow_manifest()

    assert manifest == {}
    assert any(
        "No manifest.json found; skipping manifest" in (c.args[0] if c.args else "")
        for c in m.logger.info.call_args_list
    )


@pytest.mark.asyncio
async def test_get_workflow_manifest_returns_empty_and_logs_on_invalid_json(
    tmp_path: Path,
):
    """If manifest.json has invalid JSON, returns {} and logs an error."""
    resources = tmp_path / "resources"
    wf_dir = resources / "workflows"
    wf_dir.mkdir(parents=True)
    # Invalid JSON content
    _touch(wf_dir / "manifest.json", "{not: valid json")

    m = StartupManager(resources_root=resources)
    m.logger = MagicMock()

    manifest = await m._get_workflow_manifest()

    assert manifest == {}
    assert any(
        "Invalid manifest.json" in (c.args[0] if c.args else "")
        for c in m.logger.error.call_args_list
    )


@pytest.mark.asyncio
async def test_get_workflow_manifest_returns_empty_when_not_dict(tmp_path: Path):
    """If manifest.json is valid JSON but not an object returns {} and logs an error."""
    resources = tmp_path / "resources"
    wf_dir = resources / "workflows"
    wf_dir.mkdir(parents=True)
    # Valid JSON but wrong shape (list)
    _touch(wf_dir / "manifest.json", json.dumps(["not", "an", "object"]))

    m = StartupManager(resources_root=resources)
    m.logger = MagicMock()

    manifest = await m._get_workflow_manifest()

    assert manifest == {}
    assert any(
        "manifest.json must be a JSON object" in (c.args[0] if c.args else "")
        for c in m.logger.error.call_args_list
    )


@pytest.mark.asyncio
async def test_get_workflow_manifest_success_returns_parsed_dict(tmp_path: Path):
    """Happy path: returns the parsed manifest dict from workflows/manifest.json."""
    resources = tmp_path / "resources"
    wf_dir = resources / "workflows"
    wf_dir.mkdir(parents=True)

    payload = {
        "alpha": {"interval": "5m", "max_retries": 7, "terminate_after": "1h"},
        "beta": {"interval": "1h", "max_retries": 3, "terminate_after": "30m"},
    }
    _touch(wf_dir / "manifest.json", json.dumps(payload))

    m = StartupManager(resources_root=resources)
    m.logger = MagicMock()

    manifest = await m._get_workflow_manifest()

    assert manifest == payload
    # Should not have logged any error in the happy path
    assert not m.logger.error.called


def make_http_error(status_code: int, message: str = "") -> httpx.HTTPError:
    """Create an HTTPError with a fake response carrying status_code."""
    response = SimpleNamespace(status_code=status_code)
    err = httpx.HTTPError(message)
    err.response = response
    return err


@pytest.mark.asyncio
async def test_check_running_workflows_get_all_workflows_failure_times_out(
    tmp_path, monkeypatch
):
    """If get_all_workflows keeps failing with HTTP 503, it should retry and then raise TimeoutError."""  # noqa

    async def _no_sleep(_):
        return None

    monkeypatch.setattr(asyncio, "sleep", _no_sleep)

    m = StartupManager(resources_root=tmp_path / "resources")
    m.logger = MagicMock()
    m.workflow_manager = MagicMock()

    async def _raise_503(*args, **kwargs):
        raise make_http_error(503, "service unavailable")

    m.workflow_manager.get_all_workflows = AsyncMock(side_effect=_raise_503)

    with pytest.raises(TimeoutError):
        await m._check_running_workflows()

    warn_msgs = [c.args[0] for c in m.logger.warning.call_args_list]
    assert any("Failed to get workflows (attempt" in msg for msg in warn_msgs)

    error_msgs = [c.args[0] for c in m.logger.error.call_args_list]
    assert any(
        "Exceeded maximum attempts to get workflows" in msg for msg in error_msgs
    )


@pytest.mark.asyncio
async def test_check_running_workflows_retries_then_succeeds(tmp_path, monkeypatch):
    """Should retry twice on 503 then succeed."""

    async def _no_sleep(_):
        return None

    monkeypatch.setattr(asyncio, "sleep", _no_sleep)

    m = StartupManager(resources_root=tmp_path / "resources")
    m.logger = MagicMock()
    m.workflow_manager = MagicMock()

    responses = [
        make_http_error(503, "svc unavailable"),
        make_http_error(503, "svc unavailable"),
        SimpleNamespace(workflows=[]),
    ]

    async def _side_effect(*args, **kwargs):
        r = responses.pop(0)
        if isinstance(r, Exception):
            raise r
        return r

    m.workflow_manager.get_all_workflows = AsyncMock(side_effect=_side_effect)
    m._get_last_claim_activity_at = AsyncMock(return_value=None)

    await m._check_running_workflows()

    assert m.workflow_manager.get_all_workflows.await_count == 3
    warn_msgs = [c.args[0] for c in m.logger.warning.call_args_list]
    assert sum("Failed to get workflows (attempt" in msg for msg in warn_msgs) >= 2


@pytest.mark.asyncio
async def test_check_running_workflows_non_503_raises_immediately(
    tmp_path, monkeypatch
):
    """An HTTPError with non-503 code should not retry; it should raise immediately."""

    async def _no_sleep(_):
        return None

    monkeypatch.setattr(asyncio, "sleep", _no_sleep)

    m = StartupManager(resources_root=tmp_path / "resources")
    m.logger = MagicMock()
    m.workflow_manager = MagicMock()

    m.workflow_manager.get_all_workflows = AsyncMock(
        side_effect=make_http_error(500, "boom")
    )

    with pytest.raises(httpx.HTTPError):
        await m._check_running_workflows()

    assert m.workflow_manager.get_all_workflows.await_count == 1


@pytest.mark.asyncio
async def test_check_running_workflows_plain_exception_raised_immediately(
    tmp_path, monkeypatch
):
    """Any non-HTTPError exception should bubble up immediately (no retry)."""

    async def _no_sleep(_):
        return None

    monkeypatch.setattr(asyncio, "sleep", _no_sleep)

    m = StartupManager(resources_root=tmp_path / "resources")
    m.logger = MagicMock()
    m.workflow_manager = MagicMock()

    m.workflow_manager.get_all_workflows = AsyncMock(
        side_effect=RuntimeError("api down")
    )

    with pytest.raises(RuntimeError):
        await m._check_running_workflows()

    assert m.workflow_manager.get_all_workflows.await_count == 1


@pytest.mark.asyncio
async def test_check_running_workflows_running_but_stale_claims_continues(tmp_path):
    """When a workflow is running and claims updated >1h ago, log info and continue."""
    import datetime

    m = StartupManager(resources_root=tmp_path / "resources")
    m.logger = MagicMock()

    wf = SimpleNamespace(
        doc_id="wf-stale", last_workflow_run_id="run-old", app_id="111"
    )
    m.workflow_manager = MagicMock()
    m.workflow_manager.get_all_workflows = AsyncMock(
        return_value=SimpleNamespace(workflows=[wf])
    )
    m.workflow_manager.is_workflow_running = AsyncMock(return_value=True)

    stale_dt = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(
        hours=2
    )
    m._get_last_claim_activity_at = AsyncMock(return_value=stale_dt)

    await m._check_running_workflows()

    assert m.skip_startup is False
    # Should log that we continue
    info_msgs = [c.args[0] for c in m.logger.info.call_args_list]
    assert any(
        "claims have been stale" in msg or "Continuing startup" in msg
        for msg in info_msgs
    )


# @pytest.mark.asyncio
# async def test_run_skips_install_import_configure_when_skip_startup_is_true(tmp_path):
#     """When skip_startup is True, run() skips later steps but logs completion."""
#     m = StartupManager(resources_root=tmp_path / "resources")
#     m.logger = MagicMock()

#     # Don’t execute real work; simulate we already decided to skip
#     m._check_running_workflows = AsyncMock()
#     m._install_plugins = AsyncMock()
#     m._import_workflows = AsyncMock()
#     m._configure_plugins = AsyncMock()
#     m.skip_startup = True

#     await m.run()

#     m._check_running_workflows.assert_awaited_once()
#     m._install_plugins.assert_not_called()
#     m._import_workflows.assert_not_called()
#     m._configure_plugins.assert_not_called()
#     # Still logs completion
#     info_msgs = [c.args[0] for c in m.logger.info.call_args_list]
#     assert any("Bootstrap completed successfully" in msg for msg in info_msgs)
