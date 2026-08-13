"""Claim and loop mapping helpers for master schema assembly."""

import json
from datetime import datetime
from typing import Any

from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component

from .remittance import (
    combine_claim_and_remittance,
    format_claim_trans_adjustments,
    format_trans_detail,
    unify_835_lines,
)
from .utils import safe_float, safe_int_str, safe_str

logger = setup_logging()


_SERVICE_DATE_SOURCE_FIELDS = (
    "service_from_date",  # NextGen claim_detail
    "servicedate",  # Athena procedure payload
    "fromdate",  # Athena procedure payload fallback
)
_CLAIM_SERVICE_DATE_SOURCE_FIELDS = (
    "billed_service_date",  # Athena claim lookup extraction
    "billedservicedate",  # Athena API payload
)


def _normalize_claim_timestamp(value: Any) -> str:
    """Return a claim timestamp in the master-schema ISO datetime format.

    NextGen supplies SQL timestamps while Athena supplies dates in several
    slash-delimited forms.  The master-schema contract requires both vendors
    to expose a datetime, including microseconds, for ``createTimestamp`` and
    ``modifyTimestamp``.  Date-only Athena values therefore represent
    midnight on that source date.
    """
    text = safe_str(value)
    if text is None:
        return ""

    normalized = text.replace("Z", "+00:00")
    try:
        parsed = datetime.fromisoformat(normalized)
    except ValueError:
        parsed = None

    if parsed is None:
        for timestamp_format in (
            "%m/%d/%Y %H:%M:%S.%f",
            "%m/%d/%Y %H:%M:%S",
            "%m/%d/%Y.%f",
            "%m/%d/%Y",
        ):
            try:
                parsed = datetime.strptime(text, timestamp_format)
                break
            except ValueError:
                continue

    if parsed is None:
        logger.warning("Unsupported claim timestamp format: %r", text)
        return text

    # The master schema stores source-local timestamps without a timezone
    # suffix, matching the existing NextGen documents.
    return parsed.replace(tzinfo=None).isoformat(timespec="microseconds")


def _normalize_service_date(
    row: dict[str, Any],
    *,
    claim_row: dict[str, Any],
) -> str | None:
    """Return a source service date in the canonical ``YYYY-MM-DD`` format.

    The master-schema contract uses ``submission.serviceDate`` for every
    downstream consumer.  NextGen supplies that value as ``service_from_date``
    (normally ``YYYYMMDD``), whereas Athena supplies ``servicedate`` or
    ``fromdate`` (normally ``MM/DD/YYYY``).  Normalizing here keeps that
    vendor-specific detail out of the remediation pipeline.
    """
    raw_date = next(
        (
            value
            for field in _SERVICE_DATE_SOURCE_FIELDS
            if (value := safe_str(row.get(field)))
        ),
        None,
    )
    if raw_date is None:
        raw_date = next(
            (
                value
                for field in _CLAIM_SERVICE_DATE_SOURCE_FIELDS
                if (value := safe_str(claim_row.get(field)))
            ),
            None,
        )
    if raw_date is None:
        return None

    for date_format in ("%Y%m%d", "%Y-%m-%d", "%m/%d/%Y", "%m/%d/%y"):
        try:
            return datetime.strptime(raw_date, date_format).date().isoformat()
        except ValueError:
            continue

    try:
        parsed_date = datetime.fromisoformat(raw_date.replace("Z", "+00:00"))
        return parsed_date.date().isoformat()
    except ValueError as exc:
        raise ValueError(
            "Unsupported service date format for service line "
            f"{safe_str(row.get('sequence_nbr')) or 'unknown'}: {raw_date!r}"
        ) from exc


