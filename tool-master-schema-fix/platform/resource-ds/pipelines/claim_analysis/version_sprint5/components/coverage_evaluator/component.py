"""CoverageEvaluator: policy catalog fetch → LLM policy selection →
code-list coverage check (Phase 1) → policy text verification (Phase 2).
"""

import logging
import os
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any, Dict, List, Optional, Tuple, cast

from dotenv import load_dotenv
from haystack import component
from pydantic import ValidationError

from utils.agent_runner import AgentRunner
from utils.bm25 import PolicyBM25Retriever
from utils.llm_client import LLMClientQwen3Azure

from .models import (
    CoverageVerificationOutput,
    MedicalPolicyAgentOutput,
    MedicalPolicyLineResult,
    PolicyCatalog,
    PolicyCodeSupport,
    PolicyEntry,
    PolicySelectionOutput,
    PolicyTextVerification,
)
from .prompts import CoverageVerificationPrompts, PolicySelectionPrompts
from .tools import COVERAGE_VERIFIER_TOOLS, build_coverage_verifier_executor
from .utils import (
    extract_denied_lines_from_analysis,
    fetch_policies_from_api,
    fetch_policy_text,
)

load_dotenv(override=True)

logger = logging.getLogger(__name__)


@component
class CoverageEvaluator:
    """Evaluates service lines against payer medical policies.

    Improvements over v1:
    - Fetches ALL matching policies for every denied CPT code into a PolicyCatalog
    - Uses an LLM sub-step (AgentRunner.run_structured_step) to select the most
      relevant policy when multiple candidates exist — no more hard-coded index 0
    - policy_catalog is returned as a new output key so ServiceLineRecommender can
      use the same rich policy data via the select_policy tool

    Outputs:
        policy_evaluation (Dict): MedicalPolicyAgentOutput with per-line results
        policy_catalog    (Dict): PolicyCatalog serialised — all policies fetched
        policy_text       (str | None): Concatenated text for BM25 (unchanged contract)
        error             (str | None): Error message, or None on success
    """

    def __init__(
        self,
        plan_id: Optional[str] = None,
        llm_client: Optional[LLMClientQwen3Azure] = None,
    ):
        """Initialise CoverageEvaluator (plan_id falls back to constants.PLAN_ID)."""
        if plan_id is None:
            from constants import PLAN_ID

            plan_id = PLAN_ID

        self.plan_id = plan_id

        _key = os.getenv("POLICYBOT_API_KEY")
        if not _key:
            raise RuntimeError("POLICYBOT_API_KEY not found in environment")
        self.policybot_api_key: str = _key

        _client = llm_client or LLMClientQwen3Azure()
        self.agent_runner = AgentRunner(llm_client=_client)
        self.prompts = PolicySelectionPrompts()
        self.verification_prompts = CoverageVerificationPrompts()

        logger.info(f"CoverageEvaluator initialised with plan_id={plan_id}")

    # ------------------------------------------------------------------
    # Haystack entry point
    # ------------------------------------------------------------------

    @component.output_types(
        policy_evaluation=Dict[str, Any],
        policy_catalog=Dict[str, Any],
        policy_text=Optional[str],
        error=Optional[str],
    )
    def run(
        self,
        working_memory: Dict[str, Any],
        denial_analysis: Dict[str, Any],
    ) -> Dict[str, Any]:
        """Evaluate coverage for all denied service lines in working_memory."""
        empty_catalog = PolicyCatalog(
            plan_id=self.plan_id,
            date_of_service=working_memory.get("service_date"),
            entries=[],
        )

        try:
            denied_lines = extract_denied_lines_from_analysis(
                working_memory, denial_analysis
            )

            if not denied_lines:
                logger.warning("No denied service lines found in denial analysis")
                return {
                    "policy_evaluation": {"planId": self.plan_id, "lineResults": []},
                    "policy_catalog": empty_catalog.model_dump(),
                    "policy_text": None,
                    "error": "No denied service lines to evaluate",
                }

            claim_id = working_memory.get("claim_id_nbr", "unknown")
            date_of_service = working_memory.get("service_date")

            logger.info(f"Evaluating {len(denied_lines)} denied service lines")

            # ── Step 1: build catalog once for all lines ──────────────────────
            cpt_codes = list(
                {
                    (line.get("procedureCode") or "")[:5]
                    for line in denied_lines
                    if (line.get("procedureCode") or "").strip()
                }
            )
            catalog = self._fetch_all_policies_with_texts(cpt_codes, date_of_service)

            # ── Step 2: evaluate each denied line ─────────────────────────────
            line_results: List[MedicalPolicyLineResult] = []
            for line in denied_lines:
                selected_entry, selection_rationale = self._select_policy_llm(
                    catalog, line, claim_id, denial_analysis
                )
                cpt = (line.get("procedureCode") or "")[:5].upper()
                candidate_count = sum(
                    1
                    for e in catalog.entries
                    if cpt in [c.upper() for c in e.hcpcs_codes]
                )
                result = self._evaluate_line(
                    line,
                    selected_entry,
                    rationale=selection_rationale,
                    candidate_count=candidate_count,
                )

                # ── Step 3: verify against policy text ────────────────────────
                verification = self._verify_coverage_llm(
                    line=line,
                    selected_entry=selected_entry,
                    code_support=result.policyCodeSupport,
                    claim_id=claim_id,
                    denial_analysis=denial_analysis,
                )
                update: Dict[str, Any] = {"policyTextVerification": verification}
                if verification.adjusted_outcome:
                    update["coverageOutcome"] = verification.adjusted_outcome
                    if verification.adjusted_confidence is not None:
                        update["confidence"] = verification.adjusted_confidence
                result = result.model_copy(update=update)

                line_results.append(result)

            output = MedicalPolicyAgentOutput(
                planId=self.plan_id, lineResults=line_results
            )

            # policy_text: join all non-None texts (catalog is already deduped by policy_id)
            texts = [e.policy_text for e in catalog.entries if e.policy_text]
            sep = "\n\n" + "=" * 80 + "\n\n"
            combined_policy_text: Optional[str] = sep.join(texts) if texts else None
            if texts:
                logger.info(f"Combined policy text from {len(texts)} document(s)")

            logger.info(f"Coverage evaluation complete for {len(line_results)} lines")

            return {
                "policy_evaluation": output.model_dump(),
                "policy_catalog": catalog.model_dump(),
                "policy_text": combined_policy_text,
                "error": None,
            }

        except ValidationError as e:
            error_msg = f"CoverageEvaluator validation failed: {e}"
            logger.error(error_msg)
            return {
                "policy_evaluation": {},
                "policy_catalog": empty_catalog.model_dump(),
                "policy_text": None,
                "error": error_msg,
            }
        except Exception as e:
            error_msg = f"CoverageEvaluator failed: {e}"
            logger.exception(error_msg)
            return {
                "policy_evaluation": {},
                "policy_catalog": empty_catalog.model_dump(),
                "policy_text": None,
                "error": error_msg,
            }

    @component.output_types(
        policy_evaluation=Dict[str, Any],
        policy_catalog=Dict[str, Any],
        policy_text=Optional[str],
        error=Optional[str],
    )
    async def run_async(
        self,
        working_memory: Dict[str, Any],
        denial_analysis: Dict[str, Any],
    ) -> Dict[str, Any]:
        """Async entry point — delegates to run() (I/O is blocking via requests)."""
        return self.run(working_memory=working_memory, denial_analysis=denial_analysis)

    # ------------------------------------------------------------------
    # Private helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _denial_context(denial_analysis: Dict[str, Any], ref_id: str) -> str:
        """Return a one-line denial context string for the given referenceId."""
        dl = next(
            (
                d
                for d in denial_analysis.get("denied_service_lines", [])
                if d.get("referenceId") == ref_id
            ),
            {},
        )
        return (
            f"category={dl.get('denial_category', 'unknown')}  "
            f"CARCs={dl.get('carc_codes', [])}  "
            f"analysis={( dl.get('analysis') or '')[:300]}"
        )

    @staticmethod
    def _uncertain_result(
        line: Dict[str, Any],
        rationale: str,
        candidate_count: int,
        reason: str,
        confidence: float,
    ) -> "MedicalPolicyLineResult":
        """Return an uncertain MedicalPolicyLineResult (guard / no-policy path)."""
        return MedicalPolicyLineResult(
            referenceId=line.get("referenceId", ""),
            lineNumber=line.get("lineNumber"),
            procedureCode=(line.get("procedureCode") or "")[:5] or None,
            diagnosisCodes=line.get("diagnosisCodes") or [],
            coverageOutcome="uncertain",
            coverageReason=reason,
            policyPlanId=None,
            selectedPolicyId=None,
            selectedPolicyName=None,
            policySelectionRationale=rationale,
            candidatePoliciesCount=candidate_count,
            policyCodeSupport=None,
            confidence=confidence,
            policyTextVerification=None,
        )

    def _fetch_all_policies_with_texts(
        self,
        procedure_codes: List[str],
        date_of_service: Optional[str],
    ) -> PolicyCatalog:
        """Fetch every policy matching any of the given CPT codes and their full texts.

        Deduplicates by policy UUID across all CPT codes. Text fetches are parallelised.
        Partial failures are logged and never raise; affected entries get policy_text=None.
        """
        seen_ids: Dict[str, Dict[str, Any]] = {}  # policy_id → raw API dict

        for cpt in procedure_codes:
            if not cpt:
                continue
            try:
                policies = fetch_policies_from_api(
                    plan_id=self.plan_id,
                    hcpcs_codes=[cpt],
                    api_key=self.policybot_api_key,
                )
                for p in policies:
                    pid = p.get("id")
                    if pid and pid not in seen_ids:
                        seen_ids[pid] = p
                logger.info(f"CPT {cpt}: {len(policies)} policies returned from API")
            except Exception as e:
                logger.warning(f"Policy API call failed for CPT {cpt}: {e}")

        # Fetch all policy texts in parallel — independent HTTP GETs
        texts: Dict[str, Optional[str]] = {}
        with ThreadPoolExecutor(max_workers=min(8, len(seen_ids) or 1)) as pool:
            future_to_pid = {
                pool.submit(fetch_policy_text, pid, self.policybot_api_key): pid
                for pid in seen_ids
            }
            for fut in as_completed(future_to_pid):
                pid = future_to_pid[fut]
                try:
                    texts[pid] = fut.result()
                except Exception as e:
                    logger.warning(f"Policy text fetch failed for {pid}: {e}")
                    texts[pid] = None

        entries: List[PolicyEntry] = []
        for pid, raw in seen_ids.items():
            try:
                entry = PolicyEntry(
                    policy_id=pid,
                    plan_policy_id=raw.get("plan_policy_id", ""),
                    name=raw.get("name"),
                    date_effective=raw.get("date_effective"),
                    date_expiration=raw.get("date_expiration"),
                    hcpcs_codes=raw.get("hcpcs_codes") or [],
                    icd10_cm_codes=raw.get("icd10_cm_codes") or [],
                    policy_text=texts.get(pid),
                )
                entries.append(entry)
            except Exception as e:
                logger.warning(f"Could not build PolicyEntry for {pid}: {e}")

        logger.info(
            f"PolicyCatalog built: {len(entries)} unique polic{'y' if len(entries)==1 else 'ies'} "
            f"for {len(procedure_codes)} CPT code(s)"
        )
        return PolicyCatalog(
            plan_id=self.plan_id,
            date_of_service=date_of_service,
            entries=entries,
        )

    def _select_policy_llm(
        self,
        catalog: PolicyCatalog,
        denied_line: Dict[str, Any],
        claim_id: str,
        denial_analysis: Dict[str, Any],
    ) -> Tuple[Optional[PolicyEntry], str]:
        """Select the best-matching PolicyEntry for a denied line.

        Fast-paths (no LLM): 0 catalog entries, 0 CPT matches, or exactly 1 match.
        LLM path: calls run_structured_step; falls back to first candidate on error.
        """
        if not catalog.entries:
            return None, "catalog is empty — no policies were fetched for this claim"

        cpt_code = (denied_line.get("procedureCode") or "")[:5].upper()
        dx_codes: List[str] = denied_line.get("diagnosisCodes") or []
        ref_id = denied_line.get("referenceId", "unknown")

        # Pre-filter: only policies that list this CPT in their HCPCS codes
        candidates = [
            e for e in catalog.entries if cpt_code in [c.upper() for c in e.hcpcs_codes]
        ]
        logger.info(
            f"[{ref_id}] CPT {cpt_code}: {len(catalog.entries)} catalog entries, "
            f"{len(candidates)} list this CPT in their HCPCS codes"
        )

        # Fast-path: 0 or 1 candidate
        if not candidates:
            reason = (
                f"none of the {len(catalog.entries)} fetched polic"
                f"{'y' if len(catalog.entries)==1 else 'ies'} lists CPT {cpt_code} "
                "in their HCPCS code list"
            )
            logger.info(f"[{ref_id}] fast-path: {reason}")
            return None, reason

        if len(candidates) == 1:
            reason = (
                f"single candidate — '{candidates[0].name or candidates[0].plan_policy_id}' "
                f"(plan_policy_id={candidates[0].plan_policy_id}, "
                f"policy_id={candidates[0].policy_id}) — no LLM call needed"
            )
            logger.info(f"[{ref_id}] fast-path: {reason}")
            return candidates[0], reason

        # LLM path: build a concise summary of the candidates for the prompt
        policy_lines = []
        for i, ent in enumerate(candidates, 1):
            dx_match_count = sum(
                1
                for dx in dx_codes
                if dx.upper() in [c.upper() for c in ent.icd10_cm_codes]
            )
            policy_lines.append(
                f"{i}. policy_id={ent.policy_id!r}  name={ent.name or 'N/A'!r}  "
                f"plan_policy_id={ent.plan_policy_id!r}  "
                f"effective={ent.date_effective or 'N/A'}  "
                f"expiration={ent.date_expiration or 'open'}  "
                f"hcpcs_count={len(ent.hcpcs_codes)}  "
                f"icd10_count={len(ent.icd10_cm_codes)}  "
                f"dx_matches={dx_match_count}"
            )

        user_msg = self.prompts.user_template.format(
            procedure_code=cpt_code,
            diagnosis_codes=", ".join(dx_codes) if dx_codes else "none",
            date_of_service=catalog.date_of_service or "unknown",
            denial_context=self._denial_context(denial_analysis, ref_id),
            policies_summary="\n".join(policy_lines),
        )

        logger.info(
            f"[{ref_id}] {len(candidates)} candidates for CPT {cpt_code} — calling LLM for selection"
        )

        try:
            step_result = self.agent_runner.run_structured_step(
                claim_id=claim_id,
                step_name=f"policy_select_{ref_id}",
                system_prompt=self.prompts.system,
                user_payload=user_msg,
                model_cls=PolicySelectionOutput,
                temperature=0.0,
                max_tokens=3200,
            )
            selection = cast(PolicySelectionOutput, step_result.model)
            selected_id = selection.selected_policy_id
            logger.info(
                f"[{ref_id}] LLM selected policy_id={selected_id!r} "
                f"(rationale: {selection.rationale[:160]})"
            )
            # Match the LLM selection back to a candidate
            for ent in candidates:
                if ent.policy_id == selected_id:
                    return ent, selection.rationale
            # LLM returned an ID not in our candidate list — fall back to first
            fallback_reason = (
                f"LLM returned unknown policy_id={selected_id!r}; "
                f"fell back to first candidate '{candidates[0].name or candidates[0].plan_policy_id}'"
            )
            logger.warning(f"[{ref_id}] {fallback_reason}")
            return candidates[0], fallback_reason

        except Exception as e:
            fallback_reason = (
                f"LLM call failed ({type(e).__name__}: {str(e)[:120]}); "
                f"fell back to first candidate '{candidates[0].name or candidates[0].plan_policy_id}'"
            )
            logger.warning(f"[{ref_id}] {fallback_reason}")
            return candidates[0], fallback_reason

    def _evaluate_line(
        self,
        line: Dict[str, Any],
        selected_policy: Optional[PolicyEntry],
        *,
        rationale: str = "",
        candidate_count: int = 0,
    ) -> MedicalPolicyLineResult:
        """Deterministic code-list coverage check for one denied line."""
        reference_id = line.get("referenceId", "")
        line_number = line.get("lineNumber")
        cpt_code = (line.get("procedureCode") or "")[:5]
        dx_codes: List[str] = line.get("diagnosisCodes", []) or []

        # Guard: no CPT code on the line
        if not cpt_code:
            logger.warning(
                f"[{reference_id}] No procedure code on line — outcome: uncertain"
            )
            return self._uncertain_result(
                line,
                rationale or "no procedure code",
                candidate_count,
                "No procedure code found on service line",
                0.0,
            )

        # Guard: no matching policy found
        if selected_policy is None:
            logger.info(
                f"[{reference_id}] No matching policy for CPT {cpt_code} — outcome: uncertain"
            )
            return self._uncertain_result(
                line,
                rationale,
                candidate_count,
                f"No applicable policy found for CPT {cpt_code}",
                0.3,
            )

        hcpcs_codes = selected_policy.hcpcs_codes
        icd10_codes = selected_policy.icd10_cm_codes

        cpt_upper = cpt_code.upper()
        cpt_supported = cpt_upper in [c.upper() for c in hcpcs_codes]
        matched_dx = [
            dx for dx in dx_codes if dx.upper() in [c.upper() for c in icd10_codes]
        ]
        dx_supported = len(matched_dx) > 0

        policy_support = PolicyCodeSupport(
            cpt_supported=cpt_supported,
            dx_supported_any=dx_supported,
            matched_dx_codes=matched_dx,
        )

        policy_label = selected_policy.name or selected_policy.plan_policy_id

        if not cpt_supported:
            coverage_outcome = "not_covered_by_medical_policy"
            coverage_reason = (
                f"CPT {cpt_code} not found in policy '{policy_label}' "
                f"HCPCS code list ({len(hcpcs_codes)} codes checked)"
            )
            confidence = 0.9
        elif dx_supported:
            coverage_outcome = "meets_medical_policy"
            coverage_reason = (
                f"CPT {cpt_code} found in policy '{policy_label}'; "
                f"{len(matched_dx)} of {len(dx_codes)} diagnosis code(s) match policy ICD-10 list"
            )
            confidence = 0.9
        else:
            coverage_outcome = "dx_not_supported_by_policy"
            coverage_reason = (
                f"CPT {cpt_code} found in policy '{policy_label}' "
                f"but none of the {len(dx_codes)} submitted DX codes match "
                f"the {len(icd10_codes)} ICD-10 codes in that policy"
            )
            confidence = 0.8

        logger.info(
            f"[{reference_id}] outcome={coverage_outcome}  policy='{policy_label}'  "
            f"cpt_ok={cpt_supported}  dx_ok={dx_supported}  "
            f"matched_dx={matched_dx}  candidates={candidate_count}"
        )

        return MedicalPolicyLineResult(
            referenceId=reference_id,
            lineNumber=line_number,
            procedureCode=cpt_code,
            diagnosisCodes=dx_codes,
            coverageOutcome=coverage_outcome,
            coverageReason=coverage_reason,
            policyPlanId=selected_policy.plan_policy_id,
            selectedPolicyId=selected_policy.policy_id,
            selectedPolicyName=selected_policy.name,
            policySelectionRationale=rationale,
            candidatePoliciesCount=candidate_count,
            policyCodeSupport=policy_support,
            confidence=confidence,
            policyTextVerification=None,
        )

    def _verify_coverage_llm(
        self,
        line: Dict[str, Any],
        selected_entry: Optional[PolicyEntry],
        code_support: Optional[PolicyCodeSupport],
        claim_id: str,
        denial_analysis: Dict[str, Any],
    ) -> PolicyTextVerification:
        """Tool-enabled LLM step that reads policy text to verify coverage (Phase 2).

        Fast-paths (no LLM): selected_entry is None or has no policy_text.
        May override Phase 1 outcome via PolicyTextVerification.adjusted_outcome.
        """
        ref_id = line.get("referenceId", "unknown")

        if selected_entry is None or not selected_entry.policy_text:
            logger.info(f"[{ref_id}] No policy text — skipping text verification")
            return PolicyTextVerification(
                policy_text_available=False,
                adjusted_outcome=None,
                adjusted_confidence=None,
            )

        cpt_code = (line.get("procedureCode") or "")[:5]
        dx_codes: List[str] = line.get("diagnosisCodes", []) or []

        # Build BM25 index from selected policy text only
        try:
            policy_bm25 = PolicyBM25Retriever(selected_entry.policy_text)
            logger.info(
                f"[{ref_id}] BM25 index built: {len(policy_bm25.chunks)} chunks"
            )
        except Exception as e:
            logger.warning(
                f"[{ref_id}] BM25 build failed: {e} — skipping text verification"
            )
            return PolicyTextVerification(
                policy_text_available=False,
                adjusted_outcome=None,
                adjusted_confidence=None,
            )

        selected_entry_dict = selected_entry.model_dump(
            include={
                "policy_id",
                "name",
                "plan_policy_id",
                "hcpcs_codes",
                "icd10_cm_codes",
            }
        )
        tool_executor = build_coverage_verifier_executor(
            policy_bm25, selected_entry_dict
        )

        denial_context = self._denial_context(denial_analysis, ref_id)

        # Code-list pre-screen summary for the prompt
        if code_support:
            prescreen = (
                f"CPT {cpt_code}: {'found' if code_support.cpt_supported else 'NOT found'} "
                f"in HCPCS list.  "
                f"DX matched: {code_support.matched_dx_codes or 'none'}"
            )
        else:
            prescreen = "Code-list pre-screen: skipped (no policy selected)"

        user_message = self.verification_prompts.user_template.format(
            procedure_code=cpt_code,
            diagnosis_codes=", ".join(dx_codes),
            policy_name=selected_entry.name or selected_entry.plan_policy_id,
            policy_plan_id=selected_entry.plan_policy_id,
            date_effective=selected_entry.date_effective or "N/A",
            date_expiration=selected_entry.date_expiration or "open",
            denial_context=denial_context,
            prescreen_result=prescreen,
        )

        logger.info(
            f"[{ref_id}] Running policy text verification "
            f"(CPT={cpt_code}, DX={dx_codes}, policy={selected_entry.plan_policy_id})"
        )

        try:
            step_result = self.agent_runner.run_tool_enabled_step(
                claim_id=claim_id,
                step_name=f"coverage_verify_{ref_id}",
                system_prompt=self.verification_prompts.system,
                user_payload=user_message,
                tools=COVERAGE_VERIFIER_TOOLS,
                tool_executor=tool_executor,
                model_cls=CoverageVerificationOutput,
                max_tool_iterations=5,
                temperature=0.0,
                max_tokens=3200,
            )

            m = cast(CoverageVerificationOutput, step_result.model)

            logger.info(
                f"[{ref_id}] text verification: "
                f"supported={m.supported_by_policy_text}  "
                f"adjusted_outcome={m.adjusted_outcome}  "
                f"evidence_count={len(m.policy_evidence)}  "
                f"tools_called={len(step_result.tool_calls_made)}"
            )

            return PolicyTextVerification(
                policy_text_available=True,
                reasoning=m.reasoning,
                policy_evidence=m.policy_evidence,
                adjusted_outcome=m.adjusted_outcome,
                adjusted_confidence=m.adjusted_confidence,
            )

        except Exception as e:
            logger.error(f"[{ref_id}] Policy text verification failed: {e}")
            return PolicyTextVerification(
                policy_text_available=True,
                reasoning=f"Verification failed: {e}",
                adjusted_outcome=None,
                adjusted_confidence=None,
            )
