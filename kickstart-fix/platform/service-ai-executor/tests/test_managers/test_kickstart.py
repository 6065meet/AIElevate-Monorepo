"""Tests for the kickstart manager."""

from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, patch

import pytest

from app.managers.kickstart import KickstartManager


@pytest.fixture
def mock_data_service():
    """Mock data service fixture."""
    return AsyncMock()


@pytest.fixture
def mock_connections_service():
    """Mock connections service fixture."""
    return AsyncMock()


@pytest.fixture
def mock_dify_service():
    """Mock dify service fixture."""
    return AsyncMock()


@pytest.fixture
def mock_workflow_service():
    """Mock workflow service fixture."""
    return AsyncMock()


@pytest.fixture
def kickstart_manager(
    mock_data_service, 
    mock_connections_service, 
    mock_dify_service, 
    mock_workflow_service
):
    """Kickstart manager fixture with mocked dependencies."""
    return KickstartManager(
        data_service=mock_data_service,
        connections_service=mock_connections_service,
        dify_service=mock_dify_service,
        workflow_service=mock_workflow_service
    )


@pytest.fixture
def fast_retry_patch():
    """Patch for fast retry in tests."""
    with patch("app.managers.kickstart.build_retry") as mock_retry:
        mock_retry.side_effect = lambda max_attempts: lambda func: func
        yield mock_retry


@pytest.mark.asyncio
async def test_execute_kickstart_success(kickstart_manager, fast_retry_patch):
    """Test successful kickstart execution."""
    kickstart_manager._get_main_workflow_api_key = AsyncMock(
        return_value="test-api-key"
    )
    kickstart_manager._fetch_connections = AsyncMock(return_value=[
        {
            "connection_id": "conn1", 
            "doc_id": "doc1", 
            "is_notes": "false", 
            "last_workflow_run_id": None
        },
        {
            "connection_id": "conn2", 
            "doc_id": "doc2", 
            "is_notes": "true", 
            "last_workflow_run_id": None
        }
    ])
    kickstart_manager._process_connection = AsyncMock(return_value=True)

    await kickstart_manager.execute_kickstart()

    kickstart_manager._get_main_workflow_api_key.assert_awaited_once()
    kickstart_manager._fetch_connections.assert_awaited_once()
    assert kickstart_manager._process_connection.call_count == 2


@pytest.mark.asyncio
async def test_execute_kickstart_no_connections(kickstart_manager, fast_retry_patch):
    """Test kickstart with no connections to process."""
    kickstart_manager._get_main_workflow_api_key = AsyncMock()
    kickstart_manager._fetch_connections = AsyncMock(return_value=[])

    await kickstart_manager.execute_kickstart()

    kickstart_manager._get_main_workflow_api_key.assert_awaited_once()
    kickstart_manager._fetch_connections.assert_awaited_once()


@pytest.mark.asyncio
async def test_execute_kickstart_failure(kickstart_manager, fast_retry_patch):
    """Test kickstart execution failure."""
    kickstart_manager._get_main_workflow_api_key = AsyncMock(
        side_effect=Exception("API key error")
    )

    with pytest.raises(Exception, match="API key error"):
        await kickstart_manager.execute_kickstart()


@pytest.mark.asyncio
async def test_fetch_connections_success(kickstart_manager, fast_retry_patch):
    """Test successful connection fetching."""
    mock_response = {
        "hits": {
            "hits": [
                {
                    "_id": "doc1",
                    "_source": {"connection_id": "conn1", "notes": "test notes"}
                },
                {
                    "_id": "doc2",
                    "_source": {"connection_id": "conn2", "notes": None}
                }
            ]
        }
    }
    kickstart_manager.data_service.search_docs.return_value = mock_response
    kickstart_manager._get_connection_details = AsyncMock(return_value={})

    result = await kickstart_manager._fetch_connections()

    kickstart_manager.data_service.search_docs.assert_awaited_once_with(
        "organizations",
        {
            "_source": ["connection_id", "notes"],
            "size": 50,
            "query": {"match_all": {}}
        }
    )
    assert len(result) == 2
    expected_first = {
        "doc_id": "doc1", 
        "connection_id": "conn1", 
        "is_notes": "test notes", 
        "last_workflow_run_id": None
    }
    expected_second = {
        "doc_id": "doc2", 
        "connection_id": "conn2", 
        "is_notes": None, 
        "last_workflow_run_id": None
    }
    assert result[0] == expected_first
    assert result[1] == expected_second


