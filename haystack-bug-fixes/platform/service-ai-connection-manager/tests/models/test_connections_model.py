"""Unit tests for Connection models in the AI Connection Manager service."""

from datetime import datetime, timezone

import pytest
from pydantic import ValidationError

from app.models.connections import (
    APIConfig,
    Connection,
    ConnectionCreateRequest,
    ConnectionListResponse,
    SQLConfig,
    TestConnectionResult,
)


@pytest.fixture
def sample_sql_config_dict():
    """Return a valid SQLConfig as a dictionary."""
    return {
        "host": "localhost",
        "port": 5432,
        "user": "admin",
        "password": "secret",
        "database": "mydb",
    }


@pytest.fixture
def sample_api_config_dict():
    """Return a valid APIConfig as a dictionary."""
    return {
        "url": "https://api.example.com",
        "auth_type": "bearer",
        "headers": {"Authorization": "Bearer token"},
    }


def test_connection_model_sql_construction(sample_sql_config_dict):
    """Test Connection model construction for SQL connection."""
    sql_config = SQLConfig(**sample_sql_config_dict)
    conn = Connection(
        id="conn-001",
        name="local_db",
        type="sql",
        frequency="daily",
        time="03:00:00",
        config=sql_config,
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
        last_processed_at=datetime.now(timezone.utc),
    )
    assert conn.id == "conn-001"
    assert conn.type == "sql"
    assert conn.config.host == "localhost"
    assert conn.config.user == "admin"


def test_connection_model_api_construction(sample_api_config_dict):
    """Test Connection model construction for API connection."""
    api_config = APIConfig(**sample_api_config_dict)
    conn = Connection(
        id="conn-002",
        name="external_api",
        type="api",
        frequency="hourly",
        time="12:30:00",
        config=api_config,
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
        last_processed_at=datetime.now(timezone.utc),
    )
    assert conn.name == "external_api"
    assert conn.type == "api"
    assert str(conn.config.url) == "https://api.example.com/"


def test_connection_create_request_valid_sql(sample_sql_config_dict):
    """Test ConnectionCreateRequest with valid SQL config."""
    req = ConnectionCreateRequest(
        name="sql_prod",
        type="sql",
        frequency="daily",
        time="05:00:00",
        config=sample_sql_config_dict,
    )
    assert req.name == "sql_prod"
    assert isinstance(req.config, SQLConfig)
    assert req.config.host == "localhost"


def test_connection_create_request_valid_api(sample_api_config_dict):
    """Test ConnectionCreateRequest with valid API config."""
    req = ConnectionCreateRequest(
        name="api_connector",
        type="api",
        frequency="daily",
        time="10:15:00",
        config=sample_api_config_dict,
    )
    assert req.name == "api_connector"
    assert isinstance(req.config, APIConfig)
    assert req.config.auth_type == "bearer"


def test_connection_create_request_hourly_does_not_require_time(sample_api_config_dict):
    """Test 'hourly' frequency accepts a missing 'time' field."""
    req = ConnectionCreateRequest(
        name="hourly_no_time",
        type="api",
        frequency="hourly",
        config=sample_api_config_dict,
    )
    assert req.frequency == "hourly"
    assert req.time is None


def test_connection_create_request_daily_requires_time(sample_api_config_dict):
    """Test 'daily' frequency requires a 'time' field."""
    with pytest.raises(ValidationError) as exc_info:
        ConnectionCreateRequest(
            name="daily_missing_time",
            type="api",
            frequency="daily",
            config=sample_api_config_dict,
        )
    assert "Time is required when frequency is 'daily'" in str(exc_info.value)


def test_connection_type_mismatch_raises(sample_sql_config_dict):
    """Test that mismatched type and config raises a validation error."""
    with pytest.raises(ValidationError) as exc_info:
        ConnectionCreateRequest(
            name="mismatch",
            type="api",
            frequency="daily",
            time="03:00:00",
            config=sample_sql_config_dict,
        )
    assert "validation error" in str(exc_info.value)


def test_connection_model_type_mismatch_raises(sample_api_config_dict):
    """Test mismatch between connection type and config type in Connection model."""
    api_config = APIConfig(**sample_api_config_dict)
    with pytest.raises(ValidationError) as exc_info:
        Connection(
            id="conn-err",
            name="bad_one",
            type="sql",
            frequency="hourly",
            time="08:00:00",
            config=api_config,
        )
    assert "validation error" in str(exc_info.value)


