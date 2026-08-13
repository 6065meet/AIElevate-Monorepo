"""Test cases for the ConnectionManager class."""

from contextlib import suppress
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import pytest
from library_ai_data_client.data_service_client import DataServiceUnavailable
from pydantic import ValidationError

from app.managers.connections import ConnectionManager
from app.managers.exceptions import (
    ConnectionNotFoundException,
    ConnectionTestException,
    ConnectionTimeoutException,
    ConnectionUnavailableException,
    InvalidCredentialsException,
    SSRFProtectionException,
)
from app.models.connections import (
    APIConfig,
    Connection,
    ConnectionCreateRequest,
    ConnectionListResponse,
    SQLConfig,
    TestConnectionResult,
)


@pytest.fixture
def sql_connection_request_dict():
    """Fixture for a sample SQL connection request as dict."""
    return {
        "name": "Test SQL",
        "type": "sql",
        "frequency": "daily",
        "time": "03:00:00",
        "config": {
            "host": "localhost",
            "port": 5432,
            "user": "admin",
            "password": "secret",
            "database": "main",
        },
    }


@pytest.fixture
def mock_organization_and_connection(connection_manager):
    """Fixture to mock organization and connection existence checks."""
    sample_connection = Connection(
        id="conn_1",
        name="Test Connection",
        type="sql",
        frequency="daily",
        time="03:00:00",
        config=SQLConfig(
            host="localhost",
            port=5432,
            user="admin",
            password="secret",
            database="main",
        ),
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
    )
    with (
        patch.object(
            connection_manager,
            "get_organization",
            AsyncMock(return_value={"id": "any_org"}),
        ),
        patch.object(
            connection_manager,
            "get_connection",
            AsyncMock(return_value=sample_connection),
        ),
    ):
        yield


@pytest.fixture
def sql_connection_request():
    """Fixture for a sample SQL connection request."""
    return ConnectionCreateRequest(
        name="Test SQL",
        type="sql",
        frequency="daily",
        time="03:00:00",
        config={
            "host": "localhost",
            "port": 5432,
            "user": "admin",
            "password": "secret",
            "database": "main",
        },
    )


@pytest.fixture
def sample_connection(sql_connection_request_dict):
    """Fixture for a full Connection model with ID."""
    request = ConnectionCreateRequest(**sql_connection_request_dict)
    return Connection(
        id="conn123",
        name=request.name,
        type=request.type,
        frequency=request.frequency,
        time=request.time,
        config=request.config,
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
    )


@pytest.fixture
def connection_manager():
    """Fixture for creating a ConnectionManager instance with mocked dependencies."""
    manager = ConnectionManager()
    manager.data = MagicMock()
    manager.logger = MagicMock()
    return manager


@pytest.mark.asyncio
async def test_create_connection(sql_connection_request):
    """Test creating a new SQL connection returns the fetched document."""
    mock_create_response = {"doc_id": "conn_123"}

    mock_get_response = {
        "properties": {
            "name": sql_connection_request.name,
            "type": "sql",
            "frequency": sql_connection_request.frequency,
            "time": sql_connection_request.time,
            "config": {
                "host": "localhost",
                "port": 5432,
                "user": "admin",
                "password": "secret",
                "database": "main",
            },
            "created_at": "2025-01-01T00:00:00+00:00",
            "updated_at": "2025-01-01T00:00:00+00:00",
            "error": None,
        }
    }

    with (
        patch("app.managers.connections.DataServiceClient") as mock_client_class,
        patch.object(
            ConnectionManager, "_encrypt_sensitive_fields", side_effect=lambda x: x
        ),
        patch.object(
            ConnectionManager, "_decrypt_sensitive_fields", side_effect=lambda x: x
        ),
    ):
        mock_client = mock_client_class.return_value
        mock_client.create_document = AsyncMock(return_value=mock_create_response)
        mock_client.get_doc_properties = AsyncMock(return_value=mock_get_response)

        manager = ConnectionManager()
        result = await manager.create_connection(sql_connection_request)

        mock_client.create_document.assert_awaited_once()
        mock_client.get_doc_properties.assert_awaited_once_with(
            manager.index_name, "conn_123"
        )

        assert isinstance(result, Connection)
        assert result.id == "conn_123"
        assert result.name == "Test SQL"
        assert result.type == "sql"
        assert result.config.type == "sql"
        assert result.config.host == "localhost"
        assert hasattr(result, "created_at")
        assert hasattr(result, "updated_at")


@pytest.mark.asyncio
async def test_get_connection():
    """Test retrieving a connection by ID."""
    encrypted_password = "gAAAAABlZm...encrypted..."
    mock_doc = {
        "properties": {
            "name": "SQL Conn",
            "type": "sql",
            "frequency": "daily",
            "time": "03:00:00",
            "config": {
                "host": "localhost",
                "port": 5432,
                "user": "admin",
                "password": encrypted_password,
                "database": "main",
            },
            "created_at": "2024-01-01T00:00:00Z",
            "updated_at": "2024-01-01T01:00:00Z",
        }
    }

    with (
        patch("app.managers.connections.DataServiceClient") as mock_client_class,
        patch.object(
            ConnectionManager, "_decrypt_sensitive_fields", side_effect=lambda x: x
        ),
    ):
        mock_client = mock_client_class.return_value
        mock_client.get_doc_properties = AsyncMock(return_value=mock_doc)

        manager = ConnectionManager()
        result = await manager.get_connection("conn_1")

        assert isinstance(result, Connection)
        assert result.id == "conn_1"
        assert result.name == "SQL Conn"
        assert result.created_at is not None
        assert result.updated_at is not None


@pytest.mark.asyncio
async def test_get_connection_sanitizes_api_document_with_broadened_config_fields():
    """Test retrieving stored API connections strips stale flat-schema defaults."""
    mock_doc = {
        "properties": {
            "name": "Athena API Connection",
            "type": "api",
            "frequency": "daily",
            "time": "03:00:00",
            "config": {
                "url": "https://api.example.com",
                "headers": {"Accept": "application/json"},
                "auth": {"type": "none", "token": "stale-token"},
                "test": {
                    "expected_statuses": [200, 201, 202, 204],
                    "path": "",
                    "method": "GET",
                    "timeout_seconds": 10,
                    "auth": {"type": "none"},
                    "assertions": [
                        {
                            "path": "status",
                            "operator": "equals",
                            "value": "ok",
                            "unexpected": "stale",
                        }
                    ],
                },
                "port": 445,
                "verify_certs": True,
                "request_timeout": 30,
            },
            "created_at": "2024-01-01T00:00:00Z",
            "updated_at": "2024-01-01T01:00:00Z",
        }
    }

    with (
        patch("app.managers.connections.DataServiceClient") as mock_client_class,
        patch.object(
            ConnectionManager, "_decrypt_sensitive_fields", side_effect=lambda x: x
        ),
    ):
        mock_client = mock_client_class.return_value
        mock_client.get_doc_properties = AsyncMock(return_value=mock_doc)

        manager = ConnectionManager()
        result = await manager.get_connection("api_conn_1")

        assert isinstance(result, Connection)
        assert result.id == "api_conn_1"
        assert result.type == "api"
        assert str(result.config.url) == "https://api.example.com/"
        dumped = result.model_dump()
        assert "port" not in dumped["config"]
        assert "verify_certs" not in dumped["config"]
        assert "request_timeout" not in dumped["config"]
        assert "token" not in dumped["config"]["auth"]
        assert "auth" not in dumped["config"]["test"]
        assert "unexpected" not in dumped["config"]["test"]["assertions"][0]


@pytest.mark.asyncio
async def test_get_connection_drops_unrecognized_api_auth_for_legacy_documents():
    """Test legacy API auth objects without a discriminator hydrate as no-auth."""
    mock_doc = {
        "properties": {
            "name": "Legacy API Connection",
            "type": "api",
            "frequency": "daily",
            "time": "03:00:00",
            "config": {
                "url": "https://api.example.com",
                "auth": {"token_endpoint_auth_method": "client_secret_basic"},
            },
            "created_at": "2024-01-01T00:00:00Z",
            "updated_at": "2024-01-01T01:00:00Z",
        }
    }

    with (
        patch("app.managers.connections.DataServiceClient") as mock_client_class,
        patch.object(
            ConnectionManager, "_decrypt_sensitive_fields", side_effect=lambda x: x
        ),
    ):
        mock_client = mock_client_class.return_value
        mock_client.get_doc_properties = AsyncMock(return_value=mock_doc)

        manager = ConnectionManager()
        result = await manager.get_connection("legacy_api_conn")

        assert isinstance(result, Connection)
        assert result.type == "api"
        assert result.config.auth.type == "none"


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("connection_type", "config", "stale_fields"),
    [
        (
            "sql",
            {
                "host": "sql.example.com",
                "port": 1433,
                "user": "sa",
                "password": "secret",
                "database": "claims",
                "auth": {"type": "none"},
                "test": {"method": "GET"},
                "verify_certs": True,
                "request_timeout": 30,
            },
            {"auth", "test", "verify_certs", "request_timeout"},
        ),
        (
            "smb",
            {
                "host": "files.example.com",
                "port": 445,
                "share": "nextgen-claims",
                "user": "share_user",
                "password": "secret",
                "database": "",
                "auth": {"type": "none"},
                "test": {"method": "GET"},
                "verify_certs": True,
                "request_timeout": 30,
            },
            {"database", "auth", "test", "verify_certs", "request_timeout"},
        ),
        (
            "elasticsearch",
            {
                "hosts": ["https://es.example.com"],
                "user": "elastic",
                "password": "secret",
                "url": "https://api.example.com",
                "auth": {"type": "none"},
                "test": {"method": "GET"},
                "port": 443,
            },
            {"url", "auth", "test", "port"},
        ),
        (
            "mongodb",
            {
                "uri": "mongodb://user:secret@mongo.example.com/claims",
                "host": "mongo.example.com",
                "port": 27017,
                "auth": {"type": "none"},
                "test": {"method": "GET"},
                "verify_certs": True,
            },
            {"host", "port", "auth", "test", "verify_certs"},
        ),
    ],
)
async def test_get_connection_sanitizes_legacy_documents_for_each_config_type(
    connection_type, config, stale_fields
):
    """Test stored legacy documents hydrate after stale config fields are stripped."""
    mock_doc = {
        "properties": {
            "name": f"Legacy {connection_type} Connection",
            "type": connection_type,
            "frequency": "daily",
            "time": "03:00:00",
            "config": config,
            "created_at": "2024-01-01T00:00:00Z",
            "updated_at": "2024-01-01T01:00:00Z",
        }
    }

    with (
        patch("app.managers.connections.DataServiceClient") as mock_client_class,
        patch.object(
            ConnectionManager, "_decrypt_sensitive_fields", side_effect=lambda x: x
        ),
    ):
        mock_client = mock_client_class.return_value
        mock_client.get_doc_properties = AsyncMock(return_value=mock_doc)

        manager = ConnectionManager()
        result = await manager.get_connection(f"legacy_{connection_type}_conn")

        assert isinstance(result, Connection)
        assert result.type == connection_type
        dumped = result.model_dump()
        for field in stale_fields:
            assert field not in dumped["config"]


@pytest.mark.asyncio
async def test_get_all_connections():
    """Test retrieving all connections."""
    mock_docs = {
        "hits": {
            "hits": [
                {
                    "_id": "conn_1",
                    "_source": {
                        "name": "Conn1",
                        "type": "sql",
                        "frequency": "daily",
                        "time": "01:00:00",
                        "config": {
                            "host": "localhost",
                            "port": 5432,
                            "user": "admin",
                            "password": "secret",
                            "database": "main",
                        },
                        "created_at": "2024-01-01T00:00:00Z",
                        "updated_at": "2024-01-01T00:00:00Z",
                    },
                },
                {
                    "_id": "conn_2",
                    "_source": {
                        "name": "Conn2",
                        "type": "api",
                        "frequency": "weekly",
                        "time": "12:00:00",
                        "config": {
                            "url": "https://example.com",
                            "auth": {
                                "type": "bearer",
                                "token": "xyz",
                                "password": "stale",
                            },
                            "test": {
                                "method": "GET",
                                "headers": {"X-Test": "1"},
                                "headers_extra": "stale",
                                "assertions": [
                                    {
                                        "path": "healthy",
                                        "operator": "exists",
                                        "stale": True,
                                    }
                                ],
                            },
                            "port": 443,
                            "verify_certs": True,
                            "request_timeout": 30,
                        },
                        "created_at": "2024-01-02T00:00:00Z",
                        "updated_at": "2024-01-02T00:00:00Z",
                    },
                },
                {
                    "_id": "conn_3",
                    "_source": {
                        "name": "Legacy ES Conn",
                        "type": "es",
                        "frequency": "daily",
                        "time": "01:00:00",
                        "config": {
                            "hosts": ["https://es.example.com"],
                            "user": "elastic",
                            "password": "secret",
                            "request_timeout": 30,
                        },
                        "created_at": "2024-01-03T00:00:00Z",
                        "updated_at": "2024-01-03T00:00:00Z",
                    },
                },
            ]
        }
    }

    with (
        patch("app.managers.connections.DataServiceClient") as mock_client_class,
        patch.object(
            ConnectionManager, "_decrypt_sensitive_fields", side_effect=lambda x: x
        ),
    ):
        mock_client = mock_client_class.return_value
        mock_client.search_docs = AsyncMock(return_value=mock_docs)
        manager = ConnectionManager()
        response = await manager.get_all_connections(size=10)

        assert isinstance(response, ConnectionListResponse)
        api_connection = next(
            connection
            for connection in response.connections
            if connection.id == "conn_2"
        )
        dumped = api_connection.model_dump()
        assert "port" not in dumped["config"]
        assert "verify_certs" not in dumped["config"]
        assert "request_timeout" not in dumped["config"]
        assert "password" not in dumped["config"]["auth"]
        assert "headers_extra" not in dumped["config"]["test"]
        assert "stale" not in dumped["config"]["test"]["assertions"][0]
        es_connection = next(
            connection
            for connection in response.connections
            if connection.id == "conn_3"
        )
        assert es_connection.type == "elasticsearch"


@pytest.mark.asyncio
async def test_get_all_connections_sorting_fallback():
    """Test get_all_connections sorting correctly handles missing sort_by fields."""
    mock_docs = {
        "hits": {
            "hits": [
                {
                    "_id": "conn_1",
                    "_source": {
                        "name": "Conn1",
                        "type": "sql",
                        "frequency": "daily",
                        "time": "01:00:00",
                        "config": {
                            "host": "localhost",
                            "port": 5432,
                            "user": "admin",
                            "password": "secret",
                            "database": "main",
                        },
                        # Missing created_at on purpose
                    },
                },
            ]
        }
    }

    with (
        patch("app.managers.connections.DataServiceClient") as mock_client_class,
        patch.object(
            ConnectionManager, "_decrypt_sensitive_fields", side_effect=lambda x: x
        ),
    ):
        mock_client = mock_client_class.return_value
        mock_client.search_docs = AsyncMock(return_value=mock_docs)
        manager = ConnectionManager()
        # Test sorting by missing created_at
        response = await manager.get_all_connections(
            size=10, sort_by="created_at", sort_direction="desc"
        )
        assert len(response.connections) == 1

        # Test sorting by missing string field (name not missing, let's test
        # missing type inside get_sort_key). Actually `name` is required by
        # the model, so let's mock the `get_sort_key` to trigger `val is None`
        # for a different field. Or just sort_by="error".
        response = await manager.get_all_connections(
            size=10, sort_by="error", sort_direction="desc"
        )
        assert len(response.connections) == 1


@pytest.mark.asyncio
async def test_update_connection(sql_connection_request):
    """Test updating an existing connection."""
    mock_doc = {
        "properties": {
            "name": "Updated Conn",
            "type": "sql",
            "frequency": "hourly",
            "time": "02:00:00",
            "config": {
                "type": "sql",
                "host": "localhost",
                "port": 5432,
                "user": "admin",
                "password": "secret",
                "database": "main",
            },
            "created_at": "2024-01-01T00:00:00Z",
            "updated_at": "2024-01-01T02:00:00Z",
        }
    }

    with (
        patch("app.managers.connections.DataServiceClient") as mock_client_class,
        patch.object(
            ConnectionManager, "_encrypt_sensitive_fields", side_effect=lambda x: x
        ),
        patch.object(
            ConnectionManager, "_decrypt_sensitive_fields", side_effect=lambda x: x
        ),
    ):
        mock_client = mock_client_class.return_value
        mock_client.update_document = AsyncMock()
        mock_client.get_doc_properties = AsyncMock(return_value=mock_doc)

        manager = ConnectionManager()
        result = await manager.update_connection("conn_1", sql_connection_request)

        assert isinstance(result, Connection)
        assert result.name == "Updated Conn"
        assert result.updated_at is not None


