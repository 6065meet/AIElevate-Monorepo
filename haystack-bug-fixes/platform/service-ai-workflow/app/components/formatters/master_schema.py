"""Stage 3: Claim Object Formation - Formatter for master schema pipeline.

This module contains the ClaimFormatterNode component that transforms raw database
records from Stage 2 retrievers into a unified claim object following the master
schema structure (loop2000a, loop2000b, loop2300, loop2400/service lines).

The logic is a direct port from the Dify workflow to ensure 100% accuracy.
"""

import json
from datetime import datetime
from typing import Any

from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component

logger = setup_logging()

# ============================================================================
# Utility Functions
# ============================================================================


def safe_float(value: Any) -> float:
    """Convert value to float, treating '', None as 0.0.

    Args:
        value: Any value to convert to float

    Returns:
        Float value, defaulting to 0.0 for empty/None/invalid inputs

    """
    try:
        if value == "" or value is None:
            return 0.0
        return float(value)
    except (ValueError, TypeError):
        return 0.0


def safe_str(value: Any) -> str | None:
    """Safely convert value to stripped string or None.

    Args:
        value: Any value to convert

    Returns:
        Stripped string or None if empty/None

    """
    if value is None:
        return None
    result = str(value).strip()
    return result if result else None


def safe_int_str(value: Any) -> str | None:
    """Convert numeric value to integer string, removing decimal points.

    Handles floats from database columns

    Args:
        value: Numeric or string value to convert

    Returns:
        Integer string representation or None if empty/None/invalid

    """
    if value is None or value == "":
        return None
    try:
        # Convert to float first (handles both int and float from DB),
        # then to int to strip decimals, then to string
        return str(int(float(value)))
    except (ValueError, TypeError):
        # If conversion fails, try returning as-is if it's already a string
        result = str(value).strip()
        return result if result else None


def safe_str_or_empty(value: Any) -> str:
    """Safely convert value to stripped string, defaulting to empty string."""
    return safe_str(value) or ""


# ============================================================================
# Trans Detail Formatting
# ============================================================================


def format_trans_detail(trans_detail_records: list[dict]) -> list[dict]:
    """Format transaction detail records with safe float conversions.

    Args:
        trans_detail_records: Raw trans_detail records from database

    Returns:
        List of formatted trans_detail records with float amounts

    """
    if not trans_detail_records:
        return []

    trans_detail = []
    for record in trans_detail_records:
        record_copy = record.copy()
        record_copy["allowed_amt"] = safe_float(record.get("allowed_amt"))
        record_copy["paid_amt"] = safe_float(record.get("paid_amt"))
        record_copy["adj_amt"] = safe_float(record.get("adj_amt"))
        record_copy["deduct_amt"] = safe_float(record.get("deduct_amt"))
        trans_detail.append(record_copy)

    return trans_detail


# ============================================================================
# Claim Trans Adjustments Formatting
# ============================================================================


def format_claim_trans_adjustments(adjustment_records: list[dict]) -> list[dict]:
    """Format claim trans adjustment records with safe float conversions.

    Args:
        adjustment_records: Raw claim_trans_adjustments records from database

    Returns:
        List of formatted adjustment records with float amounts

    """
    if not adjustment_records:
        return []

    cta = []
    for record in adjustment_records:
        record_copy = record.copy()
        record_copy["reason_code_amt"] = safe_float(record.get("reason_code_amt"))
        cta.append(record_copy)

    return cta


# ============================================================================
# 835 Remittance Unification
# ============================================================================


def parse_rarcs(raw: str | None) -> list[dict]:
    """Parse a string of RARCs into structured dicts.

    Args:
        raw: Raw RARC string (semicolon-separated)

    Returns:
        List of RARC dicts with code and description

    """
    rarcs = []
    if not raw:
        return rarcs
    for part in raw.split(";"):
        part = part.strip()
        if part.startswith(("N", "M")):  # Only keep valid RARCs
            code, desc = (part.split(" (", 1) + [""])[:2]
            rarcs.append({"code": code.strip(), "description": desc.rstrip(")")})
    return rarcs


def unify_835_lines(
    trans_detail_table: list[dict], claim_trans_adjustments_table: list[dict]
) -> list[dict]:
    """Unify trans_detail and claim_trans_adjustments into remittance objects.

    Combines transaction detail (835 line-level info) with claim adjustments
    (CARC codes) to create unified remittance records per service line.

    Args:
        trans_detail_table: Formatted trans_detail records
        claim_trans_adjustments_table: Formatted adjustment records

    Returns:
        List of unified remittance objects with CARCs and RARCs

    """
    unified: dict[str, dict] = {}

    # Step 1: Start with trans_detail for base service line info
    for td in trans_detail_table:
        charge_id = td.get("charge_id")
        if not charge_id:
            continue

        unified[charge_id] = {
            "referenceId": charge_id,
            "allowed_amt": safe_float(td.get("allowed_amt")),
            "paid_amt": safe_float(td.get("paid_amt")),
            "status": td.get("trans_status"),
            "carcs": [],
            "rarcs": [],
            "createTimestamp": td.get("create_timestamp"),
        }

        # Prefer ln_lvl_remarks, otherwise fall back to reason_codes_display_only
        rarcs_raw = td.get("ln_lvl_remarks") or td.get("reason_codes_display_only")
        unified[charge_id]["rarcs"] = parse_rarcs(rarcs_raw)

    # Step 2: Add CARCs from claim_trans_adjustments
    for ca in claim_trans_adjustments_table:
        charge_id = ca.get("charge_id")
        if charge_id and charge_id in unified:
            unified[charge_id]["carcs"].append(
                {
                    "code": f"{ca.get('group_code', '')}{ca.get('reason_code', '')}",
                    "description": ca.get("description"),
                    "amount": safe_float(ca.get("reason_code_amt")),
                }
            )

    # Step 3: Return as list instead of dict
    return list(unified.values())


