"""Request and response models for Athena athenaOne REST APIs."""

from __future__ import annotations

from collections.abc import Iterable
from datetime import date, datetime
from enum import Enum
from typing import Any, Generic, TypeVar

from pydantic import BaseModel, ConfigDict, Field, field_validator


T = TypeVar("T")


class AthenaBaseModel(BaseModel):
    """Permissive base model for broad Athena payloads."""

    model_config = ConfigDict(extra="allow", populate_by_name=True)


class ClaimFilter(str, Enum):
    """Supported status-style filters for Athena claim searches."""

    OPEN = "OPEN"
    INSURANCEBALANCE = "INSURANCEBALANCE"
    PATIENTBALANCE = "PATIENTBALANCE"


class AthenaQueryParams(AthenaBaseModel):
    """Base query model that serializes to Athena query parameter names."""

    def to_params(self) -> dict[str, Any]:
        raw = self.model_dump(by_alias=True, exclude_none=True)
        return {key: serialize_param_value(value) for key, value in raw.items()}


def serialize_param_value(value: Any) -> Any:
    if isinstance(value, Enum):
        return value.value
    if isinstance(value, datetime):
        return value.strftime("%m/%d/%Y %H:%M:%S")
    if isinstance(value, date):
        return value.strftime("%m/%d/%Y")
    if isinstance(value, list):
        return [serialize_param_value(item) for item in value]
    return value


class OffsetLimitQueryParams(AthenaQueryParams):
    """Common Athena offset/limit paging controls."""

    limit: int | None = None
    offset: int | None = None

    @field_validator("limit", "offset")
    @classmethod
    def validate_non_negative(cls, value: int | None) -> int | None:
        if value is not None and value < 0:
            raise ValueError("limit and offset must be non-negative")
        return value


class ClaimsQueryParams(OffsetLimitQueryParams):
    """Query parameters for GET /v1/{practiceid}/claims."""

    appointment_id: list[int | str] | None = Field(None, alias="appointmentid")
    claim_filters: list[ClaimFilter] | None = Field(None, alias="claimfilters")
    created_end_date: date | str | None = Field(None, alias="createdenddate")
    created_start_date: date | str | None = Field(None, alias="createdstartdate")
    department_id: int | str | None = Field(None, alias="departmentid")
    payer_id: int | str | None = Field(None, alias="payerid")
    patient_id: int | str | None = Field(None, alias="patientid")
    procedure_codes: list[str] | None = Field(None, alias="procedurecodes")
    provider_id: int | str | None = Field(None, alias="providerid")
    provider_ids: list[int | str] | None = Field(None, alias="providerids")
    service_end_date: date | str | None = Field(None, alias="serviceenddate")
    service_date_sort: str | None = Field(None, alias="servicedatesort")
    service_start_date: date | str | None = Field(None, alias="servicestartdate")
    show_custom_fields: bool | None = Field(None, alias="showcustomfields")
    show_local_patient_id: bool | None = Field(None, alias="showlocalpatientid")
    show_service_type_addons: bool | None = Field(
        None,
        alias="showservicetypeaddons",
    )
    show_supervising_provider: bool | None = Field(
        None,
        alias="showsupervisingprovider",
    )


class ChangedClaimsQueryParams(OffsetLimitQueryParams):
    """Query parameters for GET /v1/{practiceid}/claims/changed."""

    department_id: list[int | str] | None = Field(None, alias="departmentid")
    patient_id: list[int | str] | None = Field(None, alias="patientid")
    leave_unprocessed: bool | None = Field(None, alias="leaveunprocessed")
    show_processed_end_datetime: datetime | str | None = Field(
        None,
        alias="showprocessedenddatetime",
    )
    show_processed_start_datetime: datetime | str | None = Field(
        None,
        alias="showprocessedstartdatetime",
    )
    show_service_type_addons: bool | None = Field(
        None,
        alias="showservicetypeaddons",
    )


class ClaimNotesQueryParams(AthenaQueryParams):
    """Query parameters for GET /v1/{practiceid}/claims/{claimid}/claimnotes."""

    pending_flags: bool | None = Field(None, alias="pendingflags")
    show_hold_only: bool | None = Field(None, alias="showholdonly")