@pytest.mark.asyncio
async def test_update_connection_last_processed_at():
    """Test updating only the connection watermark."""
    mock_doc = {
        "properties": {
            "name": "Updated Conn",
            "type": "sql",
            "frequency": "hourly",
            "time": "02:00:00",
            "config": {
                "type": "sql",
                "host": "localhost",
                "port": 5432,
                "user": "admin",
                "password": "secret",
                "database": "main",
            },
            "created_at": "2024-01-01T00:00:00Z",
            "updated_at": "2024-01-01T02:00:00Z",
            "last_processed_at": "2026-07-08T14:30:00+00:00",
        }
    }

    with (
        patch("app.managers.connections.DataServiceClient") as mock_client_class,
        patch.object(
            ConnectionManager, "_decrypt_sensitive_fields", side_effect=lambda x: x
        ),
    ):
        mock_client = mock_client_class.return_value
        mock_client.update_document = AsyncMock()
        mock_client.get_doc_properties = AsyncMock(return_value=mock_doc)

        manager = ConnectionManager()
        result = await manager.update_connection_last_processed_at(
            "conn_1",
            datetime(2026, 7, 8, 14, 30, tzinfo=timezone.utc),
        )

        assert isinstance(result, Connection)
        assert result.last_processed_at is not None
        mock_client.update_document.assert_awaited_once()
        args = mock_client.update_document.await_args.args
        assert args[0] == manager.index_name
        assert args[1] == "conn_1"
        assert args[2]["last_processed_at"] == "2026-07-08T14:30:00+00:00"


@pytest.mark.asyncio
async def test_delete_connection():
    """Test deleting a connection by ID."""
    with patch("app.managers.connections.DataServiceClient") as mock_client:
        mock_client.return_value.delete_document = AsyncMock()
        manager = ConnectionManager()
        await manager.delete_connection("conn_1")
        mock_client.return_value.delete_document.assert_awaited_once_with(
            manager.index_name, "conn_1"
        )


@pytest.mark.asyncio
async def test_test_connection_stub(connection_manager, sql_connection_request_dict):
    """Test testing a connection."""
    request = ConnectionCreateRequest(**sql_connection_request_dict)
    with patch.object(
        connection_manager, "test_connection", new_callable=AsyncMock
    ) as mock_test:
        mock_test.return_value = TestConnectionResult(success=True, message="OK")
        result = await connection_manager.test_connection(request)
        assert result.success is True


@pytest.mark.asyncio
async def test_test_sql_connection_success(
    connection_manager, sql_connection_request_dict
):
    """Test successful SQL connection test."""
    config_dict = sql_connection_request_dict["config"]
    config = SQLConfig(**config_dict)

    with (
        patch(
            "app.managers.connections.database_service.scalar",
            new=AsyncMock(return_value="SQL Server 2022"),
        ) as mock_scalar,
        patch.object(
            connection_manager,
            "_check_claims_data",
            new=AsyncMock(return_value=True),
        ),
    ):
        result = await connection_manager._test_sql_connection("sql", config)

        mock_scalar.assert_awaited_once()

        assert isinstance(result, TestConnectionResult)
        assert result.success is True
        assert "SQL connection successful" in result.message
        assert result.version == "SQL Server 2022"
        assert result.latency is not None


@pytest.mark.asyncio
async def test_test_sql_connection_failure(
    connection_manager, sql_connection_request_dict
):
    """Test failed SQL connection test."""
    config_dict = sql_connection_request_dict["config"]
    config = SQLConfig(**config_dict)

    # After merging the connectivity probe with the version query, a query
    # failure surfaces directly from scalar — not from a separate version call.
    with patch(
        "app.managers.connections.database_service.scalar",
        new=AsyncMock(side_effect=Exception("DB error")),
    ):
        with pytest.raises(ConnectionTestException) as exc_info:
            await connection_manager._test_sql_connection("sql", config)
        assert "Database connection failed: DB error" in str(exc_info.value)


@pytest.mark.asyncio
async def test_test_sql_connection_unsupported_dialect(
    connection_manager, sql_connection_request_dict
):
    """Test connection test for unsupported SQL dialect."""
    config_dict = sql_connection_request_dict["config"]
    config = SQLConfig(**config_dict)
    result = await connection_manager._test_sql_connection("unsupported", config)
    assert result.success is False
    assert "Unsupported database dialect" in result.message


@pytest.mark.asyncio
async def test_test_api_connection_success(connection_manager):
    """Test successful API connection test."""
    api_config = APIConfig(
        url="https://api.example.com/health",
        auth={"type": "bearer", "token": "valid_token"},
    )

    with (
        patch.object(
            connection_manager,
            "_validate_url",
            return_value="https://api.example.com/health",
        ),
        patch("socket.gethostbyname", return_value="93.184.216.34"),
        patch("app.managers.connections.APIClient") as mock_client_class,
    ):
        mock_client = mock_client_class.return_value
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_client._request = AsyncMock(return_value=mock_response)
        mock_client.close = AsyncMock()

        result = await connection_manager._test_api_connection(api_config)
        assert result.success is True
        assert "200" in result.message
        assert result.latency is not None


@pytest.mark.asyncio
async def test_test_api_connection_failure(connection_manager):
    """Test failed API connection test."""
    api_config = APIConfig(
        url="https://invalid-api.example.com",
        auth={"type": "bearer", "token": "valid_token"},
    )

    with (
        patch.object(
            connection_manager,
            "_validate_url",
            return_value="https://invalid-api.example.com",
        ),
        patch("socket.gethostbyname", return_value="93.184.216.34"),
        patch("app.managers.connections.APIClient") as mock_client_class,
    ):
        mock_client = mock_client_class.return_value
        mock_client._request = AsyncMock(side_effect=httpx.ConnectError("DNS failure"))
        mock_client.close = AsyncMock()

        with pytest.raises(ConnectionTestException) as exc_info:
            await connection_manager._test_api_connection(api_config)
        # Updated assertion to match actual error message
        assert "DNS failure" in str(exc_info.value)


@pytest.mark.asyncio
async def test_test_connection_routing_sql(
    connection_manager, sql_connection_request_dict
):
    """Test connection routing for SQL type."""
    request = ConnectionCreateRequest(**sql_connection_request_dict)
    with patch.object(
        connection_manager,
        "_test_sql_connection",
        new=AsyncMock(
            return_value=TestConnectionResult(
                success=True, message="", latency=0, version=None
            )
        ),
    ) as mock:
        result = await connection_manager.test_connection(request)
        assert result.success is True
        mock.assert_awaited_once()


@pytest.mark.asyncio
async def test_test_connection_routing_api(connection_manager):
    """Test connection routing for API type."""
    api_request_dict = {
        "name": "Test API",
        "type": "api",
        "frequency": "hourly",
        "time": "12:00:00",
        "config": {
            "url": "https://api.example.com",
            "auth": {"type": "bearer", "token": "token"},
        },
    }

    request = ConnectionCreateRequest(**api_request_dict)
    with patch.object(
        connection_manager,
        "_test_api_connection",
        new=AsyncMock(
            return_value=TestConnectionResult(
                success=True, message="", latency=0, version=None
            )
        ),
    ) as mock:
        result = await connection_manager.test_connection(request)
        assert result.success is True
        mock.assert_awaited_once()


@pytest.mark.asyncio
async def test_create_connection_failure(sql_connection_request_dict):
    """Test connection creation failure."""
    with patch("app.managers.connections.DataServiceClient") as mock_client:
        mock_client.return_value.create_document = AsyncMock(
            side_effect=RuntimeError("DB error")
        )
        request = ConnectionCreateRequest(**sql_connection_request_dict)
        manager = ConnectionManager()
        with pytest.raises(RuntimeError, match="DB error"):
            await manager.create_connection(request)


@pytest.mark.asyncio
async def test_get_connection_failure():
    """Test connection retrieval failure."""
    with patch("app.managers.connections.DataServiceClient") as mock_client:
        mock_client.return_value.get_doc_properties = AsyncMock(
            side_effect=Exception("Not found")
        )
        manager = ConnectionManager()
        with pytest.raises(ConnectionTestException, match="Not found"):
            await manager.get_connection("invalid-id")


@pytest.mark.asyncio
async def test_update_connection_failure(sql_connection_request_dict):
    """Test connection update failure."""
    with patch("app.managers.connections.DataServiceClient") as mock_client:
        mock_client.return_value.update_document = AsyncMock(
            side_effect=RuntimeError("Update failed")
        )
        request = ConnectionCreateRequest(**sql_connection_request_dict)
        manager = ConnectionManager()
        with pytest.raises(RuntimeError, match="Update failed"):
            await manager.update_connection("conn_1", request)


@pytest.mark.asyncio
async def test_test_api_connection_timeout(connection_manager):
    """Test API connection timeout."""
    api_config = APIConfig(
        url="https://api.example.com",
        auth={"type": "bearer", "token": "valid_token"},
    )

    with (
        patch.object(
            connection_manager, "_validate_url", return_value="https://api.example.com"
        ),
        patch("socket.gethostbyname", return_value="93.184.216.34"),
        patch("app.managers.connections.APIClient") as mock_client_class,
    ):
        mock_client = mock_client_class.return_value
        mock_client._request = AsyncMock(side_effect=httpx.TimeoutException("Timeout"))
        mock_client.close = AsyncMock()

        with pytest.raises(ConnectionTimeoutException) as exc_info:
            await connection_manager._test_api_connection(api_config)
        assert "Connection timed out" in str(exc_info.value)


@pytest.mark.asyncio
async def test_test_connection_unhandled_error(
    connection_manager, sql_connection_request_dict
):
    """Test unhandled errors during connection test."""
    request = ConnectionCreateRequest(**sql_connection_request_dict)
    with patch.object(
        connection_manager,
        "_test_sql_connection",
        new=AsyncMock(side_effect=Exception("Unexpected error")),
    ):
        with pytest.raises(Exception) as exc_info:
            await connection_manager.test_connection(request)
        assert "Unexpected error" in str(exc_info.value)


@pytest.mark.asyncio
async def test_get_database_version_unsupported_dialect(connection_manager):
    """Test unsupported database dialect."""
    result = await connection_manager._get_database_version("notarealdialect", {})
    assert result == "Unknown"


def test_encrypt_decrypt_sql_password():
    """Test that SQL passwords are properly encrypted and decrypted."""
    manager = ConnectionManager()
    data = {"type": "sql", "config": {"password": "mypassword"}}

    encrypted = manager._encrypt_sensitive_fields(data.copy())
    assert encrypted["config"]["password"] != "mypassword"

    decrypted = manager._decrypt_sensitive_fields(encrypted.copy())
    assert decrypted["config"]["password"] == "mypassword"


def test_encrypt_decrypt_api_headers():
    """Test that API headers are properly encrypted and decrypted."""
    manager = ConnectionManager()
    data = {
        "type": "api",
        "config": {
            "headers": {"X-Static": "static-secret"},
            "auth": {"type": "bearer", "token": "abc123"},
            "test": {"headers": {"X-Test": "test-secret"}},
        },
    }

    encrypted = manager._encrypt_sensitive_fields(data.copy())
    assert encrypted["config"]["headers"]["X-Static"] != "static-secret"
    assert encrypted["config"]["auth"]["token"] != "abc123"
    assert encrypted["config"]["test"]["headers"]["X-Test"] != "test-secret"

    decrypted = manager._decrypt_sensitive_fields(encrypted.copy())
    assert decrypted["config"]["headers"]["X-Static"] == "static-secret"
    assert decrypted["config"]["auth"]["token"] == "abc123"
    assert decrypted["config"]["test"]["headers"]["X-Test"] == "test-secret"


def test_encrypt_decrypt_api_auth_variants(connection_manager):
    """Test that nested API auth secrets are encrypted and decrypted."""
    cases = [
        ({"type": "basic", "username": "user", "password": "secret"}, "password"),
        (
            {
                "type": "api_key",
                "placement": "header",
                "name": "X-Key",
                "key": "secret",
            },
            "key",
        ),
        (
            {
                "type": "oauth2_client_credentials",
                "token_url": "https://auth.example.com/token",
                "client_id": "client",
                "client_secret": "secret",
                "token_request_headers": {"X-Token": "token-header"},
            },
            "client_secret",
        ),
    ]

    for auth, secret_field in cases:
        data = {"type": "api", "config": {"auth": auth.copy()}}

        encrypted = connection_manager._encrypt_sensitive_fields(data.copy())
        assert encrypted["config"]["auth"][secret_field] != "secret"

        decrypted = connection_manager._decrypt_sensitive_fields(encrypted.copy())
        assert decrypted["config"]["auth"][secret_field] == "secret"

        if auth["type"] == "oauth2_client_credentials":
            token_headers = decrypted["config"]["auth"]["token_request_headers"]
            assert token_headers["X-Token"] == "token-header"


def test_encrypt_decrypt_elasticsearch_secrets(connection_manager):
    """Test Elasticsearch secrets are encrypted and decrypted."""
    data = {
        "type": "elasticsearch",
        "config": {
            "hosts": ["https://es.example.com"],
            "user": "elastic",
            "password": "secret",
            "api_key": "api-secret",
            "api_key_pair": {"id": "key-id", "api_key": "pair-secret"},
        },
    }

    encrypted = connection_manager._encrypt_sensitive_fields(data.copy())
    assert encrypted["config"]["password"] != "secret"
    assert encrypted["config"]["api_key"] != "api-secret"
    assert encrypted["config"]["api_key_pair"]["api_key"] != "pair-secret"

    decrypted = connection_manager._decrypt_sensitive_fields(encrypted.copy())
    assert decrypted["config"]["password"] == "secret"
    assert decrypted["config"]["api_key"] == "api-secret"
    assert decrypted["config"]["api_key_pair"]["api_key"] == "pair-secret"


def test_encrypt_decrypt_mongodb_secrets(connection_manager):
    """Test MongoDB password and URI are encrypted and decrypted."""
    data = {
        "type": "mongodb",
        "config": {
            "uri": "mongodb://user:secret@mongo.example.com/claims",
            "hosts": ["mongo.example.com:27017"],
            "user": "mongo",
            "password": "secret",
            "database": "claims",
        },
    }

    encrypted = connection_manager._encrypt_sensitive_fields(data.copy())
    assert encrypted["config"]["password"] != "secret"
    assert (
        encrypted["config"]["uri"] != "mongodb://user:secret@mongo.example.com/claims"
    )

    decrypted = connection_manager._decrypt_sensitive_fields(encrypted.copy())
    assert decrypted["config"]["password"] == "secret"
    assert (
        decrypted["config"]["uri"] == "mongodb://user:secret@mongo.example.com/claims"
    )


def test_encrypt_mapping_values_ignores_non_mapping(connection_manager):
    """Test API mapping encryption helpers leave non-mapping values unchanged."""
    assert connection_manager._encrypt_mapping_values(None) is None
    assert connection_manager._encrypt_mapping_values("not-a-dict") == "not-a-dict"
    assert connection_manager._decrypt_mapping_values(None, label="header") is None
    assert (
        connection_manager._decrypt_mapping_values("not-a-dict", label="header")
        == "not-a-dict"
    )


def test_decrypt_api_auth_failure_logs_warning(connection_manager):
    """Test API auth decrypt failures log and keep processing."""
    mock_crypto = MagicMock()
    mock_crypto.decrypt.side_effect = Exception("auth decrypt failed")
    connection_manager.crypto = mock_crypto
    connection_manager.logger = MagicMock()

    data = {
        "type": "api",
        "config": {"auth": {"type": "basic", "password": "encrypted"}},
    }

    result = connection_manager._decrypt_sensitive_fields(data.copy())

    assert result["config"]["auth"]["password"] == "encrypted"
    connection_manager.logger.warning.assert_called_once()


