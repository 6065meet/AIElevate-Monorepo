"""Coverage analysis component for evaluating medical policy compliance."""

import json
from typing import Any

from haystack.components.builders import PromptBuilder
from haystack.dataclasses import ChatMessage
from haystack_integrations.tools.mcp import MCPTool, StreamableHttpServerInfo
from library_ai_logging.logging_config import setup_logging

from app.components.llm.thinking_budget_generator import TwoStepToolThinkGenerator
from app.components.prompts.coverage_analysis_prompts import PayerPolicyMapperPrompts
from app.core.config import settings
from app.models.coverage import CodeSupport, Coverage, PayerPolicyMapping
from app.observability import described_component as component

# Prompts
_payer_mapper_prompts = PayerPolicyMapperPrompts()
logger = setup_logging()


def _get_policy_codes(policies: list[dict[str, Any]]) -> dict[str, list[str]]:
    """Extract HCPCS and ICD-10 codes from PolicyBot response.

    Args:
        policies: List of policy dicts from PolicyBot query_policies

    Returns:
        Dict with 'hcpcs_codes' and 'icd10_cm_codes' lists

    """
    if not policies:
        return {"hcpcs_codes": [], "icd10_cm_codes": []}

    # Get first policy's codes
    first_policy = policies[0]
    return {
        "hcpcs_codes": first_policy.get("hcpcs_codes", []),
        "icd10_cm_codes": first_policy.get("icd10_cm_codes", []),
    }


def _parse_mcp_result(raw_result: str | dict[str, Any]) -> dict[str, Any]:
    """Normalize MCPTool result into a dictionary payload."""
    if isinstance(raw_result, dict):
        payload = raw_result
    elif not isinstance(raw_result, str):
        return {}
    else:
        try:
            parsed = json.loads(raw_result)
        except json.JSONDecodeError:
            return {}

        if isinstance(parsed, dict):
            payload = parsed
        else:
            return {}

    # Fast path: already in expected shape
    if isinstance(payload.get("result"), list):
        return payload

    # MCP envelope shape: structuredContent.result
    structured_content = payload.get("structuredContent")
    if isinstance(structured_content, dict) and isinstance(
        structured_content.get("result"), list
    ):
        return {"result": structured_content["result"]}

    # Fallback: parse content[0].text when server wraps output as text content
    content = payload.get("content")
    if isinstance(content, list):
        for block in content:
            if isinstance(block, dict) and block.get("type") == "text":
                text = block.get("text")
                if not isinstance(text, str):
                    continue
                try:
                    parsed_text = json.loads(text)
                except json.JSONDecodeError:
                    continue
                if isinstance(parsed_text, list):
                    return {"result": parsed_text}

    return {}