@pytest.mark.asyncio
async def test_fetch_connections_empty(kickstart_manager, fast_retry_patch):
    """Test connection fetching with empty results."""
    kickstart_manager.data_service.search_docs.return_value = {"hits": {"hits": []}}

    result = await kickstart_manager._fetch_connections()

    assert result == []


@pytest.mark.asyncio
async def test_process_connection_success(kickstart_manager, fast_retry_patch):
    """Test successful connection processing."""
    connection = {
        "connection_id": "conn1", 
        "doc_id": "doc1", 
        "is_notes": "false", 
        "last_workflow_run_id": None
    }
    api_key = "test-api-key"

    kickstart_manager._should_skip_connection_workflow = AsyncMock(
        return_value=False
    )
    kickstart_manager._fetch_connection_config = AsyncMock(return_value={
        "config": {
            "host": "localhost", "port": 5432, "user": "user",
            "password": "pass", "database": "db"
        },
        "frequency": "hourly",
        "last_processed_at": "2023-01-01T00:00:00Z"
    })
    kickstart_manager._should_skip_due_to_frequency = AsyncMock(return_value=False)
    kickstart_manager._test_connection = AsyncMock(return_value=True)
    kickstart_manager._update_last_processed = AsyncMock()
    kickstart_manager._get_run_by_timestamp = AsyncMock(
        return_value="2023-01-01 00:00:00.000"
    )
    kickstart_manager._trigger_main_workflow = AsyncMock(
        return_value="workflow_run_123"
    )
    kickstart_manager._update_connection_workflow_run = AsyncMock()

    semaphore = AsyncMock()
    semaphore.__aenter__ = AsyncMock()
    semaphore.__aexit__ = AsyncMock()

    result = await kickstart_manager._process_connection(connection, semaphore, api_key)

    assert result is True
    kickstart_manager._should_skip_connection_workflow.assert_awaited_once_with(
        "conn1", None
    )
    kickstart_manager._fetch_connection_config.assert_awaited_once_with("conn1")
    kickstart_manager._test_connection.assert_awaited_once_with("doc1", "conn1")
    kickstart_manager._update_last_processed.assert_awaited_once_with("conn1")
    kickstart_manager._trigger_main_workflow.assert_awaited_once()
    kickstart_manager._update_connection_workflow_run.assert_awaited_once_with(
        "conn1", "workflow_run_123"
    )


@pytest.mark.asyncio
async def test_process_connection_skip_frequency(kickstart_manager, fast_retry_patch):
    """Test connection processing skipped due to frequency."""
    connection = {
        "connection_id": "conn1", 
        "doc_id": "doc1", 
        "is_notes": "false", 
        "last_workflow_run_id": None
    }
    api_key = "test-api-key"

    kickstart_manager._should_skip_connection_workflow = AsyncMock(
        return_value=False
    )
    kickstart_manager._fetch_connection_config = AsyncMock(return_value={"config": {}})
    kickstart_manager._should_skip_due_to_frequency = AsyncMock(return_value=True)
    kickstart_manager._test_connection = AsyncMock()
    kickstart_manager._trigger_main_workflow = AsyncMock()

    semaphore = AsyncMock()
    semaphore.__aenter__ = AsyncMock()
    semaphore.__aexit__ = AsyncMock()

    result = await kickstart_manager._process_connection(connection, semaphore, api_key)

    assert result is False
    kickstart_manager._test_connection.assert_not_awaited()
    kickstart_manager._trigger_main_workflow.assert_not_awaited()


@pytest.mark.asyncio
async def test_process_connection_failed_test(kickstart_manager, fast_retry_patch):
    """Test connection processing with failed connection test."""
    connection = {
        "connection_id": "conn1", 
        "doc_id": "doc1", 
        "is_notes": "false", 
        "last_workflow_run_id": None
    }
    api_key = "test-api-key"

    kickstart_manager._should_skip_connection_workflow = AsyncMock(
        return_value=False
    )
    kickstart_manager._fetch_connection_config = AsyncMock(return_value={"config": {}})
    kickstart_manager._should_skip_due_to_frequency = AsyncMock(return_value=False)
    kickstart_manager._test_connection = AsyncMock(return_value=False)
    kickstart_manager._trigger_main_workflow = AsyncMock()

    semaphore = AsyncMock()
    semaphore.__aenter__ = AsyncMock()
    semaphore.__aexit__ = AsyncMock()

    result = await kickstart_manager._process_connection(connection, semaphore, api_key)

    assert result is False
    kickstart_manager._trigger_main_workflow.assert_not_awaited()


