"""Policy enrichment formatter for the master schema pipeline.

This module adds a policy enrichment stage that maps claim service lines
to relevant medical policies from PolicyBot via the MCP server. It ports
the v2 batch pipeline logic (resource-ds/pipelines/master_schema/v2) into
the production Haystack async pipeline.

Pipeline flow:
1. Extract payer name from claim → map to PolicyBot plan name
2. Query plan ID from MCP server (query_plans tool)
3. Extract service line contexts (CPT, POS, denial category)
4. Fetch candidate policies from MCP server per CPT (query_policies tool)
5. Score and select top policies with diversity logic
6. Format enrichment result for master schema assembly
"""

from datetime import datetime
from typing import Any

from haystack_integrations.tools.mcp import MCPTool, StreamableHttpServerInfo
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.models.plan_mapping import MappingResult
from app.models.policy_enrichment import (
    PolicyInfo,
    PolicyPayerInfo,
    PolicyPlanInfo,
    PolicyUpdate,
)
from app.observability import described_component as component
from app.pipelines.clinical_notes import PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY
from app.services.feature_flag_service import feature_flag_service
from app.utils.mcp import parse_mcp_result

logger = setup_logging()

QUERY_PLANS_DESCRIPTION = "Query PolicyBot for plans."
QUERY_POLICIES_DESCRIPTION = "Query PolicyBot for policies by plan and CPT/HCPCS code."


# ============================================================================
# Date Parsing Utility
# ============================================================================


def _safe_parse_date(date_str: str | None) -> datetime | None:
    """Safely parse a date string into a datetime object.

    Args:
        date_str: Date string in various formats.

    Returns:
        Parsed datetime or None if parsing fails.

    """
    if not date_str:
        return None
    try:
        return datetime.fromisoformat(str(date_str).split(".")[0])
    except (ValueError, TypeError):
        pass
    for fmt in ("%Y-%m-%d", "%Y%m%d", "%m/%d/%Y"):
        try:
            return datetime.strptime(str(date_str), fmt)
        except ValueError:
            continue
    return None


# ============================================================================
# Policy Scoring Service
# ============================================================================


