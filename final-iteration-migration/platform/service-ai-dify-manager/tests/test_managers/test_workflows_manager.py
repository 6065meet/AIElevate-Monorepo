"""Unit tests for the WorkflowManager."""

from unittest.mock import AsyncMock, call, patch

import pytest
import yaml
from httpx import HTTPError
from yaml.scanner import ScannerError

from app.managers.workflows import WorkflowManager
from app.models.workflows import (
    WorkflowCreateRequest,
    WorkflowListResponse,
    WorkflowResponse,
)


@pytest.fixture
def mock_manager():
    """Mock WorkflowManager with patched Dify, Data, and Postgres clients."""
    with (
        patch("app.managers.workflows.DifyServiceClient") as mock_dify_class,
        patch("app.managers.workflows.DataServiceClient") as mock_data_class,
    ):

        mock_dify = AsyncMock()
        mock_data = AsyncMock()

        mock_dify_class.return_value = mock_dify
        mock_data_class.return_value = mock_data

        manager = WorkflowManager()
        manager.client = mock_dify
        manager.data = mock_data
        yield manager


@pytest.mark.asyncio
async def test_import_workflow_success(mock_manager):
    """Test successful import, confirmation, publish, and indexing of a workflow."""
    payload = WorkflowCreateRequest(
        mode="workflow",
        yaml_content="""
        app:
            name: "Test App"
        workflow:
            nodes: []
        """,
        interval="1h",
        max_retries=3,
    )

    # Mock external service responses
    mock_manager.client.import_app.return_value = {
        "id": "import_123",
        "status": "completed",
        "app_id": "app_abc",
    }
    mock_manager.client.publish_workflow.return_value = {}
    mock_manager.client.get_app.return_value = {"name": "Test App"}
    mock_manager.client.create_api_key.return_value = {"token": "token123"}
    mock_manager.data.create_document.return_value = {"doc_id": "doc123"}

    # Mock settings to include the workflow as authorized
    with (
        patch("app.managers.workflows.settings") as mock_settings,
        patch.object(
            mock_manager, "get_workflow_ids_by_name", new_callable=AsyncMock
        ) as mock_get_ids,
        patch.object(
            mock_manager, "_assign_main_tag", new_callable=AsyncMock
        ) as mock_assign_tag,
    ):
        mock_settings.AUTHORIZED_WORKFLOWS = ["Test App"]
        mock_get_ids.return_value = []  # no existing apps to delete
        mock_assign_tag.return_value = {"success": True}

        result = await mock_manager.import_workflow(payload.model_dump())

        assert isinstance(result, WorkflowResponse)
        assert result.app_id == "app_abc"
        assert result.api_key == "token123"
        assert result.app_name == "Test App"
        assert result.active is True
        assert result.doc_id == "doc123"
        assert result.interval == "1h"
        assert result.max_retries == 3
        assert result.last_run_time is None
        mock_assign_tag.assert_awaited_once_with("app_abc")


@pytest.mark.asyncio
async def test_import_workflow_deletes_existing_docs_only(mock_manager):
    """If existing workflow IDs are found, the manager deletes docs by app_name."""
    payload = WorkflowCreateRequest(
        mode="workflow",
        yaml_content="""
        app:
            name: "Test App"
        workflow:
            nodes: []
        """,
        interval="1h",
        max_retries=3,
    )

    mock_manager.client.import_app.return_value = {
        "id": "import_123",
        "status": "completed",
        "app_id": "new_app_abc",
    }
    mock_manager.client.publish_workflow.return_value = {}
    mock_manager.client.get_app.return_value = {"name": "Test App"}
    mock_manager.client.create_api_key.return_value = {"token": "new_token123"}
    mock_manager.data.create_document.return_value = {"doc_id": "new_doc123"}

    with (
        patch("app.managers.workflows.settings") as mock_settings,
        patch.object(
            mock_manager, "get_workflow_ids_by_name", new_callable=AsyncMock
        ) as mock_get_ids,
        patch.object(
            mock_manager, "_assign_main_tag", new_callable=AsyncMock
        ) as mock_assign_tag,
        patch.object(
            mock_manager, "delete_workflow_by_app_name", new_callable=AsyncMock
        ) as mock_delete_by_app_name,
    ):
        mock_settings.AUTHORIZED_WORKFLOWS = ["Test App"]
        mock_get_ids.return_value = ["existing_app_1"]
        mock_assign_tag.return_value = {"success": True}
        mock_delete_by_app_name.return_value = True

        result = await mock_manager.import_workflow(payload.model_dump())

        # We should delete by app_name (datastore), not via Dify delete
        mock_delete_by_app_name.assert_awaited_once_with("Test App")
        mock_manager.client.delete_app.assert_not_called()

        assert isinstance(result, WorkflowResponse)
        assert result.app_id == "new_app_abc"
        assert result.api_key == "new_token123"
        assert result.doc_id == "new_doc123"
        assert result.app_name == "Test App"


@pytest.mark.asyncio
async def test_confirm_import_with_backoff_success(mock_manager, monkeypatch):
    """Test confirmation completes after retries."""
    mock_manager.client.confirm_import.side_effect = [
        {"status": "pending"},
        {"status": "completed", "app_id": "confirmed_id"},
    ]
    monkeypatch.setattr("app.managers.workflows.asyncio.sleep", AsyncMock())

    result = await mock_manager._confirm_import_with_backoff("import_id")
    assert result["app_id"] == "confirmed_id"


@pytest.mark.asyncio
async def test_confirm_import_with_backoff_timeout(mock_manager, monkeypatch):
    """Test TimeoutError is raised after max retries."""
    mock_manager.client.confirm_import.return_value = {"status": "pending"}
    monkeypatch.setattr("app.managers.workflows.asyncio.sleep", AsyncMock())

    with pytest.raises(TimeoutError, match="Workflow confirmation did not complete"):
        await mock_manager._confirm_import_with_backoff("import_id")


@pytest.mark.asyncio
async def test_get_workflow(mock_manager):
    """Test retrieving a single workflow."""
    doc = {
        "properties": {
            "app_id": "app123",
            "api_key": "key123",
            "active": True,
            "app_name": "Test App",
            "last_workflow_run_id": None,
        }
    }
    mock_manager.data.get_doc_properties.return_value = doc

    result = await mock_manager.get_workflow("app123")

    assert isinstance(result, WorkflowResponse)
    assert result.app_id == "app123"


@pytest.mark.asyncio
async def test_get_all_workflows(mock_manager):
    """Test retrieving multiple workflows, skipping invalid ones."""
    # Mock documents returned by get_all_docs
    docs_list = [{"id": "app1"}, {"id": "app2"}]
    mock_manager.data.get_all_docs.return_value = {"docs": docs_list}

    # Mock the get_doc_properties calls that happen for each document
    valid_properties = {
        "properties": {
            "id": "app1",
            "app_id": "app1",
            "api_key": "key123",
            "active": True,
            "app_name": "Test App",
            "last_workflow_run_id": None,
        }
    }
    invalid_properties = {
        "properties": {
            "id": "app2",
            "app_url": "https://dify.ai/apps/missing",
            # Missing app_id field will cause ValidationError
        }
    }

    # Configure the mock to return different properties for different doc_ids
    def get_doc_properties_side_effect(index, doc_id):
        if doc_id == "app1":
            return valid_properties
        elif doc_id == "app2":
            return invalid_properties

    mock_manager.data.get_doc_properties.side_effect = get_doc_properties_side_effect

    result = await mock_manager.get_all_workflows(1)

    assert isinstance(result, WorkflowListResponse)
    assert len(result.workflows) == 1
    assert result.workflows[0].app_id == "app1"