# ============================================================================
# Claim and Remittance Combination
# ============================================================================


def combine_claim_and_remittance(
    submission_lines: list[dict], remittance_list: list[dict]
) -> list[dict]:
    """Combine claim submission data with remittance data based on referenceId.

    Args:
        submission_lines: Loop 2400 service line submission data
        remittance_list: Unified remittance objects from 835

    Returns:
        List of service lines with combined submission and remittance data

    """
    # Create a lookup dictionary for remittance data by referenceId
    remittance_lookup = {item["referenceId"]: item for item in remittance_list}

    combined_service_lines = []

    for submission in submission_lines:
        reference_id = submission.get("referenceId")

        # Get corresponding remittance data
        remittance = remittance_lookup.get(reference_id, {})

        # Build the combined service line object
        service_line = {
            "submission": submission,
            "remittance": {
                "allowedAmount": abs(safe_float(remittance.get("allowed_amt", 0))),
                "paidAmount": abs(safe_float(remittance.get("paid_amt", 0))),
                "status": (
                    "denial" if remittance.get("status") == "A" else "paid-or-adjusted"
                ),
                "carcs": remittance.get("carcs", []),
                "rarcs": remittance.get("rarcs", []),
                "createTimestamp": remittance.get("createTimestamp"),
            },
        }

        combined_service_lines.append(service_line)

    return combined_service_lines


# ============================================================================
# Claim Notes Extraction
# ============================================================================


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
        "insuranceType": safe_str(row.get("insurance_type")),
        "claimType": safe_str(row.get("claim_type")),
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

        # Format date
        raw_date = row.get("service_from_date", "")
        service_date = None
        if raw_date:
            try:
                service_date = datetime.strptime(str(raw_date), "%Y%m%d").strftime(
                    "%Y-%m-%d"
                )
            except ValueError:
                service_date = str(raw_date)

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
        create_timestamp = loop2000b_object.get("create_timestamp", "")
        modify_timestamp = loop2000b_object.get("modify_timestamp", "")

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


# ============================================================================
# Stage 6: Diagnosis Code Extraction and Enrichment
# ============================================================================


@component
class DiagnosisCodeExtractorNode:
    """Extract unique diagnosis codes from claim object service lines.

    This component extracts all ICD-10 diagnosis codes from the claim's service
    lines for lookup in the medical codes index.
    """

    @component.output_types(dx_codes=list[str])
    def run(self, claim_object: dict) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(dx_codes=list[str])
    async def run_async(self, claim_object: dict) -> dict[str, Any]:
        """Extract unique diagnosis codes from claim object (async).

        Extracts both the primary diagnosis code and all secondary diagnosis
        codes from loop2300 for lookup in the medical codes index.

        Args:
            claim_object: The claim object from ClaimFormatterNode output.

        Returns:
            Dictionary containing 'dx_codes' as a deduplicated list of codes.

        """
        logger.info("Extracting diagnosis codes from claim object")

        dx_codes = []

        # Get primary diagnosis code from loop2300
        loop2300 = claim_object.get("claim", {}).get("loop2300", {})

        primary_dx = loop2300.get("primaryDiagnosisCode")
        if primary_dx:
            dx_codes.append(primary_dx)

        # Get secondary diagnosis codes from loop2300
        secondary_codes = loop2300.get("diagnosisCodes", [])
        if secondary_codes:
            dx_codes.extend(secondary_codes)

        # Deduplicate while preserving order
        seen = set()
        unique_codes = []
        for code in dx_codes:
            if code and code not in seen:
                seen.add(code)
                unique_codes.append(code)

        logger.info(f"Extracted {len(unique_codes)} unique diagnosis codes")

        return {"dx_codes": unique_codes}


@component
class DiagnosisCodeEnricherNode:
    """Enrich claim object with diagnosis code descriptions from Elasticsearch.

    This component takes the Elasticsearch response containing ICD-10 code
    descriptions and enriches the claim object's service lines with those
    descriptions.
    """

    @component.output_types(enriched_claim_object=dict)
    def run(self, es_response: dict, claim_object: dict) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(enriched_claim_object=dict)
    async def run_async(
        self,
        es_response: dict,
        claim_object: dict,
    ) -> dict[str, Any]:
        """Enrich claim object with diagnosis code descriptions (async).

        Args:
            es_response: Elasticsearch response from DiagnosisCodeRetrieverNode.
            claim_object: The claim object to enrich.

        Returns:
            Dictionary containing 'enriched_claim_object' with descriptions added.

        """
        logger.info("Enriching claim object with diagnosis code descriptions")

        dx_descriptions: list[dict] = []

        # Step 1: Build a code -> description mapping from ES inner_hits response
        # ES returns _inner_hits (with underscore) containing matched nested objects
        code_description_map: dict[str, str] = {}

        for hit in es_response.get("hits", {}).get("hits", []):
            # ES returns _inner_hits (with underscore prefix)
            inner_hits = hit.get("_inner_hits", hit.get("inner_hits", {}))
            dx_hits = inner_hits.get("dx", {}).get("hits", {}).get("hits", [])

            for dx in dx_hits:
                source = dx.get("_source", {})
                code = source.get("code")
                description = source.get("description")
                if code and description:
                    code_description_map[code] = description

        logger.info(f"Built description map for {len(code_description_map)} codes")

        # Step 2: Build enriched diagnosis codes list from primary + secondary codes
        # Get codes in order: primary first, then secondaries from loop2300
        loop2300 = claim_object.get("claim", {}).get("loop2300", {})
        primary_dx = loop2300.get("primaryDiagnosisCode")
        secondary_codes = loop2300.get("diagnosisCodes", [])

        # Build ordered list: primary first, then secondaries
        all_codes = []
        if primary_dx:
            all_codes.append(primary_dx)
        all_codes.extend(secondary_codes or [])

        # Build enriched list with descriptions
        for code in all_codes:
            if code in code_description_map and not any(
                d["code"] == code for d in dx_descriptions
            ):
                dx_descriptions.append(
                    {
                        "code": code,
                        "description": code_description_map[code],
                    }
                )

        # Step 3: Assign enriched diagnosis codes to each service line
        for service_line in claim_object.get("claim", {}).get("serviceLines", []):
            submission_line = service_line.get("submission", {})
            # Replace diagnosisCodes with enriched version
            submission_line["diagnosisCodes"] = dx_descriptions

        logger.info(
            f"Enriched claim with {len(dx_descriptions)} diagnosis code descriptions"
        )

        return {"enriched_claim_object": claim_object}