@pytest.mark.asyncio
async def test_process_connection_exception(kickstart_manager, fast_retry_patch):
    """Test connection processing with exception."""
    connection = {
        "connection_id": "conn1", 
        "doc_id": "doc1", 
        "is_notes": "false", 
        "last_workflow_run_id": None
    }
    api_key = "test-api-key"

    kickstart_manager._should_skip_connection_workflow = AsyncMock(
        return_value=False
    )
    kickstart_manager._fetch_connection_config = AsyncMock(
        side_effect=Exception("Config error")
    )

    semaphore = AsyncMock()
    semaphore.__aenter__ = AsyncMock()
    semaphore.__aexit__ = AsyncMock()

    result = await kickstart_manager._process_connection(connection, semaphore, api_key)

    assert result is False


@pytest.mark.asyncio
async def test_fetch_connection_config_success(kickstart_manager, fast_retry_patch):
    """Test successful connection config fetching."""
    expected_config = {"config": {"host": "localhost"}}
    kickstart_manager.connections_service.get_connection.return_value = expected_config

    result = await kickstart_manager._fetch_connection_config("conn1")

    assert result == expected_config
    kickstart_manager.connections_service.get_connection.assert_awaited_once_with(
        "conn1"
    )


def test_extract_config_details(kickstart_manager):
    """Test config details extraction."""
    connection_config = {
        "config": {
            "host": "localhost",
            "port": 5432,
            "user": "user",
            "password": "pass",
            "database": "db"
        },
        "frequency": "hourly",
        "updated_at": "2023-01-01T00:00:00Z",
        "last_processed_at": "2023-01-01T00:00:00Z"
    }

    result = kickstart_manager._extract_config_details(connection_config)

    assert result == {
        "host": "localhost",
        "port": 5432,
        "user": "user",
        "password": "pass",
        "database": "db",
        "frequency": "hourly",
        "updated_at": "2023-01-01T00:00:00Z",
        "last_processed_at": "2023-01-01T00:00:00Z"
    }


@pytest.mark.asyncio
async def test_should_skip_due_to_frequency_hourly_skip(kickstart_manager):
    """Test frequency check for hourly connection that should be skipped."""
    config_details = {
        "frequency": "hourly",
        "last_processed_at": datetime.now(timezone.utc).isoformat()
    }

    result = await kickstart_manager._should_skip_due_to_frequency(config_details)

    assert result is True


@pytest.mark.asyncio
async def test_should_skip_due_to_frequency_daily_skip(kickstart_manager):
    """Test frequency check for daily connection that should be skipped."""
    config_details = {
        "frequency": "daily",
        "last_processed_at": datetime.now(timezone.utc).isoformat()
    }

    result = await kickstart_manager._should_skip_due_to_frequency(config_details)

    assert result is True


@pytest.mark.asyncio
async def test_should_skip_due_to_frequency_no_skip(kickstart_manager):
    """Test frequency check for connection that should not be skipped."""
    config_details = {
        "frequency": "hourly",
        "last_processed_at": "2023-01-01T00:00:00Z"
    }

    result = await kickstart_manager._should_skip_due_to_frequency(config_details)

    assert result is False


@pytest.mark.asyncio
async def test_should_skip_due_to_frequency_no_last_run(kickstart_manager):
    """Test frequency check for connection with no last run."""
    config_details = {
        "frequency": "hourly",
        "last_processed_at": ""
    }

    result = await kickstart_manager._should_skip_due_to_frequency(config_details)

    assert result is False


def test_parse_datetime_iso_with_timezone(kickstart_manager):
    """Test datetime parsing with ISO format and timezone."""
    dt_str = "2023-01-01T12:00:00+00:00"

    result = kickstart_manager._parse_datetime(dt_str)

    assert result.year == 2023
    assert result.month == 1
    assert result.day == 1
    assert result.hour == 12
    assert result.tzinfo is not None


def test_parse_datetime_iso_with_z(kickstart_manager):
    """Test datetime parsing with ISO format and Z timezone."""
    dt_str = "2023-01-01T12:00:00Z"

    result = kickstart_manager._parse_datetime(dt_str)

    assert result.year == 2023
    assert result.month == 1
    assert result.day == 1
    assert result.hour == 12


def test_parse_datetime_simple_format(kickstart_manager):
    """Test datetime parsing with simple format."""
    dt_str = "2023-01-01 12:00:00"

    result = kickstart_manager._parse_datetime(dt_str)

    assert result.year == 2023
    assert result.month == 1
    assert result.day == 1
    assert result.hour == 12