class PolicyPickerService:
    """Score and select the most relevant policies for a claim context.

    Scoring rubric:
        - Exact CPT match: +50
        - CPT range match: +30
        - Service date within policy effective period: +20
        - Active policy (fallback when no service date): +5
        - Place of service match: +12
        - Claim type match: +8
        - Procedure-specific scope: +10
        - Billing/coverage denial alignment: +12
        - Minimum viability threshold: 20 (policies below are discarded)
    """

    @staticmethod
    def _normalize_str(x: Any) -> str:
        return str(x).strip() if x is not None else ""

    @staticmethod
    def _get_policy_id(policy: dict[str, Any]) -> str:
        for key in ("policy_id", "id", "_id"):
            if key in policy and policy[key]:
                return PolicyPickerService._normalize_str(policy[key])
        return ""

    @staticmethod
    def _policy_title(policy: dict[str, Any]) -> str | None:
        for key in ("title", "name", "policy_title"):
            if key in policy and policy[key]:
                return PolicyPickerService._normalize_str(policy[key])
        return None

    @staticmethod
    def _policy_type(policy: dict[str, Any]) -> str:
        t = (
            policy.get("policy_type")
            or policy.get("type")
            or policy.get("category")
            or ""
        )
        return PolicyPickerService._normalize_str(t).upper()

    @staticmethod
    def _policy_scope(policy: dict[str, Any]) -> str:
        s = policy.get("scope") or policy.get("policy_scope") or ""
        return PolicyPickerService._normalize_str(s).upper()

    @staticmethod
    def _policy_has_exact_cpt(policy: dict[str, Any], cpt_code: str) -> bool:
        cpt_list = (
            policy.get("hcpcs_codes")
            or policy.get("cpt_list")
            or policy.get("cptCodes")
            or policy.get("cpt_codes")
            or []
        )
        if isinstance(cpt_list, str):
            cpt_list = [cpt_list]
        cpt_list = [PolicyPickerService._normalize_str(x) for x in cpt_list]
        return PolicyPickerService._normalize_str(cpt_code) in cpt_list

    @staticmethod
    def _policy_has_cpt_range(policy: dict[str, Any], cpt_code: str) -> bool:
        ranges = (
            policy.get("hcpcs_codes_unexpanded")
            or policy.get("cpt_ranges")
            or policy.get("cptRanges")
            or []
        )
        code = PolicyPickerService._normalize_str(cpt_code)
        if not ranges or not code:
            return False
        for r in ranges:
            if not isinstance(r, str):
                continue
            if "-" in r:
                parts = r.split("-", 1)
                if len(parts) == 2:
                    lo = PolicyPickerService._normalize_str(parts[0])
                    hi = PolicyPickerService._normalize_str(parts[1])
                    if lo and hi and lo <= code <= hi:
                        return True
        return False

    @classmethod
    def score_policies(
        cls,
        candidate_policies: list[dict[str, Any]],
        context: dict[str, Any],
    ) -> list[dict[str, Any]]:
        """Score a list of candidate policies against a claim context.

        Args:
            candidate_policies: Raw policy dicts from PolicyBot.
            context: Dict with keys: cpt_code, place_of_service,
                claim_type, denial_category, service_date.

        Returns:
            Sorted list of scored policy dicts (descending by score),
            filtered by minimum viability threshold of 20.

        """
        scored = []

        for p in candidate_policies:
            if not isinstance(p, dict):
                continue
            pid = cls._get_policy_id(p)
            if not pid:
                continue

            score, reasons = cls._score_one_policy(p, context)

            # Minimum viability threshold
            if score < 20:
                continue

            scored.append(
                {
                    "policy_id": pid,
                    "score": score,
                    "reasons": reasons,
                    "title": cls._policy_title(p),
                    "policy_object": p,
                }
            )

        scored.sort(key=lambda x: x["score"], reverse=True)
        return scored

    @classmethod
    def _score_one_policy(
        cls,
        policy: dict[str, Any],
        claim_sig: dict[str, Any],
    ) -> tuple[int, list[str]]:
        """Apply deterministic scoring rubric to a single policy.

        Args:
            policy: Raw policy dict from PolicyBot.
            claim_sig: Claim context/signature dict.

        Returns:
            Tuple of (total_score, list_of_reason_strings).

        """
        score = 0
        reasons: list[str] = []

        cpt_code = claim_sig.get("cpt_code", "")

        # --- CPT matching (highest priority) ---
        if cls._policy_has_exact_cpt(policy, cpt_code):
            score += 50
            reasons.append("exact_cpt_match")
        elif cls._policy_has_cpt_range(policy, cpt_code):
            score += 30
            reasons.append("cpt_range_match")

        # --- Service date matching ---
        service_date_str = claim_sig.get("service_date")
        policy_eff_str = policy.get("date_effective") or policy.get("effective_date")
        policy_exp_str = (
            policy.get("date_expiration")
            or policy.get("expiration_date")
            or policy.get("date_term")
        )

        effective_date = _safe_parse_date(policy_eff_str)
        termination_date = _safe_parse_date(policy_exp_str)

        if service_date_str:
            s_date = _safe_parse_date(service_date_str)
            if s_date:
                is_valid = True
                if effective_date and s_date < effective_date:
                    is_valid = False
                if termination_date and s_date > termination_date:
                    is_valid = False

                if is_valid:
                    score += 20
                    reasons.append("service_date_match")
                else:
                    score -= 50
                    reasons.append("service_date_mismatch")
        elif policy.get("is_active"):
            now = datetime.now()
            if (
                effective_date
                and now >= effective_date
                and (not termination_date or now <= termination_date)
            ):
                score += 5
                reasons.append("active_policy_bonus")

        # --- Place of Service match ---
        allowed_pos = (
            policy.get("allowed_pos")
            or policy.get("pos")
            or policy.get("place_of_service")
            or []
        )
        if isinstance(allowed_pos, str):
            allowed_pos = [allowed_pos]
        allowed_pos_norm = {cls._normalize_str(x) for x in allowed_pos if x is not None}

        claim_pos = claim_sig.get("place_of_service")
        if claim_pos and allowed_pos_norm:
            if claim_pos in allowed_pos_norm:
                score += 12
                reasons.append("pos_match")
            else:
                score -= 10
                reasons.append("pos_mismatch")

        # --- Claim type match ---
        allowed_claim_types = (
            policy.get("allowed_claim_types") or policy.get("claim_types") or []
        )
        if isinstance(allowed_claim_types, str):
            allowed_claim_types = [allowed_claim_types]
        allowed_claim_types_norm = {
            cls._normalize_str(x).upper() for x in allowed_claim_types if x is not None
        }

        claim_type = claim_sig.get("claim_type")
        if claim_type and allowed_claim_types_norm:
            if claim_type.upper() in allowed_claim_types_norm:
                score += 8
                reasons.append("claim_type_match")
            else:
                score -= 6
                reasons.append("claim_type_mismatch")

        # --- Specificity bonus ---
        scope = cls._policy_scope(policy)
        if scope in ("SPECIFIC_PROCEDURE", "SPECIFIC", "PROCEDURE_SPECIFIC"):
            score += 10
            reasons.append("specific_policy_bonus")
        elif scope in ("GENERAL_MANUAL_CHAPTER", "GENERAL", "MANUAL"):
            score += 2
            reasons.append("general_policy_small_bonus")

        # --- Billing vs Coverage alignment ---
        denial_cat = claim_sig.get("denial_category")
        ptype = cls._policy_type(policy)

        if denial_cat:
            if denial_cat == "BILLING":
                if ptype in (
                    "PROVIDER_MANUAL",
                    "PAYMENT_POLICY",
                    "BILLING",
                    "CLAIMS_PROCESSING",
                    "CODING",
                ):
                    score += 12
                    reasons.append("billing_policy_bonus_for_billing_denial")
                elif ptype in (
                    "MEDICAL_POLICY",
                    "COVERAGE",
                    "MEDICAL_NECESSITY",
                ):
                    score -= 4
                    reasons.append("coverage_policy_penalty_for_billing_denial")
            elif denial_cat == "COVERAGE" and ptype in (
                "MEDICAL_POLICY",
                "COVERAGE",
                "MEDICAL_NECESSITY",
            ):
                score += 12
                reasons.append("coverage_policy_bonus_for_coverage_denial")

        return score, reasons


