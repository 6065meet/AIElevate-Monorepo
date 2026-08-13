"""Pydantic models for the master schema claim object.

These models represent the structured output of the Stage 3 Claim Object Formation
in the master schema pipeline. The models mirror the 837 claim structure with
loop2000a, loop2000b, loop2300, and service lines (loop2400).
"""

from typing import Any

from pydantic import BaseModel, ConfigDict, Field

# ============================================================================
# CARC/RARC Models (Claim Adjustment Reason Codes / Remittance Advice Remark Codes)
# ============================================================================


class CARCEntry(BaseModel):
    """Claim Adjustment Reason Code entry."""

    model_config = ConfigDict(extra="forbid")

    code: str | None = Field(None, description="CARC code (e.g., 'CO45', 'PR1').")
    description: str | None = Field(
        None, description="Description of the adjustment reason."
    )
    amount: float = Field(default=0.0, description="Adjustment amount.")


class RARCEntry(BaseModel):
    """Remittance Advice Remark Code entry."""

    model_config = ConfigDict(extra="forbid")

    code: str | None = Field(None, description="RARC code (e.g., 'N130', 'M76').")
    description: str | None = Field(None, description="Description of the remark.")


# ============================================================================
# Provider Models
# ============================================================================


class ProviderInfo(BaseModel):
    """Provider information (billing, rendering, referring, service facility)."""

    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(None, description="Provider/facility name.")
    id: str | None = Field(None, description="Provider NPI or identifier.")
    address: str | None = Field(None, description="Address line 1.")
    city: str | None = Field(None, description="City.")
    state: str | None = Field(None, description="State code.")
    zip: str | None = Field(None, description="ZIP code.")
    taxId: str | None = Field(None, description="Tax ID.")
    lastName: str | None = Field(None, description="Provider last name.")
    firstName: str | None = Field(None, description="Provider first name.")
    middleInitial: str | None = Field(None, description="Provider middle initial.")
    providerId: str | None = Field(None, description="Provider identifier (NPI).")


# ============================================================================
# Loop 2000A - Billing Provider
# ============================================================================


class Loop2000A(BaseModel):
    """Loop 2000A: Billing Provider Information."""

    model_config = ConfigDict(extra="forbid")

    provider: ProviderInfo | None = Field(None, description="Billing provider details.")


# ============================================================================
# Loop 2000B - Subscriber/Patient
# ============================================================================


class SubscriberInfo(BaseModel):
    """Subscriber information."""

    model_config = ConfigDict(extra="forbid")

    payerResponsibility: str | None = Field(
        None, description="Payer responsibility type."
    )
    policyGroupNumber: str | None = Field(None, description="Policy group number.")
    insuranceType: str | None = Field(None, description="X12 insurance type code.")
    claimType: str | None = Field(None, description="X12 claim filing code.")


class PatientInfo(BaseModel):
    """Patient demographic information."""

    model_config = ConfigDict(extra="forbid")

    lastName: str | None = Field(None, description="Patient last name.")
    firstName: str | None = Field(None, description="Patient first name.")
    middleInitial: str | None = Field(None, description="Patient middle initial.")
    id: str | None = Field(None, description="Patient member ID (policy number).")
    address: str | None = Field(None, description="Patient address.")
    city: str | None = Field(None, description="City.")
    state: str | None = Field(None, description="State.")
    country: str | None = Field(None, description="Country.")
    zip: str | None = Field(None, description="ZIP code.")
    dateOfBirth: str | None = Field(None, description="Date of birth.")
    sex: str | None = Field(None, description="Gender code.")


class PayerInfo(BaseModel):
    """Payer information."""

    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(None, description="Payer name.")
    aliasName: str | None = Field(None, description="Payer alias name.")
    id: str | None = Field(None, description="Payer ID.")
    address: str | None = Field(None, description="Payer address.")
    city: str | None = Field(None, description="City.")
    state: str | None = Field(None, description="State.")
    zip: str | None = Field(None, description="ZIP code.")