class DepartmentsQueryParams(OffsetLimitQueryParams):
    """Query parameters for GET /v1/{practiceid}/departments."""

    full_provider_list: bool | None = Field(None, alias="fullproviderlist")
    hospital_only: bool | int | None = Field(None, alias="hospitalonly")
    provider_list: bool | int | None = Field(None, alias="providerlist")
    show_all_departments: bool | int | None = Field(
        None,
        alias="showalldepartments",
    )


class ProviderQueryParams(AthenaQueryParams):
    """Query parameters for GET /v1/{practiceid}/providers/{providerid}."""

    # Unlike most Athena toggle parameters, these provider flags are numeric
    # (0/1); the API rejects JSON-style ``true``/``false`` query values.
    show_all_provider_ids: int | None = Field(None, alias="showallproviderids")
    show_deleted_providers: int | None = Field(None, alias="showdeletedproviders")
    show_federal_id_number: int | None = Field(
        None,
        alias="showfederalidnumber",
    )
    show_usual_department_guess_threshold: int | None = Field(
        None,
        alias="showusualdepartmentguessthreshold",
    )


class PatientInsurancesQueryParams(OffsetLimitQueryParams):
    """Query parameters for GET /v1/{practiceid}/patients/{patientid}/insurances."""

    department_id: int | str | None = Field(None, alias="departmentid")
    show_cancelled: bool | None = Field(None, alias="showcancelled")
    show_full_ssn: bool | None = Field(None, alias="showfullssn")


class PatientOutstandingClaimsQueryParams(AthenaQueryParams):
    """Query parameters for patient outstanding claim balances."""

    department_id: int | str | None = Field(None, alias="departmentid")
    ignore_restrictions: bool | None = Field(None, alias="ignorerestrictions")
    procedure_codes: list[str] | None = Field(None, alias="procedurecodes")


class CreateClaimNoteRequest(AthenaBaseModel):
    """Request payload for POST /v1/{practiceid}/claims/{claimid}/note."""

    claim_note: str = Field(..., alias="claimnote")


class AthenaResponsiblePayer(AthenaBaseModel):
    """Responsible payer/status block from claim responses."""

    balance: str | float | int | None = None
    note: str | None = None
    primary_insurance_package_id: int | None = Field(
        None,
        alias="primaryinsurancepackageid",
    )
    primary_patient_insurance_id: int | None = Field(
        None,
        alias="primarypatientinsuranceid",
    )
    secondary_insurance_package_id: int | None = Field(
        None,
        alias="secondaryinsurancepackageid",
    )
    secondary_patient_insurance_id: int | None = Field(
        None,
        alias="secondarypatientinsuranceid",
    )
    status: str | None = None
    responsibility: str | None = None


class AthenaDiagnosis(AthenaBaseModel):
    """Claim diagnosis details."""

    diagnosis_category: str | None = Field(None, alias="diagnosiscategory")
    diagnosis_codeset: str | None = Field(None, alias="diagnosiscodeset")
    diagnosis_description: str | None = Field(None, alias="diagnosisdescription")
    diagnosis_id: str | int | None = Field(None, alias="diagnosisid")
    diagnosis_raw_code: str | None = Field(None, alias="diagnosisrawcode")


class AthenaServiceLine(AthenaBaseModel):
    """Service/procedure line from a claim."""

    allowable_amount: str | float | int | None = Field(None, alias="allowableamount")
    allowable_max: str | float | int | None = Field(None, alias="allowablemax")
    allowable_min: str | float | int | None = Field(None, alias="allowablemin")
    charge_amount: str | float | int | None = Field(None, alias="chargeamount")
    from_date: str | None = Field(None, alias="fromdate")
    procedure_category: str | None = Field(None, alias="procedurecategory")
    procedure_code: str | None = Field(None, alias="procedurecode")
    procedure_description: str | None = Field(None, alias="proceduredescription")
    service_date: str | None = Field(None, alias="servicedate")
    to_date: str | None = Field(None, alias="todate")
    transaction_id: str | int | None = Field(None, alias="transactionid")
    units: str | int | float | None = None