def test_apply_api_auth_variants(connection_manager):
    """Test non-OAuth API auth request mutation behavior."""
    headers: dict[str, str] = {}
    bearer = APIConfig(
        url="https://api.example.com", auth={"type": "bearer", "token": "t"}
    )
    assert connection_manager._apply_api_auth(bearer, headers, None) is None
    assert headers["Authorization"] == "Bearer t"

    headers = {}
    basic = APIConfig(
        url="https://api.example.com",
        auth={"type": "basic", "username": "u", "password": "p"},
    )
    assert connection_manager._apply_api_auth(basic, headers, None) is None
    assert headers["Authorization"] == "Basic dTpw"

    headers = {}
    api_key_header = APIConfig(
        url="https://api.example.com",
        auth={
            "type": "api_key",
            "placement": "header",
            "name": "X-API-Key",
            "key": "k",
        },
    )
    assert connection_manager._apply_api_auth(api_key_header, headers, None) is None
    assert headers["X-API-Key"] == "k"

    headers = {}
    api_key_query = APIConfig(
        url="https://api.example.com",
        auth={
            "type": "api_key",
            "placement": "query",
            "name": "api_key",
            "key": "k",
        },
    )
    params = connection_manager._apply_api_auth(api_key_query, headers, {"a": "b"})
    assert params == {"a": "b", "api_key": "k"}


def test_json_path_value_supports_nested_lists():
    """Test JSON path traversal supports nested dicts and list indexes."""
    payload = {"items": [{"status": "ok"}]}
    assert ConnectionManager._json_path_value(payload, "items.0.status") == (
        "ok",
        True,
    )
    assert ConnectionManager._json_path_value(payload, "items.1.status") == (
        None,
        False,
    )


def test_assert_api_response_success_and_failures(connection_manager):
    """Test API response assertion operators and failure paths."""
    response = MagicMock()
    response.json.return_value = {
        "status": "ok",
        "items": [{"name": "claim"}],
        "empty": "",
    }

    assertions = [
        MagicMock(path="status", operator="exists", value=None),
        MagicMock(path="status", operator="equals", value="ok"),
        MagicMock(path="items.0.name", operator="not_empty", value=None),
    ]
    connection_manager._assert_api_response(response, assertions)

    failure_cases = [
        MagicMock(path="missing", operator="exists", value=None),
        MagicMock(path="status", operator="equals", value="bad"),
        MagicMock(path="empty", operator="not_empty", value=None),
    ]
    for assertion in failure_cases:
        with pytest.raises(ConnectionTestException):
            connection_manager._assert_api_response(response, [assertion])


def test_assert_api_response_requires_json(connection_manager):
    """Test response assertions fail cleanly for non-JSON responses."""
    response = MagicMock()
    response.json.side_effect = ValueError("not json")

    with pytest.raises(ConnectionTestException) as exc_info:
        connection_manager._assert_api_response(
            response, [MagicMock(path="status", operator="exists", value=None)]
        )

    assert "require a JSON response" in str(exc_info.value)


@pytest.mark.asyncio
async def test_extract_connect_error(connection_manager):
    """Test extracting connect error message."""
    error = httpx.ConnectError("Connection issue")
    result = connection_manager._extract_error_message(error)
    assert "Connection issue" in result


@pytest.mark.asyncio
async def test_extract_timeout_error(connection_manager):
    """Test extracting timeout error message."""
    error = httpx.TimeoutException("Request timed out")
    result = connection_manager._extract_error_message(error)
    assert "timed out" in result.lower()


@pytest.mark.asyncio
async def test_extract_protocol_error(connection_manager):
    """Test extracting protocol error message."""
    error = httpx.ProtocolError("Invalid HTTP response")
    result = connection_manager._extract_error_message(error)
    assert "Invalid HTTP response" in result


@pytest.mark.asyncio
async def test_extract_http_status_error(connection_manager):
    """Test extracting HTTP status error message."""
    mock_response = MagicMock()
    mock_response.status_code = 502
    mock_response.text = "Bad gateway"
    mock_response.json.side_effect = Exception("No JSON")
    error = httpx.HTTPStatusError(
        "Bad gateway", request=MagicMock(), response=mock_response
    )
    result = connection_manager._extract_error_message(error)
    assert "Bad gateway" in result


@pytest.mark.asyncio
async def test_extract_response_json_with_error_key(connection_manager):
    """Test extracting error from JSON response."""
    mock_response = MagicMock()
    mock_response.json.return_value = {"error": "Something went wrong"}
    mock_response.text = "Fallback message"
    error = httpx.HTTPStatusError(
        "Any error", request=MagicMock(), response=mock_response
    )
    result = connection_manager._extract_error_message(error)
    assert "Something went wrong" in result


@pytest.mark.asyncio
async def test_extract_response_json_without_error_key(connection_manager):
    """Test extracting error from JSON without error key."""
    mock_response = MagicMock()
    mock_response.json.return_value = {"message": "No error field"}
    mock_response.text = "Only fallback used"
    error = httpx.HTTPStatusError(
        "Any error", request=MagicMock(), response=mock_response
    )
    result = connection_manager._extract_error_message(error)
    assert "Only fallback used" in result


@pytest.mark.asyncio
async def test_extract_response_invalid_json(connection_manager):
    """Test extracting error from invalid JSON."""
    mock_response = MagicMock()
    mock_response.json.side_effect = ValueError("Invalid JSON")
    mock_response.text = "Raw fallback text"
    error = httpx.HTTPStatusError(
        "Some error", request=MagicMock(), response=mock_response
    )
    result = connection_manager._extract_error_message(error)
    assert "Raw fallback text" in result


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "errno, expected_message",
    [
        (8, "OS error"),
        (111, "OS error"),
        (101, "OS error"),
        (110, "OS error"),
    ],
)
async def test_extract_oserror_causes(connection_manager, errno, expected_message):
    """Test extracting OSError causes."""
    os_error = OSError()
    os_error.errno = errno
    error = httpx.RequestError("OS error", request=MagicMock())
    error.__cause__ = os_error
    result = connection_manager._extract_error_message(error)
    # Updated to check exact message match instead of substring
    assert result == expected_message


@pytest.mark.asyncio
async def test_extract_fallback_error_string(connection_manager):
    """Test fallback error message extraction."""
    error = Exception("Fallback error")
    result = connection_manager._extract_error_message(error)
    assert "fallback error" in result.lower()


@pytest.mark.asyncio
async def test_test_sql_connection_connection_error(
    connection_manager, sql_connection_request_dict
):
    """Test SQL connection with connection error."""
    config_dict = sql_connection_request_dict["config"]
    config = SQLConfig(**config_dict)

    with patch(
        "app.managers.connections.database_service.scalar",
        new=AsyncMock(side_effect=Exception("connection refused")),
    ):
        with pytest.raises(ConnectionUnavailableException) as exc_info:
            await connection_manager._test_sql_connection("sql", config)
        assert "Database connection failed: connection refused" in str(exc_info.value)


@pytest.mark.asyncio
async def test_validate_url_ssrf_protection(connection_manager):
    """Test SSRF protection in URL validation."""
    with pytest.raises(ConnectionTestException):
        connection_manager._validate_url("http://localhost")
    with pytest.raises(ConnectionTestException):
        connection_manager._validate_url("https://192.168.1.1")
    with pytest.raises(ConnectionTestException):
        connection_manager._validate_url("ftp://example.com")
    with (
        patch("socket.gethostbyname", return_value="127.0.0.1"),
        pytest.raises(ConnectionTestException),
    ):
        connection_manager._validate_url("http://example.com")


@pytest.mark.asyncio
async def test_resolves_to_private_ip(connection_manager):
    """Test private IP resolution check."""
    with patch("socket.gethostbyname", return_value="127.0.0.1"):
        assert connection_manager._resolves_to_private_ip("localhost") is True
    with patch("socket.gethostbyname", return_value="8.8.8.8"):
        assert connection_manager._resolves_to_private_ip("google.com") is False


def test_extract_http_status_error_details(connection_manager):
    """Test detailed HTTP status error extraction."""
    mock_response = MagicMock()
    mock_response.status_code = 403
    mock_response.text = "Forbidden"
    mock_response.json.side_effect = Exception("No JSON")
    error = httpx.HTTPStatusError("Forbidden", request=None, response=mock_response)

    result = connection_manager._extract_error_message(error)
    assert "Forbidden" in result


@pytest.mark.asyncio
async def test_test_sql_connection_invalid_credentials(
    connection_manager, sql_connection_request_dict
):
    """Test SQL connection with invalid credentials."""
    config_dict = sql_connection_request_dict["config"]
    config = SQLConfig(**config_dict)

    with patch(
        "app.managers.connections.database_service.scalar",
        new=AsyncMock(side_effect=Exception("authentication failed")),
    ):
        with pytest.raises(InvalidCredentialsException) as exc_info:
            await connection_manager._test_sql_connection("postgres", config)
        assert "Invalid username or password" in str(exc_info.value)


@pytest.mark.asyncio
async def test_test_sql_connection_unavailable(
    connection_manager, sql_connection_request_dict
):
    """Test SQL connection with unavailable host."""
    config_dict = sql_connection_request_dict["config"]
    config = SQLConfig(**config_dict)

    with patch(
        "app.managers.connections.database_service.scalar",
        new=AsyncMock(side_effect=Exception("connection refused")),
    ):
        with pytest.raises(ConnectionUnavailableException) as exc_info:
            await connection_manager._test_sql_connection("postgres", config)
        assert "Database connection failed: connection refused" in str(exc_info.value)


@pytest.mark.asyncio
async def test_test_sql_connection_timeout_unavailable(
    connection_manager, sql_connection_request_dict
):
    """Test SQL connection timeout that should raise ConnectionUnavailableException."""
    config_dict = sql_connection_request_dict["config"]
    config = SQLConfig(**config_dict)

    with patch(
        "app.managers.connections.database_service.scalar",
        new=AsyncMock(side_effect=Exception("connection timeout")),
    ):
        with pytest.raises(ConnectionUnavailableException) as exc_info:
            await connection_manager._test_sql_connection("postgres", config)
        assert "Connection timed out (host/port may be wrong)" in str(exc_info.value)


@pytest.mark.asyncio
async def test_test_sql_connection_timeout(
    connection_manager, sql_connection_request_dict
):
    """Test SQL connection timeout handling."""
    config_dict = sql_connection_request_dict["config"]
    config = SQLConfig(**config_dict)

    with patch(
        "app.managers.connections.database_service.scalar",
        new=AsyncMock(side_effect=Exception("timeout")),
    ):
        with pytest.raises(ConnectionUnavailableException) as exc_info:
            await connection_manager._test_sql_connection("postgres", config)
        assert "Connection timed out (host/port may be wrong)" in str(exc_info.value)


@pytest.mark.asyncio
async def test_test_api_connection_401(connection_manager):
    """Test API connection with 401 Unauthorized."""
    api_config = APIConfig(
        url="https://api.example.com",
        auth={"type": "bearer", "token": "valid_token"},
    )

    with (
        patch.object(
            connection_manager, "_validate_url", return_value="https://api.example.com"
        ),
        patch("socket.gethostbyname", return_value="93.184.216.34"),
        patch("app.managers.connections.APIClient") as mock_client_class,
    ):
        mock_client = mock_client_class.return_value
        mock_response = MagicMock()
        mock_response.status_code = 401
        mock_client._request = AsyncMock(return_value=mock_response)
        mock_client.close = AsyncMock()

        with pytest.raises(InvalidCredentialsException) as exc_info:
            await connection_manager._test_api_connection(api_config)
        assert "Invalid API credentials" in str(exc_info.value)


@pytest.mark.asyncio
async def test_get_connection_settings():
    """Test retrieving connection settings from Elasticsearch."""
    mock_settings = [
        {
            "id": "mssqlserver",
            "name": "SQL Server",
            "type": "sql",
            "frequency": "daily",
            "time": "03:00:00",
            "config": {
                "host": "localhost",
                "port": 5432,
                "user": "admin",
                "password": "secret",
                "database": "main",
            },
        },
        {
            "id": "apistandard",
            "name": "Standard API",
            "type": "api",
            "frequency": "hourly",
            "time": "00:30:00",
            "config": {
                "url": "https://example.com ",
                "auth": {"type": "bearer", "token": "xyz"},
            },
        },
    ]

    with patch("app.managers.connections.DataServiceClient") as mock_client_class:
        mock_client = mock_client_class.return_value
        mock_client.get_all_docs = AsyncMock(return_value={"docs": mock_settings})

        manager = ConnectionManager()
        with patch.object(manager, "_use_relational_db", return_value=False):
            result = await manager.get_connection_settings()

        assert result == mock_settings
        mock_client.get_all_docs.assert_awaited_once_with(
            manager.configuration_index_name, 100
        )


@pytest.mark.asyncio
async def test_get_connection_settings_relational():
    """Test retrieving connection settings from relational-data when FF is on."""
    manager = ConnectionManager()
    mock_settings = [
        {
            "id": "mssqlserver",
            "name": "SQL Server",
            "type": "sql",
            "frequency": "daily",
            "time": "03:00:00",
            "config": {"host": "localhost", "port": 1433},
        }
    ]
    manager.relational_store.list_connection_settings = AsyncMock(
        return_value=mock_settings
    )
    manager.es_store.list_connection_settings = AsyncMock()

    with patch.object(manager, "_use_relational_db", return_value=True):
        result = await manager.get_connection_settings()

    assert result == mock_settings
    manager.relational_store.list_connection_settings.assert_awaited_once_with(100)
    manager.es_store.list_connection_settings.assert_not_awaited()


@pytest.mark.asyncio
async def test_get_connection_settings_failure():
    """Test failure in get_connection_settings manager method."""
    with patch("app.managers.connections.DataServiceClient") as mock_client_class:
        mock_client = mock_client_class.return_value
        mock_client.get_all_docs = AsyncMock(side_effect=Exception("Data fetch failed"))

        manager = ConnectionManager()

        with (
            patch.object(manager, "_use_relational_db", return_value=False),
            pytest.raises(Exception) as exc_info,
        ):
            await manager.get_connection_settings()

        assert "Data fetch failed" in str(exc_info.value)


@pytest.mark.asyncio
async def test_remove_connection_error():
    """Test removing error from a connection."""
    with patch("app.managers.connections.DataServiceClient") as mock_client:
        mock_client.return_value.update_document = AsyncMock()
        manager = ConnectionManager()

        with patch.object(manager, "get_connection", AsyncMock()):
            await manager.remove_connection_error("conn_1")
            mock_client.return_value.update_document.assert_awaited_once()

            call_args = mock_client.return_value.update_document.call_args
            assert call_args[0][0] == manager.index_name
            assert call_args[0][1] == "conn_1"
            update_data = call_args[0][2]
            assert update_data["error"] is None


@pytest.mark.asyncio
async def test_add_connection_error():
    """Test adding error to a connection."""
    with patch("app.managers.connections.DataServiceClient") as mock_client:
        mock_client.return_value.update_document = AsyncMock()
        manager = ConnectionManager()

        with patch.object(manager, "get_connection", AsyncMock()):
            error_details = "Test error message"
            await manager.add_connection_error("conn_1", error_details)
            mock_client.return_value.update_document.assert_awaited_once()

            call_args = mock_client.return_value.update_document.call_args
            assert call_args[0][0] == manager.index_name
            assert call_args[0][1] == "conn_1"
            update_data = call_args[0][2]
            assert update_data["error"] == error_details


@pytest.mark.asyncio
async def test_test_connection_by_id_success(
    connection_manager, mock_organization_and_connection
):
    """Test successful connection test by ID."""
    test_result = TestConnectionResult(success=True, message="OK")

    with (
        patch.object(
            connection_manager,
            "test_connection",
            AsyncMock(return_value=test_result),
        ),
        patch.object(connection_manager, "remove_connection_error", AsyncMock()),
        patch.object(connection_manager, "update_organization_health", AsyncMock()),
    ):
        result = await connection_manager.test_connection_by_id("org_1", "conn_1")
        assert result == test_result
        connection_manager.remove_connection_error.assert_awaited_once_with("conn_1")
        connection_manager.update_organization_health.assert_awaited_once_with(
            "org_1", True
        )