class Loop2000B(BaseModel):
    """Loop 2000B: Subscriber/Patient Information."""

    model_config = ConfigDict(extra="forbid")

    subscriber: SubscriberInfo | None = Field(None, description="Subscriber details.")
    patient: PatientInfo | None = Field(None, description="Patient demographics.")
    payer: PayerInfo | None = Field(None, description="Payer information.")


# ============================================================================
# Loop 2300 - Claim Information
# ============================================================================


class Loop2300(BaseModel):
    """Loop 2300: Claim-level Information."""

    model_config = ConfigDict(extra="forbid")

    claimIdentifier: str | None = Field(None, description="Claim ID.")
    claimAmount: float = Field(default=0.0, description="Total claim charge amount.")
    placeOfService: str | None = Field(None, description="Place of service code.")
    claimNote: list[str] = Field(
        default_factory=list, description="Claim notes/narratives."
    )
    primaryDiagnosisCode: str | None = Field(
        None, description="Primary diagnosis code (ICD)."
    )
    diagnosisCodes: list[str] = Field(
        default_factory=list, description="Secondary diagnosis codes."
    )
    referringProvider: ProviderInfo | None = Field(
        None, description="Referring provider."
    )
    renderingProvider: ProviderInfo | None = Field(
        None, description="Rendering provider."
    )
    taxonomyCode: str | None = Field(None, description="Provider taxonomy code.")
    secondaryTaxonomyCode: str | None = Field(
        None, description="Secondary taxonomy code."
    )
    serviceFacility: ProviderInfo | None = Field(
        None, description="Service facility location."
    )


# ============================================================================
# Loop 2400 - Service Line (Submission)
# ============================================================================


class ServiceLineSubmission(BaseModel):
    """Service line submission data (Loop 2400)."""

    model_config = ConfigDict(extra="forbid")

    lineNumber: str | None = Field(None, description="Line sequence number.")
    procedureCode: str | None = Field(None, description="HCPCS/CPT procedure code.")
    modifiers: list[str] = Field(
        default_factory=list, description="Procedure modifiers."
    )
    procedureDescription: str | None = Field(None, description="Procedure description.")
    amountBilled: float = Field(default=0.0, description="Line charge amount.")
    unitsBilled: float = Field(default=0.0, description="Units of service.")
    diagnosisPointers: list[str] = Field(
        default_factory=list, description="Diagnosis code pointers."
    )
    diagnosisCodes: list[dict[str, Any]] = Field(
        default_factory=list, description="Resolved diagnosis codes with descriptions."
    )
    serviceDate: str | None = Field(None, description="Date of service (YYYY-MM-DD).")
    referenceId: str | None = Field(None, description="Charge ID reference.")


# ============================================================================
# Service Line Remittance (835 Response)
# ============================================================================


class ServiceLineRemittance(BaseModel):
    """Service line remittance/835 response data."""

    model_config = ConfigDict(extra="forbid")

    allowedAmount: float = Field(default=0.0, description="Allowed amount from payer.")
    paidAmount: float = Field(default=0.0, description="Paid amount from payer.")
    status: str | None = Field(
        None, description="Payment status (denial/paid-or-adjusted)."
    )
    carcs: list[CARCEntry] = Field(
        default_factory=list, description="CARC adjustments."
    )
    rarcs: list[RARCEntry] = Field(default_factory=list, description="RARC remarks.")
    createTimestamp: str | None = Field(
        None, description="Remittance create timestamp."
    )


# ============================================================================
# Combined Service Line
# ============================================================================


class ServiceLine(BaseModel):
    """Combined service line with submission and remittance data."""

    model_config = ConfigDict(extra="forbid")

    submission: ServiceLineSubmission = Field(..., description="Claim submission data.")
    remittance: ServiceLineRemittance = Field(
        ..., description="Remittance/835 response data."
    )


# ============================================================================
# Main Claim Object
# ============================================================================