def test_connection_list_response(sample_sql_config_dict):
    """Test ConnectionListResponse builds properly."""
    sql_config = SQLConfig(**sample_sql_config_dict)
    conn = Connection(
        id="conn-xyz",
        name="my_conn",
        type="sql",
        frequency="daily",
        time="04:00:00",
        config=sql_config,
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
        last_processed_at=datetime.now(timezone.utc),
    )
    response = ConnectionListResponse(connections=[conn])
    assert len(response.connections) == 1
    assert response.connections[0].name == "my_conn"
    assert response.connections[0].type == "sql"


def test_connection_create_request_rejects_extra_fields(sample_sql_config_dict):
    """Test ConnectionCreateRequest rejects unexpected fields."""
    invalid_config = {**sample_sql_config_dict, "extra_field": "value"}
    with pytest.raises(ValidationError) as exc_info:
        ConnectionCreateRequest(
            name="invalid",
            type="sql",
            frequency="hourly",
            time="02:00:00",
            config=invalid_config,
        )
    assert "validation error" in str(exc_info.value)


def test_test_connection_result_sql_success():
    """Test TestConnectionResult for successful SQL connection."""
    result = TestConnectionResult(
        success=True, message="SQL connection successful", latency=0.25, version="15.0"
    )
    assert result.success is True
    assert "SQL" in result.message
    assert result.latency == 0.25
    assert result.version == "15.0"


def test_test_connection_result_api_failure():
    """Test TestConnectionResult for failed API connection."""
    result = TestConnectionResult(
        success=False,
        message="Connection failed: DNS resolution failed",
        latency=0.05,
        version=None,
    )
    assert result.success is False
    assert "DNS resolution failed" in result.message
    assert result.latency == 0.05
    assert result.version is None


def test_api_config_model():
    """Test APIConfig model."""
    config = APIConfig(
        url="https://api.example.com/health",
        auth_type="bearer",
        headers={"Authorization": "Bearer token"},
    )
    assert str(config.url) == "https://api.example.com/health"
    assert config.auth_type == "bearer"
    assert config.headers["Authorization"] == "Bearer token"


def test_sql_config_model():
    """Test SQLConfig model."""
    config = SQLConfig(
        host="localhost", port=1433, user="sa", password="password", database="master"
    )
    assert config.host == "localhost"
    assert config.port == 1433
    assert config.user == "sa"
    assert config.password == "password"
    assert config.database == "master"


def test_connection_missing_required_field(sample_sql_config_dict):
    """Test missing required field in connection request."""
    invalid_config = sample_sql_config_dict.copy()
    invalid_config.pop("host")
    with pytest.raises(ValidationError):
        ConnectionCreateRequest(
            name="missing_host",
            type="sql",
            frequency="daily",
            time="03:00:00",
            config=invalid_config,
        )


def test_connection_model_dump_excludes_config_type(sample_sql_config_dict):
    """Test that model_dump excludes 'type' from the config and serializes datetimes."""
    sql_config = SQLConfig(**sample_sql_config_dict)
    conn = Connection(
        id="test-001",
        name="test_sql",
        type="sql",
        frequency="daily",
        time="12:00:00",
        config=sql_config,
        created_at=datetime(2023, 1, 1, tzinfo=timezone.utc),
        updated_at=datetime(2023, 1, 2, tzinfo=timezone.utc),
        last_processed_at=datetime(2023, 1, 3, tzinfo=timezone.utc),
    )
    dumped = conn.model_dump()
    assert "type" not in dumped["config"]
    assert dumped["created_at"] == "2023-01-01T00:00:00+00:00"
    assert dumped["updated_at"] == "2023-01-02T00:00:00+00:00"
    assert dumped["last_processed_at"] == "2023-01-03T00:00:00+00:00"


def test_connection_create_request_missing_type_or_config():
    """Test missing or invalid 'type' or 'config' raises validation errors."""
    with pytest.raises(ValueError, match="Missing required fields."):
        ConnectionCreateRequest.model_validate({"name": "bad"})

    with pytest.raises(TypeError, match="config must be an object"):
        ConnectionCreateRequest.model_validate(
            {
                "name": "bad",
                "type": "sql",
                "frequency": "daily",
                "time": "03:00:00",
                "config": "not-a-dict",
            }
        )