def test_parse_datetime_empty(kickstart_manager):
    """Test datetime parsing with empty string."""
    result = kickstart_manager._parse_datetime("")

    assert isinstance(result, datetime)


@pytest.mark.asyncio
async def test_test_connection_success(kickstart_manager, fast_retry_patch):
    """Test successful connection test."""
    kickstart_manager.connections_service.test_connection.return_value = {
        "success": True,
        "message": "Connection successful"
    }

    result = await kickstart_manager._test_connection("org1", "conn1")

    assert result is True
    kickstart_manager.connections_service.test_connection.assert_awaited_once_with(
        "org1", "conn1"
    )


@pytest.mark.asyncio
async def test_test_connection_failure(kickstart_manager, fast_retry_patch):
    """Test failed connection test."""
    kickstart_manager.connections_service.test_connection.return_value = {
        "success": False,
        "message": "Connection failed"
    }

    result = await kickstart_manager._test_connection("org1", "conn1")

    assert result is False


@pytest.mark.asyncio
async def test_test_connection_exception(kickstart_manager, fast_retry_patch):
    """Test connection test with exception."""
    kickstart_manager.connections_service.test_connection.side_effect = Exception(
        "Test error"
    )

    result = await kickstart_manager._test_connection("org1", "conn1")

    assert result is False


@pytest.mark.asyncio
async def test_update_last_processed(kickstart_manager, fast_retry_patch):
    """Test last processed timestamp update."""
    await kickstart_manager._update_last_processed("conn1")

    kickstart_manager.data_service.update_document.assert_awaited_once()
    call_args = kickstart_manager.data_service.update_document.call_args
    assert call_args[0][0] == "connections"
    assert call_args[0][1] == "conn1"
    assert "last_processed_at" in call_args[0][2]


@pytest.mark.asyncio
async def test_get_run_by_timestamp_few_claims(kickstart_manager, fast_retry_patch):
    """Test run_by_timestamp with few claims."""
    kickstart_manager.data_service.search_docs.return_value = {
        "hits": {"total": {"value": 5}}
    }

    result = await kickstart_manager._get_run_by_timestamp({})

    assert result == "2025-06-01 00:00:00.000"


@pytest.mark.asyncio
async def test_get_run_by_timestamp_many_claims(kickstart_manager, fast_retry_patch):
    """Test run_by_timestamp with many claims and last_processed_at."""
    kickstart_manager.data_service.search_docs.return_value = {
        "hits": {"total": {"value": 15}}
    }
    config_details = {"last_processed_at": "2023-01-01T12:00:00Z"}

    result = await kickstart_manager._get_run_by_timestamp(config_details)

    assert "2023-01-01 12:00:00" in result


@pytest.mark.asyncio
async def test_get_run_by_timestamp_exception(kickstart_manager, fast_retry_patch):
    """Test run_by_timestamp with exception."""
    kickstart_manager.data_service.search_docs.side_effect = Exception("Search error")

    result = await kickstart_manager._get_run_by_timestamp({})

    assert result == "2025-06-01 00:00:00.000"


@pytest.mark.asyncio
async def test_get_main_workflow_api_key_cached(kickstart_manager):
    """Test API key retrieval with cached value."""
    kickstart_manager._main_workflow_api_key = "cached-key"

    result = await kickstart_manager._get_main_workflow_api_key()

    assert result == "cached-key"
    kickstart_manager.dify_service.get_apps.assert_not_called()


@pytest.mark.asyncio
async def test_get_main_workflow_api_key_success(kickstart_manager):
    """Test successful API key retrieval."""
    kickstart_manager.dify_service.get_apps.return_value = {
        "data": [
            {
                "id": "app1",
                "description": "main-all-claims-denial-loop",
                "name": "Main Workflow"
            }
        ]
    }
    kickstart_manager.dify_service.get_api_keys.return_value = {
        "data": [{"token": "test-token"}]
    }

    result = await kickstart_manager._get_main_workflow_api_key()

    assert result == "test-token"
    assert kickstart_manager._main_workflow_api_key == "test-token"
    assert kickstart_manager._main_workflow_app_id == "app1"
    kickstart_manager.dify_service.get_apps.assert_awaited_once()
    kickstart_manager.dify_service.get_api_keys.assert_awaited_once_with("app1")


