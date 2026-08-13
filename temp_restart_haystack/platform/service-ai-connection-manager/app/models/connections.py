"""Models for connection management in a service AI application."""

from datetime import datetime
from typing import Annotated, Literal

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
        literal=True,
        include_in_schema=False,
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


class APIConfig(BaseModel):
    """Configuration parameters for an API connection."""

    type: Literal["api"] = Field(
        "api", exclude=True, literal=True, include_in_schema=False
    )
    url: HttpUrl = Field(..., description="Base URL of the API.")
    auth_type: Literal["bearer", "basic"] = Field(
        ..., description="Authentication type (e.g., bearer, basic)."
    )
    headers: dict[str, str] | None = Field(
        default=None, description="Optional HTTP headers to include in requests."
    )

    model_config = {"extra": "forbid"}


class ElasticsearchApiKey(BaseModel):
    """Elasticsearch API key as id/key pair."""

    id: str | None = Field(None, description="API key id (if using id/key pair)")
    api_key: str = Field(..., description="API key or key portion if using id/key pair")


class ElasticsearchConfig(BaseModel):
    """Elastic / OpenSearch config supporting: basic, api_key, cloud_id, TLS."""

    # Discriminator
    type: Literal["elasticsearch"] = Field(
        "elasticsearch", exclude=True, literal=True, include_in_schema=False
    )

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

    type: Literal["mongodb"] = Field(
        "mongodb", exclude=True, literal=True, include_in_schema=False
    )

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

    type: Literal["smb"] = Field(
        "smb", exclude=True, literal=True, include_in_schema=False
    )
    host: str = Field(
        ..., description="Hostname or IP address of the SMB server."
    )
    port: int = Field(
        445, description="Port number for the SMB server (default: 445)."
    )
    share: str = Field(
        ..., description="Name of the SMB share (e.g. 'nextgen-claims')."
    )
    user: str = Field(..., description="Username for SMB authentication.")
    password: str = Field(..., description="Password for SMB authentication.")
    domain: str | None = Field(
        default=None,
        description="Optional Windows/AD domain for NTLM authentication.",
    )

    # Ignore unknown fields so stale SQL-form fields (e.g. database) don't
    # cause validation errors on documents created before the schema stabilised.
    model_config = {"extra": "ignore"}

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
            raise ValueError(
                f"Connection type '{self.type}'\
                    does not match config type '{self.config.type}'"
            )
        if self.frequency == "daily" and not self.time:
            raise ValueError("Time is required when frequency is 'daily'.")
        return self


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
            raise ValueError(
                f"Connection type '{self.type}'\
                    does not match config type '{self.config.type}'"
            )
        return self

    def model_dump(self, *args, **kwargs):
        """Override model_dump to remove type from params."""
        original = super().model_dump(*args, **kwargs)
        if "config" in original and isinstance(original["config"], dict):
            original["config"].pop("type", None)
        return original


class ConnectionListResponse(BaseModel):
    """Response model for listing multiple connections."""

    connections: list[Connection] = Field(
        default_factory=list, description="List of full connection objects."
    )


class TestConnectionResult(BaseModel):
    """Result of testing a connection."""

    success: bool = Field(
        ..., description="Whether the connection test was successful."
    )
    message: str = Field(
        ..., description="Message providing details about the test result."
    )
    latency: float | None = Field(None, description="Connection latency in seconds")
    version: str | None = Field(None, description="Service version information")