def test_connection_optional_timestamps(sample_sql_config_dict):
    """Test that Connection model accepts None for created_at and updated_at."""
    sql_config = SQLConfig(**sample_sql_config_dict)
    conn = Connection(
        id="test-002",
        name="no_timestamps",
        type="sql",
        frequency="daily",
        time="06:00:00",
        config=sql_config,
    )
    assert conn.created_at is None
    assert conn.updated_at is None


def test_api_config_no_headers():
    """Test APIConfig model works when headers are None."""
    config = APIConfig(url="https://example.com", auth_type="basic", headers=None)
    assert config.headers is None


def test_api_config_rejects_extra_fields():
    """Test APIConfig rejects unexpected fields."""
    with pytest.raises(ValidationError):
        APIConfig(
            url="https://example.com",
            auth_type="basic",
            headers={"X-Test": "yes"},
            extra_field="not allowed",
        )


def test_connection_model_rejects_extra_fields(sample_sql_config_dict):
    """Test Connection model raises validation error on unexpected fields."""
    sql_config = SQLConfig(**sample_sql_config_dict)
    with pytest.raises(ValidationError) as exc_info:
        Connection(
            id="conn-extra",
            name="bad",
            type="sql",
            frequency="daily",
            time="03:00:00",
            config=sql_config,
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
            extra_field="should fail",
        )
    assert "Extra inputs are not permitted" in str(exc_info.value)


def test_connection_create_request_rejects_empty_name(sample_api_config_dict):
    """Test that empty name is rejected."""
    with pytest.raises(ValidationError) as exc_info:
        ConnectionCreateRequest(
            name="",  # Invalid
            type="sql",
            frequency="daily",
            time="01:00:00",
            config=sample_api_config_dict,
        )
    assert "String should have at least 1 character" in str(exc_info.value)


def test_api_config_invalid_url():
    """Test APIConfig rejects invalid URLs."""
    with pytest.raises(ValidationError) as exc_info:
        APIConfig(
            url="not-a-url",  # Invalid
            auth_type="bearer",
        )
    assert "Input should be a valid URL" in str(exc_info.value)


def test_api_config_invalid_auth_type():
    """Test APIConfig rejects unsupported auth types."""
    with pytest.raises(ValidationError) as exc_info:
        APIConfig(
            url="https://valid.com",
            auth_type="digest",  # Not allowed
        )
    assert "Input should be 'bearer' or 'basic'" in str(exc_info.value)


def test_connection_create_request_invalid_time_format(sample_sql_config_dict):
    """Test that an invalid time format raises validation error."""
    with pytest.raises(ValidationError) as exc_info:
        ConnectionCreateRequest(
            name="invalid_time",
            type="sql",
            frequency="daily",
            time="5:00",  # Invalid format
            config=sample_sql_config_dict,
        )
    assert "String should match pattern" in str(exc_info.value)
    assert "HH:MM:SS" in str(ConnectionCreateRequest.model_fields["time"].description)


def test_connection_model_invalid_time_format(sample_sql_config_dict):
    """Test that an invalid time format raises validation error in Connection model."""
    sql_config = SQLConfig(**sample_sql_config_dict)
    with pytest.raises(ValidationError) as exc_info:
        Connection(
            id="bad-time",
            name="bad_time_conn",
            type="sql",
            frequency="daily",
            time="12:30",  # Invalid format
            config=sql_config,
        )
    assert "String should match pattern" in str(exc_info.value)


def test_connection_create_request_accepts_valid_time(sample_api_config_dict):
    """Test that a valid HH:MM:SS time is accepted."""
    req = ConnectionCreateRequest(
        name="valid_time",
        type="api",
        frequency="daily",
        time="23:59:59",
        config=sample_api_config_dict,
    )
    assert req.time == "23:59:59"


def test_connection_model_accepts_valid_time(sample_sql_config_dict):
    """Test that a valid HH:MM:SS time is accepted in Connection model."""
    sql_config = SQLConfig(**sample_sql_config_dict)
    conn = Connection(
        id="good-time",
        name="good_time_conn",
        type="sql",
        frequency="daily",
        time="00:00:00",
        config=sql_config,
    )
    assert conn.time == "00:00:00"
