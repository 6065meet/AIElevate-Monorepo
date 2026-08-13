"""Unit tests for Connection models in the AI Connection Manager service."""

from datetime import datetime, timezone

import pytest
from pydantic import ValidationError

from app.models.connections import (
    APIConfig,
    Connection,
    ConnectionCreateRequest,
    ConnectionListResponse,
    ElasticsearchConfig,
    MongoDBConfig,
    SMBConfig,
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
        "headers": {"Accept": "application/json"},
        "auth": {"type": "bearer", "token": "token"},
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
    assert req.config.auth.type == "bearer"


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
        headers={"Accept": "application/json"},
        auth={"type": "bearer", "token": "token"},
    )
    assert str(config.url) == "https://api.example.com/health"
    assert config.auth.type == "bearer"
    assert config.auth.token == "token"
    assert config.headers["Accept"] == "application/json"


def test_api_config_defaults_to_no_auth():
    """Test APIConfig defaults to no auth."""
    config = APIConfig(url="https://api.example.com")
    assert config.auth.type == "none"


def test_api_config_basic_auth():
    """Test APIConfig supports basic auth."""
    config = APIConfig(
        url="https://api.example.com",
        auth={"type": "basic", "username": "user", "password": "pass"},
    )
    assert config.auth.type == "basic"
    assert config.auth.username == "user"
    assert config.auth.password == "pass"


def test_api_config_api_key_auth():
    """Test APIConfig supports API key auth."""
    config = APIConfig(
        url="https://api.example.com",
        auth={
            "type": "api_key",
            "placement": "header",
            "name": "X-API-Key",
            "key": "secret",
        },
    )
    assert config.auth.type == "api_key"
    assert config.auth.placement == "header"
    assert config.auth.name == "X-API-Key"


def test_api_config_oauth2_client_credentials_auth():
    """Test APIConfig supports OAuth2 client credentials auth."""
    config = APIConfig(
        url="https://api.example.com",
        auth={
            "type": "oauth2_client_credentials",
            "token_url": "https://auth.example.com/oauth/token",
            "client_id": "client",
            "client_secret": "secret",
            "scopes": ["claims.read"],
            "audience": "https://api.example.com",
        },
    )
    assert config.auth.type == "oauth2_client_credentials"
    assert str(config.auth.token_url) == "https://auth.example.com/oauth/token"
    assert config.auth.token_endpoint_auth_method == "client_secret_basic"
    assert config.auth.scopes == ["claims.read"]


def test_api_config_oauth2_client_credentials_auth_method():
    """Test APIConfig accepts explicit OAuth2 token endpoint auth methods."""
    config = APIConfig(
        url="https://api.example.com",
        auth={
            "type": "oauth2_client_credentials",
            "token_url": "https://auth.example.com/oauth/token",
            "client_id": "client",
            "client_secret": "secret",
            "token_endpoint_auth_method": "client_secret_post",
        },
    )
    assert config.auth.token_endpoint_auth_method == "client_secret_post"


def test_api_config_custom_test_config():
    """Test APIConfig supports a custom test probe."""
    config = APIConfig(
        url="https://api.example.com",
        test={
            "method": "POST",
            "path": "/health",
            "query": {"verbose": True},
            "headers": {"X-Test": "yes"},
            "body": {"ping": True},
            "timeout_seconds": 5,
            "expected_statuses": [200, 204],
            "assertions": [
                {"path": "status", "operator": "equals", "value": "ok"},
                {"path": "data", "operator": "exists"},
            ],
        },
    )
    assert config.test.method == "POST"
    assert config.test.path == "/health"
    assert config.test.expected_statuses == [200, 204]
    assert config.test.assertions[0].operator == "equals"


def test_elasticsearch_config_model_with_basic_auth():
    """Test ElasticsearchConfig supports basic auth."""
    config = ElasticsearchConfig(
        hosts=["https://es.example.com"],
        user="elastic",
        password="secret",
        default_index="claims",
    )
    assert config.hosts == ["https://es.example.com"]
    assert config.user == "elastic"
    assert config.password == "secret"
    assert config.default_index == "claims"


def test_elasticsearch_config_model_with_api_key_pair():
    """Test ElasticsearchConfig supports API key pair auth."""
    config = ElasticsearchConfig(
        hosts=["https://es.example.com"],
        api_key_pair={"id": "key-id", "api_key": "key-secret"},
    )
    assert config.api_key_pair.id == "key-id"
    assert config.api_key_pair.api_key == "key-secret"


