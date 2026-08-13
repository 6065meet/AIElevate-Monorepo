"""Models for connection management in a service AI application."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    Field,
    HttpUrl,
    constr,
    field_serializer,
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


ConnectionConfig = Annotated[SQLConfig | APIConfig, Field(discriminator="type")]


class ConnectionCreateRequest(BaseModel):
    """Request model for creating a new connection."""

    name: constr(min_length=1) = Field(..., description="Name of the connection.")
    type: Literal["sql", "api"] = Field(
        ..., description="Type of connection (sql or api)."
    )
    frequency: Literal["daily", "hourly", "every 12 hours"] = Field(
        ..., description="Execution frequency."
    )
    time: constr(pattern=r"^\d{2}:\d{2}:\d{2}$") | None = Field(
        None, description="Scheduled time in HH:MM:SS format."
    )
    config: ConnectionConfig = Field(
        ..., description="Connection-specific configuration."
    )

    model_config = {"extra": "forbid"}

    @model_validator(mode="before")
    @classmethod
    def inject_type_into_config(cls, data: dict) -> dict:
        """Inject the connection type into the config dict before validation."""
        if "type" not in data or "config" not in data:
            raise ValueError("Missing required fields.")

        connection_type = data["type"]
        config_data = data["config"]

        if not isinstance(config_data, dict):
            raise TypeError("config must be an object.")

        # Inject the discriminator value into the config dict
        config_data["type"] = connection_type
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
    type: Literal["sql", "api"] = Field(..., description="Type of the connection.")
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
