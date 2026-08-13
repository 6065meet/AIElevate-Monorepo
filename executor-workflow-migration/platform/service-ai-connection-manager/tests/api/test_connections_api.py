"""Tests for the Connections API endpoints."""

from datetime import datetime, timezone
from unittest.mock import AsyncMock, patch

import pytest
from fastapi import status

from app.managers.connections import ConnectionManager
from app.managers.exceptions import (
    ConnectionNotFoundException,
    ConnectionTestException,
    ConnectionTimeoutException,
    ConnectionUnavailableException,
    InvalidCredentialsException,
)
from app.models.connections import (
    Connection,
    ConnectionCreateRequest,
    ConnectionListResponse,
    TestConnectionResult,
)


@pytest.fixture
def sample_sql_config_dict():
    """Fixture for a sample SQL connection config as dict."""
    return {
        "host": "localhost",
        "port": 5432,
        "user": "admin",
        "password": "secret",
        "database": "main",
    }


@pytest.fixture
def sample_connection_create(sample_sql_config_dict):
    """Fixture for a sample ConnectionCreateRequest."""
    return {
        "name": "Test SQL",
        "type": "sql",
        "frequency": "daily",
        "time": "03:00:00",
        "config": sample_sql_config_dict,
    }


@pytest.fixture
def sample_connection(sample_connection_create):
    """Fixture for a full Connection model with ID."""
    request = ConnectionCreateRequest(**sample_connection_create)
    return Connection(
        id="conn-abc",
        name=request.name,
        type=request.type,
        frequency=request.frequency,
        time=request.time,
        config=request.config,
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
    )


@pytest.fixture
def sample_connection_list(sample_connection):
    """Fixture for a ConnectionListResponse with one connection."""
    return ConnectionListResponse(connections=[sample_connection])


@patch.object(ConnectionManager, "create_connection", new_callable=AsyncMock)
def test_create_connection_success(
    mock_create_connection, test_client, sample_connection_create, sample_connection
):
    """Test successful creation of a connection."""
    mock_create_connection.return_value = sample_connection

    response = test_client.post("/api/v1/connections", json=sample_connection_create)

    assert response.status_code == status.HTTP_201_CREATED
    assert response.json()["id"] == sample_connection.id
    mock_create_connection.assert_called_once()


@patch.object(ConnectionManager, "create_connection", new_callable=AsyncMock)
def test_create_connection_failure(
    mock_create_connection, test_client, sample_connection_create
):
    """Test failure when creating a connection due to validation error."""
    mock_create_connection.side_effect = ValueError("Invalid connection config")

    response = test_client.post("/api/v1/connections", json=sample_connection_create)

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY
    assert "Invalid connection config" in response.json()["detail"]


@patch.object(ConnectionManager, "get_connection", new_callable=AsyncMock)
def test_get_connection_success(mock_get_connection, test_client, sample_connection):
    """Test successfully retrieving a connection by ID."""
    mock_get_connection.return_value = sample_connection

    response = test_client.get(f"/api/v1/connections/{sample_connection.id}")

    assert response.status_code == status.HTTP_200_OK
    assert response.json()["id"] == sample_connection.id


@patch.object(ConnectionManager, "get_connection", new_callable=AsyncMock)
def test_get_connection_failure(mock_get_connection, test_client):
    """Test failure when connection not found."""
    mock_get_connection.side_effect = ConnectionNotFoundException(
        "Connection not found"
    )

    response = test_client.get("/api/v1/connections/missing-id")

    assert response.status_code == status.HTTP_404_NOT_FOUND
    assert "Connection not found" in response.json()["detail"]


@patch.object(ConnectionManager, "get_all_connections", new_callable=AsyncMock)
def test_get_all_connections_success(
    mock_get_all_connections, test_client, sample_connection_list
):
    """Test successful listing of all connections."""
    mock_get_all_connections.return_value = sample_connection_list

    response = test_client.get("/api/v1/connections")

    assert response.status_code == status.HTTP_200_OK
    assert (
        response.json()["connections"][0]["id"]
        == sample_connection_list.connections[0].id
    )
    mock_get_all_connections.assert_called_once_with(20)


@patch.object(ConnectionManager, "get_all_connections", new_callable=AsyncMock)
def test_get_all_connections_failure(mock_get_all_connections, test_client):
    """Test failure when listing connections."""
    mock_get_all_connections.side_effect = Exception("Data fetch failed")

    response = test_client.get("/api/v1/connections")

    assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
    assert "Failed to list connections" in response.json()["detail"]


@patch.object(ConnectionManager, "update_connection", new_callable=AsyncMock)
def test_update_connection_success(
    mock_update_connection, test_client, sample_connection_create, sample_connection
):
    """Test successfully updating a connection."""
    mock_update_connection.return_value = sample_connection

    response = test_client.put(
        f"/api/v1/connections/{sample_connection.id}", json=sample_connection_create
    )

    assert response.status_code == status.HTTP_200_OK
    assert response.json()["id"] == sample_connection.id

    called_args = mock_update_connection.call_args[0]
    assert called_args[0] == sample_connection.id