@pytest.mark.asyncio
async def test_get_main_workflow_api_key_create_new(kickstart_manager):
    """Test API key retrieval with new key creation."""
    kickstart_manager.dify_service.get_apps.return_value = {
        "data": [
            {
                "id": "app1",
                "description": "main-all-claims-denial-loop",
                "name": "Main Workflow"
            }
        ]
    }
    kickstart_manager.dify_service.get_api_keys.return_value = {"data": []}
    kickstart_manager.dify_service.create_api_key.return_value = {"token": "new-token"}

    result = await kickstart_manager._get_main_workflow_api_key()

    assert result == "new-token"
    assert kickstart_manager._main_workflow_app_id == "app1"
    kickstart_manager.dify_service.create_api_key.assert_awaited_once_with("app1")


@pytest.mark.asyncio
async def test_get_main_workflow_api_key_no_app(kickstart_manager):
    """Test API key retrieval with no matching app."""
    kickstart_manager.dify_service.get_apps.return_value = {
        "data": [
            {
                "id": "app1",
                "description": "other-workflow",
                "name": "Other Workflow"
            }
        ]
    }

    with pytest.raises(
        ValueError,
        match="No app found with description: main-all-claims-denial-loop"
    ):
        await kickstart_manager._get_main_workflow_api_key()


@pytest.mark.asyncio
async def test_get_main_workflow_api_key_no_token(kickstart_manager):
    """Test API key retrieval with no token returned."""
    kickstart_manager.dify_service.get_apps.return_value = {
        "data": [
            {
                "id": "app1",
                "description": "main-all-claims-denial-loop",
                "name": "Main Workflow"
            }
        ]
    }
    kickstart_manager.dify_service.get_api_keys.return_value = {
        "data": [{"token": None}]
    }

    with pytest.raises(ValueError, match="Failed to get API key for app: app1"):
        await kickstart_manager._get_main_workflow_api_key()


@pytest.mark.asyncio
async def test_trigger_main_workflow_success(kickstart_manager, fast_retry_patch):
    """Test successful main workflow triggering."""
    connection_id = "conn1"
    config_details = {
        "host": "localhost",
        "port": 5432,
        "user": "user",
        "password": "pass",
        "database": "db"
    }
    org_id = "org1"
    is_notes = "false"
    run_by_timestamp = "2023-01-01 00:00:00.000"
    api_key = "test-api-key"
    
    kickstart_manager._main_workflow_app_id = "app1"
    kickstart_manager.dify_service.run_workflow_with_inputs.return_value = {
        "workflow_run_id": "run123",
        "status_code": 200
    }

    result = await kickstart_manager._trigger_main_workflow(
        connection_id=connection_id,
        config_details=config_details,
        org_id=org_id,
        is_notes=is_notes,
        run_by_timestamp=run_by_timestamp,
        main_workflow_api_key=api_key
    )

    assert result == "run123"
    expected_inputs = {
        "host": "localhost",
        "port": 5432,
        "user": "user",
        "password": "pass",
        "database": "db",
        "org_id": "org1",
        "is_notes": "false",
        "connection_id": "conn1",
        "run_by_timestamp": "2023-01-01 00:00:00.000"
    }
    
    kickstart_manager.dify_service.run_workflow_with_inputs.assert_awaited_once_with(
        api_key=api_key,
        user_id=f"kickstart-{connection_id}",
        workflow_id="app1",
        workflow_name="main-all-claims-denial-loop",
        inputs=expected_inputs
    )


@pytest.mark.asyncio
async def test_trigger_main_workflow_unexpected_response(
    kickstart_manager, 
    fast_retry_patch
):
    """Test main workflow triggering with unexpected response."""
    connection_id = "conn1"
    config_details = {
        "host": "localhost",
        "port": 5432,
        "user": "user",
        "password": "pass",
        "database": "db"
    }
    api_key = "test-api-key"
    
    kickstart_manager._main_workflow_app_id = "app1"
    kickstart_manager.dify_service.run_workflow_with_inputs.return_value = {
        "workflow_run_id": None,
        "status_code": 400
    }

    result = await kickstart_manager._trigger_main_workflow(
        connection_id=connection_id,
        config_details=config_details,
        org_id="org1",
        is_notes="false",
        run_by_timestamp="2023-01-01 00:00:00.000",
        main_workflow_api_key=api_key
    )

    assert result is None
    kickstart_manager.dify_service.run_workflow_with_inputs.assert_awaited_once()


