"""Claim-header and billing-provider helpers for 837 reconstruction.

These helpers build the 2300/2000A claim header segments used by the 837
reconstructor. Keeping them separate from service-line and subscriber logic
makes the main reconstructor module easier to navigate.
"""

import json
from typing import Any

from .utils import safe_str, safe_str_or_empty


def format_claim_id(claim_id: str | None) -> str:
    """Remove hyphens from claim ID for REF*EA segment."""
    if claim_id:
        return claim_id.replace("-", "")
    return ""


def format_number(value: Any) -> str:
    """Format numbers to remove unnecessary .0 from whole numbers."""
    if value is None or value == "":
        return ""

    try:
        float_val = float(value)
        return str(int(float_val)) if float_val.is_integer() else str(float_val)
    except (ValueError, TypeError):
        return str(value)


def format_diagnosis_codes(claim_data: dict) -> str:
    """Format HI segment with diagnosis codes."""
    diag_codes = []
    diag1 = safe_str_or_empty(claim_data.get("diagnosis_code_id_1"))
    if diag1:
        diag_codes.append(f"ABK:{diag1.replace('.', '')}")

    for index in range(2, 13):
        diag_code = safe_str_or_empty(claim_data.get(f"diagnosis_code_id_{index}"))
        if diag_code:
            diag_codes.append(f"ABF:{diag_code.replace('.', '')}")

    return f"~HI*{('*'.join(diag_codes))}" if diag_codes else ""


def format_extra_narrative(extra_narrative_data: str | None) -> str:
    """Format NTE segment from extra narrative data."""
    if not extra_narrative_data:
        return ""

    try:
        narratives = []
        for item in json.loads(extra_narrative_data):
            text = safe_str(item.get("extra_narrative_data"))
            if text:
                narratives.append(text)
        if narratives:
            return f"~NTE*ADD*{' '.join(narratives).upper()}"
    except (json.JSONDecodeError, TypeError):
        pass

    return ""


def format_referring_provider(claim_data: dict) -> str:
    """Format NM1*DN segment for referring provider."""
    last = safe_str_or_empty(claim_data.get("refer_provider_last"))
    first = safe_str_or_empty(claim_data.get("refer_provider_first"))
    mi = safe_str_or_empty(claim_data.get("refer_provider_mi"))
    npi = safe_str_or_empty(claim_data.get("refer_phys_npi_nbr"))
    return f"~NM1*DN*1*{last}*{first}*{mi}***XX*{npi}" if last or first or npi else ""


def format_rendering_provider(claim_data: dict) -> str:
    """Format NM1*82 segment for rendering provider."""
    last = safe_str_or_empty(claim_data.get("phys_last_name"))
    first = safe_str_or_empty(claim_data.get("phys_first_name"))
    mi = safe_str_or_empty(claim_data.get("phys_mi"))
    npi = safe_str_or_empty(claim_data.get("rend_phys_npi_nbr"))
    return f"~NM1*82*1*{last}*{first}*{mi}***XX*{npi}"


def format_provider_specialty(claim_data: dict) -> str:
    """Format PRV segment for provider specialty."""
    taxonomy = safe_str_or_empty(claim_data.get("taxonomy_code"))
    return f"~PRV*PE*PXC*{taxonomy}" if taxonomy else ""


def format_provider_tax_id(claim_data: dict) -> str:
    """Format REF*G2 segment for provider tax ID."""
    tax_id = safe_str_or_empty(claim_data.get("phys_tax_id"))
    return f"~REF*G2*{tax_id}" if tax_id else ""


def format_service_facility(claim_data: dict) -> str:
    """Format NM1 segment for service facility."""
    entity_id = safe_str_or_empty(claim_data.get("fac_entity_id"))
    org_name = safe_str_or_empty(claim_data.get("phys_org_name"))
    npi = safe_str_or_empty(claim_data.get("service_fac_npi_nbr"))
    return f"~NM1*{entity_id}*2*{org_name}*****XX*{npi}" if org_name or npi else ""


def format_facility_address(claim_data: dict) -> str:
    """Format N3 and N4 segments for facility address."""
    address_line = safe_str_or_empty(claim_data.get("facility_lab_address_line_1"))
    city = safe_str_or_empty(claim_data.get("facility_lab_city"))
    state = safe_str_or_empty(claim_data.get("facility_lab_state"))
    zip_code = safe_str_or_empty(claim_data.get("facility_lab_zip"))

    segments = []
    if address_line:
        segments.append(f"~N3*{address_line}")
    if city or state or zip_code:
        segments.append(f"~N4*{city}*{state}*{zip_code}")
    return "".join(segments)


