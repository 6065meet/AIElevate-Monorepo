"""Tool management models for API and database tools."""

from datetime import datetime
from typing import Annotated, Any, Literal

from pydantic import BaseModel, Field, field_serializer, model_validator


class BaseToolMetadata(BaseModel):
    """Base metadata fields for tool creation."""

    model_config = {"extra": "forbid"}

    version: str | None = Field("1.0.0", description="Version of the tool definition.")
    tags: list[str] | None = Field(
        default_factory=list, description="Tags associated with the tool."
    )
    enabled: bool | None = Field(
        True, description="Whether the tool is currently active."
    )


class Parameter(BaseModel):
    """Single input or static parameter for a tool."""

    name: str = Field(..., description="Name of the parameter.")
    type: Literal["string", "integer", "boolean", "number", "array", "object"] = Field(
        ..., description="Type of the parameter (used to construct input schema)."
    )
    description: str | None = Field(None, description="Description of the parameter.")
    value: Any | None = Field(
        None,
        description="Static value for the parameter. Leave null if dynamic.",
    )
    dynamic: bool = Field(
        True,
        description="Whether the parameter should be provided by the LLM at runtime.",
    )
    required: bool = Field(
        True,
        description="Whether the parameter is required at runtime (ignored if static).",
    )


class ToolMetadata(BaseToolMetadata):
    """Extended metadata with timestamps."""

    created_at: datetime | None = None
    updated_at: datetime | None = None

    @field_serializer("created_at", "updated_at")
    def serialize_datetime(self, value: datetime | None) -> str | None:
        """Serialize datetime fields to ISO 8601 string format."""
        return value.isoformat() if value else None


class APIParams(BaseModel):
    """Parameters required for API (HTTP REST) tool execution."""

    type: Literal["api"] = Field(
        "api",
        description="Type discriminator for API tools.",
        exclude=True,
    )
    method: Parameter
    uri: Parameter
    body: dict[str, Parameter] = Field(default_factory=dict)
    params: dict[str, Parameter] = Field(default_factory=dict)

    model_config = {"extra": "forbid"}


class DatabaseJoinConfig(BaseModel):
    """Join configuration for database queries."""

    table: Parameter = Field(..., description="Table to join with.")
    on: dict[str, str] = Field(..., description="Join condition mapping.")
    type: Parameter = Field(
        ..., description="Type of SQL join (e.g., inner, left, right, outer)."
    )


class DatabaseWhereClause(BaseModel):
    """Where clause for filtering database queries."""

    field: Parameter = Field(..., description="Field to apply the condition on.")
    condition: Parameter = Field(
        ..., description="Comparison operator (e.g., equals, greater_than)."
    )
    value: Parameter = Field(..., description="Value to compare against.")


class DatabaseParams(BaseModel):
    """Parameters required for executing a database query."""

    type: Literal["database"] = Field(
        "database",
        description="Type discriminator for database tools.",
        literal=True,
        exclude=True,
    )

    from_: Parameter = Field(..., alias="from", description="Base table to query.")
    select: Parameter = Field(..., description="List of columns to select.")
    where: DatabaseWhereClause | None = Field(
        None, description="Optional filtering clause."
    )
    order_by: Parameter | None = Field(None, description="Field to order results by.")
    limit: Parameter | None = Field(
        None, description="Maximum number of records to return."
    )
    offset: Parameter | None = Field(None, description="Number of records to skip.")
    group_by: Parameter | None = Field(None, description="List of columns to group by.")
    join: DatabaseJoinConfig | None = Field(
        None, description="Join configuration for related tables."
    )

    model_config = {"extra": "forbid", "populate_by_name": True}


ToolParams = Annotated[APIParams | DatabaseParams, Field(discriminator="type")]


class Tool(BaseModel):
    """Tool definition that can execute against a configured connection."""

    id: str = Field(..., description="Unique identifier for the tool.")

    name: str = Field(
        ...,
        description="Unique name of the tool (snake_case recommended).",
        min_length=1,
    )
    description: str = Field(
        ...,
        description="Human-readable description of what the tool does.",
        min_length=1,
    )
    type: Literal["api", "database"] = Field(
        ..., description="Type of the tool (determines execution semantics)."
    )
    connection_id: str = Field(
        ...,
        description="ID of the external connection configuration to use.",
        min_length=1,
    )
    metadata: ToolMetadata | None = Field(
        default_factory=ToolMetadata, description="Optional metadata for the tool."
    )
    params: ToolParams = Field(
        ..., description="Execution parameters specific to the tool's type."
    )
    model_config = {"extra": "forbid"}

    @model_validator(mode="after")
    def validate_type_matches_params(self) -> "Tool":
        """Ensure the tool type matches the params type."""
        if self.type != self.params.type:
            raise ValueError(
                f"Tool type '{self.type}' \
                    does not match params type '{self.params.type}'"
            )
        return self

    def model_dump(self, *args, **kwargs):
        """Override model_dump to remove type from params."""
        original = super().model_dump(*args, **kwargs)
        if "params" in original and isinstance(original["params"], dict):
            original["params"].pop("type", None)
        return original


class ToolCreateRequest(BaseModel):
    """Request model for creating a new tool."""

    name: str = Field(
        ...,
        description="Unique name of the tool (snake_case recommended).",
        min_length=1,
    )
    description: str = Field(
        ...,
        description="Human-readable description of what the tool does.",
        min_length=1,
    )
    type: Literal["api", "database"] = Field(
        ..., description="Type of the tool (determines execution semantics)."
    )
    connection_id: str = Field(
        ...,
        description="ID of the connection configuration to use.",
        min_length=1,
    )
    params: ToolParams = Field(
        ..., description="Execution parameters specific to the tool type."
    )
    metadata: BaseToolMetadata | None = Field(
        default_factory=BaseToolMetadata, description="Optional metadata for the tool."
    )
    model_config = {"extra": "forbid"}

    model_config = {"extra": "forbid"}

    @model_validator(mode="before")
    @classmethod
    def inject_type_into_params(cls, data: dict) -> dict:
        """Inject the type discriminator into params if not already present."""
        if "type" not in data or "params" not in data:
            raise ValueError("Missing required 'type' or 'params' field.")
        tool_type = data["type"]
        params = data["params"]

        if not isinstance(params, dict):
            raise TypeError("params must be an object.")

        # Inject the type discriminator
        params["type"] = tool_type
        data["params"] = params
        return data

    params: ToolParams

    @model_validator(mode="after")
    def validate_type_matches_params(self) -> "Tool":
        """Ensure the tool type matches the params type."""
        if self.type != self.params.type:
            raise ValueError(
                f"Tool type '{self.type}'\
                    does not match params type '{self.params.type}'"
            )
        return self


class ExportedTool(BaseModel):
    """Model for exporting a tool without metadata."""

    name: str = Field(..., description="Unique name of the tool.")
    description: str = Field(..., description="Human-readable description of the tool.")
    type: Literal["api", "database"] = Field(..., description="Type of the tool.")
    connection_id: str = Field(..., description="ID of the connection configuration.")
    params: ToolParams = Field(..., description="Execution parameters for the tool.")


class ToolListResponse(BaseModel):
    """Response model for listing multiple tools."""

    tools: list[Tool] = Field(
        default_factory=list, description="List of full tool definitions."
    )


class ExportedToolListResponse(BaseModel):
    """Response model for exporting multiple tools."""

    tools: list[ExportedTool] = Field(
        default_factory=list, description="List of exported tool definitions."
    )
