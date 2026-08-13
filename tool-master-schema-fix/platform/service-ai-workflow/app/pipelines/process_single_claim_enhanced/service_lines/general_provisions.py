"""Deterministic claim-level contract provisions evaluator.

This module computes a lightweight, explicit-only provisions assessment from
indexed contract provision records and claim facts. It intentionally avoids
LLM reasoning and does not infer business rules from free-form prose.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, date, datetime
from decimal import Decimal, InvalidOperation
from typing import Any

PROVISION_STOP_LOSS = "stop_loss"
PROVISION_TIMELY_FILING = "timely_filing"
PROVISION_UNDERPAYMENT_APPEAL = "underpayment_appeal"
PROVISION_BILLING_LIMITATION = "billing_limitation"
PROVISION_COB = "cob"


@dataclass
class ClaimProvisionFacts:
    """Claim-level facts used for deterministic provisions evaluation."""

    claim_id: str
    contract_id: str
    payer_id: str
    organization_id: str
    service_date: str | None
    submission_date: str | None
    payment_date: str | None
    total_billed: float | None
    total_allowed: float | None
    total_paid: float | None
    denied_line_count: int
    modifier_required_missing_count: int
    modifier_coding_invalid_count: int


def evaluate_general_provisions(
    *,
    facts: ClaimProvisionFacts,
    contract_provisions: list[dict[str, Any]],
) -> dict[str, Any]:
    """Produce DS-shaped provisions analysis from explicit claim facts.

    The evaluator is intentionally conservative:
    - Uses only explicit provision attributes and structured claim fields.
    - Avoids semantic interpretation of free-form legal text.
    - Returns ``requires_review`` when deterministic evidence is insufficient.
    """
    normalized = [
        _normalize_provision_type(row.get("provision_type"))
        for row in contract_provisions
        if isinstance(row, dict)
    ]
    provision_types = {ptype for ptype in normalized if ptype}
    findings: list[dict[str, Any]] = []

    for ptype in sorted(provision_types):
        provisions = [
            row
            for row in contract_provisions
            if _normalize_provision_type(row.get("provision_type")) == ptype
        ]
        findings.append(
            _evaluate_single_provision(
                provision_type=ptype,
                provisions=provisions,
                facts=facts,
            )
        )

    if not findings:
        return {
            "contract_id": facts.contract_id,
            "payer_id": facts.payer_id,
            "organization_id": facts.organization_id,
            "encounter_date": facts.service_date,
            "claim_id": facts.claim_id,
            "total_billed": facts.total_billed,
            "total_allowed": facts.total_allowed,
            "total_paid": facts.total_paid,
            "provision_findings": _not_applicable_findings(),
            "overall_compliance": "compliant",
            "deterministic": True,
            "reason": "No indexed contract provisions found for this contract.",
        }

    return {
        "contract_id": facts.contract_id,
        "payer_id": facts.payer_id,
        "organization_id": facts.organization_id,
        "encounter_date": facts.service_date,
        "claim_id": facts.claim_id,
        "total_billed": facts.total_billed,
        "total_allowed": facts.total_allowed,
        "total_paid": facts.total_paid,
        "provision_findings": findings,
        "overall_compliance": _overall_compliance(findings),
        "deterministic": True,
    }


def _evaluate_single_provision(
    *,
    provision_type: str,
    provisions: list[dict[str, Any]],
    facts: ClaimProvisionFacts,
) -> dict[str, Any]:
    row = provisions[0] if provisions else {}
    provision_name = (
        row.get("provision_name")
        or row.get("name")
        or provision_type.replace("_", " ").title()
    )

    if provision_type == PROVISION_TIMELY_FILING:
        return _evaluate_timely_filing(
            provision_type=provision_type,
            provision_name=provision_name,
            row=row,
            facts=facts,
        )

    if provision_type == PROVISION_UNDERPAYMENT_APPEAL:
        return _evaluate_underpayment_appeal(
            provision_type=provision_type,
            provision_name=provision_name,
            row=row,
            facts=facts,
        )

    if provision_type == PROVISION_STOP_LOSS:
        return _evaluate_stop_loss(
            provision_type=provision_type,
            provision_name=provision_name,
            row=row,
            facts=facts,
        )

    if provision_type == PROVISION_BILLING_LIMITATION:
        return _evaluate_billing_limitation(
            provision_type=provision_type,
            provision_name=provision_name,
            facts=facts,
        )

    if provision_type == PROVISION_COB:
        return {
            "provision_type": PROVISION_COB,
            "provision_name": provision_name,
            "triggered": False,
            "threshold": None,
            "current_value": None,
            "compliance_status": "not_applicable",
            "financial_impact": None,
            "reasoning": (
                "COB requires explicit primary/secondary payment data not present "
                "in deterministic claim facts."
            ),
        }

    return {
        "provision_type": provision_type,
        "provision_name": provision_name,
        "triggered": False,
        "threshold": None,
        "current_value": None,
        "compliance_status": "requires_review",
        "financial_impact": None,
        "reasoning": "Provision type is not supported by deterministic evaluator.",
    }


def _evaluate_timely_filing(
    *,
    provision_type: str,
    provision_name: str,
    row: dict[str, Any],
    facts: ClaimProvisionFacts,
) -> dict[str, Any]:
    days_limit = _extract_days_threshold(row)
    service_date = _parse_date(facts.service_date)
    submission_date = _parse_date(facts.submission_date)
    threshold_display = f"{days_limit} days" if days_limit is not None else None

    if not service_date or not submission_date or days_limit is None:
        return {
            "provision_type": provision_type,
            "provision_name": provision_name,
            "triggered": False,
            "threshold": threshold_display,
            "current_value": None,
            "compliance_status": "requires_review",
            "financial_impact": None,
            "reasoning": (
                "Insufficient structured data to deterministically evaluate timely "
                "filing window."
            ),
        }

    elapsed_days = (submission_date - service_date).days
    out_of_window = elapsed_days > days_limit
    return {
        "provision_type": provision_type,
        "provision_name": provision_name,
        "triggered": out_of_window,
        "threshold": threshold_display,
        "current_value": f"{elapsed_days} days",
        "compliance_status": "non_compliant" if out_of_window else "compliant",
        "financial_impact": None,
        "reasoning": (
            f"Submission occurred {elapsed_days} days after service date against "
            f"a {days_limit}-day filing window."
        ),
    }


def _evaluate_underpayment_appeal(
    *,
    provision_type: str,
    provision_name: str,
    row: dict[str, Any],
    facts: ClaimProvisionFacts,
) -> dict[str, Any]:
    days_limit = _extract_days_threshold(row)
    payment_date = _parse_date(facts.payment_date)
    threshold_display = f"{days_limit} days" if days_limit is not None else None

    if not payment_date or days_limit is None:
        return {
            "provision_type": provision_type,
            "provision_name": provision_name,
            "triggered": False,
            "threshold": threshold_display,
            "current_value": None,
            "compliance_status": "requires_review",
            "financial_impact": None,
            "reasoning": (
                "Insufficient structured data to deterministically evaluate "
                "underpayment appeal window."
            ),
        }

    elapsed_days = (datetime.now(UTC).date() - payment_date).days
    window_expired = elapsed_days > days_limit
    return {
        "provision_type": provision_type,
        "provision_name": provision_name,
        "triggered": True,
        "threshold": threshold_display,
        "current_value": f"{elapsed_days} days since payment",
        "compliance_status": "non_compliant" if window_expired else "compliant",
        "financial_impact": (
            "Appeal window expired based on deterministic date comparison."
            if window_expired
            else "Appeal window appears open based on deterministic date comparison."
        ),
        "reasoning": (
            f"Payment date is {elapsed_days} days before evaluation date against "
            f"a {days_limit}-day appeal window."
        ),
    }


def _evaluate_stop_loss(
    *,
    provision_type: str,
    provision_name: str,
    row: dict[str, Any],
    facts: ClaimProvisionFacts,
) -> dict[str, Any]:
    threshold_amount = _extract_amount_threshold(row)
    billed = facts.total_billed
    threshold_display = (
        f"${threshold_amount:,.2f}" if threshold_amount is not None else None
    )
    current_display = f"${billed:,.2f}" if billed is not None else None

    if threshold_amount is None or billed is None:
        return {
            "provision_type": provision_type,
            "provision_name": provision_name,
            "triggered": False,
            "threshold": threshold_display,
            "current_value": current_display,
            "compliance_status": "requires_review",
            "financial_impact": None,
            "reasoning": (
                "Insufficient structured data to deterministically compare billed "
                "amount against stop-loss threshold."
            ),
        }

    exceeded = billed > threshold_amount
    has_modifier_uncertainty = (
        facts.modifier_required_missing_count > 0
        or facts.modifier_coding_invalid_count > 0
    )
    uncertainty_note = (
        " Modifier findings indicate potential contracted-rate uncertainty "
        f"(missing_required={facts.modifier_required_missing_count}, "
        f"coding_invalid={facts.modifier_coding_invalid_count})."
        if has_modifier_uncertainty
        else ""
    )
    return {
        "provision_type": provision_type,
        "provision_name": provision_name,
        "triggered": exceeded,
        "threshold": threshold_display,
        "current_value": current_display,
        "compliance_status": "requires_review" if exceeded else "compliant",
        "financial_impact": (
            "Total billed exceeds stop-loss threshold; downstream adjudication "
            "review is required."
            if exceeded
            else None
        ),
        "reasoning": (
            f"Total billed ({current_display}) compared with stop-loss threshold "
            f"({threshold_display}).{uncertainty_note}"
        ),
    }


def _evaluate_billing_limitation(
    *,
    provision_type: str,
    provision_name: str,
    facts: ClaimProvisionFacts,
) -> dict[str, Any]:
    triggered = facts.denied_line_count > 0
    modifier_signal = (
        facts.modifier_required_missing_count > 0
        or facts.modifier_coding_invalid_count > 0
    )
    reasoning_suffix = (
        " Modifier findings indicate potential billing-rule implication."
        if modifier_signal
        else ""
    )
    return {
        "provision_type": provision_type,
        "provision_name": provision_name,
        "triggered": triggered,
        "threshold": None,
        "current_value": (
            f"denied_lines={facts.denied_line_count}, "
            f"missing_required_modifiers={facts.modifier_required_missing_count}, "
            f"invalid_modifier_coding={facts.modifier_coding_invalid_count}"
        ),
        "compliance_status": "requires_review" if triggered else "not_applicable",
        "financial_impact": None,
        "reasoning": (
            "Denied service lines are present; billing limitation applicability "
            f"requires review against contract language.{reasoning_suffix}"
            if triggered
            else "No denied service lines found in structured claim data."
        ),
    }


def _not_applicable_findings() -> list[dict[str, Any]]:
    findings: list[dict[str, Any]] = []
    for provision_type in (
        PROVISION_STOP_LOSS,
        PROVISION_TIMELY_FILING,
        PROVISION_UNDERPAYMENT_APPEAL,
        PROVISION_BILLING_LIMITATION,
        PROVISION_COB,
    ):
        findings.append(
            {
                "provision_type": provision_type,
                "provision_name": provision_type.replace("_", " ").title(),
                "triggered": False,
                "threshold": None,
                "current_value": None,
                "compliance_status": "not_applicable",
                "financial_impact": None,
                "reasoning": (
                    "No indexed contract provisions were available to evaluate this "
                    "provision type deterministically."
                ),
            }
        )
    return findings


def _overall_compliance(findings: list[dict[str, Any]]) -> str:
    statuses = {str(item.get("compliance_status", "")) for item in findings}
    if "non_compliant" in statuses:
        return "non_compliant"
    if "requires_review" in statuses:
        return "requires_review"
    return "compliant"


def _normalize_provision_type(value: Any) -> str:
    text = str(value or "").strip().lower().replace("-", "_").replace(" ", "_")
    aliases = {
        "timelyfiling": PROVISION_TIMELY_FILING,
        "appeal": PROVISION_UNDERPAYMENT_APPEAL,
        "appeal_window": PROVISION_UNDERPAYMENT_APPEAL,
        "underpayment_appeals": PROVISION_UNDERPAYMENT_APPEAL,
        "coordination_of_benefits": PROVISION_COB,
    }
    return aliases.get(text, text)


def _extract_days_threshold(row: dict[str, Any]) -> int | None:
    for key in (
        "threshold_days",
        "filing_window_days",
        "appeal_window_days",
        "window_days",
        "deadline_days",
        "days",
    ):
        parsed = _to_int(row.get(key))
        if parsed is not None:
            return parsed

    # Threshold fields in source data often look like "180 days".
    for key in ("threshold", "threshold_value"):
        parsed = _extract_first_int(str(row.get(key, "")))
        if parsed is not None:
            return parsed
    return None


def _extract_amount_threshold(row: dict[str, Any]) -> float | None:
    for key in (
        "threshold_amount",
        "stop_loss_threshold",
        "threshold_dollar",
        "amount",
    ):
        parsed = _to_float(row.get(key))
        if parsed is not None:
            return parsed

    for key in ("threshold", "threshold_value"):
        parsed = _extract_decimal_text(str(row.get(key, "")))
        if parsed is not None:
            return parsed
    return None


def _parse_date(value: Any) -> date | None:
    if not value:
        return None
    text = str(value).strip()
    if not text:
        return None

    for candidate in (text[:10], text.split("T", 1)[0]):
        try:
            return date.fromisoformat(candidate)
        except ValueError:
            continue
    return None


def _to_int(value: Any) -> int | None:
    try:
        if value is None or value == "":
            return None
        return int(value)
    except (TypeError, ValueError):
        return None


def _to_float(value: Any) -> float | None:
    try:
        if value is None or value == "":
            return None
        return float(value)
    except (TypeError, ValueError):
        return None


def _extract_first_int(text: str) -> int | None:
    digits = ""
    for char in text:
        if char.isdigit():
            digits += char
        elif digits:
            break
    if not digits:
        return None
    try:
        return int(digits)
    except ValueError:
        return None


def _extract_decimal_text(text: str) -> float | None:
    cleaned = "".join(char for char in text if char.isdigit() or char in ".-")
    if not cleaned:
        return None
    try:
        return float(Decimal(cleaned))
    except (InvalidOperation, ValueError):
        return None