# ============================================================================
# Policy Selection Logic
# ============================================================================


def select_diverse_policies(
    scored_policies: list[dict[str, Any]],
    max_count: int = 3,
) -> list[dict[str, Any]]:
    """Select top policies with type diversity (Medical vs Payment).

    Always includes the highest-scoring policy, then explicitly seeks a
    complementary policy type (Medical <-> Payment) before filling remaining
    slots with next-highest scores.

    Args:
        scored_policies: Pre-sorted list of scored policy dicts (descending).
        max_count: Maximum number of policies to select.

    Returns:
        Selected policies (up to max_count) with type diversity.

    """
    if not scored_policies:
        return []

    selected_indices: set[int] = {0}  # Always take the top score
    top_policy = scored_policies[0]

    def get_category(p_item: dict) -> str:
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
        if len(selected_indices) >= max_count:
            break
        cat = get_category(cand)
        if (
            top_category == "MEDICAL"
            and cat == "PAYMENT"
            or top_category == "PAYMENT"
            and cat == "MEDICAL"
        ):
            selected_indices.add(i)

    # Fill remaining slots with the next highest scores
    for i in range(len(scored_policies)):
        if len(selected_indices) >= max_count:
            break
        if i not in selected_indices:
            selected_indices.add(i)

    return [scored_policies[i] for i in sorted(selected_indices)]


# ============================================================================
# Context Extraction
# ============================================================================


