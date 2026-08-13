"""Prompt-formatting helpers for enhanced service-line recommendations.

This module contains only prompt-context formatting helpers for the enhanced
service-line agent so representation concerns do not accumulate inside the
agent executor itself.
"""

from __future__ import annotations

import json
from typing import Any

from app.pipelines.process_single_claim_enhanced.icd10.analyzer import (
    normalize_icd10_code,
)


def build_denial_info(denied_service_line: dict[str, Any]) -> str:
    """Build concise denial summary payload for prompt parity with v2_1."""
    return json.dumps(
        {
            "denial_category": denied_service_line.get("denial_category"),
            "denial_root_cause": denied_service_line.get("denial_root_cause"),
            "carc_codes": denied_service_line.get("carc_codes", []),
            "rarc_codes": denied_service_line.get("rarc_codes", []),
            "analysis": denied_service_line.get("analysis"),
        },
        ensure_ascii=False,
        indent=2,
    )


def format_original_line_info(original_line: dict[str, Any]) -> str:
    """Format key submission fields of a service line as JSON."""
    if not original_line:
        return "Original service line not found."
    submission = original_line.get("submission", {})
    return json.dumps(
        {
            "referenceId": submission.get("referenceId"),
            "lineNumber": submission.get("lineNumber"),
            "procedureCode": submission.get("procedureCode"),
            "diagnosisCodes": submission.get("diagnosisCodes", []),
            "amountBilled": submission.get("amountBilled"),
            "serviceDate": submission.get("serviceDate"),
        },
        ensure_ascii=False,
        indent=2,
    )


def format_clinical_context(clinical_context: dict[str, Any] | str | None) -> str:
    """Format clinical context text with DS-style fallback behavior."""
    if isinstance(clinical_context, str):
        return clinical_context or "No clinical context available."
    if not clinical_context:
        return "No clinical context available."
    if isinstance(clinical_context, dict):
        summary = clinical_context.get("overall_clinical_summary")
        if isinstance(summary, str) and summary.strip():
            return summary
    return json.dumps(clinical_context, ensure_ascii=False)


def format_icd10_analysis(
    *,
    icd10_analysis: dict[str, Any] | None,
    original_line: dict[str, Any] | None,
) -> str:
    """Format line-relevant deterministic ICD-10 findings for the prompt."""
    if not icd10_analysis:
        return "No deterministic ICD-10 analysis available."

    line_codes = [
        entry.get("code", "")
        for entry in (original_line or {})
        .get("submission", {})
        .get("diagnosisCodes", [])
        if isinstance(entry, dict)
    ]
    line_normalized = {
        normalize_icd10_code(code) for code in line_codes if normalize_icd10_code(code)
    }
    findings = icd10_analysis.get("findings") or []
    if line_normalized:
        findings = [
            finding
            for finding in findings
            if finding.get("normalized_code") in line_normalized
            or bool(set(finding.get("related_codes") or []) & line_normalized)
        ]
    lines = [
        f"Fiscal year: {icd10_analysis.get('fiscal_year', 'unknown')}",
        f"Summary: {icd10_analysis.get('summary', 'No summary available.')}",
        (
            "Submitted line diagnosis codes: "
            + (", ".join(line_codes) if line_codes else "none")
        ),
    ]
    if not findings:
        lines.append("Relevant deterministic findings: none")
        return "\n".join(lines)
    lines.append("Relevant deterministic findings:")
    for finding in findings:
        note_text = finding.get("note_text")
        note_suffix = f" Note: {note_text}" if note_text else ""
        lines.append(
            f"- [{finding.get('severity', 'info')}] "
            f"{finding.get('issue_type', 'unknown')}: "
            f"{finding.get('message', '')}{note_suffix}"
        )
    return "\n".join(lines)


def format_truepay_enrichment(truepay_enrichment: dict[str, Any] | None) -> str:
    """Format optional TruePay contract charge context for a single line."""
    if not truepay_enrichment:
        return ""

    contract = truepay_enrichment.get("contract") or {}
    charges = truepay_enrichment.get("standard_charges") or []
    provisions = truepay_enrichment.get("contract_provisions") or []
    provisions_analysis = truepay_enrichment.get("general_provisions_analysis") or {}
    modifier_analysis = truepay_enrichment.get("modifier_analysis") or {}
    procedure_code = truepay_enrichment.get("procedure_code") or "unknown"

    if (
        not charges
        and not modifier_analysis
        and not provisions
        and not provisions_analysis
    ):
        return ""

    header = [
        "# OPTIONAL TRUEPAY CONTRACT STANDARD CHARGE CONTEXT",
        f"Contract ID: {contract.get('id', 'unknown')}",
        f"Contract Name: {contract.get('contract_name', 'unknown')}",
        f"Procedure Code: {procedure_code}",
    ]

    charge_rows = []
    for row in charges:
        charge_rows.append(
            "- "
            + ", ".join(
                [
                    f"plan_type={row.get('plan_type', 'n/a')}",
                    f"setting={row.get('setting', 'n/a')}",
                    f"methodology={row.get('methodology', 'n/a')}",
                    "standard_charge_dollar="
                    + str(row.get("standard_charge_dollar", "n/a")),
                    f"modifiers={row.get('modifiers', 'n/a')}",
                ]
            )
        )

    lines = list(header)
    if charge_rows:
        lines.extend(["Standard Charge Rows:", *charge_rows])

    if provisions:
        lines.extend(
            [
                "Contract Provisions:",
                json.dumps(provisions, ensure_ascii=False, indent=2),
            ]
        )

    if provisions_analysis:
        lines.extend(
            [
                "Deterministic General Provisions Analysis:",
                json.dumps(provisions_analysis, ensure_ascii=False, indent=2),
            ]
        )

    if modifier_analysis:
        lines.extend(
            [
                "Modifier Analysis:",
                json.dumps(modifier_analysis, ensure_ascii=False, indent=2),
            ]
        )

    return "\n".join(lines)