def extract_claim_notes(row: dict) -> list[str] | None:
    """Extract claim notes from extra_narrative_data JSON field.

    Args:
        row: Database row containing extra_narrative_data

    Returns:
        List of non-empty claim notes or None

    """
    raw = row.get("extra_narrative_data", "[]")
    try:
        data = json.loads(raw) if isinstance(raw, str) else raw
        notes = []
        for item in data:
            text = safe_str(item.get("extra_narrative_data"))
            if text:
                notes.append(text)
        return notes if notes else None
    except Exception:
        return None


# ============================================================================
# Diagnosis Code Extraction
# ============================================================================


def extract_diagnosis_codes(row: dict) -> tuple[str | None, list[str]]:
    """Extract primary and secondary diagnosis codes from claim row.

    Args:
        row: Database row containing diagnosis_code_id_1 through diagnosis_code_id_12

    Returns:
        Tuple of (primary_code, list_of_secondary_codes)

    """
    # Primary code
    primary = safe_str(row.get("diagnosis_code_id_1"))

    # Secondary codes (2-12)
    secondary = [safe_str(row.get(f"diagnosis_code_id_{i}")) for i in range(2, 13)]

    # Remove None/empty values
    secondary = [code for code in secondary if code]

    return primary, secondary


# ============================================================================
# Loop 2000A and Loop 2300 Mapping
# ============================================================================


def map_claim_sections(row: dict) -> dict:
    """Map fields from database row into loop2000a.provider and loop2300 sections.

    Args:
        row: Database row from Loop2300And2000ARetrieverNode

    Returns:
        Dict with Claim.claim.loop2000a and Claim.claim.loop2300 sections

    """
    # --- loop2000a.provider ---
    loop2000a_provider = {
        "name": safe_str(row.get("bill_to_name")),
        "id": safe_str(row.get("service_fac_npi_nbr")),
        "address": safe_str(row.get("bill_to_address_line_1")),
        "city": safe_str(row.get("bill_to_city")),
        "state": safe_str(row.get("bill_to_state")),
        "zip": safe_str(row.get("bill_to_zip")),
        "taxId": safe_str(row.get("phys_tax_id")),
    }
    loop2000a_provider = {k: v for k, v in loop2000a_provider.items() if v}

    primary_diagnosis_code, diagnosis_codes = extract_diagnosis_codes(row)

    # --- loop2300 ---
    loop2300 = {
        "claimIdentifier": safe_str(row.get("claim_id")),
        "claimAmount": safe_float(row.get("total_line_charges")),
        "placeOfService": row.get("fac_entity_id"),
        "claimNote": extract_claim_notes(row),
        "primaryDiagnosisCode": primary_diagnosis_code,
        "diagnosisCodes": diagnosis_codes if diagnosis_codes else None,
        "referringProvider": {
            "lastName": safe_str(row.get("refer_provider_last")),
            "firstName": safe_str(row.get("refer_provider_first")),
            "middleInitial": safe_str(row.get("refer_provider_mi")),
            "providerId": safe_str(row.get("refer_phys_npi_nbr")),
        },
        "renderingProvider": {
            "lastName": safe_str(row.get("phys_last_name")),
            "firstName": safe_str(row.get("phys_first_name")),
            "middleInitial": safe_str(row.get("phys_mi")),
            "providerId": safe_str(row.get("rend_phys_npi_nbr")),
        },
        "taxonomyCode": safe_str(row.get("taxonomy_code")),
        "secondaryTaxonomyCode": safe_str(row.get("phys_tax_id")),
        "serviceFacility": {
            "name": safe_str(row.get("phys_org_name")),
            "id": safe_str(row.get("service_fac_npi_nbr")),
            "address": safe_str(row.get("facility_lab_address_line_1")),
            "city": safe_str(row.get("facility_lab_city")),
            "state": safe_str(row.get("facility_lab_state")),
            "zip": safe_str(row.get("facility_lab_zip")),
        },
    }

    return {
        "Claim": {
            "claim": {
                "loop2000a": {"provider": loop2000a_provider},
                "loop2300": loop2300,
            }
        }
    }