class ClaimData(BaseModel):
    """Main claim data structure combining all loops."""

    model_config = ConfigDict(extra="forbid")

    totalClaimChargeAmount: float = Field(
        default=0.0, description="Total billed amount."
    )
    claimPaymentAmount: float = Field(default=0.0, description="Total paid amount.")
    patientResponsibilityAmount: float = Field(
        default=0.0, description="Patient responsibility (PR CARCs)."
    )
    payerClaimControlNumber: str | None = Field(
        None, description="Payer claim control number."
    )
    claimIdNumber: str | None = Field(None, description="Internal claim ID number.")
    createTimestamp: str | None = Field(None, description="Claim create timestamp.")
    modifyTimestamp: str | None = Field(None, description="Claim modify timestamp.")
    loop2000a: Loop2000A | None = Field(
        None, description="Billing provider information."
    )
    loop2000b: Loop2000B | None = Field(
        None, description="Subscriber/patient information."
    )
    loop2300: Loop2300 | None = Field(None, description="Claim-level information.")
    serviceLines: list[ServiceLine] = Field(
        default_factory=list, description="Service lines."
    )


class MasterSchemaClaim(BaseModel):
    """Root model for the master schema claim object."""

    model_config = ConfigDict(extra="forbid")

    claim: ClaimData = Field(..., description="Complete claim data.")


class ClaimFormatterResult(BaseModel):
    """Result wrapper for the claim formatter node output."""

    model_config = ConfigDict(extra="forbid")

    result: MasterSchemaClaim = Field(..., description="Formatted claim object.")


# ============================================================================
# Stage 8: Final Master Schema Assembly Models
# ============================================================================


class ClinicalHistorical(BaseModel):
    """Clinical historical data combining DAP, Physical Exam, HOPI, and Orders."""

    model_config = ConfigDict(extra="forbid")

    dap: dict[str, Any] | None = Field(
        None, description="DAP (Data/Assessment/Plan) notes."
    )
    phys_ex: dict[str, Any] | None = Field(
        None, description="Physical examination findings."
    )
    hopi: dict[str, Any] | None = Field(None, description="History of Present Illness.")
    orders: dict[str, Any] | None = Field(None, description="Medical orders data.")


class ClinicalData(BaseModel):
    """Clinical data wrapper with historical section."""

    model_config = ConfigDict(extra="forbid")

    historical: ClinicalHistorical = Field(
        ..., description="Historical clinical data aggregation."
    )


class MiscFrontendData(BaseModel):
    """Miscellaneous frontend data including 837 reconstruction."""

    model_config = ConfigDict(extra="forbid")

    original_837: str | None = Field(
        None, description="Reconstructed original 837 EDI claim."
    )
    loop2000s: str | None = Field(
        None, description="Loop 2000A/B provider and patient segments."
    )
    patient_encounter: dict[str, Any] | None = Field(
        None, description="Patient encounter data for frontend display."
    )


class MasterSchemaDocument(BaseModel):
    """Complete master schema document for Elasticsearch indexing."""

    model_config = ConfigDict(extra="forbid")

    claim_id: str = Field(..., description="Claim identifier.")
    encounter_id: str = Field(..., description="Encounter identifier.")
    trans_id: str | None = Field(None, description="Transaction identifier.")
    status: str = Field(default="completed", description="Processing status.")
    claim: ClaimData = Field(..., description="Complete claim data structure.")
    clinical: ClinicalData = Field(..., description="Clinical evidence data.")
    misc: MiscFrontendData = Field(..., description="Miscellaneous frontend data.")
    org_id: str = Field(..., description="Organization identifier for multi-tenancy.")
    policy_bot_enrichment: list[dict[str, Any]] = Field(
        default_factory=list,
        description="Policy enrichment data per service line from PolicyBot.",
    )
    policy_bot_enrichment_timestamp: str | None = Field(
        None,
        description="ISO timestamp of when policy enrichment was performed.",
    )


class MasterSchemaAssemblerResult(BaseModel):
    """Result wrapper for the master schema assembler node output."""

    model_config = ConfigDict(extra="forbid")

    result: str = Field(..., description="JSON-serialized master schema document.")
