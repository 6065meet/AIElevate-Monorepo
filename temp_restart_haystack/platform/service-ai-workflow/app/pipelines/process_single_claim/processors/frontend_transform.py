"""Processors for frontend transformation."""

import json
from collections import Counter
from datetime import datetime, timezone
from typing import Any

from app.models.recommendation import Updated837
from app.observability import HaystackExecutionTracer
from app.observability import described_component as component


@component
class FrontendTransformNode:
    """Transforms internal claim representation to frontend schema."""

    def __init__(self) -> None:
        """Initialize the frontend transform node."""
        pass

    @component.output_types(frontend_output=dict[str, Any])
    def run(
        self,
        frontend_context: dict[str, Any],
        frontend_recommendation: dict[str, Any] | Any,
        enriched_service_line_data: list[dict[str, Any]],
        updated_837: Updated837 | dict[str, Any],
    ) -> dict[str, Any]:
        """Transform claim data to frontend schema.

        This is a synchronous stub. Use run_async() for actual execution.

        Raises:
            NotImplementedError: Always. Use run_async() instead.

        """
        raise NotImplementedError(
            "FrontendTransformNode only supports async execution. "
            "Use run_async() instead."
        )

    @component.output_types(frontend_output=dict[str, Any])
    async def run_async(
        self,
        frontend_context: dict[str, Any],
        frontend_recommendation: dict[str, Any] | Any,
        enriched_service_line_data: list[dict[str, Any]],
        updated_837: Updated837 | dict[str, Any],
    ) -> dict[str, Any]:
        """Transform claim data to frontend schema.

        Args:
            frontend_context: Aggregated claim-derived frontend inputs from formatter.
            frontend_recommendation: ClaimFrontendRecommendation (dict or model).
            enriched_service_line_data: Service line data with code metadata.
            updated_837: Updated837 object (with conditional "same" handling).

        Returns:
            Dictionary with frontend-ready output under "frontend_output" key.

        """
        frontend_context = frontend_context or {}
        organization_id = str(frontend_context.get("organization_id", ""))
        claim_id = str(frontend_context.get("claim_id_nbr", ""))
        payer_id = str(frontend_context.get("payer_id", ""))
        payer_name = str(frontend_context.get("payer_name", ""))
        patient_encounter = frontend_context.get("patient_encounter", {})
        patient = frontend_context.get("patient", {})
        provider = frontend_context.get("provider", {})
        original_837 = str(frontend_context.get("original_837", ""))
        source_created_at = str(frontend_context.get("source_created_at", ""))
        source_modified_at = str(frontend_context.get("source_modified_at", ""))
        source_claim_guid = str(frontend_context.get("source_claim_guid", ""))
        service_lines = frontend_context.get("service_lines", [])
        execution_id_value = frontend_context.get("execution_id")
        execution_id = (
            str(execution_id_value).strip() if execution_id_value is not None else ""
        )
        if not execution_id:
            current_context = HaystackExecutionTracer.get_context()
            if current_context and current_context.execution_id:
                execution_id = str(current_context.execution_id)

        payer = {"id": payer_id, "name": payer_name}

        # Convert frontend_recommendation to dict if it's a Pydantic model
        if hasattr(frontend_recommendation, "model_dump"):
            rec_dict = frontend_recommendation.model_dump()
        elif isinstance(frontend_recommendation, dict):
            rec_dict = frontend_recommendation
        else:
            rec_dict = {}

        # Handle confidence score
        confidence = rec_dict.get("confidence_score", 0.0)
        try:
            confidence = float(confidence)
        except (TypeError, ValueError):
            confidence = 0.0

        # Handle updated_837 (extract string from Updated837 object if needed)
        updated_837_str = original_837
        if isinstance(updated_837, Updated837):
            if updated_837.updated_837 != "same":
                updated_837_str = updated_837.updated_837
        elif isinstance(updated_837, dict):
            updated_837_value = updated_837.get("updated_837", "same")
            if updated_837_value != "same":
                updated_837_str = updated_837_value

        # Combine 837 documents
        full_837 = original_837 + updated_837_str

        # Create timestamp
        timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

        # Add metadata to recommendation
        rec_output = dict(rec_dict)
        rec_output["confidence_score"] = confidence
        rec_output["created_at"] = timestamp
        rec_output["x12_837"] = json.dumps(full_837)
        mapped_services = map_to_services(service_lines, enriched_service_line_data)

        totalled_service_amounts = dict(
            sum((Counter(d["payment"]) for d in mapped_services), Counter())
        )
        for key in (
            "allowed_amount",
            "billed_amount",
            "denied_amount",
            "paid_amount",
            "potential_amount",
        ):
            totalled_service_amounts.setdefault(key, 0)

        # Build frontend output
        output = {
            "id": str(claim_id),
            "created_at": timestamp,
            "created_at_dt": timestamp,
            "organization_id": organization_id,
            "payer": payer,
            "encounter": map_to_encounter(patient_encounter),
            "patient": map_to_patient(patient),
            "provider": map_to_phys(provider),
            "status": "complete",
            "summary": rec_output.get("summary", ""),
            "recommendation": rec_output,
            "services": mapped_services,
            "service_totals": totalled_service_amounts,
            "updated_at": timestamp,
            "updated_at_dt": timestamp,
        }
        if execution_id:
            output["execution_id"] = execution_id

        # Extract source timestamps from the claim nested object
        if source_created_at:
            output["source_created_at"] = convert_date_format(source_created_at)
        if source_modified_at:
            output["source_modified_at"] = convert_date_format(source_modified_at)
        if source_claim_guid:
            output["source_claim_guid"] = str(source_claim_guid)

        return {"frontend_output": output}


