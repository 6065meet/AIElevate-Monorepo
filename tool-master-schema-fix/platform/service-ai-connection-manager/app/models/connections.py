"""Models for connection management in a service AI application."""

from datetime import datetime
from typing import Annotated, Any, Literal

from pydantic import (
    BaseModel,
    Field,
    HttpUrl,
    constr,
    field_serializer,
    field_validator,
    model_validator,
)


class SQLConfig(BaseModel):
    """Configuration parameters for a SQL connection."""

    type: Literal["sql"] = Field(
        "sql",
        description="Type discriminator for SQL config.",
        exclude=True,
    )
    host: str = Field(..., description="Hostname or IP address of the SQL server.")
    port: int = Field(..., description="Port number to connect to the SQL server.")
    user: str = Field(..., description="Username for SQL authentication.")
    password: str = Field(..., description="Password for SQL authentication.")
    database: str = Field(..., description="Name of the SQL database to connect to.")
    share: str | None = Field(
        default=None,
        description="SMB share name. Allowed on SQL configs for schema compatibility.",
    )

    model_config = {"extra": "forbid"}


class NoAuthConfig(BaseModel):
    """API authentication configuration for public APIs."""

    type: Literal["none"] = Field("none", description="No authentication.")

    model_config = {"extra": "forbid"}


class BearerAuthConfig(BaseModel):
    """API authentication configuration for static bearer tokens."""

    type: Literal["bearer"] = Field("bearer", description="Bearer token auth.")
    token: str = Field(..., min_length=1, description="Bearer token.")

    model_config = {"extra": "forbid"}


class BasicAuthConfig(BaseModel):
    """API authentication configuration for HTTP Basic auth."""

    type: Literal["basic"] = Field("basic", description="HTTP Basic auth.")
    username: str = Field(..., min_length=1, description="Basic auth username.")
    password: str = Field(..., min_length=1, description="Basic auth password.")

    model_config = {"extra": "forbid"}


class APIKeyAuthConfig(BaseModel):
    """API authentication configuration for API keys."""

    type: Literal["api_key"] = Field("api_key", description="API key auth.")
    placement: Literal["header", "query"] = Field(
        ..., description="Where to attach the API key."
    )
    name: str = Field(..., min_length=1, description="Header or query parameter name.")
    key: str = Field(..., min_length=1, description="API key value.")

    model_config = {"extra": "forbid"}


class OAuth2ClientCredentialsAuthConfig(BaseModel):
    """API authentication configuration for OAuth2 client credentials."""

    type: Literal["oauth2_client_credentials"] = Field(
        "oauth2_client_credentials", description="OAuth2 client credentials auth."
    )
    token_url: HttpUrl = Field(..., description="OAuth2 token endpoint URL.")
    client_id: str = Field(..., min_length=1, description="OAuth2 client ID.")
    client_secret: str = Field(..., min_length=1, description="OAuth2 client secret.")
    token_endpoint_auth_method: Literal[
        "client_secret_basic", "client_secret_post", "none"
    ] = Field(
        "client_secret_basic",
        description="How client credentials are sent to the OAuth2 token endpoint.",
    )
    scopes: list[str] | None = Field(
        default=None, description="Optional OAuth2 scopes."
    )
    audience: str | None = Field(default=None, description="Optional OAuth audience.")
    token_request_headers: dict[str, str] | None = Field(
        default=None, description="Optional headers for the token request."
    )
    token_request_fields: dict[str, str] | None = Field(
        default=None, description="Optional extra token request form fields."
    )

    model_config = {"extra": "forbid"}


APIAuthConfig = Annotated[
    NoAuthConfig
    | BearerAuthConfig
    | BasicAuthConfig
    | APIKeyAuthConfig
    | OAuth2ClientCredentialsAuthConfig,
    Field(discriminator="type"),
]


class APIResponseAssertion(BaseModel):
    """Simple assertion against a JSON response body."""

    path: str = Field(..., min_length=1, description="Dot-path into JSON response.")
    operator: Literal["exists", "equals", "not_empty"] = Field(
        ..., description="Assertion operator."
    )
    value: Any | None = Field(
        default=None, description="Expected value for equals assertions."
    )

    model_config = {"extra": "forbid"}

    @model_validator(mode="after")
    def validate_value_for_equals(self) -> "APIResponseAssertion":
        """Require a comparison value for equality assertions."""
        if self.operator == "equals" and self.value is None:
            raise ValueError("value is required when operator is 'equals'.")
        return self


