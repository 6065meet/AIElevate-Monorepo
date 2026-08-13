"""Pydantic models for [Component Name].

This module defines the input and output schemas used by the component.
All models should have clear Field descriptions for documentation.
"""

from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class InputModel(BaseModel):
    """Input data structure for the component.

    Use this model when the component expects structured input rather than
    simple primitives.
    """

    model_config = ConfigDict(extra="forbid")  # Strict validation

    required_field: str = Field(
        ...,
        description="Description of what this field contains.",
        examples=["example_value"],
    )
    optional_field: Optional[str] = Field(
        None,
        description="Description of optional field and default behavior.",
    )
    list_field: list[str] = Field(
        default_factory=list,
        description="Description of the list contents.",
    )


class OutputModel(BaseModel):
    """Output data structure from the component.

    This model represents the structured result returned by the component.
    It should capture all information needed by downstream components.
    """

    model_config = ConfigDict(extra="ignore")  # Lenient for forward compatibility

    field_name: str = Field(
        ...,
        description="Description of this output field.",
    )
    confidence: float = Field(
        ...,
        ge=0.0,
        le=1.0,
        description="Confidence score for the result (0.0 to 1.0).",
    )
    reasoning: Optional[str] = Field(
        None,
        description="Optional explanation of how the result was determined.",
    )


class DetailedResult(BaseModel):
    """Detailed result with nested information.

    Use nested models when the output has complex structure.
    """

    summary: str = Field(..., description="High-level summary.")
    details: list[OutputModel] = Field(
        default_factory=list,
        description="List of detailed results.",
    )
    metadata: dict[str, str] = Field(
        default_factory=dict,
        description="Additional metadata about the processing.",
    )


# Example: Enum-like constrained fields
class StatusResult(BaseModel):
    """Result with constrained status values."""

    status: str = Field(
        ...,
        description="One of: success | partial | failed | unknown",
    )
    message: str = Field(..., description="Human-readable status message.")

    # Alternative: Use Literal for strict typing
    # from typing import Literal
    # status: Literal["success", "partial", "failed", "unknown"]