@pytest.mark.asyncio
async def test_test_connection_by_id_failure(
    connection_manager, mock_organization_and_connection
):
    """Test connection test by ID with failure."""
    with (
        patch.object(
            connection_manager,
            "test_connection",
            AsyncMock(side_effect=ConnectionTestException("Test failed")),
        ),
        patch.object(connection_manager, "add_connection_error", AsyncMock()),
        patch.object(connection_manager, "update_organization_health", AsyncMock()),
    ):
        with pytest.raises(ConnectionTestException):
            await connection_manager.test_connection_by_id("org_1", "conn_1")

        connection_manager.add_connection_error.assert_awaited_once_with(
            "conn_1", "Connection test failed"
        )
        connection_manager.update_organization_health.assert_awaited_once_with(
            "org_1", False
        )


@pytest.fixture
def sql_config():
    """Fixture for SQL configuration."""
    return SQLConfig(
        host="localhost", port=5432, user="admin", password="secret", database="main"
    )


@pytest.mark.asyncio
async def test_test_connection_by_id_builds_correct_request(
    connection_manager, mock_organization_and_connection
):
    """Test that test_connection_by_id builds the correct ConnectionCreateRequest."""
    test_result = TestConnectionResult(success=True, message="OK")

    with (
        patch.object(
            connection_manager, "test_connection", AsyncMock(return_value=test_result)
        ) as mock_test,
        patch.object(connection_manager, "remove_connection_error", AsyncMock()),
        patch.object(connection_manager, "update_organization_health", AsyncMock()),
    ):
        await connection_manager.test_connection_by_id("org_1", "conn_1")

        call_args = mock_test.call_args[0][0]
        assert isinstance(call_args, ConnectionCreateRequest)
        assert call_args.name == "Test Connection"
        assert call_args.type == "sql"
        assert call_args.frequency == "daily"
        assert call_args.time == "03:00:00"


@pytest.mark.asyncio
async def test_internal_server_error_in_test_connection_by_id(
    connection_manager, mock_organization_and_connection
):
    """Test test_connection_by_id handles unexpected internal errors."""
    org_id = "org_123"
    connection_id = "conn_1"

    with (
        patch.object(
            connection_manager,
            "test_connection",
            AsyncMock(side_effect=RuntimeError("Something went wrong")),
        ),
        patch.object(
            connection_manager, "add_connection_error", AsyncMock()
        ) as mock_add_error,
        patch.object(
            connection_manager, "update_organization_health", AsyncMock()
        ) as mock_update_health,
    ):
        with pytest.raises(ConnectionTestException) as exc_info:
            await connection_manager.test_connection_by_id(org_id, connection_id)

        assert "Internal server error" in str(exc_info.value)
        mock_add_error.assert_awaited_once_with(connection_id, "Internal server error")
        mock_update_health.assert_awaited_once_with(org_id, False)


@pytest.mark.asyncio
async def test_connection_timeout_exception_in_test_connection_by_id(
    connection_manager, mock_organization_and_connection
):
    """Test test_connection_by_id handles ConnectionTimeoutException correctly."""
    org_id = "org_123"
    connection_id = "conn_1"

    with (
        patch.object(
            connection_manager,
            "test_connection",
            AsyncMock(side_effect=ConnectionTimeoutException()),
        ),
        patch.object(
            connection_manager, "add_connection_error", AsyncMock()
        ) as mock_add_error,
        patch.object(
            connection_manager, "update_organization_health", AsyncMock()
        ) as mock_update_health,
    ):
        with pytest.raises(ConnectionTimeoutException):
            await connection_manager.test_connection_by_id(org_id, connection_id)

        mock_add_error.assert_awaited_once_with(connection_id, "Connection timed out")
        mock_update_health.assert_awaited_once_with(org_id, False)


@pytest.fixture
def api_config():
    """Fixture for API configuration."""
    return APIConfig(
        url="https://api.example.com", auth={"type": "bearer", "token": "token"}
    )


@pytest.fixture
def api_connection_request():
    """Fixture for API connection request."""
    return ConnectionCreateRequest(
        name="Test API",
        type="api",
        frequency="hourly",
        time="12:00:00",
        config={
            "url": "https://api.example.com",
            "auth": {"type": "bearer", "token": "token"},
        },
    )


@pytest.fixture
def org_id():
    """Fixture for organization ID."""
    return "org_123"


@pytest.fixture
def connection_id():
    """Fixture for connection ID."""
    return "conn_123"


@pytest.mark.asyncio
async def test_update_organization_health_success(connection_manager):
    """Test successful update of organization health status."""
    with (
        patch.object(connection_manager, "get_organization", AsyncMock()),
        patch.object(connection_manager.data, "update_document", AsyncMock()),
        patch.object(connection_manager, "logger", MagicMock()),
    ):
        await connection_manager.update_organization_health("org_123", True)

        connection_manager.get_organization.assert_awaited_once_with("org_123")
        connection_manager.data.update_document.assert_awaited_once_with(
            "organizations", "org_123", {"status": "healthy"}
        )
        connection_manager.logger.info.assert_called_once_with(
            "Updated status for org org_123 to healthy"
        )


@pytest.mark.asyncio
async def test_update_organization_health_failure():
    """Test update failure when organization does not exist."""
    manager = ConnectionManager()

    with (
        patch.object(
            manager,
            "get_organization",
            AsyncMock(side_effect=Exception("Org not found")),
        ),
        patch.object(manager, "data", MagicMock(update_document=AsyncMock())),
        patch.object(manager, "logger", MagicMock()),
    ):
        await manager.update_organization_health("org_123", False)

        manager.get_organization.assert_awaited_once_with("org_123")
        manager.data.update_document.assert_not_awaited()
        manager.logger.error.assert_called_once_with(
            "Failed to update organization status: Org not found"
        )


@pytest.mark.asyncio
async def test_get_organization_success(connection_manager):
    """Test successful retrieval of organization."""
    mock_org = {"id": "org_123", "name": "Test Org"}

    with patch.object(
        connection_manager.data, "get_doc_properties", AsyncMock(return_value=mock_org)
    ):
        result = await connection_manager.get_organization("org_123")

        connection_manager.data.get_doc_properties.assert_awaited_once_with(
            "organizations", "org_123"
        )
        assert result == mock_org


@pytest.mark.asyncio
async def test_get_organization_other_error():
    """Test unknown error raises ConnectionTestException."""
    manager = ConnectionManager()

    with (
        patch.object(
            manager,
            "data",
            MagicMock(get_doc_properties=AsyncMock(side_effect=Exception("DB down"))),
        ),
        patch.object(manager, "logger", MagicMock()),
    ):
        with pytest.raises(ConnectionTestException) as exc_info:
            await manager.get_organization("org_crash")

        assert "Failed to retrieve organization" in str(exc_info.value)
        manager.logger.error.assert_called_once_with(
            "Error retrieving organization: DB down"
        )


@pytest.mark.asyncio
async def test_invalid_credentials_exception_in_test_connection_by_id(
    connection_manager, mock_organization_and_connection
):
    """Test test_connection_by_id handles InvalidCredentialsException correctly."""
    org_id = "org_123"
    connection_id = "conn_1"

    with (
        patch.object(
            connection_manager,
            "test_connection",
            AsyncMock(side_effect=InvalidCredentialsException("Invalid")),
        ),
        patch.object(
            connection_manager, "add_connection_error", AsyncMock()
        ) as mock_add_error,
        patch.object(
            connection_manager, "update_organization_health", AsyncMock()
        ) as mock_update_health,
    ):
        with pytest.raises(InvalidCredentialsException):
            await connection_manager.test_connection_by_id(org_id, connection_id)

        mock_add_error.assert_awaited_once_with(connection_id, "Invalid credentials")
        mock_update_health.assert_awaited_once_with(org_id, False)


@pytest.mark.asyncio
async def test_connection_not_found_exception_in_test_connection_by_id(
    connection_manager, mock_organization_and_connection
):
    """Test test_connection_by_id handles ConnectionNotFoundException correctly."""
    org_id = "org_123"
    connection_id = "conn_1"

    with (
        patch.object(
            connection_manager,
            "test_connection",
            AsyncMock(side_effect=ConnectionNotFoundException("Not found")),
        ),
        patch.object(
            connection_manager, "add_connection_error", AsyncMock()
        ) as mock_add_error,
        patch.object(
            connection_manager, "update_organization_health", AsyncMock()
        ) as mock_update_health,
    ):
        with pytest.raises(ConnectionNotFoundException):
            await connection_manager.test_connection_by_id(org_id, connection_id)

        mock_add_error.assert_not_awaited()
        mock_update_health.assert_awaited_once_with(org_id, False)


@pytest.mark.asyncio
async def test_test_api_connection_unauthorized(connection_manager):
    """Test API connection with unauthorized token raises exception."""
    api_config = APIConfig(
        url="https://api.example.com/protected",
        auth={"type": "bearer", "token": "valid_token"},
    )

    with (
        patch.object(
            connection_manager,
            "_validate_url",
            return_value="https://api.example.com/protected",
        ),
        patch("socket.gethostbyname", return_value="93.184.216.34"),
        patch("app.managers.connections.APIClient") as mock_client_class,
    ):
        mock_client = mock_client_class.return_value
        mock_response = MagicMock()
        mock_response.status_code = 401
        mock_client._request = AsyncMock(return_value=mock_response)
        mock_client.close = AsyncMock()

        with pytest.raises(InvalidCredentialsException) as exc_info:
            await connection_manager._test_api_connection(api_config)

        assert "Invalid API credentials" in str(exc_info.value)


@pytest.mark.asyncio
async def test_public_api_connection(connection_manager):
    """Test successful connection to public API without authentication."""
    api_config = APIConfig(
        url="https://api.example.com/public",
        auth={"type": "none"},
    )

    with (
        patch.object(
            connection_manager,
            "_validate_url",
            return_value="https://api.example.com/public",
        ),
        patch("socket.gethostbyname", return_value="93.184.216.34"),
        patch("app.managers.connections.APIClient") as mock_client_class,
    ):
        mock_client = mock_client_class.return_value
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_client._request = AsyncMock(return_value=mock_response)
        mock_client.close = AsyncMock()

        result = await connection_manager._test_api_connection(api_config)
        assert result.success is True


@pytest.mark.asyncio
async def test_test_api_connection_custom_probe_with_api_key(connection_manager):
    """Test custom API probe request construction with query API key auth."""
    api_config = APIConfig(
        url="https://api.example.com/v1",
        headers={"Accept": "application/json"},
        auth={
            "type": "api_key",
            "placement": "query",
            "name": "api_key",
            "key": "secret",
        },
        test={
            "method": "POST",
            "path": "health",
            "query": {"verbose": True},
            "headers": {"X-Test": "yes"},
            "body": {"ping": True},
            "timeout_seconds": 5,
            "expected_statuses": [204],
        },
    )

    with (
        patch.object(
            connection_manager,
            "_validate_url",
            return_value="https://api.example.com/v1",
        ),
        patch("socket.gethostbyname", return_value="93.184.216.34"),
        patch("app.managers.connections.APIClient") as mock_client_class,
    ):
        mock_client = mock_client_class.return_value
        mock_response = MagicMock()
        mock_response.status_code = 204
        mock_client._request = AsyncMock(return_value=mock_response)
        mock_client.close = AsyncMock()

        result = await connection_manager._test_api_connection(api_config)

        assert result.success is True
        mock_client._request.assert_awaited_once_with(
            "POST",
            "/v1/health",
            params={"verbose": True, "api_key": "secret"},
            headers={"Accept": "application/json", "X-Test": "yes"},
            data={"ping": True},
            timeout=5,
            raise_for_status=False,
        )


@pytest.mark.asyncio
async def test_test_api_connection_oauth2_success_no_probe(connection_manager):
    """OAuth2 without config.test returns success on valid token response."""
    api_config = APIConfig(
        url="https://api.example.com",
        auth={
            "type": "oauth2_client_credentials",
            "token_url": "https://auth.example.com/oauth/token",
            "client_id": "client",
            "client_secret": "secret",
        },
    )

    with (
        patch.object(
            connection_manager,
            "_validate_url",
            return_value="https://auth.example.com/oauth/token",
        ),
        patch("httpx.AsyncClient.post") as mock_post,
    ):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {
            "access_token": "valid-token",
            "token_type": "bearer",
        }
        mock_post.return_value = mock_resp

        result = await connection_manager._test_api_connection(api_config)

    assert result.success is True
    assert "OAuth2 token acquisition successful" in result.message
    mock_post.assert_called_once()
    args, kwargs = mock_post.call_args
    assert args[0] == "https://auth.example.com/oauth/token"
    assert kwargs["data"]["grant_type"] == "client_credentials"


@pytest.mark.asyncio
async def test_test_api_connection_oauth2_success_with_probe(connection_manager):
    """OAuth2 with config.test probes the API using the acquired token."""
    api_config = APIConfig(
        url="https://api.example.com",
        auth={
            "type": "oauth2_client_credentials",
            "token_url": "https://auth.example.com/oauth/token",
            "client_id": "client",
            "client_secret": "secret",
        },
        test={
            "path": "/health",
            "method": "GET",
            "expected_statuses": [200],
        },
    )

    with (
        patch.object(
            connection_manager,
            "_validate_url",
            side_effect=[
                "https://auth.example.com/oauth/token",
                "https://api.example.com",
            ],
        ),
        patch("httpx.AsyncClient.post") as mock_post,
        patch("app.managers.connections.APIClient") as mock_api_client_class,
    ):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {
            "access_token": "valid-token",
            "token_type": "bearer",
        }
        mock_post.return_value = mock_resp

        mock_api_client_inst = mock_api_client_class.return_value
        mock_api_resp = MagicMock()
        mock_api_resp.status_code = 200
        mock_api_client_inst._request = AsyncMock(return_value=mock_api_resp)
        mock_api_client_inst.close = AsyncMock()

        result = await connection_manager._test_api_connection(api_config)

    assert result.success is True
    mock_post.assert_called_once()
    mock_api_client_inst._request.assert_awaited_once()
    request_kwargs = mock_api_client_inst._request.call_args[1]
    assert request_kwargs["headers"]["Authorization"] == "Bearer valid-token"


@pytest.mark.asyncio
async def test_test_api_connection_oauth2_401_error(connection_manager):
    """OAuth2 token endpoint 401 maps to InvalidCredentialsException."""
    api_config = APIConfig(
        url="https://api.example.com",
        auth={
            "type": "oauth2_client_credentials",
            "token_url": "https://auth.example.com/oauth/token",
            "client_id": "client",
            "client_secret": "wrong",
        },
    )

    with (
        patch.object(
            connection_manager,
            "_validate_url",
            return_value="https://auth.example.com/oauth/token",
        ),
        patch("httpx.AsyncClient.post") as mock_post,
    ):
        mock_resp = MagicMock()
        mock_resp.status_code = 401
        error = httpx.HTTPStatusError(
            "Unauthorized", request=MagicMock(), response=mock_resp
        )
        mock_resp.raise_for_status.side_effect = error
        mock_post.return_value = mock_resp

        with pytest.raises(
            InvalidCredentialsException, match="Invalid OAuth2 client credentials"
        ):
            await connection_manager._test_api_connection(api_config)


@pytest.mark.asyncio
async def test_private_ip_blocked(connection_manager):
    """Test connection to private IP address is blocked."""
    api_config = APIConfig(
        url="http://192.168.1.1",
        auth={"type": "bearer", "token": "valid_token"},
    )

    with (
        patch("socket.gethostbyname", return_value="192.168.1.1"),
        pytest.raises(ConnectionTestException) as exc_info,
    ):
        await connection_manager._test_api_connection(api_config)

    assert "private IP" in str(exc_info.value)


@pytest.mark.asyncio
async def test_get_connection_not_found(connection_manager):
    """Test connection not found (404 error)."""
    mock_error = httpx.HTTPStatusError(
        "Not found", request=MagicMock(), response=MagicMock(status_code=404)
    )
    connection_manager.data.get_doc_properties = AsyncMock(side_effect=mock_error)

    with pytest.raises(ConnectionNotFoundException) as exc_info:
        await connection_manager.get_connection("invalid_id")

    assert "invalid_id" in str(exc_info.value)
    connection_manager.logger.error.assert_called_with(
        "Connection not found: invalid_id"
    )