# ============================================================================
# Loop 2000B Mapping
# ============================================================================


def map_loop2000b(row: dict) -> dict:
    """Map fields from database row into loop2000b section.

    Args:
        row: Database row from Loop2000BRetrieverNode

    Returns:
        Dict with loop2000b section containing subscriber, patient, payer

    """
    subscriber = {
        "payerResponsibility": safe_str(row.get("resp_party_entity_type")),
        "policyGroupNumber": safe_str(row.get("group_nbr")),
    }

    patient = {
        "lastName": safe_str(row.get("patient_last_name")),
        "firstName": safe_str(row.get("patient_first_name")),
        "middleInitial": safe_str(row.get("patient_mi")),
        "id": safe_str(row.get("policy_nbr")),
        "address": safe_str(row.get("resp_party_address_line_1")),
        "city": safe_str(row.get("resp_party_city")),
        "state": safe_str(row.get("resp_party_state")),
        "country": safe_str(row.get("patient_country")),
        "zip": safe_str(row.get("resp_party_zip")),
        "dateOfBirth": safe_str(row.get("patient_birthdate")),
        "sex": safe_str(row.get("patient_sex")),
    }

    payer = {
        "name": safe_str(row.get("claim_payer_name")),
        "aliasName": safe_str(row.get("payer_alias_name")),
        "id": safe_str(row.get("payer_nbr")),
        "address": safe_str(row.get("payer_address_line_1")),
        "city": safe_str(row.get("payer_city")),
        "state": safe_str(row.get("payer_state")),
        "zip": safe_str(row.get("payer_zip")),
    }

    return {"loop2000b": {"subscriber": subscriber, "patient": patient, "payer": payer}}


# ============================================================================
# Loop 2400 Mapping
# ============================================================================


def map_loop2400(rows: list[dict], loop2300_row: dict) -> list[dict]:
    """Map service line rows into loop2400 section with resolved diagnosis codes.

    Args:
        rows: Database rows from Loop2400RetrieverNode
        loop2300_row: Row containing diagnosis codes for pointer resolution

    Returns:
        List of loop2400 service line entries

    """
    results = []

    # Build a lookup for diagnosis codes from loop2300
    diag_lookup = {
        str(i): safe_str(loop2300_row.get(f"diagnosis_code_id_{i}"))
        for i in range(1, 13)
        if safe_str(loop2300_row.get(f"diagnosis_code_id_{i}"))
    }

    for row in rows:
        # Collect modifiers
        modifiers = []
        for i in range(1, 5):
            val = safe_str(row.get(f"hcpcs_modifier_{i}"))
            if val:
                modifiers.append(val)

        # Collect diagnosis pointers and codes
        diag_pointers = []
        diag_codes = []
        for i in range(1, 5):
            val = safe_str(row.get(f"diag_code_pointer_{i}"))
            if val:
                diag_pointers.append(val)
                if val in diag_lookup:
                    diag_codes.append(diag_lookup[val])

        service_date = _normalize_service_date(row, claim_row=loop2300_row)

        loop2400_entry = {
            "lineNumber": safe_str(row.get("sequence_nbr")),
            "procedureCode": safe_str(row.get("hcpcs_procedure_code")),
            "modifiers": modifiers if modifiers else None,
            "procedureDescription": safe_str(row.get("hcpcs_procedure_description")),
            "amountBilled": safe_float(row.get("line_charges")),
            "unitsBilled": safe_float(row.get("units_of_service")),
            "diagnosisPointers": diag_pointers if diag_pointers else None,
            "diagnosisCodes": diag_codes if diag_codes else None,
            "serviceDate": service_date,
            "referenceId": safe_str(row.get("charge_id")),
        }

        results.append(loop2400_entry)

    return results


# ============================================================================
# Main Formatter Component
# ============================================================================


