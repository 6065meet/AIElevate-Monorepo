"""Deterministic ICD-10 analyzer for the enhanced single-claim flow."""

from __future__ import annotations

from datetime import UTC, date, datetime
from typing import Any

from app.pipelines.process_single_claim_enhanced.icd10.gateway import ICD10CorpusGateway
from app.pipelines.process_single_claim_enhanced.icd10.models import (
    ICD10AnalysisResult,
    ICD10Finding,
)


def normalize_icd10_code(code: str | None) -> str:
    """Normalize an ICD-10 code to uppercase without periods."""
    return (code or "").strip().upper().replace(".", "")


class ClaimServiceDateOutOfRangeError(ValueError):
    """Raised when a claim service date is outside the supported year window."""


def validate_service_date_year_window(
    service_date: str | None,
    *,
    today: date | None = None,
) -> None:
    """Reject parseable service dates older than the previous calendar year."""
    if not service_date:
        return
    try:
        parsed = date.fromisoformat(service_date)
    except ValueError:
        return

    current_year = (today or datetime.now(UTC).date()).year
    if parsed.year < current_year - 1:
        allowed_range = f"{current_year - 1}-{current_year}"
        raise ClaimServiceDateOutOfRangeError(
            "Claim service date "
            f"{service_date} is outside the supported year window "
            f"({allowed_range})."
        )


def fiscal_year_for_service_date(service_date: str | None) -> str:
    """Resolve the ICD-10 fiscal year from a YYYY-MM-DD service date."""
    if not service_date:
        raise ValueError("service_date is required for ICD-10 analysis")
    parsed = date.fromisoformat(service_date)
    return str(parsed.year + 1 if parsed.month >= 10 else parsed.year)


class ICD10Analyzer:
    """Run deterministic ICD-10 validation against the collected corpus."""

    def __init__(self, gateway: ICD10CorpusGateway | None = None) -> None:
        """Initialize the service-owned ICD-10 corpus gateway."""
        self.gateway = gateway or ICD10CorpusGateway()

    async def analyze_claim(
        self,
        *,
        service_date: str,
        service_lines: list[dict[str, Any]],
    ) -> ICD10AnalysisResult:
        """Analyze diagnosis codes found on the claim service lines."""
        submitted_codes = _collect_submitted_codes(service_lines)
        normalized_codes = [normalize_icd10_code(code) for code in submitted_codes]
        normalized_codes = [code for code in normalized_codes if code]
        validate_service_date_year_window(service_date)
        fiscal_year = fiscal_year_for_service_date(service_date)
        if not normalized_codes:
            return ICD10AnalysisResult(
                fiscal_year=fiscal_year,
                submitted_codes=[],
                normalized_codes=[],
                findings=[],
                has_blocking_issue=False,
                has_correctable_issue=False,
                summary="No submitted diagnosis codes were present on the claim.",
            )
        if not await self.gateway.has_active_corpus(fiscal_year=fiscal_year):
            raise RuntimeError(
                f"Active ICD-10 corpus for fiscal year {fiscal_year} is not ready. "
                "Run the icd10_collection pipeline first."
            )

        codes_by_normalized = await self.gateway.fetch_codes(
            fiscal_year=fiscal_year,
            normalized_codes=normalized_codes,
        )
        category3_values = sorted(
            {code[:3] for code in normalized_codes if len(code) >= 3}
        )
        rules = await self.gateway.fetch_rules(
            fiscal_year=fiscal_year,
            category3_values=category3_values,
            rule_types=[
                "requires_7th_character",
                "exclusion",
                "sequencing",
            ],
        )
        notes = await self.gateway.fetch_notes(
            fiscal_year=fiscal_year,
            note_ids=sorted(
                {rule.get("note_id") for rule in rules if rule.get("note_id")}
            ),
        )

        findings: list[ICD10Finding] = []
        for submitted_code, normalized_code in zip(
            submitted_codes, normalized_codes, strict=False
        ):
            code_doc = codes_by_normalized.get(normalized_code)
            findings.extend(
                self._analyze_one_code(
                    submitted_code=submitted_code,
                    normalized_code=normalized_code,
                    code_doc=code_doc,
                    all_normalized_codes=normalized_codes,
                    rules=rules,
                    notes=notes,
                )
            )

        return ICD10AnalysisResult(
            fiscal_year=fiscal_year,
            submitted_codes=submitted_codes,
            normalized_codes=normalized_codes,
            findings=findings,
            has_blocking_issue=any(f.severity == "error" for f in findings),
            has_correctable_issue=any(
                f.issue_type
                in {
                    "unknown_code",
                    "non_billable_code",
                    "missing_7th_character",
                    "missing_placeholder_x",
                    "invalid_7th_character",
                }
                for f in findings
            ),
            summary=_build_summary(findings),
        )

    def _analyze_one_code(
        self,
        *,
        submitted_code: str,
        normalized_code: str,
        code_doc: dict[str, Any] | None,
        all_normalized_codes: list[str],
        rules: list[dict[str, Any]],
        notes: dict[str, dict[str, Any]],
    ) -> list[ICD10Finding]:
        findings: list[ICD10Finding] = []
        if not code_doc:
            findings.append(
                ICD10Finding(
                    normalized_code=normalized_code,
                    code=submitted_code,
                    severity="error",
                    issue_type="unknown_code",
                    message=(
                        f"Submitted diagnosis code {submitted_code} does not exist "
                        "in the active ICD-10 corpus."
                    ),
                )
            )
        elif code_doc.get("is_header") or not code_doc.get("is_billable", False):
            findings.append(
                ICD10Finding(
                    normalized_code=normalized_code,
                    code=submitted_code,
                    severity="error",
                    issue_type="non_billable_code",
                    message=(
                        f"Submitted diagnosis code {submitted_code} resolves to a "
                        "non-billable/header ICD-10 entry."
                    ),
                )
            )

        matching_7th_rule = _select_most_specific_anchor_rule(
            normalized_code=normalized_code,
            rules=[
                rule
                for rule in rules
                if rule.get("rule_type") == "requires_7th_character"
                and _rule_applies_to_code(rule, normalized_code)
            ],
        )
        if matching_7th_rule:
            findings.extend(
                _evaluate_7th_character_rule(
                    submitted_code=submitted_code,
                    normalized_code=normalized_code,
                    rule=matching_7th_rule,
                    note=notes.get(matching_7th_rule.get("note_id") or ""),
                )
            )

        applicable_pair_rules = [
            rule
            for rule in rules
            if rule.get("rule_type") in {"exclusion", "sequencing"}
            and _rule_applies_to_code(rule, normalized_code)
        ]
        for rule in applicable_pair_rules:
            note = notes.get(rule.get("note_id") or "")
            findings.extend(
                _evaluate_pair_rule(
                    submitted_code=submitted_code,
                    normalized_code=normalized_code,
                    all_normalized_codes=all_normalized_codes,
                    rule=rule,
                    note=note,
                )
            )

        return findings