@pytest.mark.asyncio
async def test_toggle_workflow_status_updates_status(mock_manager):
    """Test toggling a workflow's active status to a new value."""
    doc = {
        "properties": {
            "doc_id": "doc123",
            "app_id": "app123",
            "api_key": "key123",
            "app_name": "Test App",
            "active": False,
            "last_workflow_run_id": None,
        }
    }
    mock_manager.data.get_doc_properties.return_value = doc

    result = await mock_manager.toggle_workflow_status("doc123", True)

    mock_manager.data.update_document.assert_called_once()
    assert isinstance(result, WorkflowResponse)
    assert result.active is True
    assert result.app_id == "app123"
    assert result.doc_id == "doc123"
    assert result.app_name == "Test App"


@pytest.mark.asyncio
async def test_toggle_workflow_status_already_desired_state(mock_manager):
    """Test toggling when the current status is already as desired."""
    doc = {
        "properties": {
            "doc_id": "doc123",
            "app_id": "app123",
            "api_key": "key123",
            "active": True,
            "app_name": "Test App",
            "last_workflow_run_id": None,
        }
    }
    mock_manager.data.get_doc_properties.return_value = doc

    result = await mock_manager.toggle_workflow_status("doc123", True)

    mock_manager.data.update_document.assert_not_called()
    assert result.active is True
    assert result.doc_id == "doc123"
    assert result.app_id == "app123"
    assert result.app_name == "Test App"


@pytest.mark.asyncio
async def test_toggle_workflow_status_doc_not_found(mock_manager):
    """Test toggling when document is not found."""
    mock_manager.data.get_doc_properties.side_effect = Exception("Not found")

    with pytest.raises(ValueError, match="Workflow not found: app404"):
        await mock_manager.toggle_workflow_status("app404", False)


@pytest.mark.asyncio
async def test_import_workflow_yaml_parse_error(mock_manager):
    """Test handling of invalid YAML during workflow import."""
    payload = WorkflowCreateRequest(mode="workflow", yaml_content="invalid: yaml: :")

    with pytest.raises(ScannerError):
        await mock_manager.import_workflow(payload.model_dump())


@pytest.mark.asyncio
async def test_import_workflow_with_required_variables(mock_manager):
    """Test workflow import with required variables sets active=False."""
    yaml_content = """
    app:
        name: "Test App"
    workflow:
      nodes:
        - data:
            variables:
              - name: test_var
                required: true
    """
    payload = WorkflowCreateRequest(mode="workflow", yaml_content=yaml_content)

    mock_manager.client.import_app.return_value = {
        "id": "import_123",
        "status": "completed",
        "app_id": "app_abc",
    }
    mock_manager.client.get_app.return_value = {"name": "Test App"}
    mock_manager.client.create_api_key.return_value = {"token": "token123"}
    mock_manager.data.create_document.return_value = {"doc_id": "doc123"}

    with (
        patch("app.managers.workflows.settings") as mock_settings,
        patch.object(
            mock_manager, "get_workflow_ids_by_name", new_callable=AsyncMock
        ) as mock_get_ids,
        patch.object(
            mock_manager, "_assign_main_tag", new_callable=AsyncMock
        ) as mock_assign_tag,
    ):
        mock_settings.AUTHORIZED_WORKFLOWS = ["Test App"]
        mock_get_ids.return_value = []
        mock_assign_tag.return_value = {"success": True}

        result = await mock_manager.import_workflow(payload.model_dump())

        assert isinstance(result, WorkflowResponse)
        assert result.active is False
        mock_assign_tag.assert_awaited_once_with("app_abc")


@pytest.mark.asyncio
async def test_import_workflow_without_required_variables(mock_manager):
    """Test workflow import without required vars sets active=True if authorized."""
    yaml_content = """
    app:
        name: "Test App"
    workflow:
      nodes:
        - data:
            variables:
              - name: test_var
                required: false
    """
    payload = WorkflowCreateRequest(mode="workflow", yaml_content=yaml_content)

    mock_manager.client.import_app.return_value = {
        "id": "import_123",
        "status": "completed",
        "app_id": "app_abc",
    }
    mock_manager.client.get_app.return_value = {"name": "Test App"}
    mock_manager.client.create_api_key.return_value = {"token": "token123"}
    mock_manager.data.create_document.return_value = {"doc_id": "doc123"}

    with (
        patch("app.managers.workflows.settings") as mock_settings,
        patch.object(
            mock_manager, "get_workflow_ids_by_name", new_callable=AsyncMock
        ) as mock_get_ids,
        patch.object(
            mock_manager, "_assign_main_tag", new_callable=AsyncMock
        ) as mock_assign_tag,
    ):
        mock_settings.AUTHORIZED_WORKFLOWS = ["Test App"]
        mock_get_ids.return_value = []
        mock_assign_tag.return_value = {"success": True}

        result = await mock_manager.import_workflow(payload.model_dump())

        assert isinstance(result, WorkflowResponse)
        assert result.active is True
        mock_assign_tag.assert_awaited_once_with("app_abc")


@pytest.mark.asyncio
async def test_import_workflow_yaml_not_dict(mock_manager):
    """Test handling when parsed YAML is not a dictionary."""
    payload = WorkflowCreateRequest(
        mode="workflow",
        yaml_content='"just a string"',  # This is valid YAML, but not a dict
    )

    with pytest.raises(ValueError, match="Parsed YAML is not a dictionary"):
        await mock_manager.import_workflow(payload.model_dump())


@pytest.mark.asyncio
async def test_import_workflow_with_api_key_replacement(mock_manager):
    """Test workflow import with API key placeholder replacement."""
    yaml_content = """
    app:
        name: "Test App"
    workflow:
      nodes:
        - data:
            headers: "Authorization: Bearer {PLACEHOLDER_ACCESS_KEY}"
            desc: "Test Description"
    """
    payload = WorkflowCreateRequest(
        mode="workflow", yaml_content=yaml_content, interval="1h", max_retries=3
    )

    mock_manager.client.get_apps.return_value = {
        "data": [{"id": "app1", "description": "Test Description"}]
    }
    mock_manager.client.get_api_keys.return_value = {
        "data": [{"token": "existing_key"}]
    }
    mock_manager.client.import_app.return_value = {
        "id": "import_123",
        "status": "completed",
        "app_id": "app_abc",
    }
    mock_manager.client.get_app.return_value = {"name": "Test App"}
    mock_manager.client.create_api_key.return_value = {"token": "token123"}
    mock_manager.data.create_document.return_value = {"doc_id": "doc123"}

    with (
        patch.object(
            mock_manager, "get_workflow_ids_by_name", new_callable=AsyncMock
        ) as mock_get_ids,
        patch.object(
            mock_manager, "_assign_main_tag", new_callable=AsyncMock
        ) as mock_assign_tag,
        patch("app.managers.workflows.settings") as mock_settings,
    ):
        mock_get_ids.return_value = []
        mock_assign_tag.return_value = {"success": True}
        mock_settings.AUTHORIZED_WORKFLOWS = ["Test App"]

        result = await mock_manager.import_workflow(payload.model_dump())

        assert isinstance(result, WorkflowResponse)
        assert result.app_id == "app_abc"
        mock_manager.client.get_apps.assert_called_once()
        mock_manager.client.get_api_keys.assert_called_once_with("app1")
        mock_assign_tag.assert_awaited_once_with("app_abc")