@patch.object(ConnectionManager, "update_connection", new_callable=AsyncMock)
def test_update_connection_failure(
    mock_update_connection, test_client, sample_connection_create
):
    """Test failure during update connection due to invalid input."""
    mock_update_connection.side_effect = ValueError("Invalid update")

    response = test_client.put(
        "/api/v1/connections/invalid-id", json=sample_connection_create
    )

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY
    assert "Invalid update" in response.json()["detail"]


@patch.object(ConnectionManager, "delete_connection", new_callable=AsyncMock)
def test_delete_connection_success(
    mock_delete_connection, test_client, sample_connection
):
    """Test successfully deleting a connection."""
    response = test_client.delete(f"/api/v1/connections/{sample_connection.id}")

    assert response.status_code == status.HTTP_204_NO_CONTENT
    mock_delete_connection.assert_called_once_with(sample_connection.id)


@patch.object(ConnectionManager, "test_connection", new_callable=AsyncMock)
def test_test_connection_success(
    mock_test_connection, test_client, sample_connection_create
):
    """Test successfully testing a connection config."""
    mock_test_connection.return_value = TestConnectionResult(success=True, message="OK")

    response = test_client.post(
        "/api/v1/test-connection", json=sample_connection_create
    )

    assert response.status_code == status.HTTP_200_OK
    assert response.json()["success"] is True


@patch.object(ConnectionManager, "test_connection", new_callable=AsyncMock)
def test_test_connection_failure(
    mock_test_connection, test_client, sample_connection_create
):
    """Test failure in testing a connection config."""
    mock_test_connection.side_effect = Exception("Test failed")

    response = test_client.post(
        "/api/v1/test-connection", json=sample_connection_create
    )

    assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
    assert "Internal server error" in response.json()["detail"]


@patch.object(ConnectionManager, "test_connection", new_callable=AsyncMock)
def test_test_sql_connection_success(mock_test_connection, test_client):
    """Test successfully testing a SQL connection config."""
    mock_test_connection.return_value = TestConnectionResult(
        success=True, message="SQL connection successful", latency=0.25, version="15.0"
    )

    payload = {
        "name": "Test SQL",
        "type": "sql",
        "frequency": "daily",
        "time": "03:00:00",
        "config": {
            "host": "localhost",
            "port": 1433,
            "user": "sa",
            "password": "password",
            "database": "master",
        },
    }

    response = test_client.post("/api/v1/test-connection", json=payload)

    assert response.status_code == status.HTTP_200_OK
    assert response.json()["success"] is True
    assert "SQL connection successful" in response.json()["message"]
    assert response.json()["version"] == "15.0"


@patch.object(ConnectionManager, "test_connection", new_callable=AsyncMock)
def test_test_sql_connection_failure(mock_test_connection, test_client):
    """Test failure in testing a SQL connection config."""
    mock_test_connection.return_value = TestConnectionResult(
        success=False,
        message="Authentication failed. Check username and password.",
        latency=0.1,
        version=None,
    )

    payload = {
        "name": "Test SQL",
        "type": "sql",
        "frequency": "daily",
        "time": "03:00:00",
        "config": {
            "host": "localhost",
            "port": 1433,
            "user": "sa",
            "password": "wrong",
            "database": "master",
        },
    }

    response = test_client.post("/api/v1/test-connection", json=payload)

    assert response.status_code == status.HTTP_200_OK
    assert response.json()["success"] is False
    assert "Authentication failed" in response.json()["message"]


@patch.object(ConnectionManager, "get_connection_settings", new_callable=AsyncMock)
def test_get_connection_settings_success(mock_get_connection_settings, test_client):
    """Test successfully retrieving connection settings."""
    mock_data = [
        {
            "id": "conn-1",
            "name": "Database 1",
            "type": "sql",
            "config": {"host": "localhost", "port": 5432},
        },
        {
            "id": "conn-2",
            "name": "API Service",
            "type": "api",
            "config": {"url": "https://api.example.com "},
        },
    ]
    mock_get_connection_settings.return_value = mock_data

    response = test_client.get("/api/v1/connection-settings")

    assert response.status_code == status.HTTP_200_OK
    assert response.json() == mock_data


@patch.object(ConnectionManager, "get_connection_settings", new_callable=AsyncMock)
def test_get_connection_settings_failure(mock_get_connection_settings, test_client):
    """Test failure when fetching connection settings from the endpoint."""
    mock_get_connection_settings.side_effect = Exception(
        "Failed to retrieve connection settings"
    )

    response = test_client.get("/api/v1/connection-settings")

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY
    assert "Failed to retrieve connection settings" in response.json()["detail"]


