"""835 remittance normalization helpers for the master schema pipeline."""

from .utils import safe_float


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