@pytest.mark.asyncio
async def test_get_api_key_from_description(mock_manager):
    """Test getting API key from app description."""
    mock_manager.client.get_apps.return_value = {
        "data": [
            {"id": "app1", "description": "Test Description"},
            {"id": "app2", "description": "Other Description"},
        ]
    }
    mock_manager.client.get_api_keys.return_value = {"data": []}
    mock_manager.client.create_api_key.return_value = {"token": "new_key"}

    result = await mock_manager._get_api_key_from_description("Test Description")

    assert result == "new_key"
    mock_manager.client.get_apps.assert_called_once()
    mock_manager.client.create_api_key.assert_called_once_with("app1")


@pytest.mark.asyncio
async def test_get_api_key_from_description_not_found(mock_manager):
    """Test error when app with description not found."""
    mock_manager.client.get_apps.return_value = {
        "data": [{"id": "app1", "description": "Wrong Description"}]
    }

    with pytest.raises(
        ValueError,
        match="Could not extract API key from description: Missing Description",
    ):
        await mock_manager._get_api_key_from_description("Missing Description")


@pytest.mark.asyncio
async def test_import_workflow_invalid_yaml_structure(mock_manager):
    """Test handling of valid YAML but invalid workflow structure."""
    yaml_content = """
    invalid_root:
      not_workflow: true
    """
    payload = WorkflowCreateRequest(
        mode="workflow", yaml_content=yaml_content, interval="1h", max_retries=3
    )

    # Set up mock responses with string values
    mock_manager.client.import_app.return_value = {
        "id": "mock_id",
        "status": "completed",
        "app_id": "mock_app_id",
    }
    mock_manager.client.get_app.return_value = {"name": "Mock App"}
    mock_manager.client.create_api_key.return_value = {"token": "mock_token"}
    mock_manager.data.create_document.return_value = {"doc_id": "mock_doc_id"}

    with pytest.raises(ValueError, match="YAML must contain a 'workflow' root key"):
        await mock_manager.import_workflow(payload.model_dump())


@pytest.mark.asyncio
async def test_get_workflow_ids_by_name_found(mock_manager):
    """Should return a list of app_ids for matching workflow name."""
    mock_manager.data.search_docs.return_value = {
        "hits": {
            "total": {"value": 2, "relation": "eq"},
            "max_score": 1.0,
            "hits": [
                {
                    "_id": "doc001",
                    "_source": {
                        "app_id": "app001",
                        "app_name": "My Workflow",
                    },
                },
                {
                    "_id": "doc002",
                    "_source": {
                        "app_id": "app002",
                        "app_name": "My Workflow",
                    },
                },
            ],
        }
    }

    result = await mock_manager.get_workflow_ids_by_name("My Workflow")
    assert result == ["app001", "app002"]


@pytest.mark.asyncio
async def test_get_workflow_ids_by_name_not_found(mock_manager):
    """Returns empty list when there are no matches."""
    mock_manager.data.search_docs.return_value = {
        "hits": {"total": {"value": 0, "relation": "eq"}, "max_score": None, "hits": []}
    }

    result = await mock_manager.get_workflow_ids_by_name("Nonexistent")
    assert result == []


@pytest.mark.asyncio
async def test_import_workflow_unauthorized_no_required_variables(mock_manager):
    """Unauthorized workflow with no required vars sets active=False."""
    yaml_content = """
    app:
        name: "Unauthorized App"
    workflow:
      nodes:
        - data:
            variables:
              - name: test_var
                required: false
    """
    payload = WorkflowCreateRequest(mode="workflow", yaml_content=yaml_content)

    mock_manager.client.import_app.return_value = {
        "id": "import_123",
        "status": "completed",
        "app_id": "app_abc",
    }
    mock_manager.client.get_app.return_value = {"name": "Unauthorized App"}
    mock_manager.client.create_api_key.return_value = {"token": "token123"}
    mock_manager.data.create_document.return_value = {"doc_id": "doc123"}

    with (
        patch.object(
            mock_manager, "get_workflow_ids_by_name", new_callable=AsyncMock
        ) as mock_get_ids,
        patch.object(
            mock_manager, "_assign_main_tag", new_callable=AsyncMock
        ) as mock_assign_tag,
        patch("app.managers.workflows.settings") as mock_settings,
    ):
        mock_get_ids.return_value = []
        mock_assign_tag.return_value = {"success": True}
        mock_settings.AUTHORIZED_WORKFLOWS = ["Other App"]

        result = await mock_manager.import_workflow(payload.model_dump())

        assert isinstance(result, WorkflowResponse)
        assert result.active is False
        mock_assign_tag.assert_awaited_once_with("app_abc")


@pytest.mark.asyncio
async def test_import_workflow_authorized_with_required_variables(mock_manager):
    """Authorized workflow with required vars sets active=False."""
    yaml_content = """
    app:
        name: "Authorized App"
    workflow:
      nodes:
        - data:
            variables:
              - name: test_var
                required: true
    """
    payload = WorkflowCreateRequest(mode="workflow", yaml_content=yaml_content)

    mock_manager.client.import_app.return_value = {
        "id": "import_123",
        "status": "completed",
        "app_id": "app_abc",
    }
    mock_manager.client.get_app.return_value = {"name": "Authorized App"}
    mock_manager.client.create_api_key.return_value = {"token": "token123"}
    mock_manager.data.create_document.return_value = {"doc_id": "doc123"}

    with (
        patch.object(
            mock_manager, "get_workflow_ids_by_name", new_callable=AsyncMock
        ) as mock_get_ids,
        patch.object(
            mock_manager, "_assign_main_tag", new_callable=AsyncMock
        ) as mock_assign_tag,
        patch("app.managers.workflows.settings") as mock_settings,
    ):
        mock_get_ids.return_value = []
        mock_assign_tag.return_value = {"success": True}
        mock_settings.AUTHORIZED_WORKFLOWS = ["Authorized App"]

        result = await mock_manager.import_workflow(payload.model_dump())

        assert isinstance(result, WorkflowResponse)
        assert result.active is False
        mock_assign_tag.assert_awaited_once_with("app_abc")


