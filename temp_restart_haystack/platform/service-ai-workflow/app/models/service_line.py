"""Models for service line remediation and formatting."""

from pydantic import BaseModel, ConfigDict, Field

from app.models.coverage import Coverage


class CodeSuggestion(BaseModel):
    """Suggestion for a code change on a service line."""

    model_config = ConfigDict(extra="forbid")

    code_type: str = Field(
        ...,
        description="Type of code: 'CPT', 'ICD-10', 'HCPCS', 'MODIFIER', etc.",
    )
    original_code: str | None = Field(
        None,
        description="Existing code on the line (if any).",
    )
    suggested_code: str | None = Field(
        None,
        description="New or replacement code (if any).",
    )
    action: str = Field(
        ...,
        description="One of 'add', 'remove', 'replace', 'no_change'.",
    )
    reason: str | None = Field(
        None,
        description="Short justification for this code-level change.",
    )


class DocumentationAction(BaseModel):
    """Action required for documentation before appeal/rebill."""

    model_config = ConfigDict(extra="forbid")

    description: str = Field(
        ...,
        description="What documentation is needed or should be highlighted.",
    )
    responsible_party: str | None = Field(
        None,
        description="Who should act: 'provider', 'biller', 'coder', etc.",
    )


class ServiceLineAnalysis(BaseModel):
    """An object that breaks down the instructions and rationale behind the recommendation."""  # noqa: E501

    model_config = {"extra": "forbid"}

    instructions: str = Field(
        ...,
        description="Analyze and provide the most direct and actionable instructions to fix this service line in one sentence",  # noqa
    )
    rationale: str = Field(
        ...,
        description="Analyze and provide the direct and concise rationale behind the instructions to fix this service line in one sentence.",  # noqa
    )


class ServiceLineDiagnosis(BaseModel):
    """An object for the diagnosis code(s) associated with this service line."""

    model_config = {"extra": "forbid"}

    description: str = Field(
        ..., description="The associated description to this diagnosis code"
    )
    type: str = Field(..., description='Always should be "ICD-10"')
    value: str = Field(
        ...,
        description=(
            "Based on the recommended output from the agent, this would be the suggested diagnosis code to use for resubmission. "  # noqa
            "If no diagnoses code change(s) were recommended, this will be the original diagnosis code(s)"  # noqa
        ),
    )


class ServiceLinePayment(BaseModel):
    """Describe payment information for this service given via the services JSON."""

    model_config = {"extra": "forbid"}

    allowed_amount: float = Field(..., ge=0, description="")
    billed_amount: float = Field(..., ge=0, description="billed amount as a float")
    denied_amount: float = Field(..., ge=0)
    paid_amount: float = Field(..., ge=0)
    potential_amount: float = Field(
        ...,
        ge=0,
        description="potential amount would be the same as denied amount here",
    )


class ServiceLineProcedure(BaseModel):
    """An object for the procedure that's part of this service."""

    model_config = {"extra": "forbid"}

    description: str = Field(..., description="The description of the code")
    type: str = Field(
        ..., description="The type of procedure code this is, usually CPT/HCPCS"
    )
    value: str = Field(
        ...,
        description=(
            "Suggested CPT code after the recommendation from the agent. "
            "If no CPT change is recommended, this would take the original CPT value"
        ),
    )


class ServiceLineOutput(BaseModel):
    """Final structured output for a denied service line analysis."""

    model_config = {"extra": "forbid"}

    analysis: ServiceLineAnalysis | None = Field(
        default=None,
        description="An object that breaks down the instructions and rationale behind the recommendation",  # noqa
    )
    confidence_score: float = Field(
        ...,
        ge=0,
        le=1,
        description=(
            "Interpret the confidence level for this denied service line analysis with how confident it seems the agent is in this fix "  # noqa
            "solving the denial. Confidence Score must be between 0 and 1, with 1 being the highest level of confidence."  # noqa
        ),
    )
    coverage: Coverage | None = Field(
        default=None,
        description="Medical policy coverage analysis for this service line.",
    )
    diagnosis: list[ServiceLineDiagnosis] = Field(
        ...,
        min_length=1,
        description="an array for diagnosis / multiple diagnoses codes associated with this service",  # noqa
    )
    payment: ServiceLinePayment = Field(
        ...,
        description="This object will describe payment information for this service given via the services JSON",  # noqa
    )
    procedure: ServiceLineProcedure = Field(
        ...,
        description="An object for the procedure that's part of this service",
    )
    summary: str = Field(
        ...,
        description=(
            "Synthesize the full analysis for how to fix this denied service line into a direct, actionable recommendation in 1-2 sentences. "  # noqa
            "You can list multiple options if there are, or touch on rationale, but keep it concise."  # noqa
        ),
    )


class LeadServiceLineAnalysis(BaseModel):
    """Wraps the lead agent's narrative analysis of a denied service line."""

    model_config = ConfigDict(extra="forbid")

    text: str = Field(
        ...,
        description=(
            "Full narrative analysis and recommendations from the lead medical "
            "coder for how to resolve the denied service line."
        ),
    )
