"""Optional TruePay enrichment helpers for enhanced service-line recommendations.

This module performs deterministic, non-blocking lookups:
claim payer -> active contract -> contract standard charges.
Any miss or lookup error returns empty enrichment data and never blocks
recommendation generation.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.pipelines.process_single_claim_enhanced.service_lines.general_provisions import (  # noqa: E501
    ClaimProvisionFacts,
    evaluate_general_provisions,
)
from app.runtime.data_client_runtime import get_data_client_instance

logger = setup_logging()


@dataclass
class TruePayClaimEnrichment:
    """Claim-level enrichment cache for line-level prompt context."""

    payer: dict[str, Any] | None = None
    contract: dict[str, Any] | None = None
    charges: list[dict[str, Any]] | None = None
    has_matching_standard_charge: bool = False
    modifiers_by_code: dict[str, list[dict[str, Any]]] | None = None
    contract_provisions: list[dict[str, Any]] | None = None
    general_provisions_analysis: dict[str, Any] | None = None


async def build_truepay_claim_enrichment(
    *,
    claim_id: str = "",
    organization_id: str,
    payer_external_id: str,
    service_lines: list[dict[str, Any]] | None = None,
    service_date: str | None = None,
) -> TruePayClaimEnrichment:
    """Build optional claim-level TruePay enrichment using external payer ID."""
    if not organization_id:
        return TruePayClaimEnrichment()

    try:
        data_client = get_data_client_instance()
    except Exception as exc:  # noqa: BLE001
        logger.warning("TruePay enrichment disabled: data client unavailable: %s", exc)
        return TruePayClaimEnrichment()

    payer = await _resolve_truepay_payer(
        data_client=data_client,
        payer_external_id=payer_external_id,
    )
    if not payer:
        return TruePayClaimEnrichment()

    contract = await _resolve_active_contract(
        data_client=data_client,
        truepay_payer_ids=payer.get("truepay_payer_ids", []),
        organization_id=organization_id,
        service_date=service_date,
    )
    if not contract:
        return TruePayClaimEnrichment(payer=payer)

    charges = await _resolve_contract_charges(
        data_client=data_client,
        contract_id=contract.get("id", ""),
    )
    has_matching_standard_charge = _has_matching_standard_charge(
        service_lines=service_lines or [],
        charges=charges,
    )
    modifier_codes = _extract_claim_modifier_codes(service_lines or [])
    modifiers_by_code = await _resolve_contract_modifiers_for_codes(
        data_client=data_client,
        contract_id=contract.get("id", ""),
        modifier_codes=modifier_codes,
    )
    contract_provisions = await _resolve_contract_provisions(
        data_client=data_client,
        contract_id=contract.get("id", ""),
    )
    claim_line_modifier_signals = _build_claim_line_modifier_signals(
        service_lines=service_lines or [],
        charges=charges,
        modifiers_by_code=modifiers_by_code,
    )
    generalized_analysis = evaluate_general_provisions(
        facts=_build_claim_provision_facts(
            claim_id=claim_id,
            contract_id=contract.get("id", ""),
            payer_id=contract.get("payer_id", ""),
            organization_id=organization_id,
            service_lines=service_lines or [],
            fallback_service_date=service_date,
            claim_line_modifier_signals=claim_line_modifier_signals,
        ),
        contract_provisions=contract_provisions,
    )

    return TruePayClaimEnrichment(
        payer=payer,
        contract=contract,
        charges=charges,
        has_matching_standard_charge=has_matching_standard_charge,
        modifiers_by_code=modifiers_by_code,
        contract_provisions=contract_provisions,
        general_provisions_analysis=generalized_analysis,
    )


def build_truepay_line_enrichment(
    *,
    claim_enrichment: TruePayClaimEnrichment,
    original_service_line: dict[str, Any],
) -> dict[str, Any] | None:
    """Build a line-specific optional enrichment payload from claim-level cache."""
    if not claim_enrichment.contract:
        return None

    procedure_code = _service_line_procedure_code(original_service_line)
    all_charges = claim_enrichment.charges or []
    submitted_modifiers = _service_line_modifiers(original_service_line)
    contract_provisions = claim_enrichment.contract_provisions or []
    general_provisions_analysis = claim_enrichment.general_provisions_analysis or {}

    allowed_code_types = {"CPT", "CPT-4", "HCPCS"}
    matching_charges = [
        row
        for row in all_charges
        if isinstance(row, dict)
        and str(row.get("code", "")).strip().upper() == procedure_code
        and str(row.get("code_type", "")).strip().upper() in allowed_code_types
    ]
    if matching_charges:
        matching_charges = _rank_charges_by_modifier_match(
            matching_charges=matching_charges,
            submitted_modifiers=submitted_modifiers,
        )

    modifier_analysis = _build_modifier_analysis(
        procedure_code=procedure_code,
        submitted_modifiers=submitted_modifiers,
        matching_charges=matching_charges,
        modifiers_by_code=claim_enrichment.modifiers_by_code or {},
    )

    if not matching_charges and not modifier_analysis and not contract_provisions:
        return None

    payload = {
        "payer": claim_enrichment.payer,
        "contract": {
            "id": claim_enrichment.contract.get("id"),
            "contract_name": claim_enrichment.contract.get("contract_name"),
            "status": claim_enrichment.contract.get("status"),
        },
        "procedure_code": procedure_code,
        "standard_charges": matching_charges,
        "contract_provisions": contract_provisions,
        "general_provisions_analysis": general_provisions_analysis,
    }
    if modifier_analysis:
        payload["modifier_analysis"] = modifier_analysis
    return payload


async def _resolve_truepay_payer(
    *,
    data_client: Any,
    payer_external_id: str,
) -> dict[str, Any] | None:
    """Resolve TruePay payer by exact match on external payer ID only."""
    normalized_external_id = (payer_external_id or "").strip()
    if not normalized_external_id:
        return None

    query_by_external_id = {
        "query": {
            "bool": {
                "should": [
                    {"term": {"external_payer_id": normalized_external_id}},
                    {"term": {"external_payer_id.keyword": normalized_external_id}},
                    {"term": {"external_payer_id": normalized_external_id.lower()}},
                ],
                "minimum_should_match": 1,
            }
        },
        "size": 50,
    }
    try:
        response = await data_client.search_docs(
            index=settings.TRUEPAY_PAYERS_INDEX,
            query_body=query_by_external_id,
        )
        hits = response.get("hits", {}).get("hits", [])
        if not hits:
            return None

        payer_ids = []
        for h in hits:
            source = h.get("_source", {})
            pid = source.get("id") or h.get("_id")
            if pid and pid not in payer_ids:
                payer_ids.append(pid)

        if not payer_ids:
            return None

        first_source = hits[0].get("_source", {})
        return {
            "truepay_payer_ids": payer_ids,
            "truepay_payer_id": payer_ids[0],
            "external_payer_id": first_source.get("external_payer_id", ""),
            "payer_name": first_source.get("payer_name", ""),
        }
    except Exception as exc:  # noqa: BLE001
        logger.warning("TruePay payer external_id lookup failed: %s", exc)
        return None


async def _resolve_active_contract(
    *,
    data_client: Any,
    truepay_payer_ids: list[str],
    organization_id: str,
    service_date: str | None = None,
) -> dict[str, Any] | None:
    """Resolve active contract for payer and effective dates."""
    if not truepay_payer_ids:
        return None

    filters: list[dict[str, Any]] = [
        {"terms": {"payer_id": truepay_payer_ids}},
        _term_filter("organization_ids", organization_id),
        _term_filter("status", "active"),
    ]

    if service_date:
        filters.append({"range": {"effective_date_start": {"lte": service_date}}})
        filters.append(
            {
                "bool": {
                    "should": [
                        {"range": {"effective_date_end": {"gte": service_date}}},
                        {
                            "bool": {
                                "must_not": {"exists": {"field": "effective_date_end"}}
                            }
                        },
                    ],
                    "minimum_should_match": 1,
                }
            }
        )

    query = {
        "query": {"bool": {"filter": filters}},
        "sort": [
            {"status_updated_at": {"order": "desc", "missing": "_last"}},
            {"effective_date_start": {"order": "desc", "missing": "_last"}},
        ],
        "size": 1,
    }

    try:
        response = await data_client.search_docs(
            index=settings.CONTRACTS_INDEX,
            query_body=query,
        )
        hit = _first_hit(response)
        if not hit:
            return None
        source = hit.get("_source", {})
        return {
            "id": source.get("id", hit.get("_id", "")),
            "contract_name": source.get("contract_name", ""),
            "status": source.get("status", ""),
        }
    except Exception as exc:  # noqa: BLE001
        logger.warning("TruePay contract lookup failed: %s", exc)
        return None


def _term_filter(field: str, value: str) -> dict[str, Any]:
    """Match either a field or its keyword subfield for ES mapping compatibility."""
    return {
        "bool": {
            "should": [
                {"term": {field: value}},
                {"term": {f"{field}.keyword": value}},
                {"term": {field: value.lower()}},
            ],
            "minimum_should_match": 1,
        }
    }


async def _resolve_contract_charges(
    *,
    data_client: Any,
    contract_id: str,
) -> list[dict[str, Any]]:
    """Resolve all standard charges for a contract id."""
    if not contract_id:
        return []

    query = {
        "query": {
            "bool": {
                "filter": [
                    {"term": {"contract_id": contract_id}},
                ]
            }
        },
        "size": getattr(settings, "TRUEPAY_STANDARD_CHARGE_FETCH_SIZE", 1000),
    }
    try:
        response = await data_client.search_docs(
            index=settings.STANDARD_CHARGE_INDEX,
            query_body=query,
        )
        hits = response.get("hits", {}).get("hits", [])
        return [hit.get("_source", {}) for hit in hits if isinstance(hit, dict)]
    except Exception as exc:  # noqa: BLE001
        logger.warning("TruePay standard charge lookup failed: %s", exc)
        return []


async def _resolve_contract_modifiers_for_codes(
    *,
    data_client: Any,
    contract_id: str,
    modifier_codes: list[str],
) -> dict[str, list[dict[str, Any]]]:
    """Resolve contract modifier rows for claim-submitted modifier codes."""
    if not contract_id or not modifier_codes:
        return {}

    query = {
        "query": {
            "bool": {
                "filter": [
                    {"term": {"contract_id": contract_id}},
                    {"terms": {"modifier_code": modifier_codes}},
                ]
            }
        }
    }
    try:
        response = await data_client.search_docs(
            index=settings.TRUEPAY_MODIFIERS_INDEX,
            query_body=query,
        )
        hits = response.get("hits", {}).get("hits", [])
        grouped: dict[str, list[dict[str, Any]]] = {}
        for hit in hits:
            if not isinstance(hit, dict):
                continue
            source = hit.get("_source", {})
            if not isinstance(source, dict):
                continue
            code = str(source.get("modifier_code", "")).strip().upper()
            if not code:
                continue
            grouped.setdefault(code, []).append(source)
        return grouped
    except Exception as exc:  # noqa: BLE001
        logger.warning("TruePay modifier lookup failed: %s", exc)
        return {}


async def _resolve_contract_provisions(
    *,
    data_client: Any,
    contract_id: str,
) -> list[dict[str, Any]]:
    """Resolve all indexed claim-level contract provisions for a contract id."""
    if not contract_id:
        return []

    query = {
        "query": {
            "bool": {
                "filter": [
                    {"term": {"contract_id": contract_id}},
                ]
            }
        },
        "size": getattr(settings, "TRUEPAY_CONTRACT_PROVISIONS_FETCH_SIZE", 50),
    }
    try:
        response = await data_client.search_docs(
            index=settings.TRUEPAY_CONTRACT_PROVISIONS_INDEX,
            query_body=query,
        )
        hits = response.get("hits", {}).get("hits", [])
        return [hit.get("_source", {}) for hit in hits if isinstance(hit, dict)]
    except Exception as exc:  # noqa: BLE001
        logger.warning("TruePay contract provisions lookup failed: %s", exc)
        return []


def _first_hit(response: dict[str, Any] | None) -> dict[str, Any] | None:
    if not isinstance(response, dict):
        return None
    hits = response.get("hits", {}).get("hits", [])
    if not hits:
        return None
    first = hits[0]
    return first if isinstance(first, dict) else None


def _service_line_procedure_code(original_service_line: dict[str, Any]) -> str:
    submission = original_service_line.get("submission", {})
    code = (submission.get("procedureCode") or "").strip().upper()
    return code[:5] if code else ""


def _has_matching_standard_charge(
    *,
    service_lines: list[dict[str, Any]],
    charges: list[dict[str, Any]],
) -> bool:
    """Return whether any claim procedure code exists on the contract."""
    allowed_code_types = {"CPT", "CPT-4", "HCPCS"}
    claim_codes = {
        _service_line_procedure_code(line)
        for line in service_lines
        if isinstance(line, dict) and _service_line_procedure_code(line)
    }
    contract_codes = {
        str(charge.get("code", "")).strip().upper()
        for charge in charges
        if isinstance(charge, dict)
        and str(charge.get("code_type", "")).strip().upper() in allowed_code_types
        and str(charge.get("code", "")).strip()
    }
    return bool(claim_codes & contract_codes)


def _build_claim_provision_facts(
    *,
    claim_id: str,
    contract_id: str,
    payer_id: str,
    organization_id: str,
    service_lines: list[dict[str, Any]],
    fallback_service_date: str | None,
    claim_line_modifier_signals: dict[str, int],
) -> ClaimProvisionFacts:
    total_billed = 0.0
    total_allowed = 0.0
    total_paid = 0.0
    denied_line_count = 0
    inferred_service_date = fallback_service_date
    inferred_submission_date: str | None = None
    inferred_payment_date: str | None = None

    for line in service_lines:
        submission = line.get("submission", {}) if isinstance(line, dict) else {}
        remittance = line.get("remittance", {}) if isinstance(line, dict) else {}

        amount_billed = _safe_float(submission.get("amountBilled"))
        amount_allowed = _safe_float(remittance.get("allowedAmount"))
        amount_paid = _safe_float(remittance.get("paidAmount"))
        total_billed += amount_billed
        total_allowed += amount_allowed
        total_paid += amount_paid

        if str(remittance.get("status", "")).strip().lower() == "denial":
            denied_line_count += 1

        if not inferred_service_date:
            inferred_service_date = submission.get("serviceDate")

        if not inferred_submission_date:
            inferred_submission_date = (
                submission.get("submissionDate")
                or submission.get("claimSubmissionDate")
                or submission.get("submittedAt")
            )

        if not inferred_payment_date:
            inferred_payment_date = (
                remittance.get("paymentDate")
                or remittance.get("paidDate")
                or remittance.get("adjudicationDate")
            )

    return ClaimProvisionFacts(
        claim_id=claim_id,
        contract_id=contract_id,
        payer_id=payer_id,
        organization_id=organization_id,
        service_date=inferred_service_date,
        submission_date=inferred_submission_date,
        payment_date=inferred_payment_date,
        total_billed=round(total_billed, 2),
        total_allowed=round(total_allowed, 2),
        total_paid=round(total_paid, 2),
        denied_line_count=denied_line_count,
        modifier_required_missing_count=claim_line_modifier_signals.get(
            "modifier_required_missing_count", 0
        ),
        modifier_coding_invalid_count=claim_line_modifier_signals.get(
            "modifier_coding_invalid_count", 0
        ),
    )


def _safe_float(value: Any) -> float:
    try:
        return float(value or 0.0)
    except (TypeError, ValueError):
        return 0.0


def _build_claim_line_modifier_signals(
    *,
    service_lines: list[dict[str, Any]],
    charges: list[dict[str, Any]],
    modifiers_by_code: dict[str, list[dict[str, Any]]],
) -> dict[str, int]:
    missing_required = 0
    coding_invalid = 0
    for line in service_lines:
        if not isinstance(line, dict):
            continue

        procedure_code = _service_line_procedure_code(line)
        submitted_modifiers = _service_line_modifiers(line)
        allowed_code_types = {"CPT", "CPT-4", "HCPCS"}
        matching_charges = [
            row
            for row in (charges or [])
            if isinstance(row, dict)
            and str(row.get("code", "")).strip().upper() == procedure_code
            and str(row.get("code_type", "")).strip().upper() in allowed_code_types
        ]
        modifier_analysis = _build_modifier_analysis(
            procedure_code=procedure_code,
            submitted_modifiers=submitted_modifiers,
            matching_charges=matching_charges,
            modifiers_by_code=modifiers_by_code or {},
        )
        if modifier_analysis.get("modifier_required_but_missing"):
            missing_required += 1
        if modifier_analysis.get("coding_layer") == "invalid":
            coding_invalid += 1

    return {
        "modifier_required_missing_count": missing_required,
        "modifier_coding_invalid_count": coding_invalid,
    }


def _extract_claim_modifier_codes(service_lines: list[dict[str, Any]]) -> list[str]:
    ordered_unique: dict[str, None] = {}
    for service_line in service_lines:
        submission = (
            service_line.get("submission", {}) if isinstance(service_line, dict) else {}
        )
        for code in _normalize_modifier_codes(submission.get("modifiers")):
            ordered_unique.setdefault(code, None)
    return list(ordered_unique.keys())


def _service_line_modifiers(original_service_line: dict[str, Any]) -> list[str]:
    submission = original_service_line.get("submission", {})
    return _normalize_modifier_codes(submission.get("modifiers"))


def _normalize_modifier_codes(value: Any) -> list[str]:
    if value is None:
        return []
    if isinstance(value, str):
        sanitized = value.replace(";", ",").replace("|", ",")
        tokens = [
            token.strip().upper() for token in sanitized.replace(" ", ",").split(",")
        ]
        return [token for token in tokens if token]
    if isinstance(value, list):
        normalized: list[str] = []
        for item in value:
            normalized.extend(_normalize_modifier_codes(item))
        seen: dict[str, None] = {}
        for token in normalized:
            seen.setdefault(token, None)
        return list(seen.keys())
    if isinstance(value, dict):
        return _normalize_modifier_codes(value.get("code") or value.get("modifier"))
    return []


def _rank_charges_by_modifier_match(
    *,
    matching_charges: list[dict[str, Any]],
    submitted_modifiers: list[str],
) -> list[dict[str, Any]]:
    submitted_set = set(submitted_modifiers)

    def _sort_key(row: dict[str, Any]) -> tuple[int, str]:
        row_modifiers = set(_normalize_modifier_codes(row.get("modifiers")))
        has_modifier_match = (
            1 if submitted_set and (submitted_set & row_modifiers) else 0
        )
        methodology = str(row.get("methodology", ""))
        return (has_modifier_match, methodology)

    return sorted(matching_charges, key=_sort_key, reverse=True)


def _build_modifier_analysis(
    *,
    procedure_code: str,
    submitted_modifiers: list[str],
    matching_charges: list[dict[str, Any]],
    modifiers_by_code: dict[str, list[dict[str, Any]]],
) -> dict[str, Any]:
    if not submitted_modifiers and not matching_charges:
        return {}

    if submitted_modifiers:
        contract_rows: list[dict[str, Any]] = []
        for code in submitted_modifiers:
            contract_rows.extend(modifiers_by_code.get(code, []))
        in_contract = bool(contract_rows)
        coding_layer = "valid" if in_contract else "invalid"
        payment_layer = _classify_payment_layer(
            submitted_modifiers=submitted_modifiers,
            contract_rows=contract_rows,
            fallback_rows=matching_charges,
        )
        modifier_confidence = _classify_modifier_confidence(
            coding_layer=coding_layer,
            payment_layer=payment_layer,
            modifier_in_contract=in_contract,
            suggested_modifier=None,
            procedure_code=procedure_code,
        )
        return {
            "modifier_submitted": ",".join(submitted_modifiers),
            "modifier_in_contract": in_contract,
            "coding_layer": coding_layer,
            "payment_layer": payment_layer,
            "modifier_confidence": modifier_confidence,
            "modifier_required_but_missing": False,
            "suggested_modifier": None,
            "reasoning": (
                "Submitted modifier is supported by contract rows."
                if in_contract
                else "Submitted modifier is not explicitly defined in contract rows."
            ),
        }

    suggested_modifier = _expected_modifier_from_charges(matching_charges)
    if suggested_modifier:
        modifier_confidence = _classify_modifier_confidence(
            coding_layer="missing_required",
            payment_layer="unknown",
            modifier_in_contract=False,
            suggested_modifier=suggested_modifier,
            procedure_code=procedure_code,
        )
        return {
            "modifier_submitted": None,
            "modifier_in_contract": False,
            "coding_layer": "missing_required",
            "payment_layer": "unknown",
            "modifier_confidence": modifier_confidence,
            "modifier_required_but_missing": True,
            "suggested_modifier": suggested_modifier,
            "reasoning": (
                "Matched contract charge rows suggest a modifier should be "
                "submitted for adjudication."
            ),
        }

    modifier_confidence = _classify_modifier_confidence(
        coding_layer="not_applicable",
        payment_layer="no_impact",
        modifier_in_contract=False,
        suggested_modifier=None,
        procedure_code=procedure_code,
    )
    return {
        "modifier_submitted": None,
        "modifier_in_contract": False,
        "coding_layer": "not_applicable",
        "payment_layer": "no_impact",
        "modifier_confidence": modifier_confidence,
        "modifier_required_but_missing": False,
        "suggested_modifier": None,
        "reasoning": "No submitted modifier and no modifier requirement inferred.",
    }


def _classify_modifier_confidence(
    *,
    coding_layer: str,
    payment_layer: str,
    modifier_in_contract: bool,
    suggested_modifier: str | None,
    procedure_code: str,
) -> str:
    """Provide a compact confidence signal for downstream prompt usage."""
    _ = procedure_code  # reserved for future rule specialization

    if coding_layer == "not_applicable":
        return "high"
    if coding_layer == "missing_required":
        return "high" if suggested_modifier else "medium"
    if coding_layer == "valid":
        if modifier_in_contract and payment_layer != "unknown":
            return "high"
        return "medium"
    if coding_layer == "invalid":
        return "low" if payment_layer == "unknown" else "medium"
    return "low"


def _expected_modifier_from_charges(
    matching_charges: list[dict[str, Any]],
) -> str | None:
    for row in matching_charges:
        normalized = _normalize_modifier_codes(row.get("modifiers"))
        if normalized:
            return normalized[0]
    return None


def _classify_payment_layer(
    *,
    submitted_modifiers: list[str],
    contract_rows: list[dict[str, Any]],
    fallback_rows: list[dict[str, Any]],
) -> str:
    rate_change_codes = {"26", "TC", "50", "62"}
    edit_bypass_codes = {"59", "XE", "XP", "XS", "XU"}
    informational_codes = {"GY", "GA", "GZ", "KX", "QW", "AT", "Q6"}
    submitted_set = set(submitted_modifiers)

    if submitted_set & rate_change_codes:
        return "rate_change"
    if submitted_set & edit_bypass_codes:
        return "edit_bypass"
    if submitted_set & informational_codes:
        return "informational"

    rows = contract_rows or fallback_rows
    if not rows:
        return "unknown"

    evidence_text = " ".join(
        str(value).lower()
        for row in rows
        if isinstance(row, dict)
        for value in (
            row.get("payer_modifier_description"),
            row.get("modifier_description"),
            row.get("methodology"),
        )
        if value
    )
    if "rate" in evidence_text or "reimbursement" in evidence_text:
        return "rate_change"
    if "bypass" in evidence_text or "distinct" in evidence_text:
        return "edit_bypass"
    if "informational" in evidence_text:
        return "informational"
    return "no_impact"