@pytest.mark.asyncio
async def test_import_workflow_unauthorized_with_required_variables(mock_manager):
    """Unauthorized workflow with required vars sets active=False."""
    yaml_content = """
    app:
        name: "Unauthorized App"
    workflow:
      nodes:
        - data:
            variables:
              - name: test_var
                required: true
    """
    payload = WorkflowCreateRequest(mode="workflow", yaml_content=yaml_content)

    mock_manager.client.import_app.return_value = {
        "id": "import_123",
        "status": "completed",
        "app_id": "app_abc",
    }
    mock_manager.client.get_app.return_value = {"name": "Unauthorized App"}
    mock_manager.client.create_api_key.return_value = {"token": "token123"}
    mock_manager.data.create_document.return_value = {"doc_id": "doc123"}

    with (
        patch.object(
            mock_manager, "get_workflow_ids_by_name", new_callable=AsyncMock
        ) as mock_get_ids,
        patch.object(
            mock_manager, "_assign_main_tag", new_callable=AsyncMock
        ) as mock_assign_tag,
        patch("app.managers.workflows.settings") as mock_settings,
    ):
        mock_get_ids.return_value = []
        mock_assign_tag.return_value = {"success": True}
        mock_settings.AUTHORIZED_WORKFLOWS = ["Other App"]

        result = await mock_manager.import_workflow(payload.model_dump())

        assert isinstance(result, WorkflowResponse)
        assert result.active is False
        mock_assign_tag.assert_awaited_once_with("app_abc")


@pytest.mark.asyncio
async def test_import_workflow_empty_authorized_workflows(mock_manager):
    """Empty AUTHORIZED_WORKFLOWS list results in inactive workflow."""
    yaml_content = """
    app:
        name: "Test App"
    workflow:
      nodes:
        - data:
            variables:
              - name: test_var
                required: false
    """
    payload = WorkflowCreateRequest(mode="workflow", yaml_content=yaml_content)

    mock_manager.client.import_app.return_value = {
        "id": "import_123",
        "status": "completed",
        "app_id": "app_abc",
    }
    mock_manager.client.get_app.return_value = {"name": "Test App"}
    mock_manager.client.create_api_key.return_value = {"token": "token123"}
    mock_manager.data.create_document.return_value = {"doc_id": "doc123"}

    with (
        patch.object(
            mock_manager, "get_workflow_ids_by_name", new_callable=AsyncMock
        ) as mock_get_ids,
        patch.object(
            mock_manager, "_assign_main_tag", new_callable=AsyncMock
        ) as mock_assign_tag,
        patch("app.managers.workflows.settings") as mock_settings,
    ):
        mock_get_ids.return_value = []
        mock_assign_tag.return_value = {"success": True}
        mock_settings.AUTHORIZED_WORKFLOWS = []

        result = await mock_manager.import_workflow(payload.model_dump())

        assert isinstance(result, WorkflowResponse)
        assert result.active is False
        mock_assign_tag.assert_awaited_once_with("app_abc")


@pytest.mark.asyncio
async def test_assign_main_tag_existing_tag(mock_manager):
    """Test _assign_main_tag when 'main' tag already exists."""
    app_id = "app_123"

    # Mock get_tags response with existing 'main' tag
    mock_manager.client.get_tags.return_value = [
        {"id": "tag_main_456", "name": "main"},
        {"id": "tag_other_789", "name": "other"},
    ]

    # Mock add_tag_to_app response
    mock_manager.client.add_tag_to_app.return_value = {"success": True}

    result = await mock_manager._assign_main_tag(app_id)

    # Verify that get_tags was called
    mock_manager.client.get_tags.assert_awaited_once()

    # Verify that create_tag was NOT called (tag already exists)
    mock_manager.client.create_tag.assert_not_awaited()

    # Verify that add_tag_to_app was called with correct parameters
    mock_manager.client.add_tag_to_app.assert_awaited_once_with(app_id, "tag_main_456")

    assert result == {"success": True}


@pytest.mark.asyncio
async def test_assign_main_tag_create_new_tag(mock_manager):
    """Test _assign_main_tag when 'main' tag doesn't exist and needs to be created."""
    app_id = "app_123"

    # Mock get_tags response without 'main' tag
    mock_manager.client.get_tags.return_value = [
        {"id": "tag_other_789", "name": "other"},
        {"id": "tag_test_101", "name": "test"},
    ]

    # Mock create_tag response
    mock_manager.client.create_tag.return_value = {"id": "tag_main_new_456"}

    # Mock add_tag_to_app response
    mock_manager.client.add_tag_to_app.return_value = {"success": True}

    result = await mock_manager._assign_main_tag(app_id)

    # Verify that get_tags was called
    mock_manager.client.get_tags.assert_awaited_once()

    # Verify that create_tag was called with "main"
    mock_manager.client.create_tag.assert_awaited_once_with("main")

    # Verify that add_tag_to_app was called with the new tag ID
    mock_manager.client.add_tag_to_app.assert_awaited_once_with(
        app_id, "tag_main_new_456"
    )

    assert result == {"success": True}


@pytest.mark.asyncio
async def test_assign_main_tag_create_tag_failure(mock_manager):
    """Test _assign_main_tag when creating the 'main' tag fails."""
    app_id = "app_123"

    # Mock get_tags response without 'main' tag
    mock_manager.client.get_tags.return_value = []

    # Mock create_tag response without ID (failure case)
    mock_manager.client.create_tag.return_value = {"success": False}

    with pytest.raises(ValueError, match="Failed to create 'main' tag - no ID"):
        await mock_manager._assign_main_tag(app_id)

    # Verify that get_tags was called
    mock_manager.client.get_tags.assert_awaited_once()

    # Verify that create_tag was called
    mock_manager.client.create_tag.assert_awaited_once_with("main")

    # Verify that add_tag_to_app was NOT called
    mock_manager.client.add_tag_to_app.assert_not_awaited()


@pytest.mark.asyncio
async def test_assign_main_tag_no_tag_id(mock_manager):
    """Test _assign_main_tag when existing 'main' tag has no ID."""
    app_id = "app_123"

    # Mock get_tags response with 'main' tag but no ID
    mock_manager.client.get_tags.return_value = [{"name": "main"}]

    with pytest.raises(ValueError, match="Found 'main' tag but it has no ID"):
        await mock_manager._assign_main_tag(app_id)

    # Verify that get_tags was called
    mock_manager.client.get_tags.assert_awaited_once()

    # Verify that create_tag and add_tag_to_app were NOT called
    mock_manager.client.create_tag.assert_not_awaited()
    mock_manager.client.add_tag_to_app.assert_not_awaited()


@pytest.mark.asyncio
async def test_delete_workflow_by_app_name_success(mock_manager):
    """Delete-by-query deletes matching workflow(s) and returns True."""
    app_name = "app_123"

    summary = {
        "success": True,
        "deleted": 1,
        "total": 1,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
    }
    mock_manager.data.delete_by_query.return_value = summary

    result = await mock_manager.delete_workflow_by_app_name(app_name)

    assert result is True
    expected_query = {"query": {"term": {"app_name.keyword": {"value": app_name}}}}
    mock_manager.data.delete_by_query.assert_awaited_once_with(
        "workflows", expected_query, refresh=True
    )