# ============================================================================
# Stage 5: Encounter Timestamp Formatting
# ============================================================================


@component
class EncounterTimestampFormatterNode:
    """Format encounter timestamp and calculate 4 months ago date.

    This component processes the raw timestamp from the database and
    calculates a date 4 months prior for use in clinical data queries.
    """

    @component.output_types(ts_four_months_ago=str, encounter_timestamp=str)
    def run(self, timestamp_data: list[dict]) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(ts_four_months_ago=str, encounter_timestamp=str)
    async def run_async(
        self,
        timestamp_data: list[dict],
    ) -> dict[str, Any]:
        """Format timestamp and calculate 4 months prior date.

        Args:
            timestamp_data: Raw timestamp data from EncounterTimestampRetrieverNode.

        Returns:
            Dictionary with:
                - ts_four_months_ago: Timestamp 4 months prior (for date range queries)
                - encounter_timestamp: Original encounter timestamp

        """
        logger.info("Formatting encounter timestamp")

        if not timestamp_data:
            logger.warning("No timestamp data received")
            return {"ts_four_months_ago": "", "encounter_timestamp": ""}

        timestamp_str = timestamp_data[0].get("create_timestamp", "")

        if not timestamp_str:
            logger.warning("Empty create_timestamp in data")
            return {"ts_four_months_ago": "", "encounter_timestamp": ""}

        # Ensure timestamp includes milliseconds ('.000' if missing)
        if "." not in timestamp_str:
            timestamp_str += ".000"

        # Normalize ISO format (T separator) to space separator for consistent parsing
        timestamp_str = timestamp_str.replace("T", " ")

        # Parse the timestamp
        dt = datetime.strptime(timestamp_str, "%Y-%m-%d %H:%M:%S.%f")

        # Subtract 4 months manually
        year = dt.year
        month = dt.month - 4
        day = dt.day

        if month <= 0:
            month += 12
            year -= 1

        # Handle end-of-month overflows (e.g., Sept 31 -> Sept 30)
        while True:
            try:
                dt_four_months_earlier = dt.replace(year=year, month=month, day=day)
                break
            except ValueError:
                day -= 1  # Decrease day until valid date is found

        # Format back with milliseconds (trim microseconds to milliseconds)
        result_str = dt_four_months_earlier.strftime("%Y-%m-%d %H:%M:%S.%f")[:-3]

        logger.info(
            f"Timestamp formatted: encounter={timestamp_str}, "
            f"four_months_ago={result_str}"
        )

        return {
            "ts_four_months_ago": result_str,
            "encounter_timestamp": timestamp_str,
        }


# ============================================================================
# Stage 6: Parallel Clinical Data Formatters
# ============================================================================


@component
class PhysicalExamFormatterNode:
    """Format physical exam data into structured output.

    Wraps the physical exam records into a physical_exam_history structure
    for inclusion in the master schema.
    """

    @component.output_types(physical_exam_history=dict)
    def run(self, physical_exam_data: list[dict]) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(physical_exam_history=dict)
    async def run_async(
        self,
        physical_exam_data: list[dict],
    ) -> dict[str, Any]:
        """Format physical exam data into structured output.

        Args:
            physical_exam_data: Raw physical exam records from retriever.

        Returns:
            Dictionary with 'physical_exam_history' containing formatted data.

        """
        logger.info("Formatting physical exam data")

        if physical_exam_data:
            pe_history = {"physical_exam_history": physical_exam_data}
            logger.info(f"Formatted {len(physical_exam_data)} physical exam records")
            return {"physical_exam_history": pe_history}
        else:
            logger.info("No physical exam records found")
            return {"physical_exam_history": {"physical_exam_history": []}}


def _normalize_priority(val: Any) -> int | None:
    """Convert priority value to int if possible.

    Accepts numeric, float-like strings, or returns None for empty/invalid.

    Args:
        val: Priority value to normalize.

    Returns:
        Integer priority or None if invalid.

    """
    if val is None:
        return None
    if val == "":
        return None
    try:
        return int(float(val))
    except (ValueError, TypeError):
        return None