def _collect_submitted_codes(service_lines: list[dict[str, Any]]) -> list[str]:
    """Collect distinct diagnosis codes in first-seen order from service lines."""
    seen: set[str] = set()
    collected: list[str] = []
    for line in service_lines:
        diagnosis_codes = line.get("submission", {}).get("diagnosisCodes") or []
        for entry in diagnosis_codes:
            code = entry.get("code") if isinstance(entry, dict) else None
            normalized = normalize_icd10_code(code)
            if not normalized or normalized in seen:
                continue
            seen.add(normalized)
            collected.append(str(code))
    return collected


def _rule_applies_to_code(rule: dict[str, Any], normalized_code: str) -> bool:
    anchor = normalize_icd10_code(rule.get("anchor_code_normalized"))
    return bool(anchor) and normalized_code.startswith(anchor)


def _select_most_specific_anchor_rule(
    *,
    normalized_code: str,
    rules: list[dict[str, Any]],
) -> dict[str, Any] | None:
    matches = [rule for rule in rules if _rule_applies_to_code(rule, normalized_code)]
    if not matches:
        return None
    return max(matches, key=lambda rule: len(rule.get("anchor_code_normalized") or ""))


def _evaluate_7th_character_rule(
    *,
    submitted_code: str,
    normalized_code: str,
    rule: dict[str, Any],
    note: dict[str, Any] | None,
) -> list[ICD10Finding]:
    findings: list[ICD10Finding] = []
    note_text = (note or {}).get("note_text")
    note_id = (note or {}).get("note_id") or rule.get("note_id")
    allowed = rule.get("allowed_7th_characters") or []
    placeholder_strategy = rule.get("placeholder_strategy") or "none"
    base_length_before_7th = int(
        rule.get("base_length_before_7th")
        or rule.get("min_base_characters_before_7th")
        or 6
    )
    requires_placeholder_x = bool(rule.get("requires_placeholder_x"))
    if _has_shifted_7th_character_without_placeholder(
        normalized_code=normalized_code,
        allowed_7th_characters=allowed,
        requires_placeholder_x=requires_placeholder_x,
        placeholder_strategy=placeholder_strategy,
        base_length_before_7th=base_length_before_7th,
    ):
        findings.append(
            ICD10Finding(
                normalized_code=normalized_code,
                code=submitted_code,
                severity="error",
                issue_type="missing_placeholder_x",
                message=(
                    f"Submitted diagnosis code {submitted_code} is missing a "
                    "required placeholder X before the 7th character."
                ),
                note_text=note_text,
                note_id=note_id,
            )
        )
        return findings
    if len(normalized_code) < 7:
        findings.append(
            ICD10Finding(
                normalized_code=normalized_code,
                code=submitted_code,
                severity="error",
                issue_type="missing_7th_character",
                message=(
                    f"Submitted diagnosis code {submitted_code} is missing a required "
                    "7th character."
                ),
                note_text=note_text,
                note_id=note_id,
            )
        )
        return findings

    submitted_7th = normalized_code[6]
    if allowed and submitted_7th not in allowed:
        findings.append(
            ICD10Finding(
                normalized_code=normalized_code,
                code=submitted_code,
                severity="error",
                issue_type="invalid_7th_character",
                message=(
                    f"Submitted diagnosis code {submitted_code} uses invalid 7th "
                    f"character {submitted_7th!r}; allowed values are {allowed}."
                ),
                note_text=note_text,
                note_id=note_id,
            )
        )
    return findings