@pytest.mark.asyncio
async def test_get_connection_http_error(connection_manager):
    """Test non-404 HTTP error."""
    mock_error = httpx.HTTPStatusError(
        "Server error",
        request=MagicMock(),
        response=MagicMock(status_code=500, text="Internal server error"),
    )
    connection_manager.data.get_doc_properties = AsyncMock(side_effect=mock_error)

    with pytest.raises(ConnectionTestException) as exc_info:
        await connection_manager.get_connection("doc123")

    assert "Failed to retrieve connection" in str(exc_info.value)
    connection_manager.logger.error.assert_called_with(
        "HTTP error retrieving connection: Internal server error"
    )


@pytest.mark.asyncio
async def test_get_connection_data_service_unavailable(connection_manager):
    """Test DataServiceUnavailable exception ."""
    connection_manager.data.get_doc_properties = AsyncMock(
        side_effect=DataServiceUnavailable("Service down")
    )

    with pytest.raises(ConnectionTestException) as exc_info:
        await connection_manager.get_connection("doc123")

    assert "Connection service unavailable" in str(exc_info.value)
    connection_manager.logger.error.assert_called_with(
        "Data service unavailable: Service down"
    )


@pytest.mark.asyncio
async def test_get_connection_unexpected_error(connection_manager):
    """Test unexpected exception ."""
    connection_manager.data.get_doc_properties = AsyncMock(
        side_effect=ValueError("Unexpected error")
    )

    with pytest.raises(ConnectionTestException) as exc_info:
        await connection_manager.get_connection("doc123")

    assert "Failed to retrieve connection" in str(exc_info.value)
    connection_manager.logger.exception.assert_called_with(
        "Unexpected error retrieving connection: Unexpected error"
    )


@pytest.mark.asyncio
async def test__get_database_version_postgres(connection_manager):
    """Test PostgreSQL version retrieval."""
    with patch(
        "app.managers.connections.database_service.scalar",
        new=AsyncMock(return_value="PostgreSQL 15.3"),
    ):
        result = await connection_manager._get_database_version(
            "postgres", {"host": "localhost"}
        )
        assert "PostgreSQL" in result


@pytest.mark.asyncio
async def test__get_database_version_mysql(connection_manager):
    """Test MySQL version retrieval."""
    with patch(
        "app.managers.connections.database_service.scalar",
        new=AsyncMock(return_value="8.0.35"),
    ):
        result = await connection_manager._get_database_version(
            "mysql", {"host": "localhost"}
        )
        assert "8.0" in result


@pytest.mark.asyncio
async def test__get_database_version_sqlite(connection_manager):
    """Test SQLite version retrieval."""
    with patch(
        "app.managers.connections.database_service.scalar",
        new=AsyncMock(return_value="3.42.0"),
    ):
        result = await connection_manager._get_database_version(
            "sqlite", {"host": "localhost"}
        )
        assert "3.42" in result


@pytest.mark.asyncio
async def test__get_database_version_mssql(connection_manager):
    """Test MSSQL version retrieval."""
    with patch(
        "app.managers.connections.database_service.scalar",
        new=AsyncMock(return_value="Microsoft SQL Server 2022"),
    ):
        result = await connection_manager._get_database_version(
            "mssql", {"host": "localhost"}
        )
        assert "Microsoft" in result


@pytest.mark.asyncio
async def test__get_database_version_failure(connection_manager):
    """Test database version retrieval failure."""
    with (
        patch(
            "app.managers.connections.database_service.scalar",
            new=AsyncMock(side_effect=Exception("DB error")),
        ),
        pytest.raises(ConnectionError),
    ):
        await connection_manager._get_database_version("postgres", {})


@pytest.mark.asyncio
async def test_validate_bearer_token_valid(connection_manager):
    """Test valid bearer token validation."""
    connection_manager._validate_bearer_token({"Authorization": "Bearer valid_token"})


@pytest.mark.asyncio
async def test_validate_bearer_token_invalid(connection_manager):
    """Test invalid bearer token validation."""
    with pytest.raises(InvalidCredentialsException):
        connection_manager._validate_bearer_token({"Authorization": "Invalid token"})


@pytest.mark.asyncio
async def test_validate_bearer_token_missing(connection_manager):
    """Test missing bearer token validation."""
    with pytest.raises(InvalidCredentialsException):
        connection_manager._validate_bearer_token({})


@pytest.mark.asyncio
async def test_validate_basic_auth_valid(connection_manager):
    """Test valid basic auth validation."""
    connection_manager._validate_basic_auth({"Authorization": "Basic dXNlcjpwYXNz"})


@pytest.mark.asyncio
async def test_validate_basic_auth_invalid(connection_manager):
    """Test invalid basic auth validation."""
    with pytest.raises(InvalidCredentialsException):
        connection_manager._validate_basic_auth({"Authorization": "Invalid auth"})


@pytest.mark.asyncio
async def test_validate_basic_auth_missing(connection_manager):
    """Test missing basic auth validation."""
    with pytest.raises(InvalidCredentialsException):
        connection_manager._validate_basic_auth({})


@pytest.mark.asyncio
async def test_test_connection_unsupported_type(connection_manager):
    """Test connection with unsupported type."""
    with pytest.raises(ValidationError):
        ConnectionCreateRequest(
            name="Invalid",
            type="unsupported",
            frequency="daily",
            time="00:00:00",
            config={"host": "localhost"},
        )


@pytest.mark.asyncio
async def test_get_connection_settings_empty(connection_manager):
    """Test retrieving empty connection settings."""
    connection_manager.es_store.list_connection_settings = AsyncMock(return_value=[])
    with patch.object(connection_manager, "_use_relational_db", return_value=False):
        result = await connection_manager.get_connection_settings()

    assert result == []


@pytest.mark.asyncio
async def test_update_organization_health_not_found(connection_manager):
    """Test updating health for non-existent organization."""
    with patch.object(
        connection_manager,
        "get_organization",
        new=AsyncMock(side_effect=ConnectionNotFoundException),
    ):
        await connection_manager.update_organization_health("invalid_org", True)
        connection_manager.data.update_document.assert_not_called()


@pytest.mark.asyncio
async def test_remove_connection_error_not_found(connection_manager):
    """Test removing error from non-existent connection."""
    with patch.object(
        connection_manager,
        "get_connection",
        new=AsyncMock(side_effect=ConnectionNotFoundException),
    ):
        await connection_manager.remove_connection_error("invalid_conn")
        connection_manager.data.update_document.assert_not_called()


@pytest.mark.asyncio
async def test_add_connection_error_not_found(connection_manager):
    """Test adding error to non-existent connection."""
    with patch.object(
        connection_manager,
        "get_connection",
        new=AsyncMock(side_effect=ConnectionNotFoundException),
    ):
        await connection_manager.add_connection_error("invalid_conn", "Error")
        connection_manager.data.update_document.assert_not_called()


@pytest.mark.asyncio
async def test_connection_manager_init(monkeypatch):
    """Test ConnectionManager initialization."""
    monkeypatch.setenv("CONNECTION_SECRET_KEY", "test_secret_key")
    manager = ConnectionManager()
    assert manager.index_name == "connections"
    assert manager.configuration_index_name == "connection_configurations"
    assert manager.organization_index_name == "organizations"
    assert manager.crypto is not None


@pytest.mark.asyncio
async def test_encrypt_decrypt_api_headers_with_none(connection_manager):
    """Test encryption/decryption with None headers."""
    data = {"type": "api", "config": {"headers": None}}
    encrypted = connection_manager._encrypt_sensitive_fields(data.copy())
    assert encrypted["config"]["headers"] is None

    decrypted = connection_manager._decrypt_sensitive_fields(encrypted.copy())
    assert decrypted["config"]["headers"] is None


@pytest.mark.asyncio
async def test_validate_url_with_valid_public_ip(connection_manager):
    """Test URL validation with valid public IP."""
    safe_url = connection_manager._validate_url("https://8.8.8.8")
    assert safe_url == "https://8.8.8.8"


@pytest.mark.asyncio
async def test_validate_url_with_invalid_scheme(connection_manager):
    """Test URL validation with invalid scheme."""
    with pytest.raises(ConnectionTestException) as exc_info:
        connection_manager._validate_url("ftp://example.com")
    assert "Invalid URL scheme: ftp" in str(exc_info.value)


@pytest.mark.asyncio
async def test_resolves_to_private_ip_with_loopback(connection_manager):
    """Test private IP detection with loopback address."""
    with patch("socket.gethostbyname", return_value="127.0.0.1"):
        assert connection_manager._resolves_to_private_ip("localhost") is True
    with patch("socket.gethostbyname", return_value="8.8.8.8"):
        assert connection_manager._resolves_to_private_ip("google.com") is False


@pytest.mark.asyncio
async def test_resolves_to_private_ip_with_link_local(connection_manager):
    """Test private IP detection with link-local address."""
    with patch("socket.gethostbyname", return_value="169.254.0.1"):
        assert connection_manager._resolves_to_private_ip("local") is True


@pytest.mark.asyncio
async def test_test_api_connection_500(connection_manager):
    """Test API connection with 500 error."""
    api_config = APIConfig(
        url="https://api.example.com/error",
        auth={"type": "bearer", "token": "valid_token"},
    )

    with (
        patch.object(
            connection_manager,
            "_validate_url",
            return_value="https://api.example.com/error",
        ),
        patch("socket.gethostbyname", return_value="93.184.216.34"),
        patch("app.managers.connections.APIClient") as mock_client_class,
    ):
        mock_client = mock_client_class.return_value
        mock_response = MagicMock()
        mock_response.status_code = 500
        mock_response.request = MagicMock()
        mock_client._request = AsyncMock(return_value=mock_response)
        mock_client.close = AsyncMock()

        with pytest.raises(ConnectionTestException, match="HTTP error 500"):
            await connection_manager._test_api_connection(api_config)


@pytest.mark.asyncio
async def test_test_sql_connection_success_with_no_version(connection_manager):
    """Test SQL connection success when version query returns None."""
    config = SQLConfig(
        host="localhost", port=5432, user="admin", password="secret", database="main"
    )

    with (
        patch(
            "app.managers.connections.database_service.scalar",
            new=AsyncMock(return_value=None),
        ),
        patch.object(
            connection_manager, "_check_claims_data", new=AsyncMock(return_value=True)
        ),
    ):
        result = await connection_manager._test_sql_connection("postgres", config)
        assert result.success is True
        assert result.version is None
        assert result.latency is not None


@pytest.mark.asyncio
async def test_update_connection_failure_1(connection_manager, sql_connection_request):
    """Test update failure when data service fails."""
    connection_manager.data.update_document = AsyncMock(
        side_effect=RuntimeError("Update failed")
    )
    with pytest.raises(RuntimeError):
        await connection_manager.update_connection("conn_1", sql_connection_request)


@pytest.mark.asyncio
async def test_delete_connection_failure(connection_manager):
    """Test delete failure when data service fails."""
    connection_manager.data.delete_document = AsyncMock(
        side_effect=RuntimeError("Delete failed")
    )
    with pytest.raises(RuntimeError):
        await connection_manager.delete_connection("conn_1")


@pytest.mark.asyncio
async def test_test_connection_by_id_connection_not_found(connection_manager):
    """Test connection test when connection not found."""
    with (
        patch.object(
            connection_manager,
            "get_connection",
            new=AsyncMock(side_effect=ConnectionNotFoundException),
        ),
        patch.object(connection_manager, "get_organization", AsyncMock()),
        pytest.raises(ConnectionNotFoundException),
    ):
        await connection_manager.test_connection_by_id("org_1", "invalid_conn")


@pytest.mark.asyncio
async def test_add_connection_error_failure(connection_manager):
    """Test adding connection error when update fails."""
    with (
        patch.object(connection_manager, "get_connection", new=AsyncMock()),
        patch.object(
            connection_manager.data,
            "update_document",
            new=AsyncMock(side_effect=Exception("Update failed")),
        ),
    ):
        await connection_manager.add_connection_error("conn_1", "Test error")


@pytest.mark.asyncio
async def test_remove_connection_error_failure(connection_manager):
    """Test removing connection error when update fails."""
    with (
        patch.object(connection_manager, "get_connection", new=AsyncMock()),
        patch.object(
            connection_manager.data,
            "update_document",
            new=AsyncMock(side_effect=Exception("Update failed")),
        ),
    ):
        await connection_manager.remove_connection_error("conn_1")


@pytest.mark.asyncio
async def test_update_organization_health_failure_1(connection_manager):
    """Test organization health update failure."""
    with (
        patch.object(
            connection_manager,
            "get_organization",
            new=AsyncMock(return_value={"id": "org_1"}),
        ),
        patch.object(
            connection_manager.data,
            "update_document",
            new=AsyncMock(side_effect=Exception("Update failed")),
        ),
    ):
        await connection_manager.update_organization_health("org_1", True)


@pytest.mark.asyncio
async def test_get_connection_injects_discriminator_and_decrypts_fields():
    """Test that the get_connection method injectss."""
    manager = ConnectionManager()

    manager.logger = MagicMock()
    manager._decrypt_sensitive_fields = lambda props: props

    doc_id = "test-id"
    raw_properties = {
        "name": "Test Connection",
        "type": "sql",
        "frequency": "daily",
        "time": "12:00:00",
        "config": {
            "host": "localhost",
            "port": 5432,
            "user": "admin",
            "password": "secret",
            "database": "db",
        },
        "created_at": None,
        "updated_at": None,
        "error": None,
    }

    manager.data = MagicMock()
    manager.data.get_doc_properties = AsyncMock(
        return_value={"properties": raw_properties}
    )

    conn = await manager.get_connection(doc_id)

    assert isinstance(conn, Connection)
    assert conn.config.type == "sql"


@pytest.mark.asyncio
@patch(
    "app.managers.connections.ConnectionManager._validate_url",
    return_value="https://safe.example.com",
)
@patch("app.managers.connections.APIClient")
async def test_test_api_connection_http_errors(mock_async_client, mock_validate_url):
    """Test API connection error handling with various HTTP status codes."""
    manager = ConnectionManager()
    manager.crypto = MagicMock()

    config = APIConfig(
        url="https://api.example.com",
        auth={"type": "bearer", "token": "valid_token"},
    )

    mock_client = mock_async_client.return_value
    mock_client._request = AsyncMock()
    mock_client.close = AsyncMock()

    test_cases = [
        (403, InvalidCredentialsException, "Forbidden - check permissions"),
        (404, ConnectionNotFoundException, "Endpoint not found"),
        (500, ConnectionTestException, "HTTP error 500"),
    ]

    for status_code, expected_exception, expected_message in test_cases:
        mock_response = MagicMock()
        mock_response.status_code = status_code
        mock_client._request.side_effect = httpx.HTTPStatusError(
            message=f"{status_code} Error",
            request=MagicMock(),
            response=mock_response,
        )

        with pytest.raises(expected_exception) as exc_info:
            await manager._test_api_connection(config)

        assert expected_message in str(exc_info.value)


@pytest.mark.asyncio
async def test_test_sql_connection_success_with_claims_data(connection_manager):
    """Test SQL connection success when claims data is present."""
    config = SQLConfig(
        host="localhost", port=5432, user="admin", password="secret", database="main"
    )

    with (
        patch(
            "app.managers.connections.database_service.scalar",
            new=AsyncMock(return_value="PostgreSQL 14.0"),
        ),
        patch.object(
            connection_manager, "_check_claims_data", new=AsyncMock(return_value=True)
        ),
    ):
        result = await connection_manager._test_sql_connection("postgres", config)
        assert result.success is True
        assert "claims data verified" in result.message
        assert result.version == "PostgreSQL 14.0"
        assert result.latency is not None