@pytest.mark.asyncio
async def test_trigger_main_workflow_exception(kickstart_manager, fast_retry_patch):
    """Test main workflow triggering with exception."""
    connection_id = "conn1"
    config_details = {
        "host": "localhost",
        "port": 5432,
        "user": "user",
        "password": "pass",
        "database": "db"
    }
    api_key = "test-api-key"
    
    kickstart_manager._main_workflow_app_id = "app1"
    kickstart_manager.dify_service.run_workflow_with_inputs.side_effect = Exception(
        "Dify error"
    )

    with pytest.raises(Exception, match="Dify error"):
        await kickstart_manager._trigger_main_workflow(
            connection_id=connection_id,
            config_details=config_details,
            org_id="org1",
            is_notes="false",
            run_by_timestamp="2023-01-01 00:00:00.000",
            main_workflow_api_key=api_key
        )


@pytest.mark.asyncio
async def test_should_skip_connection_workflow_no_last_run(kickstart_manager):
    """Test workflow skip check with no last workflow run."""
    result = await kickstart_manager._should_skip_connection_workflow("conn1", None)
    assert result is False


@pytest.mark.asyncio
async def test_should_skip_connection_workflow_not_running(kickstart_manager):
    """Test workflow skip check when last workflow is not running."""
    kickstart_manager.workflow_service.is_workflow_running = AsyncMock(
        return_value=False
    )
    
    result = await kickstart_manager._should_skip_connection_workflow("conn1", "run123")
    assert result is False


@pytest.mark.asyncio
async def test_should_skip_connection_workflow_running_not_expired(kickstart_manager):
    """Test workflow skip check when workflow is running but not expired."""
    kickstart_manager.workflow_service.is_workflow_running = AsyncMock(
        return_value=True
    )
    kickstart_manager._get_workflow_run_details = AsyncMock(return_value={
        "created_at": datetime.now(timezone.utc).isoformat(),
        "status": "running"
    })
    
    result = await kickstart_manager._should_skip_connection_workflow("conn1", "run123")
    assert result is True


@pytest.mark.asyncio
async def test_should_skip_connection_workflow_running_expired(kickstart_manager):
    """Test workflow skip check when workflow is running but expired."""
    from datetime import timedelta
    
    kickstart_manager.workflow_service.is_workflow_running = AsyncMock(
        return_value=True
    )
    old_time = datetime.now(timezone.utc) - timedelta(hours=25)
    kickstart_manager._get_workflow_run_details = AsyncMock(return_value={
        "created_at": old_time.isoformat(),
        "status": "running"
    })
    
    result = await kickstart_manager._should_skip_connection_workflow("conn1", "run123")
    assert result is False


@pytest.mark.asyncio
async def test_get_connection_details_success(kickstart_manager):
    """Test successful connection details fetching."""
    mock_response = {
        "hits": {
            "hits": [
                {
                    "_source": {
                        "last_workflow_run_id": "run123",
                        "frequency": "hourly"
                    }
                }
            ]
        }
    }
    kickstart_manager.data_service.search_docs.return_value = mock_response
    
    result = await kickstart_manager._get_connection_details("conn1")
    
    assert result == {
        "last_workflow_run_id": "run123",
        "frequency": "hourly"
    }
    kickstart_manager.data_service.search_docs.assert_awaited_once_with(
        "connections",
        {
            "query": {
                "term": {
                    "_id": "conn1"
                }
            }
        }
    )


@pytest.mark.asyncio
async def test_get_connection_details_empty(kickstart_manager):
    """Test connection details fetching with no results."""
    kickstart_manager.data_service.search_docs.return_value = {"hits": {"hits": []}}
    
    result = await kickstart_manager._get_connection_details("conn1")
    
    assert result == {}


@pytest.mark.asyncio
async def test_update_connection_workflow_run(kickstart_manager):
    """Test updating connection workflow run ID."""
    await kickstart_manager._update_connection_workflow_run("conn1", "run123")
    
    kickstart_manager.data_service.update_document.assert_awaited_once_with(
        "connections", "conn1", {"last_workflow_run_id": "run123"}
    )


# NEW TESTS TO IMPROVE COVERAGE

@pytest.mark.asyncio
async def test_parse_interval_valid_units(kickstart_manager):
    """Test _parse_interval with valid time units."""
    assert kickstart_manager._parse_interval("30s") == timedelta(seconds=30)
    assert kickstart_manager._parse_interval("30m") == timedelta(minutes=30)
    assert kickstart_manager._parse_interval("2h") == timedelta(hours=2)
    assert kickstart_manager._parse_interval("1d") == timedelta(days=1)