@pytest.mark.asyncio
async def test_delete_workflow_by_app_name_not_found(mock_manager):
    """Delete-by-query finds no matches and returns False."""
    app_name = "nonexistent_app"
    summary = {
        "success": True,
        "deleted": 0,
        "total": 0,
        "batches": 0,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
    }
    mock_manager.data.delete_by_query.return_value = summary

    result = await mock_manager.delete_workflow_by_app_name(app_name)

    assert result is False
    expected_query = {"query": {"term": {"app_name.keyword": {"value": app_name}}}}
    mock_manager.data.delete_by_query.assert_awaited_once_with(
        "workflows", expected_query, refresh=True
    )


@pytest.mark.asyncio
async def test_delete_workflow_by_app_name_multiple_deleted(mock_manager):
    """Delete-by-query deletes multiple matched docs and returns True."""
    app_name = "app_123"
    summary = {
        "success": True,
        "deleted": 2,
        "total": 2,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
    }
    mock_manager.data.delete_by_query.return_value = summary

    result = await mock_manager.delete_workflow_by_app_name(app_name)

    assert result is True
    expected_query = {"query": {"term": {"app_name.keyword": {"value": app_name}}}}
    mock_manager.data.delete_by_query.assert_awaited_once_with(
        "workflows", expected_query, refresh=True
    )


@pytest.mark.asyncio
async def test_delete_workflow_by_app_name_error_propagates(mock_manager):
    """Exceptions from data client are propagated."""
    app_name = "app_123"
    mock_manager.data.delete_by_query.side_effect = Exception("Delete-by-query failed")

    with pytest.raises(Exception, match="Delete-by-query failed"):
        await mock_manager.delete_workflow_by_app_name(app_name)


@pytest.mark.asyncio
async def test_delete_workflow_by_app_name_partial_failure_but_deleted(mock_manager):
    """If ES reports failures but some docs are deleted, return True and dont raise."""
    app_name = "app_123"
    summary = {
        "success": False,
        "deleted": 1,
        "total": 2,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 1,
        "timed_out": True,
        "failures": [
            {
                "index": "workflows",
                "shard": 0,
                "status": 409,
                "type": "version_conflict_engine_exception",
                "reason": "conflict",
            }
        ],
    }
    mock_manager.data.delete_by_query.return_value = summary

    result = await mock_manager.delete_workflow_by_app_name(app_name)

    assert result is True
    expected_query = {"query": {"term": {"app_name.keyword": {"value": app_name}}}}
    mock_manager.data.delete_by_query.assert_awaited_once_with(
        "workflows", expected_query, refresh=True
    )


@pytest.mark.asyncio
async def test_delete_all_apps_by_tag_id_happy_path_paginates(mock_manager):
    """Test pagination for deleting all apps by tag ID."""
    tag_id = "tag-123"
    # Two pages: first has 2 apps, second has 1 app
    mock_manager.client.get_apps.side_effect = [
        {"data": [{"id": "a1"}, {"id": "a2"}], "has_more": True},
        {"data": [{"id": "a3"}], "has_more": False},
    ]
    mock_manager.client.delete_app.return_value = None

    result = await mock_manager._delete_all_apps_by_tag_id(tag_id)

    # called for page 1 & 2 with the tag filter
    mock_manager.client.get_apps.assert_has_awaits(
        [
            call(page=1, limit=100, tag_ids=[tag_id]),
            call(page=2, limit=100, tag_ids=[tag_id]),
        ]
    )
    # all three apps attempted
    assert result["deleted_app_ids"] == ["a1", "a2", "a3"]
    assert result["deleted_count"] == 3
    assert result["not_found_app_ids"] == []
    assert result["errors"] == []


@pytest.mark.asyncio
async def test_delete_all_apps_by_tag_id_handles_404(mock_manager):
    """Test handling of 404 errors when deleting apps by tag ID."""
    tag_id = "tag-404"
    mock_manager.client.get_apps.return_value = {
        "data": [{"id": "a1"}, {"id": "a2"}],
        "has_more": False,
    }

    # a1: success, a2: 404
    resp404 = AsyncMock()
    resp404.status_code = 404
    err404 = HTTPError("Not Found")
    err404.response = resp404
    mock_manager.client.delete_app.side_effect = [None, err404]

    result = await mock_manager._delete_all_apps_by_tag_id(tag_id)

    assert result["deleted_app_ids"] == ["a1", "a2"]  # still counted
    assert result["deleted_count"] == 2
    assert result["not_found_app_ids"] == ["a2"]
    assert result["errors"] == []


@pytest.mark.asyncio
async def test_delete_all_apps_by_tag_id_handles_server_error(mock_manager):
    """Test handling of 500 errors when deleting apps by tag ID."""
    tag_id = "tag-500"
    mock_manager.client.get_apps.return_value = {
        "data": [{"id": "a1"}],
        "has_more": False,
    }

    resp500 = AsyncMock()
    resp500.status_code = 500
    err500 = HTTPError("Internal Server Error")
    err500.response = resp500
    mock_manager.client.delete_app.side_effect = err500

    result = await mock_manager._delete_all_apps_by_tag_id(tag_id)

    # Even on error, id is appended to deleted_app_ids per implementation
    assert result["deleted_app_ids"] == ["a1"]
    assert result["deleted_count"] == 1
    assert result["not_found_app_ids"] == []
    assert len(result["errors"]) == 1 and result["errors"][0]["app_id"] == "a1"


@pytest.mark.asyncio
async def test_delete_all_apps_by_tag_name_delegates_to_id(mock_manager):
    """Test delegation of delete_all_apps_by_tag_name to _delete_all_apps_by_tag_id."""
    tag = {"id": "t-1", "name": "main"}
    mock_manager.client.get_tag_by_name.return_value = tag
    expected_summary = {
        "tag_id": "t-1",
        "deleted_count": 0,
        "deleted_app_ids": [],
        "not_found_app_ids": [],
        "errors": [],
    }
    with patch.object(
        mock_manager, "_delete_all_apps_by_tag_id", new_callable=AsyncMock
    ) as mock_delete_by_id:
        mock_delete_by_id.return_value = expected_summary

        result = await mock_manager.delete_all_apps_by_tag_name("main")

        mock_manager.client.get_tag_by_name.assert_awaited_once_with("main")
        mock_delete_by_id.assert_awaited_once_with("t-1")
        assert result == expected_summary


@pytest.mark.asyncio
async def test_delete_all_apps_by_tag_name_not_found(mock_manager):
    """Test handling of not found errors when deleting apps by tag name."""
    mock_manager.client.get_tag_by_name.return_value = None
    with pytest.raises(ValueError, match="Tag not found: missing"):
        await mock_manager.delete_all_apps_by_tag_name("missing")