@pytest.mark.asyncio
async def test_test_sql_connection_fails_with_no_claims_data(connection_manager):
    """Test SQL connection returns failure when no claims data is found."""
    config = SQLConfig(
        host="localhost", port=5432, user="admin", password="secret", database="main"
    )

    with (
        patch(
            "app.managers.connections.database_service.scalar",
            new=AsyncMock(return_value="PostgreSQL 14.0"),
        ),
        patch.object(
            connection_manager, "_check_claims_data", new=AsyncMock(return_value=False)
        ),
    ):
        with pytest.raises(ConnectionTestException) as exc_info:
            await connection_manager._test_sql_connection("postgres", config)

        assert "Unable to verify claims data in the database" in str(exc_info.value)


@pytest.mark.asyncio
async def test_check_claims_data_returns_true_when_tables_exist(connection_manager):
    """Test _check_claims_data returns True when claims tables exist."""
    config = {
        "host": "localhost",
        "port": 5432,
        "user": "admin",
        "password": "secret",
        "database": "main",
    }

    with patch(
        "app.managers.connections.database_service.scalar",
        new=AsyncMock(return_value=5),
    ):
        result = await connection_manager._check_claims_data("postgres", config)
        assert result is True


@pytest.mark.asyncio
async def test_check_claims_data_returns_false_when_no_tables_exist(connection_manager):
    """Test _check_claims_data returns False when no claims tables exist."""
    config = {
        "host": "localhost",
        "port": 5432,
        "user": "admin",
        "password": "secret",
        "database": "main",
    }

    with patch(
        "app.managers.connections.database_service.scalar",
        new=AsyncMock(return_value=0),
    ):
        result = await connection_manager._check_claims_data("postgres", config)
        assert result is False


@pytest.mark.asyncio
async def test_check_claims_data_returns_true_on_exception(connection_manager):
    """Test _check_claims_data returns True when an exception occurs."""
    config = {
        "host": "localhost",
        "port": 5432,
        "user": "admin",
        "password": "secret",
        "database": "main",
    }

    with patch(
        "app.managers.connections.database_service.scalar",
        new=AsyncMock(side_effect=Exception("Database error")),
    ):
        result = await connection_manager._check_claims_data("postgres", config)
        assert result is True


@pytest.mark.asyncio
@pytest.mark.parametrize("dialect", ["postgres", "sqlite", "mysql", "mariadb", "mssql"])
async def test_check_claims_data_with_different_dialects(connection_manager, dialect):
    """Test _check_claims_data works with different database dialects."""
    config = {
        "host": "localhost",
        "port": 5432,
        "user": "admin",
        "password": "secret",
        "database": "main",
    }

    with patch(
        "app.managers.connections.database_service.scalar",
        new=AsyncMock(return_value=3),
    ):
        result = await connection_manager._check_claims_data(dialect, config)
        assert result is True


@pytest.mark.asyncio
async def test_check_claims_data_with_unsupported_dialect(connection_manager):
    """Test _check_claims_data returns False for unsupported dialects."""
    config = {
        "host": "localhost",
        "port": 5432,
        "user": "admin",
        "password": "secret",
        "database": "main",
    }

    result = await connection_manager._check_claims_data("unsupported_dialect", config)
    assert result is False


@pytest.mark.asyncio
async def test_test_sql_connection_query_timeout(
    connection_manager, sql_connection_request_dict
):
    """Test SQL connection handles a claims-check exception as ConnectionTestException.

    Previously this tested a timeout in the (now-removed) separate version query.
    After merging the version query into the connectivity probe, the equivalent
    path for a post-connectivity failure is the claims-check exception handler.
    """
    config_dict = sql_connection_request_dict["config"]
    config = SQLConfig(**config_dict)

    with (
        patch(
            "app.managers.connections.database_service.scalar",
            new=AsyncMock(return_value="SQL Server 2022"),
        ),
        patch.object(
            connection_manager,
            "_check_claims_data",
            new=AsyncMock(side_effect=Exception("claims query timed out")),
        ),
    ):
        with pytest.raises(ConnectionTestException) as exc_info:
            await connection_manager._test_sql_connection("sql", config)
        assert "Unable to verify claims data in the database" in str(exc_info.value)


@pytest.mark.asyncio
async def test_timeout_set_and_reset(connection_manager, sql_connection_request_dict):
    """Test that timeout is properly set and reset."""
    config_dict = sql_connection_request_dict["config"]
    config = SQLConfig(**config_dict)

    original_timeout = 30
    with patch("app.managers.connections.database_service") as mock_db_service:
        mock_db_service.timeout = original_timeout
        mock_db_service.scalar = AsyncMock(return_value="SQL Server 2022")

        with patch.object(
            connection_manager,
            "_check_claims_data",
            new=AsyncMock(return_value=True),
        ):
            result = await connection_manager._test_sql_connection("sql", config)

            assert mock_db_service.timeout == original_timeout
            assert result.success is True


@pytest.mark.asyncio
async def test_timeout_exception_handling(
    connection_manager, sql_connection_request_dict
):
    """Test that timeout is reset even when an exception occurs."""
    config_dict = sql_connection_request_dict["config"]
    config = SQLConfig(**config_dict)

    original_timeout = 5
    with patch("app.managers.connections.database_service") as mock_db_service:
        mock_db_service.timeout = original_timeout
        mock_db_service.scalar = AsyncMock(side_effect=Exception("Test error"))

        with suppress(Exception):
            await connection_manager._test_sql_connection("sql", config)

        assert mock_db_service.timeout == original_timeout


@pytest.mark.asyncio
async def test_connection_not_found_with_not_found_message(
    connection_manager, sql_connection_request_dict
):
    """Test ConnectionNotFoundException for 'not found' error messages."""
    config_dict = sql_connection_request_dict["config"]
    config = SQLConfig(**config_dict)

    with patch(
        "app.managers.connections.database_service.scalar",
        new=AsyncMock(side_effect=Exception("database not found")),
    ):
        with pytest.raises(ConnectionNotFoundException) as exc_info:
            await connection_manager._test_sql_connection("postgres", config)
        assert "Database host or database not found" in str(exc_info.value)


@pytest.mark.asyncio
async def test_connection_not_found_with_does_not_exist_message(
    connection_manager, sql_connection_request_dict
):
    """Test ConnectionNotFoundException for 'does not exist' error messages."""
    config_dict = sql_connection_request_dict["config"]
    config = SQLConfig(**config_dict)

    with patch(
        "app.managers.connections.database_service.scalar",
        new=AsyncMock(side_effect=Exception("table does not exist")),
    ):
        with pytest.raises(ConnectionNotFoundException) as exc_info:
            await connection_manager._test_sql_connection("postgres", config)
        assert "Database host or database not found" in str(exc_info.value)


@pytest.mark.asyncio
async def test_connection_not_found_with_resolve_message(
    connection_manager, sql_connection_request_dict
):
    """Test ConnectionNotFoundException for 'resolve' error messages."""
    config_dict = sql_connection_request_dict["config"]
    config = SQLConfig(**config_dict)

    with patch(
        "app.managers.connections.database_service.scalar",
        new=AsyncMock(side_effect=Exception("could not resolve hostname")),
    ):
        with pytest.raises(ConnectionNotFoundException) as exc_info:
            await connection_manager._test_sql_connection("postgres", config)
        assert "Database host not found" in str(exc_info.value)


@pytest.mark.asyncio
async def test_connection_not_found_with_name_resolution_message(
    connection_manager, sql_connection_request_dict
):
    """Test ConnectionNotFoundException for 'name resolution' error messages."""
    config_dict = sql_connection_request_dict["config"]
    config = SQLConfig(**config_dict)

    with patch(
        "app.managers.connections.database_service.scalar",
        new=AsyncMock(side_effect=Exception("name resolution failed")),
    ):
        with pytest.raises(ConnectionNotFoundException) as exc_info:
            await connection_manager._test_sql_connection("postgres", config)
        assert "Database host not found" in str(exc_info.value)


@pytest.mark.asyncio
async def test_test_connection_by_id_unavailable_exception(connection_manager):
    """Test ConnectionUnavailableException handling in test_connection_by_id."""
    org_id = "org-123"
    connection_id = "conn-456"

    sample_connection = Connection(
        id=connection_id,
        name="Test Connection",
        type="sql",
        frequency="daily",
        time="03:00:00",
        config=SQLConfig(
            host="localhost",
            port=5432,
            user="admin",
            password="secret",
            database="main",
        ),
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
    )

    with (
        patch.object(connection_manager, "get_organization", new=AsyncMock()),
        patch.object(
            connection_manager,
            "get_connection",
            new=AsyncMock(return_value=sample_connection),
        ),
        patch.object(
            connection_manager,
            "test_connection",
            new=AsyncMock(
                side_effect=ConnectionUnavailableException("Connection unavailable")
            ),
        ),
        patch.object(connection_manager, "add_connection_error", new=AsyncMock()),
        patch.object(connection_manager, "update_organization_health", new=AsyncMock()),
    ):
        with pytest.raises(ConnectionUnavailableException):
            await connection_manager.test_connection_by_id(org_id, connection_id)

        connection_manager.add_connection_error.assert_called_once_with(
            connection_id,
            "Connection unavailable (host/port may be wrong)",
        )
        connection_manager.update_organization_health.assert_called_once_with(
            org_id,
            False,
        )


@pytest.mark.asyncio
async def test_remove_connection_error_updates_fields(connection_manager):
    """Test that remove_connection_error updates correct fields."""
    connection_id = "conn_123"

    with (
        patch.object(connection_manager, "get_connection", AsyncMock()),
        patch.object(
            connection_manager.data, "update_document", AsyncMock()
        ) as mock_update,
    ):
        await connection_manager.remove_connection_error(connection_id)

        mock_update.assert_awaited_once()
        call_args = mock_update.call_args
        update_data = call_args[0][2]

        assert "updated_at" in update_data
        assert "error" in update_data
        assert update_data["error"] is None


@pytest.mark.asyncio
async def test_add_connection_error_updates_fields(connection_manager):
    """Test that add_connection_error updates correct fields."""
    connection_id = "conn_123"
    error_details = "Test error message"

    with (
        patch.object(connection_manager, "get_connection", AsyncMock()),
        patch.object(
            connection_manager.data, "update_document", AsyncMock()
        ) as mock_update,
    ):
        await connection_manager.add_connection_error(connection_id, error_details)

        mock_update.assert_awaited_once()
        call_args = mock_update.call_args
        update_data = call_args[0][2]

        assert "updated_at" in update_data
        assert "error" in update_data
        assert update_data["error"] == error_details


@pytest.mark.asyncio
async def test_test_connection_by_id_success_flow(
    connection_manager, mock_organization_and_connection
):
    """Test that successful connection test follows correct flow."""
    org_id = "org_123"
    connection_id = "conn_123"
    test_result = TestConnectionResult(success=True, message="OK")

    with (
        patch.object(
            connection_manager,
            "test_connection",
            AsyncMock(return_value=test_result),
        ),
        patch.object(
            connection_manager, "remove_connection_error", AsyncMock()
        ) as mock_remove_error,
        patch.object(
            connection_manager, "update_organization_health", AsyncMock()
        ) as mock_update_health,
    ):
        result = await connection_manager.test_connection_by_id(org_id, connection_id)

        assert result == test_result
        mock_remove_error.assert_awaited_once_with(connection_id)
        mock_update_health.assert_awaited_once_with(org_id, True)


@pytest.mark.asyncio
async def test_test_connection_by_id_failure_flow(
    connection_manager, mock_organization_and_connection
):
    """Test that failed connection test follows correct flow."""
    org_id = "org_123"
    connection_id = "conn_123"

    with (
        patch.object(
            connection_manager,
            "test_connection",
            AsyncMock(side_effect=ConnectionTestException("Test failed")),
        ),
        patch.object(
            connection_manager, "add_connection_error", AsyncMock()
        ) as mock_add_error,
        patch.object(
            connection_manager, "update_organization_health", AsyncMock()
        ) as mock_update_health,
    ):
        with pytest.raises(ConnectionTestException):
            await connection_manager.test_connection_by_id(org_id, connection_id)

        mock_add_error.assert_awaited_once_with(connection_id, "Connection test failed")
        mock_update_health.assert_awaited_once_with(org_id, False)


@pytest.mark.asyncio
async def test_test_connection_by_id_invalid_credentials_flow(
    connection_manager, mock_organization_and_connection
):
    """Test that invalid credentials error follows correct flow."""
    org_id = "org_123"
    connection_id = "conn_123"

    with (
        patch.object(
            connection_manager,
            "test_connection",
            AsyncMock(side_effect=InvalidCredentialsException("Invalid credentials")),
        ),
        patch.object(
            connection_manager, "add_connection_error", AsyncMock()
        ) as mock_add_error,
        patch.object(
            connection_manager, "update_organization_health", AsyncMock()
        ) as mock_update_health,
    ):
        with pytest.raises(InvalidCredentialsException):
            await connection_manager.test_connection_by_id(org_id, connection_id)

        mock_add_error.assert_awaited_once_with(connection_id, "Invalid credentials")
        mock_update_health.assert_awaited_once_with(org_id, False)


@pytest.mark.asyncio
async def test_test_connection_by_id_timeout_flow(
    connection_manager, mock_organization_and_connection
):
    """Test that connection timeout error follows correct flow."""
    org_id = "org_123"
    connection_id = "conn_123"

    with (
        patch.object(
            connection_manager,
            "test_connection",
            AsyncMock(side_effect=ConnectionTimeoutException("Timeout")),
        ),
        patch.object(
            connection_manager, "add_connection_error", AsyncMock()
        ) as mock_add_error,
        patch.object(
            connection_manager, "update_organization_health", AsyncMock()
        ) as mock_update_health,
    ):
        with pytest.raises(ConnectionTimeoutException):
            await connection_manager.test_connection_by_id(org_id, connection_id)

        mock_add_error.assert_awaited_once_with(connection_id, "Connection timed out")
        mock_update_health.assert_awaited_once_with(org_id, False)


@pytest.mark.asyncio
async def test_test_connection_by_id_unavailable_flow(
    connection_manager, mock_organization_and_connection
):
    """Test that connection unavailable error follows correct flow."""
    org_id = "org_123"
    connection_id = "conn_123"

    with (
        patch.object(
            connection_manager,
            "test_connection",
            AsyncMock(side_effect=ConnectionUnavailableException("Unavailable")),
        ),
        patch.object(
            connection_manager, "add_connection_error", AsyncMock()
        ) as mock_add_error,
        patch.object(
            connection_manager, "update_organization_health", AsyncMock()
        ) as mock_update_health,
    ):
        with pytest.raises(ConnectionUnavailableException):
            await connection_manager.test_connection_by_id(org_id, connection_id)

        mock_add_error.assert_awaited_once_with(
            connection_id, "Connection unavailable (host/port may be wrong)"
        )
        mock_update_health.assert_awaited_once_with(org_id, False)


@pytest.mark.asyncio
async def test_test_connection_by_id_connection_not_found_flow(
    connection_manager, mock_organization_and_connection
):
    """Test that connection not found error follows correct flow."""
    org_id = "org_123"
    connection_id = "conn_123"

    with (
        patch.object(
            connection_manager,
            "test_connection",
            AsyncMock(side_effect=ConnectionNotFoundException("Not found")),
        ),
        patch.object(
            connection_manager, "add_connection_error", AsyncMock()
        ) as mock_add_error,
        patch.object(
            connection_manager, "update_organization_health", AsyncMock()
        ) as mock_update_health,
    ):
        with pytest.raises(ConnectionNotFoundException):
            await connection_manager.test_connection_by_id(org_id, connection_id)

        mock_add_error.assert_not_awaited()
        mock_update_health.assert_awaited_once_with(org_id, False)


@pytest.mark.asyncio
async def test_test_connection_by_id_internal_error_flow(
    connection_manager, mock_organization_and_connection
):
    """Test that internal server error follows correct flow."""
    org_id = "org_123"
    connection_id = "conn_123"

    with (
        patch.object(
            connection_manager,
            "test_connection",
            AsyncMock(side_effect=Exception("Unexpected error")),
        ),
        patch.object(
            connection_manager, "add_connection_error", AsyncMock()
        ) as mock_add_error,
        patch.object(
            connection_manager, "update_organization_health", AsyncMock()
        ) as mock_update_health,
        patch.object(connection_manager, "logger", MagicMock()),
    ):
        with pytest.raises(ConnectionTestException):
            await connection_manager.test_connection_by_id(org_id, connection_id)

        mock_add_error.assert_awaited_once_with(connection_id, "Internal server error")
        mock_update_health.assert_awaited_once_with(org_id, False)
        connection_manager.logger.exception.assert_called_once_with(
            "Unexpected connection test error"
        )