@component
class PayerPolicyMapperNode:
    """LLM agent that maps payer name to canonical policy."""

    def __init__(
        self,
        llm_generator: TwoStepToolThinkGenerator | None = None,
    ) -> None:
        """Initialize the payer policy mapper node."""
        self.llm_generator = llm_generator or TwoStepToolThinkGenerator()
        self.prompt_builder = PromptBuilder(template=_payer_mapper_prompts.user)

    @component.output_types(mapping=PayerPolicyMapping)
    def run(
        self,
        payer_name: str,
        payer_alias: str | None = None,
        think_budget: int = 128,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Payer mapping only supports async execution."""
        raise NotImplementedError(
            "PayerPolicyMapperNode only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(mapping=PayerPolicyMapping)
    async def run_async(
        self,
        payer_name: str,
        payer_alias: str | None = None,
        think_budget: int = 128,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Map payer name/alias to canonical policy.

        Args:
            payer_name: The payer name from claim
            payer_alias: Optional payer alias from claim
            think_budget: Token budget for thinking phase. Defaults to 128.
            temperature: LLM temperature. Defaults to 0.0.

        Returns:
            Dictionary containing PayerPolicyMapping under "mapping" key.

        """
        # Build user prompt
        user_prompt = self.prompt_builder.run(
            payer_name=payer_name,
            payer_alias=payer_alias or "",
        )

        # Create messages for LLM
        messages = [
            ChatMessage.from_system(_payer_mapper_prompts.system),
            ChatMessage.from_user(user_prompt["prompt"]),
        ]

        # Get schema for structured output
        schema = PayerPolicyMapping.model_json_schema()

        result = await self.llm_generator.run_async(
            messages=messages,
            schema=schema,
            think_budget=think_budget,
            temperature=temperature,
        )

        # Extract and validate response
        response_data = result.get("parsed_result")

        if not response_data:
            raise ValueError("Payer policy mapper LLM returned no result")

        # Create PayerPolicyMapping from parsed result
        if isinstance(response_data, dict):
            mapping = PayerPolicyMapping.model_validate(response_data)
        else:
            mapping = response_data

        return {"mapping": mapping}


@component
class PolicyQueryNode:
    """Node that queries PolicyBot for plans and policies via MCP tools."""

    def __init__(
        self,
        query_plans_tool: MCPTool | None = None,
        query_policies_tool: MCPTool | None = None,
    ) -> None:
        """Initialize the policy query node.

        Args:
            query_plans_tool: MCP tool instance for `query_plans`.
            query_policies_tool: MCP tool instance for `query_policies`.

        """
        mcp_server_url = settings.MCP_SERVER_URL
        if not mcp_server_url:
            raise ValueError("MCP_SERVER_URL must be configured to query PolicyBot")

        server_info = StreamableHttpServerInfo(url=mcp_server_url)
        self.query_plans_tool = query_plans_tool or MCPTool(
            name="query_plans",
            server_info=server_info,
            description="Query PolicyBot for plans.",
        )
        self.query_policies_tool = query_policies_tool or MCPTool(
            name="query_policies",
            server_info=server_info,
            description="Query PolicyBot for policies by plan and CPT/HCPCS code.",
        )

    @component.output_types(plan_id=str | None, policies=list[dict[str, Any]])
    def run(
        self,
        policy_name: str | None,
        cpt_code: str,
    ) -> dict[str, Any]:
        """Policy query only supports async execution."""
        raise NotImplementedError(
            "PolicyQueryNode only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(plan_id=str | None, policies=list[dict[str, Any]])
    async def run_async(
        self,
        policy_name: str | None,
        cpt_code: str,
    ) -> dict[str, Any]:
        """Query PolicyBot for plan and policies.

        Args:
            policy_name: Canonical policy name from payer mapper. Can be None.
            cpt_code: The CPT/HCPCS code to query policy coverage for.

        Returns:
            Dictionary with "plan_id" (str or None) and "policies" (list of dicts).

        """
        plan_id = None
        policies = []

        # Step 1: Query plans by policy name to get plan_id
        if policy_name:
            try:
                plan_raw_result = await self.query_plans_tool.ainvoke(
                    plan_name=policy_name
                )
            except Exception:
                logger.error(
                    f"MCP query_plans failed for policy_name='{policy_name}'",
                    exc_info=True,
                )
                raise
            plan_result = _parse_mcp_result(plan_raw_result)
            plans = plan_result.get("result", [])
            if plans:
                plan_id = plans[0].get("id") or plans[0].get("plan_id")

        # Step 2: If we have a plan_id, query policies for it
        if plan_id:
            try:
                policy_raw_result = await self.query_policies_tool.ainvoke(
                    plan_id=plan_id,
                    cpt_code=cpt_code,
                )
            except Exception:
                logger.error(
                    f"MCP query_policies failed for plan_id='{plan_id}', cpt_code='{cpt_code}'",  # noqa: E501
                    exc_info=True,
                )
                raise
            policy_result = _parse_mcp_result(policy_raw_result)
            policies = policy_result.get("result", [])

        return {"plan_id": plan_id, "policies": policies}


@component
class CoverageAnalysisNode:
    """Node that evaluates medical policy coverage for a service line.

    Orchestrates:
    1. Payer policy mapping (LLM agent)
    2. PolicyBot plan lookup (MCP tool)
    3. Medical policy evaluation (deterministic logic)
    """

    def __init__(
        self,
        llm_generator: TwoStepToolThinkGenerator | None = None,
        query_plans_tool: MCPTool | None = None,
        query_policies_tool: MCPTool | None = None,
    ) -> None:
        """Initialize the coverage analysis node."""
        self.payer_mapper = PayerPolicyMapperNode(llm_generator=llm_generator)
        self.policy_query = PolicyQueryNode(
            query_plans_tool=query_plans_tool,
            query_policies_tool=query_policies_tool,
        )

    @component.output_types(coverage=Coverage | None)
    def run(
        self,
        denied_service_line: dict[str, Any] | Any,
        payer_name: str,
        payer_alias: str | None = None,
        think_budget: int = 128,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Coverage analysis only supports async execution."""
        raise NotImplementedError(
            "CoverageAnalysisNode only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(coverage=Coverage | None)
    async def run_async(
        self,
        denied_service_line: dict[str, Any] | Any,
        payer_name: str,
        payer_alias: str | None = None,
        think_budget: int = 128,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Analyze coverage for a denied service line.

        Args:
            denied_service_line: The service line dict (from Haystack pipeline).
            payer_name: Payer name from claim.
            payer_alias: Optional payer alias from claim.
            think_budget: Token budget for payer mapper. Defaults to 128.
            temperature: LLM temperature. Defaults to 0.0.

        Returns:
            Dictionary containing Coverage under "coverage" key (or None if unable to determine).

        """  # noqa: E501
        if not isinstance(denied_service_line, dict):
            if hasattr(denied_service_line, "model_dump"):
                denied_service_line = denied_service_line.model_dump()
            else:
                denied_service_line = dict(denied_service_line)

        # Extract procedure and diagnosis codes from service line (no guesswork)
        cpt_code = denied_service_line.get("cpt", "")[:5]

        diagnosis_list = denied_service_line.get("diagnosis", [])
        dx_codes = [d.get("code", "") for d in diagnosis_list] if diagnosis_list else []
        dx_codes = [c for c in dx_codes if c]  # Remove empty strings

        # Guard: if no CPT, don't analyze
        if not cpt_code:
            coverage = Coverage(
                coverage_outcome="uncertain",
                coverage_reason=(
                    "No procedure code present on service line; unable to evaluate "
                    "against medical policy."
                ),
                policy_plan_id=None,
                confidence=0.2,
                code_support=CodeSupport(
                    cpt_supported=False,
                    dx_supported_any=False,
                    matched_dx_codes=[],
                    policy_icd10_count=0,
                    dx_suggestions=[],
                ),
            )
            return {"coverage": coverage}

        # Step 1: Map payer to canonical policy
        mapper_result = await self.payer_mapper.run_async(
            payer_name=payer_name,
            payer_alias=payer_alias,
            think_budget=think_budget,
            temperature=temperature,
        )
        mapping = mapper_result["mapping"]

        # Step 2: Query plans and policies
        query_result = await self.policy_query.run_async(
            policy_name=mapping.policy_name,
            cpt_code=cpt_code,
        )
        plan_id = query_result["plan_id"]
        policies = query_result["policies"]

        # Guard: if no plan or policies found
        if not plan_id or not policies:
            coverage = Coverage(
                coverage_outcome="uncertain",
                coverage_reason=(
                    f"No medical policy found for payer '{mapping.policy_name}' "
                    f"and CPT code '{cpt_code}'."
                ),
                policy_plan_id=None,
                confidence=0.4,
                code_support=CodeSupport(
                    cpt_supported=False,
                    dx_supported_any=False,
                    matched_dx_codes=[],
                    policy_icd10_count=0,
                    dx_suggestions=[],
                ),
            )
            return {"coverage": coverage}

        # Step 3: Evaluate medical policy coverage
        policy_codes = _get_policy_codes(policies)
        hcpcs_codes = policy_codes.get("hcpcs_codes", [])
        icd10_codes = policy_codes.get("icd10_cm_codes", [])

        # Code support analysis
        cpt_supported = cpt_code in hcpcs_codes
        matched_dx = [dx for dx in dx_codes if dx in icd10_codes]
        dx_supported = len(matched_dx) > 0

        # Diagnosis suggestions
        dx_suggestions: list[str] = []
        if dx_codes and not dx_supported and icd10_codes:
            dx_suggestions = icd10_codes[:1000]  # Top suggestions

        # Build CodeSupport
        code_support = CodeSupport(
            cpt_supported=cpt_supported,
            dx_supported_any=dx_supported,
            matched_dx_codes=matched_dx,
            policy_icd10_count=len(icd10_codes),
            dx_suggestions=dx_suggestions,
        )

        # Derive coverage outcome
        first_policy = policies[0]
        policy_plan_id = first_policy.get("plan_policy_id") or first_policy.get("id")

        if not cpt_supported:
            coverage_outcome = "not_covered_by_medical_policy"
            coverage_reason = (
                f"CPT {cpt_code} is not present in the medical policy HCPCS/CPT list "
                f"for plan policy {policy_plan_id}."
            )
            confidence = 0.95
        elif cpt_supported and dx_supported:
            coverage_outcome = "meets_medical_policy"
            coverage_reason = (
                f"CPT {cpt_code} and at least one diagnosis code from {dx_codes} are present in "  # noqa
                f"the medical policy code lists for plan policy {policy_plan_id}."
            )
            confidence = 0.9
        elif cpt_supported and not dx_supported:
            coverage_outcome = "dx_not_supported_by_policy"
            coverage_reason = (
                f"CPT {cpt_code} is present in the medical policy for plan policy {policy_plan_id}, "  # noqa
                f"but none of the diagnosis codes {dx_codes} are present in its ICD-10 list."  # noqa
            )
            confidence = 0.6
        else:
            coverage_outcome = "uncertain"
            coverage_reason = (
                f"Unable to clearly match CPT {cpt_code} and diagnoses {dx_codes} to the medical "  # noqa
                f"policy code lists for plan policy {policy_plan_id}."
            )
            confidence = 0.4

        coverage = Coverage(
            coverage_outcome=coverage_outcome,
            coverage_reason=coverage_reason,
            policy_plan_id=policy_plan_id,
            confidence=confidence,
            code_support=code_support,
        )

        return {"coverage": coverage}