class AthenaClaim(AthenaBaseModel):
    """Athena claim response."""

    accept_assignment_yn1: str | bool | None = Field(None, alias="acceptassignmentyn1")
    accept_assignment_yn2: str | bool | None = Field(None, alias="acceptassignmentyn2")
    appointment_id: str | int | None = Field(None, alias="appointmentid")
    billed_provider_id: str | int | None = Field(None, alias="billedproviderid")
    billed_service_date: str | None = Field(None, alias="billedservicedate")
    charge_amount: str | float | int | None = Field(None, alias="chargeamount")
    claim_created_date: str | None = Field(None, alias="claimcreateddate")
    claim_id: str | int | None = Field(None, alias="claimid")
    current_illness_date: str | None = Field(None, alias="currentillnessdate")
    department_id: str | int | None = Field(None, alias="departmentid")
    diagnoses: list[AthenaDiagnosis] | None = None
    from_unable_to_work_date: str | None = Field(None, alias="fromunabletoworkdate")
    last_modified: str | None = Field(None, alias="lastmodified")
    last_modified_by: str | None = Field(None, alias="lastmodifiedby")
    local_patient_id: int | None = Field(None, alias="localpatientid")
    medicaid_resubmission_code: str | None = Field(
        None,
        alias="medicaidresubmissioncode",
    )
    medicaid_resubmission_orig_ref_no: str | None = Field(
        None,
        alias="medicaidresubmissionorigrefno",
    )
    patient_id: str | int | None = Field(None, alias="patientid")
    patient_payer: AthenaResponsiblePayer | None = Field(None, alias="patientpayer")
    primary_insurance_payer: AthenaResponsiblePayer | None = Field(
        None,
        alias="primaryinsurancepayer",
    )
    procedures: list[AthenaServiceLine] | None = None
    provider_id: str | int | None = Field(None, alias="providerid")
    rendering_provider_id: str | int | None = Field(
        None,
        alias="renderingproviderid",
    )
    scheduling_provider_id: str | int | None = Field(None, alias="schedulingproviderid")
    secondary_insurance_payer: AthenaResponsiblePayer | None = Field(
        None,
        alias="secondaryinsurancepayer",
    )
    service_type_addons: list[dict[str, Any]] | None = Field(
        None,
        alias="servicetypeaddons",
    )
    supervising_provider_id: int | None = Field(None, alias="supervisingproviderid")
    supervising_provider_name: str | None = Field(
        None,
        alias="supervisingprovidername",
    )
    to_unable_to_work_date: str | None = Field(None, alias="tounabletoworkdate")
    transaction_details: dict[str, Any] | None = Field(None, alias="transactiondetails")
    transaction_id: str | int | None = Field(None, alias="transactionid")


class AthenaClaimNote(AthenaBaseModel):
    """Claim note response."""

    athena_kick_code: str | None = Field(None, alias="athenakickcode")
    athena_kick_code_name: str | None = Field(None, alias="athenakickcodename")
    claim_note: str | None = Field(None, alias="claimnote")
    claim_note_id: str | int | None = Field(None, alias="claimnoteid")
    fix_text: str | None = Field(None, alias="fixtext")
    global_claim_rule_id: str | int | None = Field(None, alias="globalclaimruleid")
    global_claim_rule_name: str | None = Field(None, alias="globalclaimrulename")
    kick_code: str | None = Field(None, alias="kickcode")
    kick_code_name: str | None = Field(None, alias="kickcodename")
    kick_code_next_steps: str | None = Field(None, alias="kickcodenextsteps")
    local_claim_rule_id: str | int | None = Field(None, alias="localclaimruleid")
    local_claim_rule_name: str | None = Field(None, alias="localclaimrulename")
    network_claim_rule_id: str | int | None = Field(None, alias="networkclaimruleid")
    network_claim_rule_name: str | None = Field(None, alias="networkclaimrulename")
    overrideable: str | bool | None = None
    pending_flag: bool | str | None = Field(None, alias="pendingflag")
    status: str | None = None


class AthenaClaimTransaction(AthenaBaseModel):
    """Claim transaction response."""

    adjustments: str | float | int | None = None
    amount: str | float | int | None = None
    custom_transaction_code: str | None = Field(None, alias="customtransactioncode")
    claim_id: str | int | None = Field(None, alias="claimid")
    last_billed_date: str | None = Field(None, alias="lastbilleddate")
    outstanding_amount: str | float | int | None = Field(
        None,
        alias="outstandingamount",
    )
    parent_transaction_id: str | int | None = Field(None, alias="parenttransactionid")
    payer: str | None = None
    payments: str | float | int | None = None
    procedure_code: str | None = Field(None, alias="procedurecode")
    transaction_date: str | None = Field(None, alias="transactiondate")
    transaction_id: str | int | None = Field(None, alias="transactionid")
    transaction_type: str | None = Field(None, alias="transactiontype")
    units: str | int | float | None = None