@pytest.mark.asyncio
async def test_remove_connection_error_connection_not_found(connection_manager):
    """Test remove_connection_error when connection doesn't exist."""
    connection_id = "non_existent_conn"

    with (
        patch.object(
            connection_manager,
            "get_connection",
            AsyncMock(side_effect=ConnectionNotFoundException("Not found")),
        ),
        patch.object(
            connection_manager.data, "update_document", AsyncMock()
        ) as mock_update,
    ):
        await connection_manager.remove_connection_error(connection_id)

        mock_update.assert_not_awaited()


@pytest.mark.asyncio
async def test_add_connection_error_connection_not_found(connection_manager):
    """Test add_connection_error when connection doesn't exist."""
    connection_id = "non_existent_conn"
    error_details = "Test error"

    with (
        patch.object(
            connection_manager,
            "get_connection",
            AsyncMock(side_effect=ConnectionNotFoundException("Not found")),
        ),
        patch.object(
            connection_manager.data, "update_document", AsyncMock()
        ) as mock_update,
    ):
        await connection_manager.add_connection_error(connection_id, error_details)

        mock_update.assert_not_awaited()


@pytest.mark.asyncio
async def test_remove_connection_error_update_failure(connection_manager):
    """Test remove_connection_error when update fails."""
    connection_id = "conn_123"

    with (
        patch.object(connection_manager, "get_connection", AsyncMock()),
        patch.object(
            connection_manager.data,
            "update_document",
            AsyncMock(side_effect=Exception("Update failed")),
        ),
        patch.object(connection_manager, "logger", MagicMock()),
    ):
        await connection_manager.remove_connection_error(connection_id)

        connection_manager.logger.error.assert_called_once_with(
            "Failed to clear connection error: Update failed"
        )


@pytest.mark.asyncio
async def test_add_connection_error_update_failure(connection_manager):
    """Test add_connection_error when update fails."""
    connection_id = "conn_123"
    error_details = "Test error"

    with (
        patch.object(connection_manager, "get_connection", AsyncMock()),
        patch.object(
            connection_manager.data,
            "update_document",
            AsyncMock(side_effect=Exception("Update failed")),
        ),
        patch.object(connection_manager, "logger", MagicMock()),
    ):
        await connection_manager.add_connection_error(connection_id, error_details)

        connection_manager.logger.error.assert_called_once_with(
            "Failed to add connection error: Update failed"
        )


@pytest.mark.asyncio
async def test_comprehensive_test_connection_by_id_flow(connection_manager):
    """Test the complete flow of test_connection_by_id."""
    org_id = "org_123"
    connection_id = "conn_123"
    test_result = TestConnectionResult(success=True, message="OK")

    sample_connection = Connection(
        id=connection_id,
        name="Test Connection",
        type="sql",
        frequency="daily",
        time="03:00:00",
        config=SQLConfig(
            host="localhost",
            port=5432,
            user="admin",
            password="secret",
            database="main",
        ),
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
    )

    with (
        patch.object(connection_manager, "get_organization", AsyncMock()),
        patch.object(
            connection_manager,
            "get_connection",
            AsyncMock(return_value=sample_connection),
        ),
        patch.object(
            connection_manager,
            "test_connection",
            AsyncMock(return_value=test_result),
        ),
        patch.object(
            connection_manager, "remove_connection_error", AsyncMock()
        ) as mock_remove_error,
        patch.object(
            connection_manager, "update_organization_health", AsyncMock()
        ) as mock_update_health,
    ):
        result = await connection_manager.test_connection_by_id(org_id, connection_id)

        assert result == test_result
        assert mock_remove_error.called
        assert mock_update_health.called

        mock_remove_error.assert_awaited_once_with(connection_id)
        mock_update_health.assert_awaited_once_with(org_id, True)


def test_decrypt_sensitive_fields_sql_missing_password(connection_manager):
    """Ensure missing password doesn't raise error in SQL decryption."""
    doc = {"type": "sql", "config": {"host": "localhost", "user": "admin"}}
    result = connection_manager._decrypt_sensitive_fields(doc.copy())
    assert result["config"]["host"] == "localhost"
    assert "password" not in result["config"]


def test_decrypt_sensitive_fields_sql_empty_password(connection_manager):
    """Ensure empty password is skipped in SQL decryption."""
    doc = {"type": "sql", "config": {"password": "", "host": "localhost"}}
    result = connection_manager._decrypt_sensitive_fields(doc.copy())
    assert result["config"]["password"] == ""


def test_decrypt_sensitive_fields_api_missing_headers(connection_manager):
    """Ensure no error if API headers are missing."""
    doc = {"type": "api", "config": {}}
    result = connection_manager._decrypt_sensitive_fields(doc.copy())
    assert "headers" not in result["config"]


def test_decrypt_sensitive_fields_api_empty_headers(connection_manager):
    """Ensure empty headers dict is handled correctly."""
    doc = {"type": "api", "config": {"headers": {}}}
    result = connection_manager._decrypt_sensitive_fields(doc.copy())
    assert result["config"]["headers"] == {}


def test_decrypt_sensitive_fields_sql_password_decryption_failure(connection_manager):
    """Test that a decrypt failure for SQL logs a warning and skips decryption."""
    mock_crypto = MagicMock()
    mock_crypto.decrypt.side_effect = Exception("Decryption error")
    connection_manager.crypto = mock_crypto
    connection_manager.logger = MagicMock()

    data = {"type": "sql", "config": {"password": "encrypted_value"}}

    result = connection_manager._decrypt_sensitive_fields(data.copy())

    # Password should remain unchanged due to decryption failure
    assert result["config"]["password"] == "encrypted_value"
    connection_manager.logger.warning.assert_called_once()


def test_decrypt_sensitive_fields_api_header_decryption_failure(connection_manager):
    """Test that a decrypt failure for API logs a warning and skips that header."""
    mock_crypto = MagicMock()
    mock_crypto.decrypt.side_effect = Exception("Header decryption failed")
    connection_manager.crypto = mock_crypto
    connection_manager.logger = MagicMock()

    data = {"type": "api", "config": {"headers": {"X-Test": "encrypted"}}}

    result = connection_manager._decrypt_sensitive_fields(data.copy())

    # Decryption failed, so header should be missing or unchanged
    assert result["config"]["headers"] == {}
    connection_manager.logger.warning.assert_called_once()


# ──────────────────────────────────────────────────────────────────────────────
# SMB connection tests
# ──────────────────────────────────────────────────────────────────────────────

SMB_CONFIG_DICT = {
    "host": "nextgenclaimpdf.file.core.windows.net",
    "port": 445,
    "share": "nextgen-claims",
    "user": "user",
    "password": "secret",
    "domain": None,
}


@pytest.fixture
def smb_connection_request():
    """Fixture for a sample SMB ConnectionCreateRequest."""
    return ConnectionCreateRequest(
        name="Test SMB",
        type="smb",
        frequency="daily",
        time="03:00:00",
        config={**SMB_CONFIG_DICT, "type": "smb"},
    )


@pytest.fixture
def smb_config():
    """Fixture for a bare SMBConfig instance."""
    from app.models.connections import SMBConfig

    return SMBConfig(**SMB_CONFIG_DICT)


# ── SMBConfig field validators ────────────────────────────────────────────────


def test_smb_config_valid(smb_config):
    """SMBConfig accepts valid parameters."""
    assert smb_config.host == "nextgenclaimpdf.file.core.windows.net"
    assert smb_config.port == 445
    assert smb_config.share == "nextgen-claims"


def test_smb_config_strips_host_whitespace():
    """Leading/trailing whitespace is removed from host."""
    from app.models.connections import SMBConfig

    cfg = SMBConfig(**{**SMB_CONFIG_DICT, "host": "  myserver.example.com  "})
    assert cfg.host == "myserver.example.com"


def test_smb_config_invalid_port_zero():
    """Port 0 is rejected."""
    from pydantic import ValidationError

    from app.models.connections import SMBConfig

    with pytest.raises(ValidationError, match="65535"):
        SMBConfig(**{**SMB_CONFIG_DICT, "port": 0})


def test_smb_config_invalid_port_too_high():
    """Port > 65535 is rejected."""
    from pydantic import ValidationError

    from app.models.connections import SMBConfig

    with pytest.raises(ValidationError, match="65535"):
        SMBConfig(**{**SMB_CONFIG_DICT, "port": 99999})


def test_smb_config_strips_share_unc_prefix():
    """Leading backslashes/slashes are stripped from share name."""
    from app.models.connections import SMBConfig

    cfg = SMBConfig(**{**SMB_CONFIG_DICT, "share": "\\\\nextgen-claims"})
    assert cfg.share == "nextgen-claims"


def test_smb_config_empty_share_rejected():
    """Empty share name is rejected."""
    from pydantic import ValidationError

    from app.models.connections import SMBConfig

    with pytest.raises(ValidationError, match="empty"):
        SMBConfig(**{**SMB_CONFIG_DICT, "share": "   "})


def test_smb_config_empty_host_rejected():
    """Empty host is rejected."""
    from pydantic import ValidationError

    from app.models.connections import SMBConfig

    with pytest.raises(ValidationError, match="empty"):
        SMBConfig(**{**SMB_CONFIG_DICT, "host": "   "})


def test_smb_config_domain_optional():
    """Domain field is optional and defaults to None."""
    from app.models.connections import SMBConfig

    cfg = SMBConfig(host="srv", port=445, share="share", user="u", password="p")
    assert cfg.domain is None


# ── _smb_connect_sync ─────────────────────────────────────────────────────────


def _no_ssrf(connection_manager):
    """Context manager: patch SSRF check to always pass (not private)."""
    return patch.object(
        connection_manager, "_resolves_to_private_ip", return_value=False
    )


def test_smb_connect_sync_success(connection_manager, smb_config):
    """Happy path: SMB connection succeeds and returns version string."""
    with (
        _no_ssrf(connection_manager),
        patch("smbprotocol.connection.Connection") as mock_conn_cls,
        patch("smbprotocol.session.Session") as mock_session_cls,
        patch("smbprotocol.tree.TreeConnect") as mock_tree_cls,
    ):
        mock_conn = MagicMock()
        mock_conn.dialect = 0x0311  # SMB 3.1.1
        mock_conn_cls.return_value = mock_conn
        mock_session_cls.return_value = MagicMock()
        mock_tree_cls.return_value = MagicMock()

        result = connection_manager._smb_connect_sync(smb_config)

    assert result == "SMB 3.1.1"


def test_smb_connect_sync_unknown_dialect(connection_manager, smb_config):
    """Unknown dialect value is formatted as hex fallback."""
    with (
        _no_ssrf(connection_manager),
        patch("smbprotocol.connection.Connection") as mock_conn_cls,
        patch("smbprotocol.session.Session"),
        patch("smbprotocol.tree.TreeConnect"),
    ):
        mock_conn = MagicMock()
        mock_conn.dialect = 0x9999
        mock_conn_cls.return_value = mock_conn

        result = connection_manager._smb_connect_sync(smb_config)

    assert result == "SMB 0x9999"


def test_smb_connect_sync_ssrf_protection(connection_manager, smb_config):
    """Host resolving to private IP raises SSRFProtectionException."""
    with (
        patch.object(connection_manager, "_resolves_to_private_ip", return_value=True),
        pytest.raises(SSRFProtectionException, match="private"),
    ):
        connection_manager._smb_connect_sync(smb_config)


def test_smb_connect_sync_dns_failure(connection_manager, smb_config):
    """DNS resolution failure → ConnectionNotFoundException."""
    import socket

    with (
        _no_ssrf(connection_manager),
        patch("smbprotocol.connection.Connection") as mock_conn_cls,
    ):
        mock_conn_cls.return_value.connect.side_effect = socket.gaierror(
            8, "Name or service not known"
        )
        with pytest.raises(ConnectionNotFoundException, match="not resolved"):
            connection_manager._smb_connect_sync(smb_config)


def test_smb_connect_sync_connection_refused(connection_manager, smb_config):
    """Port refused → ConnectionUnavailableException."""
    with (
        _no_ssrf(connection_manager),
        patch("smbprotocol.connection.Connection") as mock_conn_cls,
    ):
        mock_conn_cls.return_value.connect.side_effect = ConnectionRefusedError(
            "Connection refused"
        )
        with pytest.raises(ConnectionUnavailableException, match="refused"):
            connection_manager._smb_connect_sync(smb_config)


def test_smb_connect_sync_timeout(connection_manager, smb_config):
    """Connection timeout → ConnectionTimeoutException."""
    with (
        _no_ssrf(connection_manager),
        patch("smbprotocol.connection.Connection") as mock_conn_cls,
    ):
        mock_conn_cls.return_value.connect.side_effect = TimeoutError("timed out")
        with pytest.raises(ConnectionTimeoutException, match="timed out"):
            connection_manager._smb_connect_sync(smb_config)


def test_smb_connect_sync_os_timeout(connection_manager, smb_config):
    """OSError with 'timed out' text → ConnectionTimeoutException."""
    with (
        _no_ssrf(connection_manager),
        patch("smbprotocol.connection.Connection") as mock_conn_cls,
    ):
        mock_conn_cls.return_value.connect.side_effect = OSError("Connection timed out")
        with pytest.raises(ConnectionTimeoutException):
            connection_manager._smb_connect_sync(smb_config)


def test_smb_connect_sync_invalid_credentials(connection_manager, smb_config):
    """Bad credentials → InvalidCredentialsException."""
    with (
        _no_ssrf(connection_manager),
        patch("smbprotocol.connection.Connection") as mock_conn_cls,
        patch("smbprotocol.session.Session") as mock_session_cls,
    ):
        mock_conn_cls.return_value.connect.return_value = None
        mock_session_cls.return_value.connect.side_effect = Exception(
            "STATUS_LOGON_FAILURE"
        )
        with pytest.raises(InvalidCredentialsException, match="credentials"):
            connection_manager._smb_connect_sync(smb_config)


def test_smb_connect_sync_share_not_found(connection_manager, smb_config):
    """Unknown share name → ConnectionNotFoundException."""
    with (
        _no_ssrf(connection_manager),
        patch("smbprotocol.connection.Connection") as mock_conn_cls,
        patch("smbprotocol.session.Session") as mock_session_cls,
        patch("smbprotocol.tree.TreeConnect") as mock_tree_cls,
    ):
        mock_conn_cls.return_value.connect.return_value = None
        mock_session_cls.return_value.connect.return_value = None
        mock_tree_cls.return_value.connect.side_effect = Exception(
            "STATUS_BAD_NETWORK_NAME"
        )
        with pytest.raises(ConnectionNotFoundException, match="not found"):
            connection_manager._smb_connect_sync(smb_config)


def test_smb_connect_sync_generic_os_error(connection_manager, smb_config):
    """Generic OSError (network unreachable) → ConnectionUnavailableException."""
    with (
        _no_ssrf(connection_manager),
        patch("smbprotocol.connection.Connection") as mock_conn_cls,
    ):
        mock_conn_cls.return_value.connect.side_effect = OSError(
            "Network is unreachable"
        )
        with pytest.raises(ConnectionUnavailableException):
            connection_manager._smb_connect_sync(smb_config)


def test_smb_connect_sync_generic_exception(connection_manager, smb_config):
    """Unclassified exception → ConnectionTestException."""
    with (
        _no_ssrf(connection_manager),
        patch("smbprotocol.connection.Connection") as mock_conn_cls,
    ):
        mock_conn_cls.return_value.connect.side_effect = Exception("Something weird")
        with pytest.raises(ConnectionTestException, match="SMB connection failed"):
            connection_manager._smb_connect_sync(smb_config)