def convert_date_format(date_string):
    """Convert many date/time string formats to timezone-aware ISO-8601 (UTC, Z)."""
    if not date_string:
        return date_string

    s = str(date_string).strip()

    # 1) Handle ISO-8601 first (including "T", optional microseconds, optional Z/offset)
    #    Examples:
    #      2025-04-15T11:19:53.353000
    #      2023-03-06T10:41:54.253000Z
    #      2023-03-06T10:41:54+00:00
    try:
        iso = s.replace("Z", "+00:00")  # datetime.fromisoformat doesn't accept 'Z'
        dt = datetime.fromisoformat(iso)

        # If naive, assume UTC; if aware, normalize to UTC
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        else:
            dt = dt.astimezone(timezone.utc)

        # Preserve microseconds only if present
        if dt.microsecond:
            return dt.strftime("%Y-%m-%dT%H:%M:%S.%fZ")
        return dt.strftime("%Y-%m-%dT%H:%M:%SZ")
    except ValueError:
        pass

    # 2) YYYYMMDD -> midnight UTC
    try:
        dt = datetime.strptime(s, "%Y%m%d").replace(tzinfo=timezone.utc)
        return dt.strftime("%Y-%m-%dT%H:%M:%SZ")
    except ValueError:
        pass

    # 3) YYYY-MM-DD -> midnight UTC
    try:
        dt = datetime.strptime(s, "%Y-%m-%d").replace(tzinfo=timezone.utc)
        return dt.strftime("%Y-%m-%dT%H:%M:%SZ")
    except ValueError:
        pass

    # 4) YYYY-MM-DD HH:MM:SS -> UTC
    try:
        dt = datetime.strptime(s, "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc)
        return dt.strftime("%Y-%m-%dT%H:%M:%SZ")
    except ValueError:
        pass

    # 5) YYYY-MM-DD HH:MM:SS.ssssss -> UTC
    try:
        dt = datetime.strptime(s, "%Y-%m-%d %H:%M:%S.%f").replace(tzinfo=timezone.utc)
        return dt.strftime("%Y-%m-%dT%H:%M:%S.%fZ")
    except ValueError:
        return s  # If all parsing attempts fail, return original string


def map_to_diagnoses(diagnoses: list[dict[str, Any]]) -> dict[str, Any]:
    """Map diagnosis codes to frontend schema."""
    _list = []
    for diagnosis in diagnoses:
        _dict = {
            "value": diagnosis["code"],
            "type": "ICD-10",  # confirm
            "description": diagnosis["description"],
            "citation": {"id": "https://www.cdc.gov/nchs/icd/icd-10-cm/index.html"},
        }
        _list.append(_dict)

    return _list


def map_to_encounter(patient_encounter: dict[str, Any]) -> dict[str, Any]:
    """Map patient encounter to frontend schema."""
    encounter_data = {"id": str(int(patient_encounter["enc_nbr"]))}

    checkin = patient_encounter.get("checkin_datetime")
    if checkin:
        encounter_data["checkin"] = convert_date_format(checkin)

    checkout = patient_encounter.get("checkout_datetime")
    if checkout:
        encounter_data["checkout"] = convert_date_format(checkout)

    return encounter_data


def map_to_patient(claims):
    """Map patient data to frontend schema."""
    patient_id = claims.get("id", "")
    if not patient_id:
        patient_id = "missing_from_source"
    return {
        "address": claims.get("address", ""),
        "birthdate": convert_date_format(claims.get("dateOfBirth", "")),
        "city": claims.get("city", ""),
        "country": claims.get("country", ""),
        "firstname": claims.get("firstName", ""),
        "id": patient_id,
        "lastname": claims.get("lastName", ""),
        "middlename": claims.get("middleInitial", ""),
        "sex": claims.get("sex", ""),
    }


def map_to_phys(claims):
    """Map provider/physician data to frontend schema."""
    return {
        "firstname": claims["firstName"],
        "lastname": claims["lastName"],
        "middlename": claims["middleInitial"],
        "npi": claims["providerId"],
    }


def map_to_adjustments(a: dict[str, Any], denied: float) -> list[dict[str, Any]]:
    """Map adjustments to frontend schema. Return empty list if no adjustment data."""
    _list = []
    create_timestamp = a.get("createTimestamp", "")
    status = a.get("status")
    temp_carc = a.get("carcs", [])
    temp_rarc = a.get("rarcs", [])

    # Determine if there is any real adjustment information
    has_carc = bool(temp_carc)
    has_rarc = bool(temp_rarc)
    has_amount = a.get("paidAmount", 0) != 0 or a.get("allowedAmount", 0) != 0
    # For denials, the denied amount itself is a signal
    if status == "denial" and denied != 0:
        has_amount = True

    if not (has_carc or has_rarc or has_amount):
        # No adjustment data – return empty list
        return _list

    first_carc_code = temp_carc[0]["code"] if temp_carc else ""
    first_carc_description = temp_carc[0]["description"] if temp_carc else ""
    first_rarc_code = temp_rarc[0]["code"] if temp_rarc else ""
    first_rarc_description = temp_rarc[0]["description"] if temp_rarc else ""

    if status != "denial":
        description = f"{first_carc_description}; {first_rarc_description}".strip("; ")
        _dict = {
            "nature": "paid-or-adjusted",
            "type": "payment-adjustment",
            "created_at": convert_date_format(create_timestamp),
            "amount": a.get("paidAmount", 0.00),
            "carc_code": first_carc_code,
            "rarc_code": first_rarc_code,
            "description": description,
            "carcs": a.get("carcs", {}),
            "rarcs": a.get("rarcs", {}),
        }
    else:
        description = f"{first_carc_description}; {first_rarc_description}".strip("; ")
        _dict = {
            "nature": "denial",
            "type": "coding-error",
            "created_at": convert_date_format(create_timestamp),
            "amount": denied,
            "carc_code": first_carc_code,
            "rarc_code": first_rarc_code,
            "description": description,
            "carcs": a.get("carcs", {}),
            "rarcs": a.get("rarcs", {}),
        }
    _list.append(_dict)
    return _list


def map_to_services(
    services: list[dict[str, Any]], rec_items: dict[str, Any]
) -> dict[str, Any]:
    """Map service lines to frontend schema."""
    output_services = []
    for service in services:
        submission = service.get("submission", {})
        remittance = service.get("remittance", {})
        allowed = remittance.get("allowedAmount", 0) or 0
        billed = submission.get("amountBilled", 0) or 0
        paid = remittance.get("paidAmount", 0) or 0
        denied = billed - paid if remittance.get("status") == "denial" else 0

        dx_codes = [code for code in submission["diagnosisCodes"]]

        potential_amount = (allowed - paid) if allowed != 0 else (billed - paid)
        potential_amount = max(potential_amount, 0)

        service_dict = {
            "id": submission["referenceId"],
            "dates": {
                "start": convert_date_format(submission["serviceDate"]),
                "end": convert_date_format(submission["serviceDate"]),
            },
            "payment": {
                "allowed_amount": allowed,
                "billed_amount": billed,
                "denied_amount": denied,
                "paid_amount": paid,
                "potential_amount": potential_amount,
            },
            "diagnosis": map_to_diagnoses(dx_codes),
            "procedure": {
                "value": submission["procedureCode"],
                "type": "CPT-4",
                "description": submission["procedureDescription"],
            },
            "adjustments": map_to_adjustments(remittance, denied),
        }
        output_services.append(service_dict)

    output_services = service_line_recommendations(rec_items, output_services)

    return output_services


def service_line_recommendations(rec_items, services):
    """Match LLM recommendations to denied services.

    Uses a consumable list of procedure-code–keyed recommendations to handle:
    1. Duplicate procedure codes — each rec_item is consumed once so two
       services with the same code (e.g. two 99232s) each get their own.

    Only denied services have recommendations attached.
    """
    # Build a consumable list of (service_line_id, procedure_code, rec_item)
    # tuples. Using a list (not dict) so duplicates are preserved and each
    # rec_item is used at most once.
    available_recs = []
    for rec_item in rec_items or []:
        if not rec_item:
            continue
        rec_service_line_id = (
            rec_item.get("svc_line_id")
            or rec_item.get("service_line_id")
            or rec_item.get("id")
            or ""
        )
        procedure_value = rec_item.get("procedure", {}).get("value", "")
        available_recs.append((rec_service_line_id, procedure_value, rec_item))

    # Process each service
    for i, service in enumerate(services or []):
        adjustments = service.get("adjustments") or []
        if not adjustments:
            continue

        adjustment_nature = adjustments[0].get("nature")

        # Only process denied services
        if adjustment_nature != "denial":
            continue

        service_proc = service.get("procedure", {}).get("value", "")
        if not service_proc:
            continue
        service_id = service.get("id", "")

        # Prefer stable line-ID matching first.
        matched_idx = None
        if service_id:
            matched_idx = next(
                (
                    j
                    for j, (rec_service_line_id, _, _) in enumerate(available_recs)
                    if rec_service_line_id == service_id
                ),
                None,
            )

        # Fallback to procedure-code matching for legacy/partial records.
        if matched_idx is None:
            matched_idx = next(
                (
                    j
                    for j, (_, proc, _) in enumerate(available_recs)
                    if proc == service_proc
                ),
                None,
            )
        if matched_idx is None:
            continue

        # Consume the matched rec_item so it is not reused for another service line
        _, _, rec_item = available_recs.pop(matched_idx)

        # Recalculate potential_amount from the LLM's own payment values.
        allowed_amount = rec_item["payment"].get("allowed_amount", 0.0)
        billed_amount = rec_item["payment"].get("billed_amount", 0.0)
        paid_amount = rec_item["payment"].get("paid_amount", 0.0)
        rec_item["payment"]["potential_amount"] = (
            (allowed_amount - paid_amount)
            if allowed_amount != 0
            else (billed_amount - paid_amount)
        )

        # Ensure required fields are present
        rec_item["procedure"]["type"] = rec_item["procedure"].get("type", "CPT")
        # Ground procedure description from source data, not LLM output
        rec_item["procedure"]["description"] = service.get("procedure", {}).get(
            "description", rec_item["procedure"].get("description", "")
        )

        # Process diagnosis information
        for dx in rec_item["diagnosis"]:
            dx["description"] = dx.get("description", "")
            dx["type"] = "ICD-10"
            dx["citation"] = {"id": "https://www.cdc.gov/nchs/icd/icd-10-cm/index.html"}

        rec_item.pop("svc_line_id", None)
        rec_item.pop("claim_id", None)

        services[i]["coverage"] = rec_item.pop("coverage", None)

        # Attach recommendation to service
        services[i]["recommendation"] = rec_item

    return services