def _has_shifted_7th_character_without_placeholder(
    *,
    normalized_code: str,
    allowed_7th_characters: list[str],
    requires_placeholder_x: bool,
    placeholder_strategy: str,
    base_length_before_7th: int,
) -> bool:
    """Return True when a required 7th-character extension appears shifted left.

    This is intentionally conservative. We only emit a placeholder-X finding when
    the rule contract explicitly requires padding to the 7th position and the
    submitted code length indicates that an allowed 7th-character extension has
    likely been supplied in the 6th slot instead.
    """
    if not requires_placeholder_x:
        return False
    if placeholder_strategy != "pad_to_six_before_seventh":
        return False
    if len(normalized_code) != base_length_before_7th:
        return False
    if not allowed_7th_characters:
        return False
    return normalized_code[-1] in set(allowed_7th_characters)


def _evaluate_pair_rule(
    *,
    submitted_code: str,
    normalized_code: str,
    all_normalized_codes: list[str],
    rule: dict[str, Any],
    note: dict[str, Any] | None,
) -> list[ICD10Finding]:
    matched_related = [
        candidate
        for candidate in all_normalized_codes
        if candidate != normalized_code
        and _candidate_matches_rule_target(candidate, rule)
    ]
    note_text = (note or {}).get("note_text")
    note_id = (note or {}).get("note_id") or rule.get("note_id")
    rule_type = rule.get("rule_type")
    severity = rule.get("severity")
    if rule_type == "exclusion" and matched_related:
        return [
            ICD10Finding(
                normalized_code=normalized_code,
                code=submitted_code,
                severity="error" if severity == "hard" else "warning",
                issue_type="exclusion_conflict",
                message=(
                    f"Submitted diagnosis code {submitted_code} conflicts with "
                    f"{matched_related} under an ICD-10 exclusion rule."
                ),
                related_codes=matched_related,
                note_text=note_text,
                note_id=note_id,
            )
        ]
    if rule_type != "sequencing":
        return []
    if severity == "co_report" or matched_related:
        return []
    if severity == "primary_first":
        issue_type = "sequencing_primary_first_missing"
        message = (
            f"Submitted diagnosis code {submitted_code} has a code-first "
            "instruction and may be missing its required underlying condition code."
        )
        finding_severity = "warning"
    elif severity == "requires_additional_code":
        issue_type = "sequencing_additional_code_missing"
        message = (
            f"Submitted diagnosis code {submitted_code} has a use-additional-code "
            "instruction and may be missing a required companion code."
        )
        finding_severity = "warning"
    else:
        return []
    return [
        ICD10Finding(
            normalized_code=normalized_code,
            code=submitted_code,
            severity=finding_severity,
            issue_type=issue_type,
            message=message,
            note_text=note_text,
            note_id=note_id,
        )
    ]


def _candidate_matches_rule_target(candidate: str, rule: dict[str, Any]) -> bool:
    target_code = normalize_icd10_code(rule.get("target_code_normalized"))
    if target_code and candidate.startswith(target_code):
        return True
    range_start = normalize_icd10_code(rule.get("target_range_start_normalized"))
    range_end = normalize_icd10_code(rule.get("target_range_end_normalized"))
    if range_start and range_end:
        compare_length = max(len(range_start), len(range_end))
        comparable = candidate[:compare_length]
        return range_start <= comparable <= range_end
    return False


def _build_summary(findings: list[ICD10Finding]) -> str:
    if not findings:
        return (
            "No deterministic ICD-10 corpus issues detected for submitted "
            "diagnosis codes."
        )
    error_count = sum(1 for finding in findings if finding.severity == "error")
    warning_count = sum(1 for finding in findings if finding.severity == "warning")
    return (
        "Deterministic ICD-10 analysis found "
        f"{error_count} error(s) and {warning_count} warning(s) across the "
        "submitted diagnosis codes."
    )