class APITestConfig(BaseModel):
    """Custom API connection test probe configuration."""

    method: Literal["GET", "POST", "PUT", "PATCH", "DELETE"] = Field(
        "GET", description="HTTP method for the test probe."
    )
    path: str = Field("", description="Path appended to the API base URL.")
    query: dict[str, str | int | float | bool] | None = Field(
        default=None, description="Optional query parameters for the test probe."
    )
    headers: dict[str, str] | None = Field(
        default=None, description="Optional headers for the test probe."
    )
    body: dict[str, Any] | list[Any] | str | None = Field(
        default=None, description="Optional JSON request body for the test probe."
    )
    timeout_seconds: float = Field(
        10.0, gt=0, description="Timeout for the test probe in seconds."
    )
    expected_statuses: list[int] = Field(
        default_factory=lambda: [200, 201, 202, 204],
        description="HTTP statuses considered successful.",
    )
    assertions: list[APIResponseAssertion] | None = Field(
        default=None, description="Optional JSON response assertions."
    )

    model_config = {"extra": "forbid"}

    @field_validator("expected_statuses")
    @classmethod
    def validate_expected_statuses(cls, v: list[int]) -> list[int]:
        """Require valid HTTP status codes."""
        if not v:
            raise ValueError("expected_statuses must not be empty.")
        invalid = [status for status in v if status < 100 or status > 599]
        if invalid:
            raise ValueError("expected_statuses must contain valid HTTP status codes.")
        return v


class APIConfig(BaseModel):
    """Configuration parameters for an API connection."""

    type: Literal["api"] = Field("api", exclude=True)
    url: HttpUrl = Field(..., description="Base URL of the API.")
    headers: dict[str, str] | None = Field(
        default=None, description="Optional HTTP headers to include in requests."
    )
    auth: APIAuthConfig = Field(
        default_factory=NoAuthConfig,
        discriminator="type",
        description="Authentication configuration for API requests.",
    )
    test: APITestConfig | None = Field(
        default=None, description="Optional custom test connection probe."
    )

    model_config = {"extra": "forbid"}


class ElasticsearchApiKey(BaseModel):
    """Elasticsearch API key as id/key pair."""

    id: str | None = Field(None, description="API key id (if using id/key pair)")
    api_key: str = Field(..., description="API key or key portion if using id/key pair")


class ElasticsearchConfig(BaseModel):
    """Elastic / OpenSearch config supporting: basic, api_key, cloud_id, TLS."""

    # Discriminator
    type: Literal["elasticsearch"] = Field("elasticsearch", exclude=True)

    # Connection
    hosts: list[str] | None = Field(
        default=None,
        description="List of HTTPS/HTTP endpoints; omit if using cloud_id.",
    )
    cloud_id: str | None = Field(
        default=None, description="Elastic Cloud cloud_id alternative to hosts."
    )

    # Auth (choose one)
    user: str | None = Field(default=None, description="Basic auth username.")
    password: str | None = Field(default=None, description="Basic auth password.")
    api_key: str | None = Field(default=None, description="API key as a single token.")
    api_key_pair: ElasticsearchApiKey | None = Field(
        default=None, description="Optional id+api_key pair."
    )

    # TLS / client
    verify_certs: bool | None = Field(default=True, description="Verify TLS certs.")
    ca_certs: str | None = Field(default=None, description="Path to CA bundle.")
    request_timeout: int | None = Field(default=30, description="Timeout seconds.")
    default_index: str | None = Field(
        default=None, description="Optional default index."
    )

    model_config = {"extra": "forbid"}

    @model_validator(mode="after")
    def validate_auth(self) -> "ElasticsearchConfig":
        """Validate that auth parameters are correctly provided."""
        # one of: (user+password) | api_key | api_key_pair | (none for anonymous/dev)
        if self.api_key and self.api_key_pair:
            raise ValueError("Provide either api_key or api_key_pair, not both.")
        if (self.user and not self.password) or (self.password and not self.user):
            raise ValueError("Both user and password are required for basic auth.")
        if not self.hosts and not self.cloud_id:
            raise ValueError("Provide 'hosts' or 'cloud_id'.")
        return self