class AthenaInsurance(AthenaBaseModel):
    """Patient insurance response."""

    cancelled: str | None = None
    created: str | None = None
    eligibility_status: str | None = Field(None, alias="eligibilitystatus")
    expiration_date: str | None = Field(None, alias="expirationdate")
    insurance_id: str | int | None = Field(None, alias="insuranceid")
    insurance_id_number: str | None = Field(None, alias="insuranceidnumber")
    insurance_package_id: str | int | None = Field(None, alias="insurancepackageid")
    insurance_package_payer_id: str | None = Field(
        None,
        alias="insurancepackagepayerid",
    )
    insurance_payer_name: str | None = Field(None, alias="insurancepayername")
    insurance_plan_display_name: str | None = Field(
        None,
        alias="insuranceplandisplayname",
    )
    insurance_plan_name: str | None = Field(None, alias="insuranceplanname")
    insurance_policy_holder: str | None = Field(None, alias="insurancepolicyholder")
    insurance_policy_holder_dob: str | None = Field(
        None,
        alias="insurancepolicyholderdob",
    )
    insurance_type: str | None = Field(None, alias="insurancetype")
    policy_number: str | None = Field(None, alias="policynumber")
    relationship_to_insured: str | None = Field(None, alias="relationshiptoinsured")
    sequencenumber: str | int | None = None


class AthenaPatient(AthenaBaseModel):
    """Patient demographics returned by GET /patients/{patientid}."""

    patient_id: str | int | None = Field(None, alias="patientid")
    first_name: str | None = Field(None, alias="firstname")
    last_name: str | None = Field(None, alias="lastname")
    middle_name: str | None = Field(None, alias="middlename")
    date_of_birth: str | None = Field(None, alias="dob")
    sex: str | None = None
    address1: str | None = None
    address2: str | None = None
    city: str | None = None
    state: str | None = None
    zip_code: str | None = Field(None, alias="zip")
    country_code: str | None = Field(None, alias="countrycode")

    @field_validator("date_of_birth", mode="before")
    @classmethod
    def normalize_date_of_birth(cls, value: Any) -> Any:
        """Normalize Athena's MM/DD/YYYY DOB to the X12-compatible YYYYMMDD form."""
        if not isinstance(value, str) or not value.strip():
            return value
        raw_value = value.strip()
        for date_format in ("%m/%d/%Y", "%Y-%m-%d", "%Y%m%d"):
            try:
                return datetime.strptime(raw_value, date_format).strftime("%Y%m%d")
            except ValueError:
                continue
        return raw_value

    @field_validator("sex", mode="before")
    @classmethod
    def normalize_sex(cls, value: Any) -> Any:
        """Normalize Athena's single-letter administrative sex code."""
        return value.strip().upper() if isinstance(value, str) else value


class AthenaDepartment(AthenaBaseModel):
    """Department response."""

    address: str | None = None
    address2: str | None = None
    city: str | None = None
    department_id: str | int | None = Field(None, alias="departmentid")
    name: str | None = None
    phone: str | None = None
    place_of_service_type_id: str | int | None = Field(
        None,
        alias="placeofservicetypeid",
    )
    place_of_service_type_name: str | None = Field(
        None,
        alias="placeofservicetypename",
    )
    state: str | None = None
    zip: str | None = None