@patch.object(ConnectionManager, "test_connection", new_callable=AsyncMock)
def test_test_api_connection_failure(mock_test_connection, test_client):
    """Test failure in testing an API connection config."""
    mock_test_connection.side_effect = ConnectionTestException(
        "DNS resolution failed - hostname not found"
    )

    payload = {
        "name": "Test API",
        "type": "api",
        "frequency": "hourly",
        "time": "12:00:00",
        "config": {"url": "https://invalid-api.example.com", "auth_type": "basic"},
    }

    response = test_client.post("/api/v1/test-connection", json=payload)

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "DNS resolution failed" in response.json()["detail"]


@patch.object(ConnectionManager, "test_connection_by_id", new_callable=AsyncMock)
def test_test_connection_by_id_success(
    mock_test_connection_by_id, test_client, sample_connection
):
    """Test successfully testing an existing connection by ID."""
    org_id = "org-123"
    test_result = TestConnectionResult(success=True, message="Connection successful")
    mock_test_connection_by_id.return_value = test_result

    response = test_client.get(
        f"/api/v1/test-connection/{org_id}/{sample_connection.id}"
    )

    assert response.status_code == status.HTTP_200_OK
    assert response.json() == test_result.dict()
    mock_test_connection_by_id.assert_called_once_with(org_id, sample_connection.id)


@patch.object(ConnectionManager, "test_connection_by_id", new_callable=AsyncMock)
def test_test_connection_by_id_invalid_credentials(
    mock_test_connection_by_id, test_client, sample_connection
):
    """Test invalid credentials when testing connection by ID."""
    org_id = "org-123"
    mock_test_connection_by_id.side_effect = InvalidCredentialsException(
        "Bad credentials"
    )

    response = test_client.get(
        f"/api/v1/test-connection/{org_id}/{sample_connection.id}"
    )

    assert response.status_code == status.HTTP_401_UNAUTHORIZED
    assert "Bad credentials" in response.json()["detail"]


@patch.object(ConnectionManager, "test_connection_by_id", new_callable=AsyncMock)
def test_test_connection_by_id_not_found(mock_test_connection_by_id, test_client):
    """Test connection not found when testing by ID."""
    org_id = "org-123"
    conn_id = "missing-id"
    mock_test_connection_by_id.side_effect = ConnectionNotFoundException(
        "Connection missing"
    )

    response = test_client.get(f"/api/v1/test-connection/{org_id}/{conn_id}")

    assert response.status_code == status.HTTP_404_NOT_FOUND
    assert "Connection missing" in response.json()["detail"]


@patch.object(ConnectionManager, "test_connection_by_id", new_callable=AsyncMock)
def test_test_connection_by_id_timeout(
    mock_test_connection_by_id, test_client, sample_connection
):
    """Test connection timeout when testing by ID."""
    org_id = "org-123"
    mock_test_connection_by_id.side_effect = ConnectionTimeoutException("Timed out")

    response = test_client.get(
        f"/api/v1/test-connection/{org_id}/{sample_connection.id}"
    )

    assert response.status_code == status.HTTP_408_REQUEST_TIMEOUT
    assert "Timed out" in response.json()["detail"]


@patch.object(ConnectionManager, "test_connection_by_id", new_callable=AsyncMock)
def test_test_connection_by_id_generic_error(
    mock_test_connection_by_id, test_client, sample_connection
):
    """Test unexpected error when testing connection by ID."""
    org_id = "org-123"
    mock_test_connection_by_id.side_effect = Exception("Internal failure")

    response = test_client.get(
        f"/api/v1/test-connection/{org_id}/{sample_connection.id}"
    )

    assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
    assert "Internal server error" in response.json()["detail"]


@patch.object(ConnectionManager, "test_connection", new_callable=AsyncMock)
def test_test_connection_unavailable_exception(
    mock_test_connection, test_client, sample_connection_create
):
    """Test that ConnectionUnavailableException returns 502 status code."""
    from app.managers.exceptions import ConnectionUnavailableException

    mock_test_connection.side_effect = ConnectionUnavailableException(
        "Connection unavailable - host/port may be wrong"
    )

    response = test_client.post(
        "/api/v1/test-connection", json=sample_connection_create
    )

    assert response.status_code == 502
    assert "Connection unavailable" in response.json()["detail"]
    assert "host/port may be wrong" in response.json()["detail"]


@patch.object(ConnectionManager, "test_connection_by_id", new_callable=AsyncMock)
def test_test_connection_by_id_unavailable(
    mock_test_connection_by_id, test_client, sample_connection
):
    """Test API returns 502 when ConnectionUnavailableException is raised."""
    org_id = "org-123"
    mock_test_connection_by_id.side_effect = ConnectionUnavailableException(
        "Connection unavailable"
    )

    response = test_client.get(
        f"/api/v1/test-connection/{org_id}/{sample_connection.id}"
    )

    assert response.status_code == status.HTTP_502_BAD_GATEWAY
    assert response.json() == {"detail": "Connection unavailable"}
    mock_test_connection_by_id.assert_called_once_with(org_id, sample_connection.id)