class MongoDBConfig(BaseModel):
    """Motor/Mongo config supporting URI or built-from-parts."""

    type: Literal["mongodb"] = Field("mongodb", exclude=True)

    # Either provide a full URI or build from parts
    uri: str | None = Field(default=None, description="Full MongoDB URI (preferred).")

    # Parts (used if uri is not provided)
    hosts: list[str] | None = Field(
        default=None, description="Host(s) or SRV endpoint."
    )
    user: str | None = Field(default=None, description="Username.")
    password: str | None = Field(default=None, description="Password.")
    database: str | None = Field(default=None, description="Default database.")
    replica_set: str | None = Field(default=None, description="Replica set name.")
    tls: bool | None = Field(default=None, description="Enable TLS.")
    auth_source: str | None = Field(default=None, description="Auth database.")
    read_preference: (
        Literal[
            "primary", "primaryPreferred", "secondary", "secondaryPreferred", "nearest"
        ]
        | None
    ) = Field(default=None, description="Read preference.")
    directConnection: bool | None = Field(default=None, description="Direct connect.")

    model_config = {"extra": "forbid"}

    @model_validator(mode="after")
    def validate_sources(self) -> "MongoDBConfig":
        """Validate that either uri is provided or hosts+database are set."""
        if not self.uri:
            if not self.hosts or not self.database:
                raise ValueError("Provide 'uri' OR ('hosts' and 'database').")
            # If username provided, require password (explicit)
            if (self.user and not self.password) or (self.password and not self.user):
                raise ValueError(
                    "Both user and password are required if either is set."
                )
        return self


class SMBConfig(BaseModel):
    """Configuration parameters for an SMB file share connection."""

    type: Literal["smb"] = Field("smb", exclude=True)
    host: str = Field(..., description="Hostname or IP address of the SMB server.")
    port: int = Field(445, description="Port number for the SMB server (default: 445).")
    share: str = Field(
        ..., description="Name of the SMB share (e.g. 'nextgen-claims')."
    )
    user: str = Field(..., description="Username for SMB authentication.")
    password: str = Field(..., description="Password for SMB authentication.")
    domain: str | None = Field(
        default=None,
        description="Optional Windows/AD domain for NTLM authentication.",
    )
    database: str | None = Field(
        default=None,
        description=(
            "Legacy compatibility field. SMB connections use share for the file "
            "share name."
        ),
        exclude=True,
    )

    model_config = {"extra": "forbid"}

    @field_validator("host")
    @classmethod
    def validate_host(cls, v: str) -> str:
        """Strip whitespace and reject an empty host."""
        v = v.strip()
        if not v:
            raise ValueError("SMB host cannot be empty")
        return v

    @field_validator("port")
    @classmethod
    def validate_port(cls, v: int) -> int:
        """Ensure port is in the valid TCP range."""
        if not (1 <= v <= 65535):
            raise ValueError(f"SMB port must be between 1 and 65535, got {v}")
        return v

    @field_validator("share")
    @classmethod
    def validate_share(cls, v: str) -> str:
        """Normalise share name: strip whitespace and leading UNC separators."""
        v = v.strip().lstrip("\\/")
        if not v:
            raise ValueError("SMB share name cannot be empty")
        return v


ConnectionConfig = Annotated[
    SQLConfig | APIConfig | ElasticsearchConfig | MongoDBConfig | SMBConfig,
    Field(discriminator="type"),
]

# Accepted top-level types (backward compatible aliases)
TopLevelType = Literal["sql", "api", "elasticsearch", "mongodb", "smb"]