def extract_service_line_contexts(
    claim_object: dict,
) -> list[dict[str, Any]]:
    """Extract processing contexts from claim service lines.

    For each service line, extracts CPT code, place of service, denial
    category (from CARCs), and service date for policy matching.

    Args:
        claim_object: Enriched claim object from
            ClaimFormatterNode / DiagnosisCodeEnricherNode.

    Returns:
        List of context dicts, one per service line with a valid CPT code.

    """
    contexts = []
    claim = claim_object.get("claim", {})

    pos = claim.get("loop2300", {}).get("placeOfService", "")
    claim_type = "PROFESSIONAL"  # Default per v2 convention

    service_lines = claim.get("serviceLines", [])
    for sl in service_lines:
        submission = sl.get("submission", {})
        cpt = submission.get("procedureCode", "")
        if not cpt:
            continue

        remittance = sl.get("remittance", {})
        carcs = [c.get("code") for c in remittance.get("carcs", [])]
        denial_category = "BILLING" if "CO50" in carcs else "COVERAGE"

        contexts.append(
            {
                "cpt_code": cpt,
                "place_of_service": pos,
                "claim_type": claim_type,
                "denial_category": denial_category,
                "service_date": submission.get("serviceDate"),
                "reference_id": submission.get("referenceId"),
            }
        )

    return contexts


# ============================================================================
# Haystack Component
# ============================================================================