@component
class DAPFormatterNode:
    """Format DAP (Diagnosis/Assessment/Plan) data into structured output.

    Groups DAP records by encounter + code + priority, consolidates D/A/P
    entries, and sorts by encounter date and priority.
    """

    @component.output_types(dap_data=dict)
    def run(self, dap_data: list[dict]) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(dap_data=dict)
    async def run_async(
        self,
        dap_data: list[dict],
    ) -> dict[str, Any]:
        """Format DAP data into structured output.

        Args:
            dap_data: Raw DAP records from retriever.

        Returns:
            Dictionary with 'dap_data' containing formatted and sorted DAP data.

        """
        logger.info("Formatting DAP data")

        if not dap_data:
            logger.info("No DAP records found")
            return {"dap_data": {"dap": []}}

        grouped: dict[tuple, dict] = {}

        for r in dap_data:
            # Normalize timestamp into YYYY-MM-DD
            ts = r.get("create_timestamp")
            if ts:
                if isinstance(ts, (int, float)):  # epoch ms
                    dt = datetime.fromtimestamp(ts / 1000.0)
                else:  # ISO string
                    dt = datetime.fromisoformat(str(ts).split(".")[0])
                date_key = dt.strftime("%Y-%m-%d")
            else:
                date_key = "unknown"

            # Encounter ID (preferred grouping key)
            enc_id = r.get("enc_id")
            enc_key = enc_id or date_key

            # Priority
            priority = _normalize_priority(r.get("PriorityDisplay"))
            if priority is None:
                priority = _normalize_priority(r.get("DiagnosisPriority"))
            if priority is None:
                priority = 999  # fallback default

            # Diagnosis code (cleaned)
            code = (r.get("diagnosis_code_id") or "").strip()

            # Use encounter + code + priority for uniqueness
            key = (enc_key, code, priority)

            # Initialize entry
            if key not in grouped:
                grouped[key] = {
                    "EncounterDate": date_key,
                    "DiagnosisPriority": priority,
                    "enc_id": enc_id,
                    "Diagnosis": {},
                    "Assessment": "",
                    "Plan": "",
                }

            # Consolidate D/A/P
            dap = r.get("DAP")
            desc = r.get("Description") or ""

            if dap == "D":
                grouped[key]["Diagnosis"] = {
                    "Code": code,
                    "Description": desc,
                }
            elif dap == "A":
                if desc.strip():
                    grouped[key]["Assessment"] = desc
            elif dap == "P" and desc.strip():
                grouped[key]["Plan"] = desc

        # Sort output by EncounterDate, then priority
        dap_sorted = sorted(
            grouped.values(),
            key=lambda x: (x["EncounterDate"], x["DiagnosisPriority"]),
        )

        logger.info(f"Formatted {len(dap_sorted)} DAP entries")
        return {"dap_data": {"dap": dap_sorted}}


@component
class OrdersFormatterNode:
    """Format orders data into structured output.

    Wraps the order records into an orders structure
    for inclusion in the master schema.
    """

    @component.output_types(orders_history=dict)
    def run(self, orders_data: list[dict]) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(orders_history=dict)
    async def run_async(
        self,
        orders_data: list[dict],
    ) -> dict[str, Any]:
        """Format orders data into structured output.

        Args:
            orders_data: Raw order records from retriever.

        Returns:
            Dictionary with 'orders_history' containing formatted data.

        """
        logger.info("Formatting orders data")

        if orders_data:
            orders_history = {"orders": orders_data}
            logger.info(f"Formatted {len(orders_data)} order records")
            return {"orders_history": orders_history}
        else:
            logger.info("No order records found")
            return {"orders_history": {"orders": []}}


@component
class HOPIFormatterNode:
    """Format HOPI (History of Present Illness) data into structured output.

    Wraps the HOPI records into a hopi structure
    for inclusion in the master schema.
    """

    @component.output_types(hopi_history=dict)
    def run(self, hopi_data: list[dict]) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(hopi_history=dict)
    async def run_async(
        self,
        hopi_data: list[dict],
    ) -> dict[str, Any]:
        """Format HOPI data into structured output.

        Args:
            hopi_data: Raw HOPI records from retriever.

        Returns:
            Dictionary with 'hopi_history' containing formatted data.

        """
        logger.info("Formatting HOPI data")

        if hopi_data:
            hopi_history = {"hopi": hopi_data}
            logger.info(f"Formatted {len(hopi_data)} HOPI records")
            return {"hopi_history": hopi_history}
        else:
            logger.info("No HOPI records found")
            return {"hopi_history": {"hopi": []}}


@component
class FrontendEncounterFormatterNode:
    """Format patient encounter data for frontend display.

    Wraps the patient encounter records into a patient_encounter structure
    for inclusion in the master schema.
    """

    @component.output_types(patient_encounter=dict)
    def run(self, frontend_encounter_data: list[dict]) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(patient_encounter=dict)
    async def run_async(
        self,
        frontend_encounter_data: list[dict],
    ) -> dict[str, Any]:
        """Format patient encounter data into structured output.

        Args:
            frontend_encounter_data: Raw encounter records from retriever.

        Returns:
            Dictionary with 'patient_encounter' containing formatted data.

        """
        logger.info("Formatting frontend encounter data")

        if frontend_encounter_data:
            patient_encounter = {"patient_encounter": frontend_encounter_data}
            logger.info(
                f"Formatted {len(frontend_encounter_data)} patient encounter records"
            )
            return {"patient_encounter": patient_encounter}
        else:
            logger.info("No patient encounter records found")
            return {"patient_encounter": {"patient_encounter": []}}


# ============================================================================
# Stage 7: 837 Reconstruction
# ============================================================================


def _format_claim_id(claim_id: str | None) -> str:
    """Remove hyphens from claim ID for REF*EA segment."""
    if claim_id:
        return claim_id.replace("-", "")
    return ""


def _format_number(value: Any) -> str:
    """Format numbers to remove unnecessary .0 from whole numbers."""
    if value is None or value == "":
        return ""

    try:
        float_val = float(value)
        if float_val.is_integer():
            return str(int(float_val))
        else:
            return str(float_val)
    except (ValueError, TypeError):
        return str(value)