@pytest.mark.asyncio
async def test_import_workflow_replaces_placeholder_in_dict_headers(mock_manager):
    """Placeholders in dict-style headers are replaced using the node's API key."""
    yaml_content = """
    app:
      name: "Test App"
    workflow:
      nodes:
        - data:
            headers:
              Authorization: "Bearer {PLACEHOLDER_ACCESS_KEY}"
            desc: "Desc A"
    """
    payload = WorkflowCreateRequest(
        mode="workflow", yaml_content=yaml_content, interval="1h", max_retries=3
    )

    # Dify/Data mocks
    mock_manager.client.import_app.return_value = {
        "id": "imp1",
        "status": "completed",
        "app_id": "app_A",
    }
    mock_manager.client.publish_workflow.return_value = {}
    mock_manager.client.get_app.return_value = {"name": "Test App"}
    mock_manager.client.create_api_key.return_value = {"token": "tokA"}
    mock_manager.data.create_document.return_value = {"doc_id": "docA"}

    with (
        patch.object(
            mock_manager, "_get_api_key_from_description", new_callable=AsyncMock
        ) as mock_get_key,
        patch.object(
            mock_manager, "get_workflow_ids_by_name", new_callable=AsyncMock
        ) as mock_get_ids,
        patch.object(
            mock_manager, "_assign_main_tag", new_callable=AsyncMock
        ) as mock_assign_tag,
        patch("app.managers.workflows.settings") as mock_settings,
    ):
        mock_get_key.return_value = "NODE_TOKEN_A"
        mock_get_ids.return_value = []
        mock_assign_tag.return_value = {"success": True}
        mock_settings.AUTHORIZED_WORKFLOWS = ["Test App"]

        result = await mock_manager.import_workflow(payload.model_dump())

        # Validate YAML sent to import_app has replacement in dict header
        dify_payload = mock_manager.client.import_app.call_args.args[0]
        dumped_yaml = dify_payload["yaml_content"]
        parsed = yaml.safe_load(dumped_yaml)
        headers = parsed["workflow"]["nodes"][0]["data"]["headers"]
        assert headers["Authorization"] == "Bearer NODE_TOKEN_A"

        mock_get_key.assert_awaited_once_with("Desc A")
        assert isinstance(result, WorkflowResponse)
        assert result.app_id == "app_A"
        mock_assign_tag.assert_awaited_once_with("app_A")


@pytest.mark.asyncio
async def test_import_workflow_replaces_placeholders_in_multiple_nodes(mock_manager):
    """Multiple nodes each get their own token via per-node replacement."""
    yaml_content = """
    app:
      name: "Test App"
    workflow:
      nodes:
        - data:
            headers: "Authorization: Bearer {PLACEHOLDER_ACCESS_KEY}"
            desc: "Desc 1"
        - data:
            headers: "Authorization: Bearer {PLACEHOLDER_ACCESS_KEY}"
            desc: "Desc 2"
    """
    payload = WorkflowCreateRequest(
        mode="workflow", yaml_content=yaml_content, interval="1h", max_retries=3
    )

    mock_manager.client.import_app.return_value = {
        "id": "imp2",
        "status": "completed",
        "app_id": "app_B",
    }
    mock_manager.client.publish_workflow.return_value = {}
    mock_manager.client.get_app.return_value = {"name": "Test App"}
    mock_manager.client.create_api_key.return_value = {"token": "tokB"}
    mock_manager.data.create_document.return_value = {"doc_id": "docB"}

    with (
        patch.object(
            mock_manager, "_get_api_key_from_description", new_callable=AsyncMock
        ) as mock_get_key,
        patch.object(
            mock_manager, "get_workflow_ids_by_name", new_callable=AsyncMock
        ) as mock_get_ids,
        patch.object(
            mock_manager, "_assign_main_tag", new_callable=AsyncMock
        ) as mock_assign_tag,
        patch("app.managers.workflows.settings") as mock_settings,
    ):
        mock_get_key.side_effect = ["TOKEN_1", "TOKEN_2"]
        mock_get_ids.return_value = []
        mock_assign_tag.return_value = {"success": True}
        mock_settings.AUTHORIZED_WORKFLOWS = ["Test App"]

        result = await mock_manager.import_workflow(payload.model_dump())

        dify_payload = mock_manager.client.import_app.call_args.args[0]
        dumped_yaml = dify_payload["yaml_content"]
        parsed = yaml.safe_load(dumped_yaml)
        headers0 = parsed["workflow"]["nodes"][0]["data"]["headers"]
        headers1 = parsed["workflow"]["nodes"][1]["data"]["headers"]
        assert "Bearer TOKEN_1" in headers0
        assert "Bearer TOKEN_2" in headers1

        # Ensure we called for each node, in order
        assert mock_get_key.await_args_list == [call("Desc 1"), call("Desc 2")]

        assert isinstance(result, WorkflowResponse)
        assert result.app_id == "app_B"
        mock_assign_tag.assert_awaited_once_with("app_B")


@pytest.mark.asyncio
async def test_import_workflow_handles_graph_nodes_structure(mock_manager):
    """Replacements work when nodes are under workflow.graph.nodes."""
    yaml_content = """
    app:
      name: "Test App"
    workflow:
      graph:
        nodes:
          - data:
              headers: "Authorization: Bearer {PLACEHOLDER_ACCESS_KEY}"
              desc: "Graph Desc"
    """
    payload = WorkflowCreateRequest(
        mode="workflow", yaml_content=yaml_content, interval="1h", max_retries=3
    )

    mock_manager.client.import_app.return_value = {
        "id": "imp3",
        "status": "completed",
        "app_id": "app_C",
    }
    mock_manager.client.publish_workflow.return_value = {}
    mock_manager.client.get_app.return_value = {"name": "Test App"}
    mock_manager.client.create_api_key.return_value = {"token": "tokC"}
    mock_manager.data.create_document.return_value = {"doc_id": "docC"}

    with (
        patch.object(
            mock_manager, "_get_api_key_from_description", new_callable=AsyncMock
        ) as mock_get_key,
        patch.object(
            mock_manager, "get_workflow_ids_by_name", new_callable=AsyncMock
        ) as mock_get_ids,
        patch.object(
            mock_manager, "_assign_main_tag", new_callable=AsyncMock
        ) as mock_assign_tag,
        patch("app.managers.workflows.settings") as mock_settings,
    ):
        mock_get_key.return_value = "GRAPH_TOKEN"
        mock_get_ids.return_value = []
        mock_assign_tag.return_value = {"success": True}
        mock_settings.AUTHORIZED_WORKFLOWS = ["Test App"]

        await mock_manager.import_workflow(payload.model_dump())

        dify_payload = mock_manager.client.import_app.call_args.args[0]
        dumped_yaml = dify_payload["yaml_content"]
        parsed = yaml.safe_load(dumped_yaml)
        headers = parsed["workflow"]["graph"]["nodes"][0]["data"]["headers"]
        assert "Bearer GRAPH_TOKEN" in headers
        mock_get_key.assert_awaited_once_with("Graph Desc")
        mock_assign_tag.assert_awaited_once_with("app_C")