def test_elasticsearch_config_rejects_conflicting_api_keys():
    """Test ElasticsearchConfig rejects multiple API key shapes."""
    with pytest.raises(ValidationError, match="either api_key or api_key_pair"):
        ElasticsearchConfig(
            hosts=["https://es.example.com"],
            api_key="key",
            api_key_pair={"api_key": "pair-key"},
        )


def test_mongodb_config_model_with_uri():
    """Test MongoDBConfig supports URI-based configuration."""
    config = MongoDBConfig(uri="mongodb://user:pass@mongo.example.com/claims")
    assert config.uri == "mongodb://user:pass@mongo.example.com/claims"


def test_mongodb_config_model_with_parts():
    """Test MongoDBConfig supports parts-based configuration."""
    config = MongoDBConfig(
        hosts=["mongo.example.com:27017"],
        user="mongo",
        password="secret",
        database="claims",
        tls=True,
    )
    assert config.hosts == ["mongo.example.com:27017"]
    assert config.database == "claims"
    assert config.password == "secret"


def test_mongodb_config_rejects_incomplete_parts():
    """Test MongoDBConfig requires enough connection information."""
    with pytest.raises(ValidationError, match="uri"):
        MongoDBConfig(hosts=["mongo.example.com:27017"])


def test_connection_create_request_valid_elasticsearch():
    """Test ConnectionCreateRequest accepts Elasticsearch configs."""
    req = ConnectionCreateRequest(
        name="es",
        type="elasticsearch",
        frequency="hourly",
        config={"hosts": ["https://es.example.com"], "api_key": "secret"},
    )
    assert req.type == "elasticsearch"
    assert isinstance(req.config, ElasticsearchConfig)


def test_connection_create_request_valid_mongodb_alias():
    """Test ConnectionCreateRequest accepts and normalizes MongoDB aliases."""
    req = ConnectionCreateRequest(
        name="mongo",
        type="mongo",
        frequency="hourly",
        config={"uri": "mongodb://user:pass@mongo.example.com/claims"},
    )
    assert req.type == "mongodb"
    assert isinstance(req.config, MongoDBConfig)


def test_connection_create_request_valid_elasticsearch_alias():
    """Test ConnectionCreateRequest accepts and normalizes Elasticsearch aliases."""
    req = ConnectionCreateRequest(
        name="es",
        type="es",
        frequency="hourly",
        config={"hosts": ["https://es.example.com"], "api_key": "secret"},
    )
    assert req.type == "elasticsearch"
    assert isinstance(req.config, ElasticsearchConfig)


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


def test_sql_config_rejects_api_and_elasticsearch_fields():
    """Test SQLConfig rejects unrelated fields from other config types."""
    with pytest.raises(ValidationError):
        SQLConfig(
            host="128.24.106.89",
            port=1433,
            user="sa",
            password="redacted",
            database="NGProd",
            verify_certs=True,
            request_timeout=30,
            auth={"type": "none"},
            test={"method": "GET"},
        )


def test_connection_model_rejects_existing_sql_document_with_broadened_config():
    """Test direct model validation rejects stale broadened SQL config fields."""
    with pytest.raises(ValidationError):
        Connection(
            id="RVS8qp0BCOZmQ5TKUWH2",
            updated_at="2026-06-30T20:30:06.122600+00:00",
            last_processed_at="2026-05-22T06:22:33.826325Z",
            name="Next Gen Connection",
            created_at="2026-04-20T11:52:41.710801+00:00",
            time="00:00:00",
            type="sql",
            error="",
            config={
                "password": "redacted",
                "database": "NGProd",
                "verify_certs": True,
                "test": {"method": "GET"},
                "request_timeout": 30,
                "port": 1433,
                "auth": {"type": "none"},
                "host": "128.24.106.89",
                "type": "sql",
                "user": "sa",
            },
            frequency="daily",
        )


