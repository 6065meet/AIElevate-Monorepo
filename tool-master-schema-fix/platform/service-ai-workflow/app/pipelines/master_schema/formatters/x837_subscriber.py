"""Subscriber/payer helpers for 837 reconstruction.

These helpers build the loop 2000B subscriber block used by the reconstructor.
Separating them keeps payer/subscriber formatting independent from claim-header
and service-line segment generation.
"""

from .utils import safe_str_or_empty


def format_subscriber_segment(subscriber_data: list | dict) -> str:
    """Create the subscriber and payer segment block from loop 2000B data."""
    data = subscriber_data[0] if isinstance(subscriber_data, list) else subscriber_data

    resp_party_entity_type = safe_str_or_empty(data.get("resp_party_entity_type"))
    claim_type = safe_str_or_empty(data.get("claim_type"))
    group_nbr = safe_str_or_empty(data.get("group_nbr"))
    patient_last = safe_str_or_empty(data.get("patient_last_name"))
    patient_first = safe_str_or_empty(data.get("patient_first_name"))
    patient_mi = safe_str_or_empty(data.get("patient_mi"))
    policy_nbr = safe_str_or_empty(data.get("policy_nbr"))
    resp_addr1 = safe_str_or_empty(data.get("resp_party_address_line_1"))
    resp_addr2 = safe_str_or_empty(data.get("resp_party_address_line_2"))
    resp_city = safe_str_or_empty(data.get("resp_party_city"))
    resp_state = safe_str_or_empty(data.get("resp_party_state"))
    resp_zip = safe_str_or_empty(data.get("resp_party_zip"))
    patient_birthdate = safe_str_or_empty(data.get("patient_birthdate"))
    patient_sex = safe_str_or_empty(data.get("patient_sex"))
    payer_alias_name = safe_str_or_empty(data.get("payer_alias_name"))
    payer_nbr = safe_str_or_empty(data.get("payer_nbr"))
    payer_addr1 = safe_str_or_empty(data.get("payer_address_line_1"))
    payer_addr2 = safe_str_or_empty(data.get("payer_address_line_2"))
    payer_city = safe_str_or_empty(data.get("payer_city"))
    payer_state = safe_str_or_empty(data.get("payer_state"))
    payer_zip = safe_str_or_empty(data.get("payer_zip"))

    resp_address = f"{resp_addr1} {resp_addr2}".strip()
    payer_address = f"{payer_addr1} {payer_addr2}".strip()

    return "".join(
        [
            "~HL*2*1*22*0",
            f"~SBR*{resp_party_entity_type}*18*{group_nbr}******{claim_type}",
            f"~NM1*IL*1*{patient_last}*{patient_first}*{patient_mi}***MI*{policy_nbr}",
            f"~N3*{resp_address}",
            f"~N4*{resp_city}*{resp_state}*{resp_zip}",
            f"~DMG*D8*{patient_birthdate}*{patient_sex}",
            f"~NM1*PR*2*{payer_alias_name}*****PI*{payer_nbr}",
            f"~N3*{payer_address}",
            f"~N4*{payer_city}*{payer_state}*{payer_zip}",
        ]
    )