@pytest.mark.asyncio
async def test_import_workflow_placeholder_retrieval_failure_skips_node(mock_manager):
    """If API key retrieval fails for a node, skip that node and continue."""
    yaml_content = """
    app:
      name: "Test App"
    workflow:
      nodes:
        - data:
            headers: "Authorization: Bearer {PLACEHOLDER_ACCESS_KEY}"
            desc: "Will Fail"
        - data:
            headers:
              Authorization: "Bearer {PLACEHOLDER_ACCESS_KEY}"
            desc: "Will Succeed"
    """
    payload = WorkflowCreateRequest(
        mode="workflow", yaml_content=yaml_content, interval="1h", max_retries=3
    )

    mock_manager.client.import_app.return_value = {
        "id": "imp4",
        "status": "completed",
        "app_id": "app_D",
    }
    mock_manager.client.publish_workflow.return_value = {}
    mock_manager.client.get_app.return_value = {"name": "Test App"}
    mock_manager.client.create_api_key.return_value = {"token": "tokD"}
    mock_manager.data.create_document.return_value = {"doc_id": "docD"}

    with (
        patch.object(
            mock_manager, "_get_api_key_from_description", new_callable=AsyncMock
        ) as mock_get_key,
        patch.object(
            mock_manager, "get_workflow_ids_by_name", new_callable=AsyncMock
        ) as mock_get_ids,
        patch.object(
            mock_manager, "_assign_main_tag", new_callable=AsyncMock
        ) as mock_assign_tag,
        patch("app.managers.workflows.settings") as mock_settings,
    ):
        mock_get_key.side_effect = [Exception("boom"), "GOOD_TOKEN"]
        mock_get_ids.return_value = []
        mock_assign_tag.return_value = {"success": True}
        mock_settings.AUTHORIZED_WORKFLOWS = ["Test App"]

        await mock_manager.import_workflow(payload.model_dump())

        dify_payload = mock_manager.client.import_app.call_args.args[0]
        dumped_yaml = dify_payload["yaml_content"]
        parsed = yaml.safe_load(dumped_yaml)
        node0_headers = parsed["workflow"]["nodes"][0]["data"]["headers"]
        node1_headers = parsed["workflow"]["nodes"][1]["data"]["headers"]

        # First node unchanged (still has placeholder), second node replaced
        assert "{PLACEHOLDER_ACCESS_KEY}" in node0_headers
        if isinstance(node1_headers, dict):
            assert node1_headers["Authorization"] == "Bearer GOOD_TOKEN"
        else:
            assert "Bearer GOOD_TOKEN" in node1_headers

        # Called for both nodes despite the first failing
        assert mock_get_key.await_count == 2
        mock_assign_tag.assert_awaited_once_with("app_D")


@pytest.mark.asyncio
async def test_import_workflow_no_placeholders_makes_no_api_calls(mock_manager):
    """If no placeholders exist in headers, we never try to fetch per-node tokens."""
    yaml_content = """
    app:
      name: "Test App"
    workflow:
      nodes:
        - data:
            headers: "Authorization: Bearer abc123"
            desc: "No placeholder here"
        - data:
            headers:
              Authorization: "Bearer xyz789"
            desc: "Still no placeholder"
    """
    payload = WorkflowCreateRequest(
        mode="workflow", yaml_content=yaml_content, interval="1h", max_retries=3
    )

    mock_manager.client.import_app.return_value = {
        "id": "imp5",
        "status": "completed",
        "app_id": "app_E",
    }
    mock_manager.client.publish_workflow.return_value = {}
    mock_manager.client.get_app.return_value = {"name": "Test App"}
    mock_manager.client.create_api_key.return_value = {"token": "tokE"}
    mock_manager.data.create_document.return_value = {"doc_id": "docE"}

    with (
        patch.object(
            mock_manager, "_get_api_key_from_description", new_callable=AsyncMock
        ) as mock_get_key,
        patch.object(
            mock_manager, "get_workflow_ids_by_name", new_callable=AsyncMock
        ) as mock_get_ids,
        patch.object(
            mock_manager, "_assign_main_tag", new_callable=AsyncMock
        ) as mock_assign_tag,
        patch("app.managers.workflows.settings") as mock_settings,
    ):
        mock_get_ids.return_value = []
        mock_assign_tag.return_value = {"success": True}
        mock_settings.AUTHORIZED_WORKFLOWS = ["Test App"]

        await mock_manager.import_workflow(payload.model_dump())

        # Ensure we never attempted to fetch an API key for any node
        mock_get_key.assert_not_called()

        # And ensure YAML was passed through unchanged
        dify_payload = mock_manager.client.import_app.call_args.args[0]
        dumped_yaml = dify_payload["yaml_content"]
        parsed = yaml.safe_load(dumped_yaml)
        node0_headers = parsed["workflow"]["nodes"][0]["data"]["headers"]
        node1_headers = parsed["workflow"]["nodes"][1]["data"]["headers"]
        assert "abc123" in node0_headers
        assert (
            isinstance(node1_headers, dict)
            and node1_headers["Authorization"] == "Bearer xyz789"
        )

        mock_assign_tag.assert_awaited_once_with("app_E")


@pytest.mark.asyncio
async def test_is_workflow_running_true(mock_manager):
    """Test that is_workflow_running returns True for running workflows."""
    app_id = "app-123"
    run_id = "run-abc"
    # WorkflowManager expects a dict with "status"
    mock_manager.client.get_workflow_status.return_value = {"status": "running"}

    result = await mock_manager.is_workflow_running(app_id, run_id)

    mock_manager.client.get_workflow_status.assert_awaited_once_with(app_id, run_id)
    assert result is True


@pytest.mark.asyncio
async def test_is_workflow_running_false(mock_manager):
    """Test that is_workflow_running returns False for completed workflows."""
    app_id = "app-123"
    run_id = "run-xyz"
    mock_manager.client.get_workflow_status.return_value = {"status": "completed"}

    result = await mock_manager.is_workflow_running(app_id, run_id)

    mock_manager.client.get_workflow_status.assert_awaited_once_with(app_id, run_id)
    assert result is False


@pytest.mark.asyncio
async def test_is_workflow_running_propagates_error(mock_manager):
    """Test that is_workflow_running propagates errors from the client."""
    app_id = "app-err"
    run_id = "run-err"
    mock_manager.client.get_workflow_status.side_effect = HTTPError("boom")

    with pytest.raises(HTTPError):
        await mock_manager.is_workflow_running(app_id, run_id)

    mock_manager.client.get_workflow_status.assert_awaited_once_with(app_id, run_id)


@pytest.mark.asyncio
async def test_deactivate_all_workflows_happy_path(mock_manager):
    """Deactivate all active workflows via update-by-query and return updated count."""
    # Arrange
    mock_manager.logger = AsyncMock()
    mock_manager.index_name = "workflows"
    mock_manager.data.update_by_query = AsyncMock(
        return_value={
            "success": True,
            "updated": 5,
            "total": 5,
            "batches": 1,
            "noops": 0,
            "version_conflicts": 0,
            "timed_out": False,
            "failures": [],
        }
    )

    # Act
    result = await mock_manager.deactivate_all_workflows()

    # Assert
    assert result == 5

    expected_body = {
        "query": {"term": {"active": {"value": True}}},
        "script": {"source": "ctx._source.active = false;", "lang": "painless"},
    }
    mock_manager.data.update_by_query.assert_awaited_once_with(
        "workflows", expected_body, refresh=True
    )

    # logging checks (don’t overfit exact wording)
    assert mock_manager.logger.info.call_count >= 1
    logged_infos = " ".join(
        (args[0] if args else "") for args, _ in mock_manager.logger.info.call_args_list
    )
    assert "Deactivating all active workflows" in logged_infos
    assert "Deactivated 5 workflow(s)" in logged_infos