def _format_diagnosis_codes(claim_data: dict) -> str:
    """Format HI segment with diagnosis codes."""
    diag_codes = []

    # First diagnosis code gets ABK prefix
    diag1 = safe_str_or_empty(claim_data.get("diagnosis_code_id_1"))
    if diag1:
        # Remove periods from diagnosis code
        diag1_clean = diag1.replace(".", "")
        diag_codes.append(f"ABK:{diag1_clean}")

    # Additional diagnosis codes get ABF prefix
    for i in range(2, 13):  # diagnosis_code_id_2 through diagnosis_code_id_12
        diag_code = safe_str_or_empty(claim_data.get(f"diagnosis_code_id_{i}"))
        if diag_code:
            # Remove periods from diagnosis code
            diag_code_clean = diag_code.replace(".", "")
            diag_codes.append(f"ABF:{diag_code_clean}")

    if diag_codes:
        return f"~HI*{('*'.join(diag_codes))}"
    return ""


def _format_extra_narrative(extra_narrative_data: str | None) -> str:
    """Format NTE segment from extra narrative data."""
    if not extra_narrative_data:
        return ""

    try:
        # Parse the JSON string
        narrative_list = json.loads(extra_narrative_data)

        # Extract non-empty narrative data and join with spaces
        narratives = []
        for item in narrative_list:
            text = safe_str(item.get("extra_narrative_data"))
            if text:
                narratives.append(text)

        if narratives:
            combined_narrative = " ".join(narratives).upper()
            return f"~NTE*ADD*{combined_narrative}"
    except (json.JSONDecodeError, TypeError):
        pass

    return ""


def _format_referring_provider(claim_data: dict) -> str:
    """Format NM1*DN segment for referring provider."""
    last = safe_str_or_empty(claim_data.get("refer_provider_last"))
    first = safe_str_or_empty(claim_data.get("refer_provider_first"))
    mi = safe_str_or_empty(claim_data.get("refer_provider_mi"))
    npi = safe_str_or_empty(claim_data.get("refer_phys_npi_nbr"))

    # Only create segment if we have required data
    if last or first or npi:
        return f"~NM1*DN*1*{last}*{first}*{mi}***XX*{npi}"
    return ""


def _format_rendering_provider(claim_data: dict) -> str:
    """Format NM1*82 segment for rendering provider."""
    last = safe_str_or_empty(claim_data.get("phys_last_name"))
    first = safe_str_or_empty(claim_data.get("phys_first_name"))
    mi = safe_str_or_empty(claim_data.get("phys_mi"))
    npi = safe_str_or_empty(claim_data.get("rend_phys_npi_nbr"))

    return f"~NM1*82*1*{last}*{first}*{mi}***XX*{npi}"


def _format_provider_specialty(claim_data: dict) -> str:
    """Format PRV segment for provider specialty."""
    taxonomy = safe_str_or_empty(claim_data.get("taxonomy_code"))
    if taxonomy:
        return f"~PRV*PE*PXC*{taxonomy}"
    return ""


def _format_provider_tax_id(claim_data: dict) -> str:
    """Format REF*G2 segment for provider tax ID."""
    tax_id = safe_str_or_empty(claim_data.get("phys_tax_id"))
    if tax_id:
        return f"~REF*G2*{tax_id}"
    return ""


def _format_service_facility(claim_data: dict) -> str:
    """Format NM1 segment for service facility."""
    entity_id = safe_str_or_empty(claim_data.get("fac_entity_id"))
    org_name = safe_str_or_empty(claim_data.get("phys_org_name"))
    npi = safe_str_or_empty(claim_data.get("service_fac_npi_nbr"))

    if org_name or npi:
        return f"~NM1*{entity_id}*2*{org_name}*****XX*{npi}"
    return ""


def _format_facility_address(claim_data: dict) -> str:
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


def _format_facility_number(claim_data: dict) -> str:
    """Format REF*G2 segment for facility number."""
    facility_nbr = safe_str_or_empty(claim_data.get("facility_lab_nbr"))
    if facility_nbr:
        return f"~REF*G2*{facility_nbr}"
    return ""


def _format_billing_provider_segment(claim_data_input: list | dict) -> str:
    """Format HL and billing provider segments."""
    claim_data = (
        claim_data_input[0] if isinstance(claim_data_input, list) else claim_data_input
    )

    # Extract billing provider data
    bill_to_name = safe_str_or_empty(claim_data.get("bill_to_name"))
    service_fac_npi = safe_str_or_empty(claim_data.get("service_fac_npi_nbr"))

    # Billing address
    bill_addr1 = safe_str_or_empty(claim_data.get("bill_to_address_line_1"))
    bill_addr2 = safe_str_or_empty(claim_data.get("bill_to_address_line_2"))
    bill_city = safe_str_or_empty(claim_data.get("bill_to_city"))
    bill_state = safe_str_or_empty(claim_data.get("bill_to_state"))
    bill_zip = safe_str_or_empty(claim_data.get("bill_to_zip"))

    # Tax ID
    tax_id = safe_str_or_empty(claim_data.get("phys_tax_id"))

    # Physical address
    phys_addr1 = safe_str_or_empty(claim_data.get("phys_address_line_1"))
    phys_addr2 = safe_str_or_empty(claim_data.get("phys_address_line_2"))
    phys_city = safe_str_or_empty(claim_data.get("phys_city"))
    phys_state = safe_str_or_empty(claim_data.get("phys_state"))
    phys_zip = safe_str_or_empty(claim_data.get("phys_zip"))

    segments = []

    # HL segment - always included
    segments.append("~HL*1**20*1")

    # NM1*85 - Billing provider
    segments.append(f"~NM1*85*2*{bill_to_name}*****XX*{service_fac_npi}")

    # N3 - Billing address (combine address lines if addr2 exists)
    billing_address = bill_addr1
    if bill_addr2:
        billing_address = f"{bill_addr1} {bill_addr2}"
    segments.append(f"~N3*{billing_address}")

    # N4 - Billing city/state/zip
    segments.append(f"~N4*{bill_city}*{bill_state}*{bill_zip}")

    # REF*EI - Tax ID
    if tax_id:
        segments.append(f"~REF*EI*{tax_id}")

    # NM1*87 - Pay-to provider (always included per mapping)
    segments.append("~NM1*87*2")

    # N3 - Physical address (combine address lines if addr2 exists)
    physical_address = phys_addr1
    if phys_addr2:
        physical_address = f"{phys_addr1} {phys_addr2}"
    segments.append(f"~N3*{physical_address}")

    # N4 - Physical city/state/zip
    segments.append(f"~N4*{phys_city}*{phys_state}*{phys_zip}")

    return "".join(segments)