@component
class ClaimFormatterNode:
    """Haystack component to assemble the full Claim object from Stage 2 outputs.

    This component takes the outputs from all 5 Stage 2 retriever nodes and
    combines them into a unified master schema claim object following the
    837/835 claim structure.

    Inputs:
        trans_detail: Output from TransDetailRetrieverNode
        adjustments: Output from AdjustmentsRetrieverNode
        loop_2300_2000a: Output from Loop2300And2000ARetrieverNode
        loop_2000b: Output from Loop2000BRetrieverNode
        loop_2400: Output from Loop2400RetrieverNode

    Outputs:
        claim_object: Formatted MasterSchemaClaim object
    """

    @component.output_types(claim_object=dict)
    def run(
        self,
        trans_detail: list[dict],
        adjustments: list[dict],
        loop_2300_2000a: list[dict],
        loop_2000b: list[dict],
        loop_2400: list[dict],
    ) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(claim_object=dict)
    async def run_async(
        self,
        trans_detail: list[dict],
        adjustments: list[dict],
        loop_2300_2000a: list[dict],
        loop_2000b: list[dict],
        loop_2400: list[dict],
    ) -> dict[str, Any]:
        """Async version of claim object assembly.

        See ClaimFormatterNode.run() for full documentation.
        """
        logger.info("Starting claim object formation (Stage 3 - async)")

        # Format input data with safe float conversions
        td_object = format_trans_detail(trans_detail)
        cta_object = format_claim_trans_adjustments(adjustments)

        # Unify 835 remittance data
        remittance = unify_835_lines(td_object, cta_object)

        # Get first records from lists (single claim processing)
        loop2000b_object = loop_2000b[0] if loop_2000b else {}
        loop2300_row = loop_2300_2000a[0] if loop_2300_2000a else {}

        # Extract timestamps from loop2000b
        create_timestamp = _normalize_claim_timestamp(
            loop2000b_object.get("create_timestamp")
        )
        modify_timestamp = _normalize_claim_timestamp(
            loop2000b_object.get("modify_timestamp")
        )

        # Map loop2000a + loop2300
        claim_sections = map_claim_sections(loop2300_row)["Claim"]["claim"]

        # Map loop2000b
        loop2000b_mapped = map_loop2000b(loop2000b_object)["loop2000b"]

        # Map loop2400 with diagnosis code resolution
        loop2400_mapped = map_loop2400(loop_2400, loop2300_row)

        # Calculate totals
        total_paid = sum(
            abs(safe_float(line.get("paid_amt", 0))) for line in remittance
        )
        patient_responsibility_total = sum(
            safe_float(carc.get("amount", 0))
            for line in remittance
            for carc in line.get("carcs", [])
            if carc.get("code", "").startswith("PR")
        )
        total_billed = sum(
            safe_float(line.get("amountBilled", 0)) for line in loop2400_mapped
        )

        claim_control_number = safe_str(loop2000b_object.get("patient_control_nbr"))
        claim_id_number = safe_int_str(loop2000b_object.get("claim_id_nbr"))

        # Combine submission and remittance into service lines
        service_lines = combine_claim_and_remittance(loop2400_mapped, remittance)

        # Assemble final Claim.claim object
        claim_obj = {
            "claim": {
                "totalClaimChargeAmount": total_billed,
                "claimPaymentAmount": total_paid,
                "patientResponsibilityAmount": patient_responsibility_total,
                "payerClaimControlNumber": claim_control_number,
                "claimIdNumber": claim_id_number,
                "createTimestamp": create_timestamp,
                "modifyTimestamp": modify_timestamp,
                "loop2000a": claim_sections["loop2000a"],
                "loop2000b": loop2000b_mapped,
                "loop2300": claim_sections["loop2300"],
                "serviceLines": service_lines,
            }
        }

        logger.info(
            f"Claim object formation complete: {len(service_lines)} service lines, "
            f"total_billed={total_billed}, total_paid={total_paid}"
        )

        return {"claim_object": claim_obj}