def format_facility_number(claim_data: dict) -> str:
    """Format REF*G2 segment for facility number."""
    facility_nbr = safe_str_or_empty(claim_data.get("facility_lab_nbr"))
    return f"~REF*G2*{facility_nbr}" if facility_nbr else ""


def format_billing_provider_segment(claim_data_input: list | dict) -> str:
    """Format HL and billing provider segments."""
    claim_data = (
        claim_data_input[0] if isinstance(claim_data_input, list) else claim_data_input
    )

    bill_to_name = safe_str_or_empty(claim_data.get("bill_to_name"))
    service_fac_npi = safe_str_or_empty(claim_data.get("service_fac_npi_nbr"))
    bill_addr1 = safe_str_or_empty(claim_data.get("bill_to_address_line_1"))
    bill_addr2 = safe_str_or_empty(claim_data.get("bill_to_address_line_2"))
    bill_city = safe_str_or_empty(claim_data.get("bill_to_city"))
    bill_state = safe_str_or_empty(claim_data.get("bill_to_state"))
    bill_zip = safe_str_or_empty(claim_data.get("bill_to_zip"))
    tax_id = safe_str_or_empty(claim_data.get("phys_tax_id"))
    phys_addr1 = safe_str_or_empty(claim_data.get("phys_address_line_1"))
    phys_addr2 = safe_str_or_empty(claim_data.get("phys_address_line_2"))
    phys_city = safe_str_or_empty(claim_data.get("phys_city"))
    phys_state = safe_str_or_empty(claim_data.get("phys_state"))
    phys_zip = safe_str_or_empty(claim_data.get("phys_zip"))

    billing_address = f"{bill_addr1} {bill_addr2}".strip()
    physical_address = f"{phys_addr1} {phys_addr2}".strip()

    segments = [
        "~HL*1**20*1",
        f"~NM1*85*2*{bill_to_name}*****XX*{service_fac_npi}",
        f"~N3*{billing_address}",
        f"~N4*{bill_city}*{bill_state}*{bill_zip}",
    ]
    if tax_id:
        segments.append(f"~REF*EI*{tax_id}")
    segments.extend(
        [
            "~NM1*87*2",
            f"~N3*{physical_address}",
            f"~N4*{phys_city}*{phys_state}*{phys_zip}",
        ]
    )
    return "".join(segments)


def create_claim_header(claim_data: dict) -> str:
    """Create the complete claim header segments."""
    enc_nbr = format_number(str(claim_data.get("enc_nbr", "")).strip())
    total_charges = format_number(claim_data.get("total_line_charges", ""))
    claim_id = safe_str_or_empty(claim_data.get("claim_id"))

    segments = [f"~CLM*A0000{enc_nbr}*{total_charges}***11:B:1*Y*A*Y*Y"]

    if claim_id:
        segments.append(f"~REF*EA*{format_claim_id(claim_id)}")

    nte_segment = format_extra_narrative(claim_data.get("extra_narrative_data"))
    if nte_segment:
        segments.append(nte_segment)

    hi_segment = format_diagnosis_codes(claim_data)
    if hi_segment:
        segments.append(hi_segment)

    referring_provider = format_referring_provider(claim_data)
    if referring_provider:
        segments.extend([referring_provider, "~REF*1G*"])

    segments.append(format_rendering_provider(claim_data))

    provider_specialty = format_provider_specialty(claim_data)
    if provider_specialty:
        segments.append(provider_specialty)

    provider_tax = format_provider_tax_id(claim_data)
    if provider_tax:
        segments.append(provider_tax)

    service_facility = format_service_facility(claim_data)
    if service_facility:
        segments.append(service_facility)
        facility_address = format_facility_address(claim_data)
        if facility_address:
            segments.append(facility_address)
        facility_number = format_facility_number(claim_data)
        if facility_number:
            segments.append(facility_number)

    return "".join(segments)


def generate_claim_header_from_json(claim_data_list: list) -> str:
    """Generate the claim header from loaded loop 2300/2000A data."""
    try:
        return create_claim_header(claim_data_list[0])
    except (IndexError, TypeError) as exc:
        raise ValueError(f"Invalid data input: {exc}") from exc