def _create_claim_header(claim_data: dict) -> str:
    """Create the complete claim header segments."""
    # Extract key fields
    enc_nbr = str(claim_data.get("enc_nbr", "")).strip()
    enc_nbr = _format_number(enc_nbr)
    total_charges = _format_number(claim_data.get("total_line_charges", ""))
    claim_id = safe_str_or_empty(claim_data.get("claim_id"))

    # Build all segments
    segments = []

    # CLM segment - main claim info
    segments.append(f"~CLM*A0000{enc_nbr}*{total_charges}***11:B:1*Y*A*Y*Y")

    # REF*EA segment - claim ID
    if claim_id:
        formatted_claim_id = _format_claim_id(claim_id)
        segments.append(f"~REF*EA*{formatted_claim_id}")

    # NTE segment - extra narrative
    nte_segment = _format_extra_narrative(claim_data.get("extra_narrative_data"))
    if nte_segment:
        segments.append(nte_segment)

    # HI segment - diagnosis codes
    hi_segment = _format_diagnosis_codes(claim_data)
    if hi_segment:
        segments.append(hi_segment)

    # Referring provider segments
    referring_provider = _format_referring_provider(claim_data)
    if referring_provider:
        segments.append(referring_provider)
        segments.append("~REF*1G*")  # Always follows referring provider

    # Rendering provider segments
    segments.append(_format_rendering_provider(claim_data))

    provider_specialty = _format_provider_specialty(claim_data)
    if provider_specialty:
        segments.append(provider_specialty)

    provider_tax = _format_provider_tax_id(claim_data)
    if provider_tax:
        segments.append(provider_tax)

    # Service facility segments
    service_facility = _format_service_facility(claim_data)
    if service_facility:
        segments.append(service_facility)

        facility_address = _format_facility_address(claim_data)
        if facility_address:
            segments.append(facility_address)

        facility_number = _format_facility_number(claim_data)
        if facility_number:
            segments.append(facility_number)

    return "".join(segments)


def _generate_claim_header_from_json(claim_data_list: list) -> str:
    """Generate claim header from already loaded JSON data."""
    try:
        claim_data = claim_data_list[0]  # Get first (and only) record
        return _create_claim_header(claim_data)
    except (IndexError, TypeError) as e:
        raise ValueError(f"Invalid data input: {e}") from e


def _format_modifier(modifier: str | None) -> str:
    """Format HCPCS modifier with colon prefix if it exists."""
    modifier_text = safe_str_or_empty(modifier)
    if modifier_text:
        return f":{modifier_text}"
    return ""


def _format_diag_pointers(d1: str, d2: str, d3: str, d4: str) -> str:
    """Format diagnosis pointers, joining non-empty ones with colons."""
    pointers = []
    for pointer in [d1, d2, d3, d4]:
        pointer_text = safe_str_or_empty(pointer)
        if pointer_text:
            pointers.append(pointer_text)

    return ":".join(pointers) if pointers else ""


def _format_drug_segments(
    national_drug_code: str | None, national_drug_units: str | None
) -> str:
    """Format LIN and CTP segments for drugs - only if drug code exists."""
    national_drug_code_text = safe_str_or_empty(national_drug_code)
    if not national_drug_code_text:
        return ""

    lin_segment = f"~LIN**N4*{national_drug_code_text}"

    # CTP segment only if we have units
    if national_drug_units and str(national_drug_units).strip():
        formatted_units = _format_number(national_drug_units)
        ctp_segment = f"~CTP****{formatted_units}*UN"
        return lin_segment + ctp_segment
    else:
        return lin_segment


def _create_service_line(line_data: dict) -> str:
    """Create a single service line segment from line data."""
    # Extract and clean basic fields with proper formatting
    sequence_nbr = _format_number(line_data.get("sequence_nbr", ""))
    hcpcs_code = line_data.get("hcpcs_procedure_code", "")
    line_charges = _format_number(line_data.get("line_charges", ""))
    units_of_service = _format_number(line_data.get("units_of_service", ""))
    service_date = line_data.get("service_from_date", "")
    charge_payer_link_id = line_data.get("charge_payer_link_id", "")

    # Format conditional fields
    modifier = _format_modifier(line_data.get("hcpcs_modifier_1"))
    diag_pointers = _format_diag_pointers(
        line_data.get("diag_code_pointer_1"),
        line_data.get("diag_code_pointer_2"),
        line_data.get("diag_code_pointer_3"),
        line_data.get("diag_code_pointer_4"),
    )
    drug_segments = _format_drug_segments(
        line_data.get("national_drug_code"),
        line_data.get("national_drug_units"),
    )

    # Build the service line
    service_line = (
        f"~LX*{sequence_nbr}"
        f"~SV1*HC:{hcpcs_code}{modifier}*{line_charges}*UN*{units_of_service}***{diag_pointers}"
        f"~DTP*472*D8*{service_date}"
        f"~REF*6R*{charge_payer_link_id}"
        f"{drug_segments}"
    )

    return service_line