class ConnectionCreateRequest(BaseModel):
    """Request model for creating a new connection."""

    name: constr(min_length=1) = Field(..., description="Name of the connection.")
    type: TopLevelType = Field(..., description="Type of connection.")

    frequency: Literal["daily", "hourly", "every 12 hours"] = Field(
        ..., description="Execution frequency."
    )
    time: constr(pattern=r"^\d{2}:\d{2}:\d{2}$") | None = Field(
        None, description="Scheduled time in HH:MM:SS format."
    )
    config: ConnectionConfig = Field(
        ..., description="Connection-specific configuration."
    )
    last_workflow_run_id: str | None = Field(
        default=None, description="ID of the last workflow run for this connection."
    )
    org_id: str | None = Field(
        default=None,
        description=(
            "Optional organization ID. When the relational-DB feature flag is enabled "
            "this must be a valid UUID; for Elasticsearch backends any string "
            "is accepted."
        ),
    )

    model_config = {"extra": "forbid"}

    @model_validator(mode="before")
    @classmethod
    def inject_type_into_config(cls, data: dict) -> dict:
        """Inject the top-level type into the config for proper discrimination."""
        if "type" not in data or "config" not in data:
            raise ValueError("Missing required fields.")

        connection_type = data["type"]
        config_data = data["config"]
        if not isinstance(config_data, dict):
            raise TypeError("config must be an object.")

        # Normalize aliases to canonical discriminators
        norm = {"es": "elasticsearch", "mongo": "mongodb"}.get(
            connection_type, connection_type
        )

        config_data["type"] = norm
        data["type"] = norm  # normalize top-level too to satisfy later validators
        data["config"] = config_data
        return data

    # After validation, this will become one of the actual config models
    config: ConnectionConfig

    @model_validator(mode="after")
    def validate_type_matches_config_and_time(self) -> "ConnectionCreateRequest":
        """Ensure connection type matches config type and time is required for daily."""
        if self.type != self.config.type:
            raise ValueError(f"Connection type '{self.type}'\
                    does not match config type '{self.config.type}'")
        if self.frequency == "daily" and not self.time:
            raise ValueError("Time is required when frequency is 'daily'.")
        return self


class ConnectionLastProcessedAtUpdate(BaseModel):
    """Request model for updating a connection processing watermark."""

    last_processed_at: datetime = Field(
        ..., description="Timestamp when this connection was last processed."
    )

    model_config = {"extra": "forbid"}


class Connection(BaseModel):
    """Full connection model with audit timestamps."""

    id: str = Field(..., description="Unique identifier for the connection.")
    name: str = Field(..., description="Name of the connection.")
    type: Literal["sql", "api", "elasticsearch", "mongodb", "smb"] = Field(
        ..., description="Type of the connection."
    )
    frequency: str = Field(..., description="Frequency at which the connection runs.")
    time: constr(pattern=r"^\d{2}:\d{2}:\d{2}$") = Field(
        ..., description="Time of day when the connection runs."
    )
    config: ConnectionConfig = Field(
        ..., description="Connection-specific configuration."
    )
    created_at: datetime | None = Field(
        default=None, description="Timestamp when the connection was created."
    )
    updated_at: datetime | None = Field(
        default=None, description="Timestamp when the connection was last updated."
    )
    last_processed_at: datetime | None = Field(
        default=None,
        description="Timestamp when the connection's claims were last processed.",
    )
    error: str | None = Field(
        default=None,
        description="Error message if test connection failed, null otherwise",
    )
    last_workflow_run_id: str | None = Field(
        default=None, description="ID of the last workflow run for this connection."
    )
    model_config = {"extra": "forbid"}

    @field_serializer("created_at", "updated_at", "last_processed_at")
    def serialize_dt(self, dt: datetime | None) -> str | None:
        """Serialize datetime fields to ISO 8601."""
        return dt.isoformat() if dt else None

    @model_validator(mode="after")
    def validate_type_matches_config(self) -> "Connection":
        """Ensure the top-level type matches the embedded config type."""
        if self.type != self.config.type:
            raise ValueError(f"Connection type '{self.type}'\
                    does not match config type '{self.config.type}'")
        return self

    def model_dump(self, *args, **kwargs):
        """Override model_dump to remove type from params."""
        original = super().model_dump(*args, **kwargs)
        if "config" in original and isinstance(original["config"], dict):
            original["config"].pop("type", None)
        return original


class ConnectionBatchGetRequest(BaseModel):
    """Request model for fetching multiple connections by ID in one call."""

    ids: list[str] = Field(
        ...,
        min_length=1,
        max_length=1000,
        description="Connection IDs to fetch. Capped so a single query cannot "
        "silently truncate results; callers must batch larger sets.",
    )

    model_config = {"extra": "forbid"}


class ConnectionListResponse(BaseModel):
    """Response model for listing multiple connections."""

    connections: list[Connection] = Field(
        default_factory=list, description="List of full connection objects."
    )


class TestConnectionResult(BaseModel):
    """Result of testing a connection."""

    __test__ = False

    success: bool = Field(
        ..., description="Whether the connection test was successful."
    )
    message: str = Field(
        ..., description="Message providing details about the test result."
    )
    latency: float | None = Field(None, description="Connection latency in seconds")
    version: str | None = Field(None, description="Service version information")
