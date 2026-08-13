"""Service-line helpers for 837 reconstruction.

These helpers build loop 2400 segments independently from the subscriber and
claim-header logic so the reconstructor can compose the final 837 payload from
smaller, easier-to-review pieces.
"""

from .utils import safe_str_or_empty
from .x837_claim import format_number


def format_modifier(modifier: str | None) -> str:
    """Format an HCPCS modifier with its separator."""
    modifier_text = safe_str_or_empty(modifier)
    return f":{modifier_text}" if modifier_text else ""


def format_diag_pointers(d1: str, d2: str, d3: str, d4: str) -> str:
    """Format diagnosis pointers, joining non-empty ones with colons."""
    pointers = []
    for pointer in [d1, d2, d3, d4]:
        pointer_text = safe_str_or_empty(pointer)
        if pointer_text:
            pointers.append(pointer_text)
    return ":".join(pointers) if pointers else ""


def format_drug_segments(
    national_drug_code: str | None, national_drug_units: str | None
) -> str:
    """Format optional LIN and CTP segments for drug-coded service lines."""
    national_drug_code_text = safe_str_or_empty(national_drug_code)
    if not national_drug_code_text:
        return ""

    lin_segment = f"~LIN**N4*{national_drug_code_text}"
    if national_drug_units and str(national_drug_units).strip():
        return f"{lin_segment}~CTP****{format_number(national_drug_units)}*UN"
    return lin_segment


def create_service_line(line_data: dict) -> str:
    """Create a single service-line segment block."""
    sequence_nbr = format_number(line_data.get("sequence_nbr", ""))
    hcpcs_code = line_data.get("hcpcs_procedure_code", "")
    line_charges = format_number(line_data.get("line_charges", ""))
    units_of_service = format_number(line_data.get("units_of_service", ""))
    service_date = line_data.get("service_from_date", "")
    charge_payer_link_id = line_data.get("charge_payer_link_id", "")
    modifier = format_modifier(line_data.get("hcpcs_modifier_1"))
    diag_pointers = format_diag_pointers(
        line_data.get("diag_code_pointer_1"),
        line_data.get("diag_code_pointer_2"),
        line_data.get("diag_code_pointer_3"),
        line_data.get("diag_code_pointer_4"),
    )
    drug_segments = format_drug_segments(
        line_data.get("national_drug_code"),
        line_data.get("national_drug_units"),
    )

    return (
        f"~LX*{sequence_nbr}"
        f"~SV1*HC:{hcpcs_code}{modifier}*{line_charges}*UN*{units_of_service}***{diag_pointers}"
        f"~DTP*472*D8*{service_date}"
        f"~REF*6R*{charge_payer_link_id}"
        f"{drug_segments}"
    )


def create_all_service_lines(claim_detail_json: list) -> list[str]:
    """Create all service lines for a claim."""
    return [create_service_line(line_data) for line_data in claim_detail_json]