def test_smb_connect_sync_domain_username(connection_manager, smb_config):
    r"""Domain is prepended to username as DOMAIN\username for NTLM auth."""
    from app.models.connections import SMBConfig

    cfg_with_domain = SMBConfig(**{**SMB_CONFIG_DICT, "domain": "CORP"})

    with (
        _no_ssrf(connection_manager),
        patch("smbprotocol.connection.Connection") as mock_conn_cls,
        patch("smbprotocol.session.Session") as mock_session_cls,
        patch("smbprotocol.tree.TreeConnect"),
    ):
        mock_conn = MagicMock()
        mock_conn.dialect = 0x0311
        mock_conn_cls.return_value = mock_conn

        connection_manager._smb_connect_sync(cfg_with_domain)

    # The Session should have been called with "CORP\user"
    call_args = mock_session_cls.call_args
    assert call_args[0][1] == "CORP\\user"


# ── _test_smb_connection ──────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_smb_connection_success(connection_manager, smb_config):
    """_test_smb_connection returns TestConnectionResult on success."""
    with patch.object(
        connection_manager,
        "_smb_connect_sync",
        return_value="SMB 3.1.1",
    ):
        result = await connection_manager._test_smb_connection(smb_config)

    assert result.success is True
    assert "nextgen-claims" in result.message
    assert result.latency is not None
    assert result.version == "SMB 3.1.1"


@pytest.mark.asyncio
async def test_smb_connection_auth_failure(connection_manager, smb_config):
    """_test_smb_connection re-raises InvalidCredentialsException."""
    with (
        patch.object(
            connection_manager,
            "_smb_connect_sync",
            side_effect=InvalidCredentialsException("bad creds"),
        ),
        pytest.raises(InvalidCredentialsException),
    ):
        await connection_manager._test_smb_connection(smb_config)


@pytest.mark.asyncio
async def test_smb_connection_timeout(connection_manager, smb_config):
    """_test_smb_connection re-raises ConnectionTimeoutException."""
    with (
        patch.object(
            connection_manager,
            "_smb_connect_sync",
            side_effect=ConnectionTimeoutException("timed out"),
        ),
        pytest.raises(ConnectionTimeoutException),
    ):
        await connection_manager._test_smb_connection(smb_config)


@pytest.mark.asyncio
async def test_smb_connection_unavailable(connection_manager, smb_config):
    """_test_smb_connection re-raises ConnectionUnavailableException."""
    with (
        patch.object(
            connection_manager,
            "_smb_connect_sync",
            side_effect=ConnectionUnavailableException("host down"),
        ),
        pytest.raises(ConnectionUnavailableException),
    ):
        await connection_manager._test_smb_connection(smb_config)


@pytest.mark.asyncio
async def test_smb_connection_ssrf_protection(connection_manager, smb_config):
    """_test_smb_connection re-raises SSRFProtectionException (not swallowed)."""
    with (
        patch.object(
            connection_manager,
            "_smb_connect_sync",
            side_effect=SSRFProtectionException("private IP"),
        ),
        pytest.raises(SSRFProtectionException),
    ):
        await connection_manager._test_smb_connection(smb_config)


@pytest.mark.asyncio
async def test_smb_connection_unexpected_error(connection_manager, smb_config):
    """Unexpected errors are wrapped in ConnectionTestException."""
    with (
        patch.object(
            connection_manager,
            "_smb_connect_sync",
            side_effect=RuntimeError("unexpected"),
        ),
        pytest.raises(ConnectionTestException, match="SMB connection test failed"),
    ):
        await connection_manager._test_smb_connection(smb_config)


# ── test_connection dispatcher ────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_test_connection_dispatches_to_smb(
    connection_manager, smb_connection_request
):
    """test_connection routes 'smb' type to _test_smb_connection."""
    expected = TestConnectionResult(
        success=True, message="OK", latency=0.1, version="SMB 3.1.1"
    )
    with patch.object(
        connection_manager,
        "_test_smb_connection",
        new=AsyncMock(return_value=expected),
    ) as mock_smb:
        result = await connection_manager.test_connection(smb_connection_request)

    mock_smb.assert_awaited_once()
    assert result == expected


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "connection_type, config",
    [
        ("elasticsearch", {"hosts": ["https://es.example.com"], "api_key": "secret"}),
        ("mongodb", {"uri": "mongodb://user:secret@mongo.example.com/claims"}),
    ],
)
async def test_test_connection_rejects_unimplemented_non_sql_types(
    connection_manager, connection_type, config
):
    """test_connection fails clearly for accepted types without probe support."""
    request = ConnectionCreateRequest(
        name=connection_type,
        type=connection_type,
        frequency="hourly",
        config=config,
    )

    with (
        patch.object(
            connection_manager,
            "_test_sql_connection",
            new=AsyncMock(),
        ) as mock_sql,
        pytest.raises(ConnectionTestException, match="not supported"),
    ):
        await connection_manager.test_connection(request)

    mock_sql.assert_not_awaited()


# ── encrypt / decrypt for SMB ─────────────────────────────────────────────────


def test_encrypt_sensitive_fields_smb(connection_manager):
    """SMB password is encrypted."""
    mock_crypto = MagicMock()
    mock_crypto.encrypt.return_value = "enc_pass"
    connection_manager.crypto = mock_crypto

    data = {"type": "smb", "config": {"password": "secret"}}
    result = connection_manager._encrypt_sensitive_fields(data)

    mock_crypto.encrypt.assert_called_once_with("secret")
    assert result["config"]["password"] == "enc_pass"


def test_encrypt_sensitive_fields_smb_no_password(connection_manager):
    """SMB encrypt is a no-op when password key is absent."""
    mock_crypto = MagicMock()
    connection_manager.crypto = mock_crypto

    data = {"type": "smb", "config": {}}
    connection_manager._encrypt_sensitive_fields(data)

    mock_crypto.encrypt.assert_not_called()


def test_decrypt_sensitive_fields_smb(connection_manager):
    """SMB password is decrypted."""
    mock_crypto = MagicMock()
    mock_crypto.decrypt.return_value = "secret"
    connection_manager.crypto = mock_crypto

    data = {"type": "smb", "config": {"password": "enc_pass"}}
    result = connection_manager._decrypt_sensitive_fields(data)

    mock_crypto.decrypt.assert_called_once_with("enc_pass")
    assert result["config"]["password"] == "secret"


def test_decrypt_sensitive_fields_smb_no_password(connection_manager):
    """SMB decrypt is a no-op when password key is absent."""
    mock_crypto = MagicMock()
    connection_manager.crypto = mock_crypto

    data = {"type": "smb", "config": {}}
    connection_manager._decrypt_sensitive_fields(data)

    mock_crypto.decrypt.assert_not_called()


def test_decrypt_sensitive_fields_smb_failure(connection_manager):
    """SMB decrypt failure logs warning and leaves value unchanged."""
    mock_crypto = MagicMock()
    mock_crypto.decrypt.side_effect = Exception("bad key")
    connection_manager.crypto = mock_crypto
    connection_manager.logger = MagicMock()

    data = {"type": "smb", "config": {"password": "enc_pass"}}
    result = connection_manager._decrypt_sensitive_fields(data)

    assert result["config"]["password"] == "enc_pass"
    connection_manager.logger.warning.assert_called_once()


@pytest.mark.asyncio
async def test_test_api_connection_oauth2_missing_url(connection_manager):
    """Test OAuth2 missing token URL throws ValueError."""
    api_config = APIConfig(
        url="https://api.example.com",
        auth={
            "type": "oauth2_client_credentials",
            "token_url": "https://auth.example.com",
            "client_id": "client",
            "client_secret": "secret",
        },
    )
    with (
        patch.object(connection_manager, "_validate_url", return_value=""),
        pytest.raises(ValueError, match="OAuth2 token URL is required"),
    ):
        await connection_manager._test_api_connection(api_config)


@pytest.mark.asyncio
async def test_test_api_connection_oauth2_client_secret_post_and_extras(
    connection_manager,
):
    """Test OAuth2 token fetch with client_secret_post and extra fields."""
    api_config = APIConfig(
        url="https://api.example.com",
        auth={
            "type": "oauth2_client_credentials",
            "token_url": "https://auth.example.com/oauth/token",
            "client_id": "client",
            "client_secret": "secret",
            "token_endpoint_auth_method": "client_secret_post",
            "scopes": ["read", "write"],
            "audience": "my-api",
            "token_request_fields": {"extra": "value"},
            "token_request_headers": {"X-Custom": "header"},
        },
    )

    with (
        patch.object(
            connection_manager,
            "_validate_url",
            return_value="https://auth.example.com/oauth/token",
        ),
        patch("httpx.AsyncClient.post") as mock_post,
    ):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {"access_token": "valid", "token_type": "bearer"}
        mock_post.return_value = mock_resp

        result = await connection_manager._test_api_connection(api_config)
        assert result.success is True

        args, kwargs = mock_post.call_args
        assert kwargs["data"]["client_id"] == "client"
        assert kwargs["data"]["client_secret"] == "secret"
        assert kwargs["data"]["scope"] == "read write"
        assert kwargs["data"]["audience"] == "my-api"
        assert kwargs["data"]["extra"] == "value"
        assert kwargs["headers"]["X-Custom"] == "header"


@pytest.mark.asyncio
async def test_test_api_connection_oauth2_auth_method_none(connection_manager):
    """Test OAuth2 token fetch with token_endpoint_auth_method='none'."""
    api_config = APIConfig(
        url="https://api.example.com",
        auth={
            "type": "oauth2_client_credentials",
            "token_url": "https://auth.example.com/oauth/token",
            "client_id": "client",
            "client_secret": "secret",
            "token_endpoint_auth_method": "none",
        },
    )

    with (
        patch.object(
            connection_manager,
            "_validate_url",
            return_value="https://auth.example.com/oauth/token",
        ),
        patch("httpx.AsyncClient.post") as mock_post,
    ):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {"access_token": "valid", "token_type": "bearer"}
        mock_post.return_value = mock_resp

        result = await connection_manager._test_api_connection(api_config)
        assert result.success is True

        args, kwargs = mock_post.call_args
        assert kwargs["data"]["client_id"] == "client"
        assert "client_secret" not in kwargs["data"]


@pytest.mark.asyncio
async def test_test_api_connection_oauth2_missing_access_token(connection_manager):
    """Test OAuth2 token response missing access_token."""
    api_config = APIConfig(
        url="https://api.example.com",
        auth={
            "type": "oauth2_client_credentials",
            "token_url": "https://auth.example.com",
            "client_id": "client",
            "client_secret": "secret",
        },
    )
    with (
        patch.object(
            connection_manager, "_validate_url", return_value="https://auth.example.com"
        ),
        patch("httpx.AsyncClient.post") as mock_post,
    ):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {}
        mock_post.return_value = mock_resp

        with pytest.raises(ConnectionTestException, match="missing access_token"):
            await connection_manager._test_api_connection(api_config)


@pytest.mark.asyncio
async def test_test_api_connection_oauth2_unsupported_token_type(connection_manager):
    """Test OAuth2 token response with unsupported token_type."""
    api_config = APIConfig(
        url="https://api.example.com",
        auth={
            "type": "oauth2_client_credentials",
            "token_url": "https://auth.example.com",
            "client_id": "client",
            "client_secret": "secret",
        },
    )
    with (
        patch.object(
            connection_manager, "_validate_url", return_value="https://auth.example.com"
        ),
        patch("httpx.AsyncClient.post") as mock_post,
    ):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {"access_token": "valid", "token_type": "mac"}
        mock_post.return_value = mock_resp

        with pytest.raises(ConnectionTestException, match="unsupported token_type"):
            await connection_manager._test_api_connection(api_config)


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "status_code, expected_exc, match_text",
    [
        (400, InvalidCredentialsException, "Invalid OAuth2 client credentials"),
        (403, InvalidCredentialsException, "OAuth2 token request forbidden"),
        (404, ConnectionNotFoundException, "OAuth2 token endpoint not found"),
        (500, ConnectionTestException, "OAuth2 token request failed with status 500"),
    ],
)
async def test_test_api_connection_oauth2_http_errors(
    connection_manager, status_code, expected_exc, match_text
):
    """Test mapping of OAuth2 HTTP errors to domain exceptions."""
    api_config = APIConfig(
        url="https://api.example.com",
        auth={
            "type": "oauth2_client_credentials",
            "token_url": "https://auth.example.com",
            "client_id": "client",
            "client_secret": "secret",
        },
    )
    with (
        patch.object(
            connection_manager, "_validate_url", return_value="https://auth.example.com"
        ),
        patch("httpx.AsyncClient.post") as mock_post,
    ):
        mock_resp = MagicMock()
        mock_resp.status_code = status_code
        error = httpx.HTTPStatusError("error", request=MagicMock(), response=mock_resp)
        mock_resp.raise_for_status.side_effect = error
        mock_post.return_value = mock_resp

        with pytest.raises(expected_exc, match=match_text):
            await connection_manager._test_api_connection(api_config)


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "status_code, error_body, expected_exc, match_text",
    [
        # invalid_scope (RFC 6749: 400) is a request problem, not a
        # credentials problem — the server's error code must be surfaced
        (
            400,
            {"error": "invalid_scope", "error_description": "scope not permitted"},
            ConnectionTestException,
            r"invalid_scope.*scope not permitted",
        ),
        # error code without a description still surfaces the code
        (
            400,
            {"error": "unsupported_grant_type"},
            ConnectionTestException,
            "unsupported_grant_type",
        ),
        # explicit invalid_client keeps the credentials mapping
        (
            401,
            {"error": "invalid_client"},
            InvalidCredentialsException,
            "Invalid OAuth2 client credentials",
        ),
        # non-standard error body falls back to the credentials mapping
        (
            400,
            {"message": "bad request"},
            InvalidCredentialsException,
            "Invalid OAuth2 client credentials",
        ),
    ],
)
async def test_test_api_connection_oauth2_error_code_mapping(
    connection_manager, status_code, error_body, expected_exc, match_text
):
    """Test that the RFC 6749 error code drives 400/401 exception mapping."""
    api_config = APIConfig(
        url="https://api.example.com",
        auth={
            "type": "oauth2_client_credentials",
            "token_url": "https://auth.example.com",
            "client_id": "client",
            "client_secret": "secret",
        },
    )
    with (
        patch.object(
            connection_manager, "_validate_url", return_value="https://auth.example.com"
        ),
        patch("httpx.AsyncClient.post") as mock_post,
    ):
        mock_resp = MagicMock()
        mock_resp.status_code = status_code
        mock_resp.json.return_value = error_body
        error = httpx.HTTPStatusError("error", request=MagicMock(), response=mock_resp)
        mock_resp.raise_for_status.side_effect = error
        mock_post.return_value = mock_resp

        with pytest.raises(expected_exc, match=match_text):
            await connection_manager._test_api_connection(api_config)


@pytest.mark.asyncio
async def test_test_api_connection_oauth2_network_errors(connection_manager):
    """Test OAuth2 token network errors map to domain exceptions."""
    api_config = APIConfig(
        url="https://api.example.com",
        auth={
            "type": "oauth2_client_credentials",
            "token_url": "https://auth.example.com",
            "client_id": "client",
            "client_secret": "secret",
        },
    )
    with (
        patch.object(
            connection_manager, "_validate_url", return_value="https://auth.example.com"
        ),
        patch("httpx.AsyncClient.post", side_effect=httpx.TimeoutException("timeout")),
        pytest.raises(ConnectionTimeoutException, match="timed out"),
    ):
        await connection_manager._test_api_connection(api_config)

    with (
        patch.object(
            connection_manager, "_validate_url", return_value="https://auth.example.com"
        ),
        patch("httpx.AsyncClient.post", side_effect=httpx.RequestError("error")),
        pytest.raises(ConnectionUnavailableException, match="connection failed"),
    ):
        await connection_manager._test_api_connection(api_config)


@pytest.mark.asyncio
async def test_test_api_connection_oauth2_invalid_json(connection_manager):
    """Test OAuth2 token response with invalid JSON."""
    api_config = APIConfig(
        url="https://api.example.com",
        auth={
            "type": "oauth2_client_credentials",
            "token_url": "https://auth.example.com",
            "client_id": "client",
            "client_secret": "secret",
        },
    )
    with (
        patch.object(
            connection_manager, "_validate_url", return_value="https://auth.example.com"
        ),
        patch("httpx.AsyncClient.post") as mock_post,
    ):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.side_effect = ValueError("invalid json")
        mock_post.return_value = mock_resp

        with pytest.raises(
            ConnectionTestException, match="OAuth2 token response was invalid"
        ):
            await connection_manager._test_api_connection(api_config)