def test_connection_model_rejects_existing_smb_document_with_broadened_config():
    """Test direct model validation rejects stale broadened SMB config fields."""
    with pytest.raises(ValidationError):
        Connection(
            id="Vm_Ig54BKLqSGw7MPZYG",
            updated_at="2026-06-01T15:23:18.636115+00:00",
            last_processed_at="1970-01-01T00:00:00+00:00",
            name="AI13820 SMB Connection",
            created_at="2026-06-01T15:23:18.636115+00:00",
            time="00:00:00",
            type="smb",
            error="",
            config={
                "password": "redacted",
                "database": "",
                "verify_certs": True,
                "test": {"method": "GET"},
                "request_timeout": 30,
                "port": 445,
                "auth": {"type": "none"},
                "host": "files.example.com",
                "share": "nextgen-claims",
                "type": "smb",
                "user": "share_user",
            },
            frequency="daily",
        )


def test_smb_config_accepts_and_omits_legacy_database_field():
    """SMBConfig should tolerate persisted/create payloads with database."""
    config = SMBConfig(
        host="files.example.com",
        port=445,
        share="nextgen-claims",
        user="share_user",
        password="redacted",
        database="",
    )

    assert config.database == ""
    assert "database" not in config.model_dump()


def test_smb_config_accepts_and_omits_legacy_null_database_field():
    """Legacy docs may persist database as null; SMBConfig should tolerate it."""
    config = SMBConfig(
        host="files.example.com",
        port=445,
        share="nextgen-claims",
        user="share_user",
        password="redacted",
        database=None,
    )

    assert config.database is None
    assert "database" not in config.model_dump()


def test_connection_create_request_accepts_smb_legacy_database_field():
    """SMB create/update payloads may include legacy database from shared forms."""
    req = ConnectionCreateRequest(
        name="File Share Connection",
        type="smb",
        frequency="daily",
        time="00:00:00",
        config={
            "type": "smb",
            "host": "nextgenclaimpdf.file.core.windows.net",
            "port": 445,
            "share": "nextgen-claims",
            "user": "nextgenclaimpdf",
            "password": "redacted",
            "database": "",
        },
    )

    assert isinstance(req.config, SMBConfig)
    assert "database" not in req.model_dump()["config"]


def test_api_config_rejects_known_broadened_schema_fields():
    """Test APIConfig rejects stale fields from the old flattened config schema."""
    with pytest.raises(ValidationError):
        APIConfig(
            url="https://api.example.com",
            auth={"type": "none"},
            port=445,
            verify_certs=True,
            request_timeout=30,
        )


def test_connection_model_rejects_existing_api_document_with_broadened_config():
    """Test direct model validation rejects stale broadened API config fields."""
    with pytest.raises(ValidationError):
        Connection(
            id="api-connection",
            updated_at="2026-07-08T12:00:00+00:00",
            last_processed_at=None,
            name="Athena API Connection",
            created_at="2026-07-08T12:00:00+00:00",
            time="00:00:00",
            type="api",
            error="",
            config={
                "type": "api",
                "url": "https://api.example.com",
                "headers": {"Accept": "application/json"},
                "auth": {"type": "none"},
                "test": {
                    "expected_statuses": [200, 201, 202, 204],
                    "path": "",
                    "method": "GET",
                    "timeout_seconds": 10,
                },
                "port": 445,
                "verify_certs": True,
                "request_timeout": 30,
            },
            frequency="daily",
        )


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
    config = APIConfig(url="https://example.com", headers=None)
    assert config.headers is None


def test_api_config_rejects_extra_fields():
    """Test APIConfig rejects unexpected fields."""
    with pytest.raises(ValidationError):
        APIConfig(
            url="https://example.com",
            auth={"type": "none"},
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
            auth={"type": "bearer", "token": "token"},
        )
    assert "Input should be a valid URL" in str(exc_info.value)


def test_api_config_invalid_auth():
    """Test APIConfig rejects unsupported auth types."""
    with pytest.raises(ValidationError) as exc_info:
        APIConfig(
            url="https://valid.com",
            auth={"type": "digest"},
        )
    assert "Input tag 'digest'" in str(exc_info.value)


def test_api_response_assertion_equals_requires_value():
    """Test equals assertions require a value."""
    with pytest.raises(ValidationError) as exc_info:
        APIConfig(
            url="https://valid.com",
            test={
                "assertions": [{"path": "status", "operator": "equals"}],
            },
        )
    assert "value is required when operator is 'equals'" in str(exc_info.value)


def test_api_test_config_rejects_invalid_expected_status():
    """Test API test config rejects invalid HTTP statuses."""
    with pytest.raises(ValidationError) as exc_info:
        APIConfig(
            url="https://valid.com",
            test={"expected_statuses": [99]},
        )
    assert "valid HTTP status codes" in str(exc_info.value)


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