class AthenaProvider(AthenaBaseModel):
    """Provider response."""

    accepting_new_patients_yn: str | bool | None = Field(
        None,
        alias="acceptingnewpatientsyn",
    )
    ansi_name_code: str | None = Field(None, alias="ansinamecode")
    ansi_specialty_code: str | None = Field(None, alias="ansispecialtycode")
    billable: str | bool | None = None
    display_name: str | None = Field(None, alias="displayname")
    entity_type: str | None = Field(None, alias="entitytype")
    federal_id_number: str | None = Field(None, alias="federalidnumber")
    first_name: str | None = Field(None, alias="firstname")
    hide_in_portal_yn: str | bool | None = Field(None, alias="hideinportalyn")
    home_department: str | int | None = Field(None, alias="homedepartment")
    last_name: str | None = Field(None, alias="lastname")
    middle_initial: str | None = Field(None, alias="middleinitial")
    npi: str | int | None = Field(None, alias="npi")
    other_provider_id_list: list[str | int] | None = Field(
        None,
        alias="otherprovideridlist",
    )
    provider_id: str | int | None = Field(None, alias="providerid")
    provider_type: str | None = Field(None, alias="providertype")
    provider_type_id: str | int | None = Field(None, alias="providertypeid")
    provider_username: str | None = Field(None, alias="providerusername")
    scheduling_name: str | None = Field(None, alias="schedulingname")
    sex: str | None = None
    specialty: str | None = None
    specialty_id: str | int | None = Field(None, alias="specialtyid")
    supervising_provider_id: str | int | None = Field(
        None,
        alias="supervisingproviderid",
    )
    supervising_provider_username: str | None = Field(
        None,
        alias="supervisingproviderusername",
    )
    usual_department_id: str | int | None = Field(None, alias="usualdepartmentid")


class AthenaOutstandingTransaction(AthenaBaseModel):
    """Transaction details nested under patient outstanding claim charges."""

    amount: float | int | str | None = None
    date: str | None = None
    description: str | None = None
    epayment_id: float | int | str | None = Field(None, alias="epaymentid")
    transaction_id: float | int | str | None = Field(None, alias="transactionid")
    transfer_type: str | None = Field(None, alias="transfertype")
    type: str | None = None


class AthenaOutstandingChargeLevelDetail(AthenaBaseModel):
    """Charge details nested under patient outstanding claims."""

    amount: float | int | str | None = None
    charge_id: float | int | str | None = Field(None, alias="chargeid")
    department_id: float | int | str | None = Field(None, alias="departmentid")
    description: str | None = None
    service_date: str | None = Field(None, alias="servicedate")
    transactions: list[AthenaOutstandingTransaction] | None = None


class AthenaOutstandingClaim(AthenaBaseModel):
    """Open claim nested under patient outstanding provider groups."""

    charge_level_details: list[AthenaOutstandingChargeLevelDetail] | None = Field(
        None,
        alias="chargeleveldetails",
    )
    claim_id: int | str | None = Field(None, alias="claimid")
    collection_yn: str | bool | None = Field(None, alias="collectionyn")
    department_id: int | str | None = Field(None, alias="departmentid")
    outstanding: float | int | str | None = None
    patient_id: int | str | None = Field(None, alias="patientid")
    patient_payable: str | bool | None = Field(None, alias="patientpayable")
    service_date: str | None = Field(None, alias="servicedate")
    supervising_provider_id: float | int | str | None = Field(
        None,
        alias="supervisingproviderid",
    )


class AthenaOutstandingProviderGroup(AthenaBaseModel):
    """Provider-group bucket from patient outstanding claims."""

    claims: list[AthenaOutstandingClaim] | None = None
    provider_group_id: float | int | str | None = Field(None, alias="providergroupid")


class AthenaPatientOutstandingClaims(AthenaBaseModel):
    """Response from GET /patients/{patientid}/claims/patientoutstanding."""

    open_claims: list[AthenaOutstandingProviderGroup] | None = Field(
        None,
        alias="openclaims",
    )
    total_count: float | int | None = Field(None, alias="totalcount")


class AthenaPagedResponse(AthenaBaseModel, Generic[T]):
    """Normalized page wrapper for Athena list-like responses."""

    items: list[T]
    total_count: int | None = Field(None, alias="totalcount")
    limit: int | None = None
    offset: int | None = None
    raw: Any | None = None

    @property
    def has_short_page(self) -> bool:
        if self.limit is None:
            return False
        return len(self.items) < self.limit


def ensure_list(value: Any) -> list[Any]:
    """Normalize Athena list payloads that may be arrays or keyed envelopes."""

    if value is None:
        return []
    if isinstance(value, list):
        return value
    if isinstance(value, Iterable) and not isinstance(value, (dict, str, bytes)):
        return list(value)
    return [value]