@component
class PolicyEnrichmentNode:
    """Enrich claim with relevant medical policies from PolicyBot via MCP.

    This component integrates PolicyBot policy data into the master schema
    pipeline by routing through the MCP server (same pattern as
    ``CoverageAnalysisNode``). It:

    1. Extracts the payer name from the claim's loop2000b
    2. Maps it to a PolicyBot plan name using deterministic classification
    3. Queries the MCP server ``query_plans`` tool to resolve plan ID
    4. Extracts service line contexts (CPT, POS, denial category)
    5. Queries the MCP server ``query_policies`` tool per CPT code
    6. Scores and selects the most relevant policies (up to 3 per line)
    7. Returns a structured enrichment result

    The component gracefully handles failures (MCP server unavailable,
    unmapped plans, etc.) by returning an empty enrichment rather than
    raising exceptions, so the pipeline can continue without policy data.

    Inputs:
        claim_object: Enriched claim object from DiagnosisCodeEnricherNode

    Outputs:
        policy_enrichment: Dict with policy_bot_enrichment list and timestamp
    """

    def __init__(
        self,
        query_plans_tool: MCPTool | None = None,
        query_policies_tool: MCPTool | None = None,
    ) -> None:
        """Initialize the policy enrichment node.

        Args:
            query_plans_tool: Optional pre-configured MCPTool for
                ``query_plans``. Created from ``MCP_SERVER_URL`` if omitted.
            query_policies_tool: Optional pre-configured MCPTool for
                ``query_policies``. Created from ``MCP_SERVER_URL`` if
                omitted.

        """
        mcp_server_url = settings.MCP_SERVER_URL
        self._mcp_server_url = mcp_server_url
        self._mcp_configured = bool(mcp_server_url)
        self._owns_query_plans_tool = self._mcp_configured and query_plans_tool is None
        self._owns_query_policies_tool = (
            self._mcp_configured and query_policies_tool is None
        )

        if self._mcp_configured:
            self.query_plans_tool = query_plans_tool or MCPTool(
                name="query_plans",
                server_info=self._server_info(),
                description=QUERY_PLANS_DESCRIPTION,
            )
            self.query_policies_tool = query_policies_tool or MCPTool(
                name="query_policies",
                server_info=self._server_info(),
                description=QUERY_POLICIES_DESCRIPTION,
            )
        else:
            self.query_plans_tool = query_plans_tool  # type: ignore[assignment]
            self.query_policies_tool = query_policies_tool  # type: ignore[assignment]

        self.picker = PolicyPickerService()

    def _server_info(self) -> StreamableHttpServerInfo:
        """Build fresh MCP server info for a tool connection."""
        if not self._mcp_server_url:
            raise ValueError("MCP_SERVER_URL is not configured")
        return StreamableHttpServerInfo(
            url=self._mcp_server_url,
            timeout=300,
        )

    def _create_mcp_tool(self, name: str, description: str) -> MCPTool:
        """Create an MCPTool for policy enrichment."""
        return MCPTool(
            name=name,
            server_info=self._server_info(),
            description=description,
        )

    def _reset_owned_mcp_tool(
        self,
        tool_attr: str,
        name: str,
        description: str,
    ) -> None:
        """Replace a workflow-owned MCPTool after a stale session/timeout."""
        old_tool = getattr(self, tool_attr, None)
        close = getattr(old_tool, "close", None)
        if callable(close):
            try:
                close()
            except Exception as exc:
                logger.warning(
                    f"Failed to close stale MCP tool '{name}': "
                    f"{type(exc).__name__}: {exc}"
                )

        setattr(self, tool_attr, self._create_mcp_tool(name, description))

    async def _invoke_mcp_tool(
        self,
        tool_attr: str,
        name: str,
        description: str,
        owned: bool,
        **kwargs: Any,
    ) -> str | dict[str, Any]:
        """Invoke an MCP tool, retrying once with a fresh tool if we own it."""
        tool = getattr(self, tool_attr)
        try:
            return await tool.ainvoke(**kwargs)
        except Exception as exc:
            if not owned or not self._mcp_configured:
                raise

            logger.warning(
                f"MCP {name} invocation failed; recreating tool and retrying once: "
                f"{type(exc).__name__}: {exc}"
            )
            self._reset_owned_mcp_tool(tool_attr, name, description)
            tool = getattr(self, tool_attr)
            return await tool.ainvoke(**kwargs)

    async def _resolve_plan(self, plan_name: str) -> tuple[str | None, dict[str, Any]]:
        """Query MCP server for a plan by name.

        Args:
            plan_name: PolicyBot plan name resolved by the plan-mapping
                pipeline (Stage 2B).

        Returns:
            Tuple of (plan_id, plan_dict) or (None, {}) if not found.

        """
        try:
            raw_result = await self._invoke_mcp_tool(
                "query_plans_tool",
                "query_plans",
                QUERY_PLANS_DESCRIPTION,
                self._owns_query_plans_tool,
                plan_name=plan_name,
            )
        except Exception as exc:
            logger.error(
                f"MCP query_plans failed for plan_name='{plan_name}': "
                f"{type(exc).__name__}: {exc}",
                exc_info=True,
            )
            return None, {}

        parsed = parse_mcp_result(raw_result)
        plans = parsed.get("result", [])
        if not plans:
            return None, {}

        plan = plans[0]
        plan_id = plan.get("id") or plan.get("plan_id")
        return plan_id, plan

    async def _fetch_policies_for_cpt(
        self, plan_id: str, cpt_code: str
    ) -> list[dict[str, Any]]:
        """Query MCP server for policies matching a plan and CPT code.

        Args:
            plan_id: PolicyBot plan identifier.
            cpt_code: CPT/HCPCS procedure code.

        Returns:
            List of policy dicts, or empty list on failure.

        """
        try:
            raw_result = await self._invoke_mcp_tool(
                "query_policies_tool",
                "query_policies",
                QUERY_POLICIES_DESCRIPTION,
                self._owns_query_policies_tool,
                plan_id=plan_id,
                cpt_code=cpt_code,
            )
        except Exception as exc:
            logger.error(
                f"MCP query_policies failed for "
                f"plan_id='{plan_id}', cpt_code='{cpt_code}': "
                f"{type(exc).__name__}: {exc}",
                exc_info=True,
            )
            return []

        parsed = parse_mcp_result(raw_result)
        candidates = parsed.get("result", [])
        return candidates

    def _extract_payer_name(self, claim_object: dict) -> str:
        """Extract the payer name from the claim object.

        Matches the v2 DS pipeline logic:
        1. ``loop2000b.payer.name`` — from ``claims.claim_payer_name``
        2. ``loop2000b.payer.aliasName`` — alias / normalized name
        3. ``claim.plan``             — fallback (plan dict or string)

        Args:
            claim_object: The enriched claim object dict.

        Returns:
            Payer name string, or empty string if not found.

        """
        claim = claim_object.get("claim", {})
        loop2000b = claim.get("loop2000b", {})
        payer = loop2000b.get("payer", {})

        # Primary: payer name (matches v2 component.py:165)
        name = payer.get("name")
        if name and str(name).strip():
            logger.info(f"Extracted payer name from payer.name: {name!r}")
            return str(name).strip()

        # Secondary: alias name
        alias = payer.get("aliasName")
        if alias and str(alias).strip():
            logger.info(f"Extracted payer name from payer.aliasName: {alias!r}")
            return str(alias).strip()

        # Fallback: claim.plan (matches v2 component.py:168-172)
        plan = claim.get("plan")
        if plan:
            if isinstance(plan, dict):
                plan_name = plan.get("name", "") or plan.get("plan_name", "")
            elif isinstance(plan, str):
                plan_name = plan
            else:
                plan_name = ""
            plan_name = str(plan_name).strip()
            if plan_name:
                logger.info(
                    f"Extracted payer name from claim.plan fallback: {plan_name!r}"
                )
                return plan_name

        logger.warning(
            "No payer name found in payer.name, payer.aliasName, "
            "or claim.plan — enrichment will be skipped"
        )
        return ""

    @component.output_types(policy_enrichment=dict | None)
    def run(
        self,
        claim_object: dict,
        plan_mapping_result: MappingResult | None = None,
    ) -> dict[str, Any]:
        """Sync wrapper — not supported."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(policy_enrichment=dict | None)
    async def run_async(
        self,
        claim_object: dict,
        plan_mapping_result: MappingResult | None = None,
    ) -> dict[str, Any]:
        """Enrich claim with relevant policies from PolicyBot via MCP.

        Args:
            claim_object: Enriched claim object from
                DiagnosisCodeEnricherNode.
            plan_mapping_result: Optional result from the plan-mapping
                pipeline (Stage 2B).  When ``status`` is ``SUCCESS`` its
                ``plan_name`` is used to resolve the PolicyBot plan.
                All other statuses result in empty enrichment being returned.

        Returns:
            Dictionary with 'policy_enrichment' key containing:
                - policy_bot_enrichment: List of PolicyUpdate dicts
                  per service line
                - policy_bot_enrichment_timestamp: ISO timestamp of
                  enrichment

        """
        try:
            if not await feature_flag_service.is_enabled(
                PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY, default=False
            ):
                logger.debug(
                    f"Feature flag {PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY} disabled "
                    "- skipping policy enrichment"
                )
                return {"policy_enrichment": None}

            if not self._mcp_configured:
                logger.info("MCP_SERVER_URL not configured, returning empty enrichment")
                return {
                    "policy_enrichment": _empty_enrichment(),
                }

            # Step 1: Resolve the PolicyBot plan name.
            #
            # The plan-mapping pipeline (Stage 2B) is the sole resolution
            # path.  It ran in parallel with Stages 3–4, so the result is
            # already available by the time this node executes.
            mapped_plan_name: str | None = None
            rule: str = ""

            if (
                plan_mapping_result is not None
                and plan_mapping_result.status == "SUCCESS"
                and plan_mapping_result.plan_name
            ):
                mapped_plan_name = plan_mapping_result.plan_name
                rule = (
                    f"plan_mapping pipeline "
                    f"(score={plan_mapping_result.score:.2f}, "
                    f"cached={plan_mapping_result.cached})"
                )
                logger.info(
                    f"Using plan_mapping result: '{plan_mapping_result.raw_plan_name}' "
                    f"=> '{mapped_plan_name}' ({rule})"
                )
            else:
                # No confident plan mapping result — fall through to UNMAPPED.
                # The plan_mapping pipeline (Stage 2B) is the sole resolution
                # path; there are no longer any hardcoded fallback rules.
                payer_name = self._extract_payer_name(claim_object)
                pm_status = (
                    plan_mapping_result.status if plan_mapping_result else "none"
                )
                logger.info(
                    f"No confident plan mapping for '{payer_name}' "
                    f"(plan_mapping status={pm_status}) — "
                    "skipping policy enrichment"
                )

            if not mapped_plan_name:
                payer_label = (
                    (plan_mapping_result.raw_plan_name if plan_mapping_result else None)
                    or self._extract_payer_name(claim_object)
                    or "unknown"
                )
                logger.info(
                    f"Payer '{payer_label}' has no PolicyBot mapping — "
                    "skipping policy enrichment"
                )
                return {
                    "policy_enrichment": _empty_enrichment(
                        f"Could not map plan '{payer_label}'"
                    ),
                }

            # Step 2: Resolve plan via MCP
            pb_plan_id, pb_plan = await self._resolve_plan(mapped_plan_name)
            if not pb_plan_id:
                logger.info(
                    f"Plan '{mapped_plan_name}' not found in PolicyBot — "
                    "skipping policy enrichment"
                )
                return {
                    "policy_enrichment": _empty_enrichment(
                        f"Plan '{mapped_plan_name}' not found in PolicyBot"
                    ),
                }

            payer_id = pb_plan.get("company_id") or pb_plan.get("payer_id")
            payer_display = pb_plan.get("payer_name") or pb_plan.get(
                "name", "Unknown Payer"
            )

            # Step 3: Extract service line contexts
            contexts = extract_service_line_contexts(claim_object)
            if not contexts:
                logger.info("No service line contexts extracted — skipping enrichment")
                return {
                    "policy_enrichment": _empty_enrichment("No service lines"),
                }

            # Step 4: Process each service line via MCP
            policy_updates: list[dict] = []

            for ctx in contexts:
                raw_cpt = ctx["cpt_code"]
                cpt = raw_cpt[:5] if raw_cpt else ""
                if not cpt:
                    continue

                # Fetch candidate policies via MCP
                candidates = await self._fetch_policies_for_cpt(pb_plan_id, cpt)
                if not candidates:
                    continue

                # Score candidates — pass the truncated 5-char CPT code so
                # _policy_has_exact_cpt can match against PolicyBot's HCPCS
                # lists (which always use 5-char codes).  The raw procedureCode
                # from the claim may be longer (e.g. "9328826").
                scoring_ctx = {**ctx, "cpt_code": cpt}
                scored = self.picker.score_policies(candidates, scoring_ctx)
                if not scored:
                    continue

                # Select with diversity logic
                final_selection = select_diverse_policies(scored)

                enriched_policies = []
                for p_item in final_selection:
                    p_obj = p_item.get("policy_object", {})
                    enriched_policies.append(
                        PolicyInfo(
                            id=p_item["policy_id"],
                            title=p_item.get("title"),
                            score=p_item["score"],
                            type=(p_obj.get("policy_type") or p_obj.get("type")),
                            date_active=(
                                p_obj.get("date_effective")
                                or p_obj.get("effective_date")
                            ),
                            description=(
                                p_obj.get("description") or p_obj.get("summary")
                            ),
                        )
                    )

                policy_updates.append(
                    PolicyUpdate(
                        line_reference_id=ctx.get("reference_id"),
                        cpt=raw_cpt,
                        payer=PolicyPayerInfo(
                            id=payer_id,
                            name=payer_display,
                            type=pb_plan.get("payer_type"),
                        ),
                        plan=PolicyPlanInfo(
                            id=pb_plan_id,
                            name=pb_plan.get("name", "Unknown Plan"),
                        ),
                        relevant_policies=enriched_policies,
                    ).model_dump()
                )

            status = "success" if policy_updates else "no_policies_found"
            timestamp = datetime.now().isoformat()

            logger.info(
                f"Policy enrichment complete: "
                f"{len(policy_updates)} service line(s) enriched, "
                f"status={status}"
            )

            return {
                "policy_enrichment": {
                    "policy_bot_enrichment": policy_updates,
                    "policy_bot_enrichment_timestamp": timestamp,
                }
            }

        except Exception as e:
            logger.error(f"Policy enrichment failed (non-fatal): {e}")
            return {
                "policy_enrichment": _empty_enrichment(f"Error: {e}"),
            }


def _empty_enrichment(message: str = "") -> dict:
    """Return an empty enrichment result.

    Args:
        message: Optional status message.

    Returns:
        Dict with empty policy_bot_enrichment and no timestamp.

    """
    return {
        "policy_bot_enrichment": [],
        "policy_bot_enrichment_timestamp": None,
        "message": message,
    }