@pytest.mark.asyncio
async def test_deactivate_all_workflows_logs_warnings_on_failures_and_timeout(
    mock_manager,
):
    """Warn when update-by-query reports failures or times out."""
    # Arrange

    mock_manager.logger = AsyncMock()
    mock_manager.index_name = "workflows"
    summary = {
        "success": True,
        "updated": 2,
        "total": 3,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": True,
        "failures": [{"index": "workflows", "status": 409, "reason": "conflict"}],
    }
    mock_manager.data.update_by_query = AsyncMock(return_value=summary)

    # Act
    result = await mock_manager.deactivate_all_workflows()

    # Assert
    assert result == 2
    # warnings emitted for failures and timeout
    assert mock_manager.logger.warning.call_count >= 2
    warning_msgs = " | ".join(
        (args[0] if args else "")
        for args, _ in mock_manager.logger.warning.call_args_list
    )
    assert "failure" in warning_msgs or "reported" in warning_msgs
    assert "timed out" in warning_msgs


@pytest.mark.asyncio
async def test_deactivate_all_workflows_logs_and_raises(mock_manager):
    """Errors from data service should be logged and re-raised."""
    # Arrange
    mock_manager.logger = AsyncMock()
    mock_manager.index_name = "workflows"
    mock_manager.data.update_by_query = AsyncMock(side_effect=Exception("boom"))

    # Act / Assert
    with pytest.raises(Exception, match="boom"):
        await mock_manager.deactivate_all_workflows()

    mock_manager.logger.error.assert_called_once()
    (msg, *_) = mock_manager.logger.error.call_args[0]
    assert "Failed to deactivate all workflows" in msg


@pytest.mark.asyncio
async def test_delete_all_workflows_happy_path(mock_manager):
    """Delete all workflows via delete-by-query and return deleted count."""
    # Arrange
    mock_manager.logger = AsyncMock()
    mock_manager.index_name = "workflows"
    mock_manager.data.delete_by_query = AsyncMock(
        return_value={
            "deleted": 7,
            "failures": [],
            "timed_out": False,
        }
    )

    # Act
    result = await mock_manager.delete_all_workflows()

    # Assert
    assert result == 7

    expected_body = {"query": {"match_all": {}}}
    mock_manager.data.delete_by_query.assert_awaited_once_with(
        "workflows", expected_body, refresh=True
    )

    # logging checks
    assert mock_manager.logger.info.call_count >= 1
    logged_infos = " ".join(
        (args[0] if args else "") for args, _ in mock_manager.logger.info.call_args_list
    )
    assert "Deleting all workflows" in logged_infos
    assert "Deleted 7 workflow(s)" in logged_infos


@pytest.mark.asyncio
async def test_delete_all_workflows_logs_warnings_on_failures_and_timeout(
    mock_manager,
):
    """Warn when delete-by-query reports failures or times out."""
    # Arrange
    mock_manager.logger = AsyncMock()
    mock_manager.index_name = "workflows"
    summary = {
        "deleted": 5,
        "timed_out": True,
        "failures": [{"index": "workflows", "status": 500, "reason": "error"}],
    }
    mock_manager.data.delete_by_query = AsyncMock(return_value=summary)

    # Act
    result = await mock_manager.delete_all_workflows()

    # Assert
    assert result == 5
    # warnings emitted for failures and timeout
    assert mock_manager.logger.warning.call_count >= 2
    warning_msgs = " | ".join(
        (args[0] if args else "")
        for args, _ in mock_manager.logger.warning.call_args_list
    )
    assert "failure" in warning_msgs or "reported" in warning_msgs
    assert "timed out" in warning_msgs


@pytest.mark.asyncio
async def test_delete_all_workflows_logs_and_raises(mock_manager):
    """Errors from data service should be logged and re-raised."""
    # Arrange
    mock_manager.logger = AsyncMock()
    mock_manager.index_name = "workflows"
    mock_manager.data.delete_by_query = AsyncMock(side_effect=Exception("boom"))

    # Act / Assert
    with pytest.raises(Exception, match="boom"):
        await mock_manager.delete_all_workflows()

    mock_manager.logger.error.assert_called_once()
    (msg, *_) = mock_manager.logger.error.call_args[0]
    assert "Failed to delete all workflows" in msg


@pytest.mark.asyncio
async def test_get_latest_claim_by_updated(mock_manager):
    """get_latest_claim default uses updated_at and returns first hit's _source."""
    mock_manager.data.search_docs.return_value = {
        "hits": {
            "hits": [
                {
                    "_id": "claim-1",
                    "_source": {
                        "id": "claim-1",
                        "updated_at": "2024-01-02T00:00:00Z",
                        "created_at": "2024-01-01T00:00:00Z",
                    },
                }
            ]
        }
    }

    result = await mock_manager.get_latest_claim()

    expected_query = {
        "size": 1,
        "sort": [{"updated_at": {"order": "desc"}}],
    }
    mock_manager.data.search_docs.assert_awaited_once_with("claims", expected_query)
    assert result == {
        "id": "claim-1",
        "updated_at": "2024-01-02T00:00:00Z",
        "created_at": "2024-01-01T00:00:00Z",
    }


@pytest.mark.asyncio
async def test_get_latest_claim_by_created(mock_manager):
    """get_latest_claim(by='created') uses created_at and returns first hits _source."""
    mock_manager.data.search_docs.return_value = {
        "hits": {
            "hits": [
                {
                    "_id": "claim-2",
                    "_source": {
                        "id": "claim-2",
                        "updated_at": "2024-01-03T00:00:00Z",
                        "created_at": "2024-01-02T00:00:00Z",
                    },
                }
            ]
        }
    }

    result = await mock_manager.get_latest_claim(by="created")

    expected_query = {
        "size": 1,
        "sort": [{"created_at": {"order": "desc"}}],
    }
    mock_manager.data.search_docs.assert_awaited_once_with("claims", expected_query)
    assert result == {
        "id": "claim-2",
        "updated_at": "2024-01-03T00:00:00Z",
        "created_at": "2024-01-02T00:00:00Z",
    }


@pytest.mark.asyncio
async def test_get_latest_claim_no_hits_returns_none_and_logs(mock_manager):
    """When no hits are returned, get_latest_claim returns None and logs info."""
    from unittest.mock import AsyncMock

    mock_manager.logger = AsyncMock()
    mock_manager.data.search_docs.return_value = {
        "hits": {
            "hits": [],
        }
    }

    result = await mock_manager.get_latest_claim(by="updated")

    expected_query = {
        "size": 1,
        "sort": [{"updated_at": {"order": "desc"}}],
    }
    mock_manager.data.search_docs.assert_awaited_once_with("claims", expected_query)
    assert result is None

    # Ensure an info log was emitted (don't overfit exact wording)
    assert mock_manager.logger.info.call_count >= 1
    logged_messages = " ".join(
        (args[0] if args else "") for args, _ in mock_manager.logger.info.call_args_list
    )
    assert "No claims found" in logged_messages