def test_parse_interval_invalid_unit(kickstart_manager):
    """Test _parse_interval with invalid time unit."""
    with pytest.raises(ValueError, match="Invalid unit in terminate_after"):
        kickstart_manager._parse_interval("30x")


def test_parse_interval_empty(kickstart_manager):
    """Test _parse_interval with empty string."""
    with pytest.raises(ValueError, match="Invalid unit in terminate_after"):
        kickstart_manager._parse_interval("")


def test_parse_interval_none(kickstart_manager):
    """Test _parse_interval with None."""
    with pytest.raises(ValueError, match="Invalid unit in terminate_after"):
        kickstart_manager._parse_interval(None)


def test_has_elapsed_no_start_time(kickstart_manager):
    """Test _has_elapsed with no start time."""
    assert kickstart_manager._has_elapsed(None) is True


def test_has_elapsed_not_elapsed(kickstart_manager):
    """Test _has_elapsed when time has not elapsed."""
    start_time = datetime.now(timezone.utc) - timedelta(hours=1)
    assert kickstart_manager._has_elapsed(start_time, "24h") is False


def test_has_elapsed_elapsed(kickstart_manager):
    """Test _has_elapsed when time has elapsed."""
    start_time = datetime.now(timezone.utc) - timedelta(hours=25)
    assert kickstart_manager._has_elapsed(start_time, "24h") is True


def test_has_elapsed_negative_effective(kickstart_manager):
    """Test _has_elapsed when terminate_after produces a negative effective time."""
    start_time = datetime.now(timezone.utc) - timedelta(seconds=1)
    assert kickstart_manager._has_elapsed(start_time, "1s") is True


@pytest.mark.asyncio
async def test_get_workflow_run_details_success(kickstart_manager):
    """Test _get_workflow_run_details returns expected structure."""
    result = await kickstart_manager._get_workflow_run_details("run123")
    assert result == {"created_at": None, "status": "unknown"}


@pytest.mark.asyncio
async def test_should_skip_connection_workflow_no_created_at(kickstart_manager):
    """Test _should_skip_connection_workflow when run details have no created_at."""
    kickstart_manager.workflow_service.is_workflow_running = AsyncMock(
        return_value=True
    )
    kickstart_manager._get_workflow_run_details = AsyncMock(return_value={
        "created_at": None,
        "status": "running"
    })
    
    result = await kickstart_manager._should_skip_connection_workflow("conn1", "run123")
    assert result is True


@pytest.mark.asyncio
async def test_should_skip_connection_workflow_exception(kickstart_manager):
    """Test _should_skip_connection_workflow when workflow service raises exception."""
    kickstart_manager.workflow_service.is_workflow_running = AsyncMock(
        side_effect=Exception("Service error")
    )
    
    result = await kickstart_manager._should_skip_connection_workflow("conn1", "run123")
    assert result is False


def test_parse_datetime_with_milliseconds(kickstart_manager):
    """Test datetime parsing with milliseconds."""
    dt_str = "2023-01-01T12:00:00.123456Z"
    result = kickstart_manager._parse_datetime(dt_str)
    assert result.year == 2023
    assert result.month == 1
    assert result.day == 1
    assert result.hour == 12


def test_parse_datetime_with_short_milliseconds(kickstart_manager):
    """Test datetime parsing with short milliseconds."""
    dt_str = "2023-01-01T12:00:00.123Z"
    result = kickstart_manager._parse_datetime(dt_str)
    assert result.year == 2023
    assert result.month == 1
    assert result.day == 1
    assert result.hour == 12


@pytest.mark.asyncio
async def test_get_run_by_timestamp_many_claims_no_last_processed(kickstart_manager):
    """Test run_by_timestamp with many claims but no last_processed_at."""
    kickstart_manager.data_service.search_docs.return_value = {
        "hits": {"total": {"value": 15}}
    }
    config_details = {"last_processed_at": ""}

    result = await kickstart_manager._get_run_by_timestamp(config_details)
    assert result == "2025-06-01 00:00:00.000"


@pytest.mark.asyncio
async def test_update_connection_workflow_run_exception(kickstart_manager):
    """Test _update_connection_workflow_run with exception."""
    kickstart_manager.data_service.update_document.side_effect = Exception("DB error")
    
    await kickstart_manager._update_connection_workflow_run("conn1", "run123")
    
    kickstart_manager.data_service.update_document.assert_awaited_once()


