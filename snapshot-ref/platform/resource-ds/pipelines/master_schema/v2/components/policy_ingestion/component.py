"""Haystack component for Policy Ingestion.

This component enriches claim documents with relevant policy information from PolicyBot.
"""

import logging
from typing import Any, Dict, List, Set

from haystack import component

from .models import (
    PayerInfo,
    PlanInfo,
    PolicyEnrichmentResult,
    PolicyInfo,
    PolicyUpdate,
)
from .utils import (
    PolicyBotInput,
    PolicyPickerService,
    classify_plan,
)


@component
class PolicyIngestionComponent:
    """Enriches claim documents with relevant medical policies.

    This component identifies the plan associated with a claim, extracts service lines,
    fetches candidate policies from PolicyBot, scores them, and selects the most relevant ones.
    """

    def __init__(self) -> None:
        """Initialize the component."""
        self.pb_input = PolicyBotInput()
        self.picker = PolicyPickerService()
        
        # State for preloaded data
        self.plan_name_to_id_map: Dict[str, str] = {}
        self.plans_map: Dict[str, Dict[str, Any]] = {}
        self.payers_map: Dict[str, Dict[str, Any]] = {}
        self._is_warmed_up = False

    def warm_up(self):
        """Preloads plans and payers from PolicyBot."""
        if self._is_warmed_up:
            return

        logging.info("Preloading plans and payers from PolicyBot...")
        
        # Payers
        payers = self.pb_input.fetch_payers(limit=100)
        for p in payers:
            pid = p.get("id")
            if pid:
                self.payers_map[pid] = p
        logging.info(f"Loaded {len(self.payers_map)} payers.")

        # Plans
        plans = self.pb_input.fetch_plans(limit=1000)
        for p in plans:
            p_name = p.get("name")
            p_id = p.get("id")
            if p_id:
                self.plans_map[p_id] = p
                if p_name:
                    self.plan_name_to_id_map[p_name] = p_id
        logging.info(f"Loaded {len(self.plan_name_to_id_map)} plans.")
        
        self._is_warmed_up = True

    def _get_policybot_plan_id(self, partner_plan_name: str) -> str | None:
        """Maps partner plan name to PolicyBot Plan ID."""
        mapped_name, rule = classify_plan(partner_plan_name)
        if mapped_name == "UNMAPPED":
            return None
        return self.plan_name_to_id_map.get(mapped_name)

    def _extract_context(self, source: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Extracts processing contexts (CPT, POS, etc.) from a claim document."""
        contexts = []
        claim = source.get("claim", {})
        
        # Common fields
        pos = claim.get("loop2300", {}).get("placeOfService", "")
        claim_type = "PROFESSIONAL" # Default assumption
        
        service_lines = claim.get("serviceLines", [])
        for sl in service_lines:
            submission = sl.get("submission", {})
            cpt = submission.get("procedureCode", "")
            if not cpt:
                continue
            
            # Extract basic denial info if available
            remittance = sl.get("remittance", {})
            carcs = [c.get("code") for c in remittance.get("carcs", [])]
            denial_category = "BILLING" if "CO50" in carcs else "COVERAGE"

            contexts.append({
                "cpt_code": cpt,
                "place_of_service": pos,
                "claim_type": claim_type,
                "denial_category": denial_category,
                "service_date": submission.get("serviceDate"),
                "reference_id": submission.get("referenceId")
            })
        return contexts

    def _select_policies(self, scored_policies: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Applies deterministic smart selection logic (Top 3 with diversity)."""
        if not scored_policies:
            return []

        selected_indices: Set[int] = {0} # Always take the top score
        top_policy = scored_policies[0]
        
        def get_category(p_item):
            p_obj = p_item.get("policy_object", {})
            p_type = (p_obj.get("policy_type") or p_obj.get("type") or "").upper()
            if any(x in p_type for x in ["MEDICAL", "COVERAGE", "NECESSITY", "CLINICAL"]):
                return "MEDICAL"
            if any(x in p_type for x in ["PAYMENT", "REIMBURSEMENT", "BILLING", "CODING"]):
                return "PAYMENT"
            return "OTHER"

        top_category = get_category(top_policy)
        
        # Search for a complement (Medical <-> Payment)
        for i, cand in enumerate(scored_policies[1:], start=1):
            if len(selected_indices) >= 3:
                break
            cat = get_category(cand)
            if top_category == "MEDICAL" and cat == "PAYMENT":
                selected_indices.add(i)
            elif top_category == "PAYMENT" and cat == "MEDICAL":
                selected_indices.add(i)
        
        # Fill remaining slots with the next highest scores
        for i in range(len(scored_policies)):
            if len(selected_indices) >= 3:
                break
            if i not in selected_indices:
                selected_indices.add(i)

        return [scored_policies[i] for i in sorted(selected_indices)]

    @component.output_types(result=PolicyEnrichmentResult)
    def run(self, doc_id: str, source: Dict[str, Any]) -> Dict[str, PolicyEnrichmentResult]:
        """Process a single document.

        Args:
            doc_id: The ID of the document.
            source: The source dictionary of the document.

        Returns:
            A dictionary containing the PolicyEnrichmentResult.
        """
        if not self._is_warmed_up:
            self.warm_up()

        # 1. Identify Partner Plan
        partner_plan_name = ""
        if "claim" in source and "loop2000b" in source["claim"]:
            p = source["claim"]["loop2000b"].get("payer", {})
            partner_plan_name = p.get("name")
        
        if not partner_plan_name and "claim" in source and "plan" in source["claim"]:
             p_obj = source["claim"]["plan"]
             if isinstance(p_obj, dict):
                 partner_plan_name = p_obj.get("name", "") or p_obj.get("plan_name", "")
             elif isinstance(p_obj, str):
                 partner_plan_name = p_obj
        
        if not partner_plan_name:
            return {"result": PolicyEnrichmentResult(doc_id=doc_id, message="No plan name found.")}

        # 2. Map to PolicyBot ID
        pb_plan_id = self._get_policybot_plan_id(partner_plan_name)
        if not pb_plan_id:
            return {"result": PolicyEnrichmentResult(doc_id=doc_id, message=f"Could not map plan '{partner_plan_name}'")}
            
        pb_plan = self.plans_map.get(pb_plan_id, {})
        payer_id = pb_plan.get("company_id") or pb_plan.get("payer_id")
        pb_payer = self.payers_map.get(payer_id, {})

        # 3. Iterate Contexts (Service Lines)
        contexts = self._extract_context(source)
        policy_updates = []

        for ctx in contexts:
            raw_cpt = ctx["cpt_code"]
            cpt = raw_cpt[:5] if raw_cpt else ""
            if not cpt:
                continue
            
            # 4. Fetch Candidates
            candidates = self.pb_input.fetch_policies_for_cpt(pb_plan_id, cpt)
            if not candidates:
                continue

            # 5. Score
            scored = self.picker.score_policies(candidates, ctx)
            if not scored:
                continue

            # 6. Select (Diversity Logic)
            final_selection = self._select_policies(scored)

            enriched_policies = []
            for p_item in final_selection:
                p_obj = p_item.get("policy_object", {})
                enriched_policies.append(PolicyInfo(
                    id=p_item["policy_id"],
                    title=p_item.get("title"),
                    score=p_item["score"],
                    type=p_obj.get("policy_type") or p_obj.get("type"),
                    date_active=p_obj.get("date_effective") or p_obj.get("effective_date"),
                    description=p_obj.get("description") or p_obj.get("summary")
                ))

            # 7. Prepare Update
            policy_updates.append(PolicyUpdate(
                line_reference_id=ctx.get("reference_id"),
                cpt=raw_cpt,
                payer=PayerInfo(
                    id=payer_id,
                    name=pb_payer.get("name", "Unknown Payer"),
                    type=pb_payer.get("payer_type")
                ),
                plan=PlanInfo(
                    id=pb_plan_id,
                    name=pb_plan.get("name", "Unknown Plan")
                ),
                relevant_policies=enriched_policies
            ))

        status = "success" if policy_updates else "no_policies_found"
        return {"result": PolicyEnrichmentResult(
            doc_id=doc_id,
            updates=policy_updates,
            status=status,
            message=f"Found {len(policy_updates)} updates"
        )}