def _create_all_service_lines(claim_detail_json: list) -> list[str]:
    """Create all service lines for a claim."""
    service_lines = []

    for line_data in claim_detail_json:
        service_line = _create_service_line(line_data)
        service_lines.append(service_line)

    return service_lines


def _format_subscriber_segment(subscriber_data: list | dict) -> str:
    """Create the subscriber/patient segment from subscriber data."""
    # Handle both list input and single dict input
    data = subscriber_data[0] if isinstance(subscriber_data, list) else subscriber_data

    # Extract and clean data
    resp_party_entity_type = safe_str_or_empty(data.get("resp_party_entity_type"))
    claim_type = safe_str_or_empty(data.get("claim_type"))
    group_nbr = safe_str_or_empty(data.get("group_nbr"))

    # Patient info
    patient_last = safe_str_or_empty(data.get("patient_last_name"))
    patient_first = safe_str_or_empty(data.get("patient_first_name"))
    patient_mi = safe_str_or_empty(data.get("patient_mi"))
    policy_nbr = safe_str_or_empty(data.get("policy_nbr"))

    # Responsible party address
    resp_addr1 = safe_str_or_empty(data.get("resp_party_address_line_1"))
    resp_addr2 = safe_str_or_empty(data.get("resp_party_address_line_2"))
    resp_city = safe_str_or_empty(data.get("resp_party_city"))
    resp_state = safe_str_or_empty(data.get("resp_party_state"))
    resp_zip = safe_str_or_empty(data.get("resp_party_zip"))

    # Patient demographics
    patient_birthdate = safe_str_or_empty(data.get("patient_birthdate"))
    patient_sex = safe_str_or_empty(data.get("patient_sex"))

    # Payer info
    payer_alias_name = safe_str_or_empty(data.get("payer_alias_name"))
    payer_nbr = safe_str_or_empty(data.get("payer_nbr"))

    # Payer address
    payer_addr1 = safe_str_or_empty(data.get("payer_address_line_1"))
    payer_addr2 = safe_str_or_empty(data.get("payer_address_line_2"))
    payer_city = safe_str_or_empty(data.get("payer_city"))
    payer_state = safe_str_or_empty(data.get("payer_state"))
    payer_zip = safe_str_or_empty(data.get("payer_zip"))

    segments = []

    # HL segment - hierarchical level
    segments.append("~HL*2*1*22*0")

    # SBR segment - subscriber information
    segments.append(f"~SBR*{resp_party_entity_type}*18*{group_nbr}******{claim_type}")

    # NM1*IL segment - insured/patient name
    segments.append(
        f"~NM1*IL*1*{patient_last}*{patient_first}*{patient_mi}***MI*{policy_nbr}"
    )

    # N3 segment - responsible party address (combine address lines if addr2 exists)
    resp_address = resp_addr1
    if resp_addr2:
        resp_address = f"{resp_addr1} {resp_addr2}"
    segments.append(f"~N3*{resp_address}")

    # N4 segment - responsible party city/state/zip
    segments.append(f"~N4*{resp_city}*{resp_state}*{resp_zip}")

    # DMG segment - patient demographics
    segments.append(f"~DMG*D8*{patient_birthdate}*{patient_sex}")

    # NM1*PR segment - payer name
    segments.append(f"~NM1*PR*2*{payer_alias_name}*****PI*{payer_nbr}")

    # N3 segment - payer address (combine address lines if addr2 exists)
    payer_address = payer_addr1
    if payer_addr2:
        payer_address = f"{payer_addr1} {payer_addr2}"
    segments.append(f"~N3*{payer_address}")

    # N4 segment - payer city/state/zip
    segments.append(f"~N4*{payer_city}*{payer_state}*{payer_zip}")

    return "".join(segments)


@component
class X837ReconstructorNode:
    """Reconstruct original 837 claim file format from claim data.

    This component takes the raw loop data from Stage 2 retrievers and
    reconstructs the 837 EDI claim format segments including billing provider,
    subscriber, claim header, and service lines.
    """

    @component.output_types(loop2000s=str, original_837=str)
    def run(
        self, loop_2300_2000a: list[dict], loop_2400: list[dict], loop_2000b: list[dict]
    ) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(loop2000s=str, original_837=str)
    async def run_async(
        self,
        loop_2300_2000a: list[dict],
        loop_2400: list[dict],
        loop_2000b: list[dict],
    ) -> dict[str, Any]:
        """Reconstruct 837 claim format from loop data.

        Args:
            loop_2300_2000a: Loop 2300 and 2000A data from retriever.
            loop_2400: Loop 2400 (service line) data from retriever.
            loop_2000b: Loop 2000B (subscriber) data from retriever.

        Returns:
            Dictionary with:
                - loop2000s: Combined billing provider and subscriber segments
                - original_837: Full reconstructed 837 claim segments

        """
        logger.info("Reconstructing 837 claim format")

        try:
            # Generate claim header from loop 2300
            loop2300 = _generate_claim_header_from_json(loop_2300_2000a)

            # Generate all service lines from loop 2400
            loop2400_lines = _create_all_service_lines(loop_2400)

            # Generate billing provider segment from loop 2300/2000A
            loop2000A = _format_billing_provider_segment(loop_2300_2000a)

            # Generate subscriber segment from loop 2000B
            loop2000B = _format_subscriber_segment(loop_2000b)

            # Append service lines to claim header
            for line_item in loop2400_lines:
                loop2300 += line_item

            # Combine 2000A and 2000B segments
            loop2000s = loop2000A + loop2000B

            logger.info(
                f"837 reconstruction complete: {len(loop2400_lines)} service lines"
            )

            return {
                "loop2000s": loop2000s,
                "original_837": loop2300,
            }
        except Exception as e:
            logger.error(f"837 reconstruction failed: {e}")
            raise RuntimeError(f"837 reconstruction failed: {e}") from e


