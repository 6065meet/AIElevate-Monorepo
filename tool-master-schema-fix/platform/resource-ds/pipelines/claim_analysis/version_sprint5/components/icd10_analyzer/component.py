"""ICD-10 Analysis Agent Component."""

import json
import logging
from typing import List, Dict, Any, Optional

from haystack import component
from utils.llm_client import LLMClientServiceAI
from utils.icd10_utils import ICD10ESClient, resolve_fiscal_year

from .models import (
    ICD10AnalysisResult,
    ICD10Finding,
    ICD10Explanation,
    FindingSeverity,
    FindingType,
)
from .prompts import ICD10AnalyzerPrompts

logger = logging.getLogger(__name__)


@component
class ICD10Analyzer:
    """
    Evaluates ICD-10 codes on a claim for validity, sequencing, exclusions, and specificity.
    Follows a deterministic logic-first approach, using an LLM only for summary generation.
    """

    def __init__(self):
        """Initialize the ICD-10 Analysis Agent."""
        self.llm_client = LLMClientServiceAI()
        self.es_client = ICD10ESClient()
        self.prompts = ICD10AnalyzerPrompts()

    @component.output_types(analysis_result=ICD10AnalysisResult)
    def run(
        self,
        date_of_service: str,
        submitted_icd10_codes: List[str],
        claim_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Run the ICD-10 analysis pipeline."""
        try:
            # 1. Resolve Fiscal Year
            fy = resolve_fiscal_year(date_of_service)
            logger.info(f"Analyzing ICD-10 codes for claim_id={claim_id} for FY{fy}")

            # 2. Fetch Data from ES
            # Categories are the first 3 chars of each code (e.g. S43)
            categories = list(
                set([c[:3].upper() for c in submitted_icd10_codes if len(c) >= 3])
            )

            # Fetch codes and rules in parallel (conceptually, though sequential here for brevity)
            code_records = self.es_client.fetch_codes(submitted_icd10_codes, fy)
            rule_records = self.es_client.fetch_rules(categories, fy)

            # Map records for easier lookup
            code_map = {r["code"].upper(): r for r in code_records}
            # Group rules by 3-char category prefix.
            # requires_7th_char rules use category3; exclusion/sequencing rules use from_scope
            # (the anchor_code where the note is attached). Both are keyed to 3-char prefixes.
            rule_map: Dict[str, List[Dict[str, Any]]] = {}
            for r in rule_records:
                raw_key = r.get("category3") or r.get("from_scope") or ""
                cat = raw_key.replace(".", "").upper()[:3]
                if cat:
                    rule_map.setdefault(cat, []).append(r)

            # 3. Evaluate Rules Deterministically
            findings: List[ICD10Finding] = []
            triggered_note_ids = set()

            for code in submitted_icd10_codes:
                clean_code = code.replace(".", "").upper()
                code_rec = code_map.get(clean_code)

                # A. Existence / Validity Check
                if not code_rec:
                    findings.append(
                        ICD10Finding(
                            finding_type=FindingType.INVALID_CODE,
                            severity=FindingSeverity.DENY,
                            code=code,
                            message=f"Code {code} is not a valid ICD-10-CM code for FY{fy}.",
                        )
                    )
                    continue

                # B. Specificity Check
                if not code_rec.get("is_billable", True):
                    findings.append(
                        ICD10Finding(
                            finding_type=FindingType.SPECIFICITY_WARNING,
                            severity=FindingSeverity.WARN,
                            code=code,
                            message=f"Code {code} is a non-billable header. Please provide a more specific code.",
                        )
                    )

                # C. Rule-based Checks (7th char, Excludes1, etc.)
                cat_rules = rule_map.get(clean_code[:3], [])
                if cat_rules:
                    # 7th Character / Placeholder X
                    # Rule type "requires_7th_char" has requires_7th == True
                    seventh_char_rule = next(
                        (r for r in cat_rules if r.get("requires_7th")), None
                    )
                    if seventh_char_rule and len(clean_code) < 7:
                        findings.append(
                            ICD10Finding(
                                finding_type=FindingType.FORMAT_ERROR,
                                severity=FindingSeverity.DENY,
                                code=code,
                                rule_id=seventh_char_rule.get("rule_id"),
                                note_id=seventh_char_rule.get("note_id"),
                                message=f"Code {code} requires a 7th character. It may also need an 'X' placeholder.",
                                recommended_fix="Check documentation for initial/subsequent/sequela status and use appropriate 7th character.",
                            )
                        )
                        if seventh_char_rule.get("note_id"):
                            triggered_note_ids.add(seventh_char_rule.get("note_id"))

                    # Excludes1: each exclusion is a separate rule with rule_type="exclusion",
                    # exclusion_kind="excludes1", and to_code pointing to the excluded code
                    excludes1_rules = [
                        r for r in cat_rules
                        if r.get("rule_type") == "exclusion"
                        and r.get("exclusion_kind") == "excludes1"
                    ]
                    for excl_rule in excludes1_rules:
                        excl_to_code = excl_rule.get("to_code", "").replace(".", "").upper()
                        for other_code in submitted_icd10_codes:
                            other_clean = other_code.replace(".", "").upper()
                            if other_clean != clean_code and other_clean == excl_to_code:
                                findings.append(
                                    ICD10Finding(
                                        finding_type=FindingType.EXCLUDES1,
                                        severity=FindingSeverity.DENY,
                                        code=code,
                                        rule_id=excl_rule.get("rule_id"),
                                        note_id=excl_rule.get("note_id"),
                                        message=f"Code {code} has an Excludes1 relationship with {other_code}.",
                                        recommended_fix="Only one of these codes should be reported unless specific exceptions apply.",
                                    )
                                )
                                if excl_rule.get("note_id"):
                                    triggered_note_ids.add(excl_rule.get("note_id"))

            # 4. Fetch Note Evidence
            note_records = self.es_client.fetch_notes(list(triggered_note_ids), fy)
            explanations = [
                ICD10Explanation(note_id=n["note_id"], note_text=n["note_text"])
                for n in note_records
            ]

            # 5. Determine Overall Risk
            overall_risk = FindingSeverity.INFO
            if any(f.severity == FindingSeverity.DENY for f in findings):
                overall_risk = FindingSeverity.DENY
            elif any(f.severity == FindingSeverity.FLAG for f in findings):
                overall_risk = FindingSeverity.FLAG
            elif any(f.severity == FindingSeverity.WARN for f in findings):
                overall_risk = FindingSeverity.WARN

            # 6. Generate Summary via LLM
            findings_json = json.dumps([f.model_dump() for f in findings], indent=2)
            notes_json = json.dumps([e.model_dump() for e in explanations], indent=2)

            user_msg = self.prompts.user_template.format(
                fy=fy, findings_json=findings_json, notes_json=notes_json
            )

            # Structured summary generation
            # We use the analysis model directly to enforce the overall schema
            summary_result = self.llm_client.generate_structured_output(
                system_message=self.prompts.system,
                user_message=user_msg,
                response_model=ICD10AnalysisResult,
                temperature=0.0,
            )

            # Ensure we preserve the deterministic findings and metadata
            summary_result.claim_id = claim_id
            summary_result.fiscal_year = fy
            summary_result.overall_risk = overall_risk
            summary_result.findings = findings
            summary_result.explanations = explanations

            return {"analysis_result": summary_result}

        except Exception as e:
            logger.error(f"ICD-10 analysis failed: {str(e)}", exc_info=True)
            # Fallback for hard failures
            return {
                "analysis_result": ICD10AnalysisResult(
                    claim_id=claim_id,
                    fiscal_year="unknown",
                    overall_risk=FindingSeverity.DENY,
                    agent_summary=f"Analysis failed: {str(e)}",
                )
            }
