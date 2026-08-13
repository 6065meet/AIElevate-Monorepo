"""Query models for API and database queries."""

from typing import Any, Literal

from pydantic import BaseModel, Field


class Parameter(BaseModel):
    """Single input or static parameter for a tool."""

    type: Literal["string", "integer", "boolean", "number", "array", "object"] = Field(
        ..., description="Type of the parameter (used to construct input schema)."
    )
    value: Any | None = Field(
        None,
        description="Static value for the parameter. Leave null if dynamic.",
    )


class DatabaseWhereClause(BaseModel):
    """Where clause for filtering database queries."""

    field: str = Field(..., description="Field to apply the condition on.")
    condition: str = Field(
        ..., description="Comparison operator (e.g., equals, gt, lt)."
    )
    value: Any | None = Field(
        None,
        description="Static value for the parameter. Leave null if dynamic.",
    )


class DatabaseFlexibleWhere(BaseModel):
    """Flexible WHERE payload that can represent multiple shapes.

    Can be:
      • a single condition object (same shape as DatabaseWhereClause),
      • a list of condition objects (AND by default),
      • or a logical group: {"and": [...]} / {"or": [...]}

    Example:
      {"and": [
          {"field": "status", "condition": "equals", "value": "active"},
          {"or": [
              {"field": "age", "condition": "gte", "value": 21},
              {"field": "is_admin", "condition": "equals", "value": True}
          ]}
      ]}

    """

    expression: dict | list = Field(
        ...,
        description="Structured where expression supporting 'and'/'or' groups and condition objects",  # noqa: E501
    )


class FieldSearchRequest(BaseModel):
    """Schema for searching a single field in Elasticsearch."""

    path: str = Field(
        ..., description="Exact field path, e.g., 'encounters.codes.type.keyword'"
    )
    operator: Literal["term", "terms", "match"] = Field(
        "term", description="Search operator to apply to the field"
    )
    value: Any = Field(..., description="Value to match (list for 'terms')")
    fuzziness: Literal["AUTO"] | int | None = Field(
        None, description="Fuzziness for match operator; ignored for term/terms"
    )
    case_insensitive: bool = Field(
        True, description="Case-insensitive for 'term' queries"
    )
    size: int = Field(20, ge=0, description="Number of results to return")
    from_: int = Field(0, alias="from", ge=0, description="Pagination offset")