# ============================================================================
# Stage 8: Final JSON Assembly
# ============================================================================


@component
class MasterSchemaAssemblerNode:
    """Stage 8: Assemble all data streams into final master schema JSON.

    This component combines:
    - Claim object with financial/835 data (from Stage 3/4)
    - Clinical data: DAP, Physical Exam, HOPI, Orders (from Stage 6)
    - Frontend data: original 837, loop2000s, patient encounter (from Stages 6/7)

    The output is a JSON-serialized master schema document ready for
    Elasticsearch persistence.

    Inputs:
        claim_id: Claim identifier
        encounter_id: Encounter identifier (from Stage 1)
        trans_id: Transaction identifier
        org_id: Organization identifier
        claim_object: Enriched claim object with diagnosis codes (from Stage 4)
        dap: DAP notes data (from Stage 6 DAPFormatterNode)
        phys_ex: Physical exam data (from Stage 6 PhysicalExamFormatterNode)
        hopi: HOPI data (from Stage 6 HOPIFormatterNode)
        orders: Orders data (from Stage 6 OrdersFormatterNode)
        original_837: Reconstructed 837 claim (from Stage 7 X837ReconstructorNode)
        loop2000s: Loop 2000A/B segments (from Stage 7 X837ReconstructorNode)
        patient_encounter: Frontend encounter data
            (from Stage 6 FrontendEncounterFormatterNode)

    Outputs:
        result: JSON-serialized master schema document
    """

    @component.output_types(result=str)
    def run(
        self,
        claim_id: str,
        encounter_id: str,
        trans_id: str,
        org_id: str,
        claim_object: dict,
        dap: dict,
        phys_ex: dict,
        hopi: dict,
        orders: dict,
        original_837: str,
        loop2000s: str,
        patient_encounter: dict,
    ) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(result=str)
    async def run_async(
        self,
        claim_id: str,
        encounter_id: str,
        trans_id: str,
        org_id: str,
        claim_object: dict,
        dap: dict,
        phys_ex: dict,
        hopi: dict,
        orders: dict,
        original_837: str,
        loop2000s: str,
        patient_encounter: dict,
    ) -> dict[str, Any]:
        """Assemble all data into final master schema JSON (async version).

        Args:
            claim_id: Claim identifier
            encounter_id: Encounter identifier
            trans_id: Transaction identifier
            org_id: Organization identifier
            claim_object: Enriched claim object dict containing 'claim' key
            dap: DAP notes data dict
            phys_ex: Physical examination data dict
            hopi: History of Present Illness data dict
            orders: Medical orders data dict
            original_837: Reconstructed 837 EDI string
            loop2000s: Loop 2000A/B provider and patient segments string
            patient_encounter: Frontend encounter data dict with 'patient_encounter' key

        Returns:
            Dictionary with 'result' key containing JSON-serialized master schema.

        Raises:
            RuntimeError: If assembly fails due to missing/invalid data.

        """
        try:
            logger.info(
                f"Assembling master schema for claim_id={claim_id}, "
                f"encounter_id={encounter_id}, trans_id={trans_id}"
            )

            # Combine clinical data from Stage 6 formatters
            clinical_json = {**dap, **phys_ex, **hopi, **orders}

            # Combine frontend/misc data from Stages 6 and 7
            frontend_json = {
                "original_837": original_837,
                "loop2000s": loop2000s,
                "patient_encounter": patient_encounter.get("patient_encounter"),
            }

            # Assemble the complete master schema document
            full_json = {
                "claim_id": claim_id,
                "encounter_id": encounter_id,
                "trans_id": trans_id,
                "status": "completed",
                "claim": claim_object.get("claim"),
                "clinical": {"historical": clinical_json},
                "misc": frontend_json,
                "org_id": org_id,
            }

            # Serialize to JSON string
            json_payload = json.dumps(full_json)

            logger.info(f"Master schema assembly complete: {len(json_payload)} bytes")

            return {"result": json_payload}

        except Exception as e:
            logger.error(f"Master schema assembly failed: {e}")
            raise RuntimeError(f"Master schema assembly failed: {e}") from e


@component
class OutputFormatterNode:
    """Format final output with claim object and Elasticsearch write result."""

    @component.output_types(claim_id=str, elastic_write_result=dict[str, Any])
    async def run(
        self, claim_object: dict, elastic_write_result: dict
    ) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(claim_id=str, elastic_write_result=dict[str, Any])
    async def run_async(
        self, claim_object: dict, elastic_write_result: dict
    ) -> dict[str, Any]:
        """Format final output with claim object and Elasticsearch write result.

        Args:
            claim_object: The enriched claim object.
            elastic_write_result: Result of the Elasticsearch write operation.

        Returns:
            Dictionary containing both the claim object and Elasticsearch result.

        """
        logger.info("Formatting final output")

        logger.info("Final output formatted successfully")
        return {
            "claim_id": claim_object.get("claim", "").get("claimIdNumber", ""),
            "elastic_write_result": elastic_write_result,
        }