@pytest.mark.asyncio
async def test_process_connection_workflow_skip(kickstart_manager, fast_retry_patch):
    """Test connection processing skipped due to workflow running."""
    connection = {
        "connection_id": "conn1", 
        "doc_id": "doc1", 
        "is_notes": "false", 
        "last_workflow_run_id": "run123"
    }
    api_key = "test-api-key"

    kickstart_manager._should_skip_connection_workflow = AsyncMock(return_value=True)

    semaphore = AsyncMock()
    semaphore.__aenter__ = AsyncMock()
    semaphore.__aexit__ = AsyncMock()

    result = await kickstart_manager._process_connection(connection, semaphore, api_key)

    assert result is False
    kickstart_manager._should_skip_connection_workflow.assert_awaited_once_with(
        "conn1", "run123"
    )


@pytest.mark.asyncio
async def test_process_connection_no_config(kickstart_manager, fast_retry_patch):
    """Test connection processing with no connection config."""
    connection = {
        "connection_id": "conn1", 
        "doc_id": "doc1", 
        "is_notes": "false", 
        "last_workflow_run_id": None
    }
    api_key = "test-api-key"

    kickstart_manager._should_skip_connection_workflow = AsyncMock(return_value=False)
    kickstart_manager._fetch_connection_config = AsyncMock(return_value=None)

    semaphore = AsyncMock()
    semaphore.__aenter__ = AsyncMock()
    semaphore.__aexit__ = AsyncMock()

    result = await kickstart_manager._process_connection(connection, semaphore, api_key)

    assert result is False


@pytest.mark.asyncio
async def test_should_skip_due_to_frequency_unknown_frequency(kickstart_manager):
    """Test frequency check with unknown frequency."""
    config_details = {
        "frequency": "weekly",
        "last_processed_at": "2023-01-01T00:00:00Z"
    }

    result = await kickstart_manager._should_skip_due_to_frequency(config_details)

    assert result is False


def test_parse_datetime_with_timezone_offset(kickstart_manager):
    """Test datetime parsing with timezone offset."""
    dt_str = "2023-01-01T12:00:00+05:30"
    result = kickstart_manager._parse_datetime(dt_str)
    assert result.year == 2023
    assert result.month == 1
    assert result.day == 1


@pytest.mark.asyncio
async def test_execute_kickstart_with_exceptions_in_process(kickstart_manager):
    """Test kickstart execution when some connections raise exceptions."""
    kickstart_manager._get_main_workflow_api_key = AsyncMock(
        return_value="test-api-key"
    )
    kickstart_manager._fetch_connections = AsyncMock(return_value=[
        {
            "connection_id": "conn1", 
            "doc_id": "doc1", 
            "is_notes": "false", 
            "last_workflow_run_id": None
        },
        {
            "connection_id": "conn2", 
            "doc_id": "doc2", 
            "is_notes": "true", 
            "last_workflow_run_id": None
        }
    ])
    kickstart_manager._process_connection = AsyncMock(
        side_effect=[True, Exception("Process error")]
    )

    await kickstart_manager.execute_kickstart()

    kickstart_manager._get_main_workflow_api_key.assert_awaited_once()
    kickstart_manager._fetch_connections.assert_awaited_once()
    assert kickstart_manager._process_connection.call_count == 2


@pytest.mark.asyncio
async def test_fetch_connections_with_connection_details(kickstart_manager):
    """Test connection fetching with connection details."""
    mock_response = {
        "hits": {
            "hits": [
                {
                    "_id": "doc1",
                    "_source": {"connection_id": "conn1", "notes": "test notes"}
                }
            ]
        }
    }
    kickstart_manager.data_service.search_docs.return_value = mock_response
    kickstart_manager._get_connection_details = AsyncMock(return_value={
        "last_workflow_run_id": "existing_run_123"
    })

    result = await kickstart_manager._fetch_connections()

    assert len(result) == 1
    assert result[0]["last_workflow_run_id"] == "existing_run_123"


@pytest.mark.asyncio
async def test_fetch_connections_skip_no_connection_id(kickstart_manager):
    """Test connection fetching skips entries without connection_id."""
    mock_response = {
        "hits": {
            "hits": [
                {
                    "_id": "doc1",
                    "_source": {"notes": "test notes"}  # No connection_id
                },
                {
                    "_id": "doc2", 
                    "_source": {"connection_id": "conn2", "notes": None}
                }
            ]
        }
    }
    kickstart_manager.data_service.search_docs.return_value = mock_response
    kickstart_manager._get_connection_details = AsyncMock(return_value={})

    result = await kickstart_manager._fetch_connections()

    assert len(result) == 1
    assert result[0]["connection_id"] == "conn2"