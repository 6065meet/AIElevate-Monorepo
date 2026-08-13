"""Processor components for clinical evidence analysis using structured LLM outputs."""

import json
from typing import Any

from haystack.components.builders import PromptBuilder
from haystack.dataclasses import ChatMessage

from app.components.llm.thinking_budget_generator import TwoStepToolThinkGenerator
from app.components.prompts import (
    DapPrompts,
    HopiPrompts,
    OrdersPrompts,
    PhysicalExamPrompts,
)
from app.models.clinical_evidence import ClinicalEvidenceBundle
from app.models.denial import Denial
from app.observability import described_component as component

# Load prompts
_hopi_prompts = HopiPrompts()
_pe_prompts = PhysicalExamPrompts()
_dap_prompts = DapPrompts()
_orders_prompts = OrdersPrompts()


def _serialize_denied_lines(denial: Any) -> str:
    """Serialize denied service lines from a Denial object or dict."""
    denied_lines = getattr(denial, "denied_service_lines", None)
    if denied_lines is None and isinstance(denial, dict):
        denied_lines = denial.get("denied_service_lines", [])
    if denied_lines is None:
        denied_lines = []

    try:
        return json.dumps(
            [
                sl.model_dump() if hasattr(sl, "model_dump") else sl
                for sl in denied_lines
            ],
            ensure_ascii=False,
        )
    except TypeError:
        return "[]"


def _extract_denial_field(denial: Any, field: str, default: str = "") -> str:
    """Extract a field from Denial object or dict."""
    value = getattr(denial, field, None)
    if value is None and isinstance(denial, dict):
        value = denial.get(field)
    return value or default


@component
class HopiAgentNode:
    """Node to analyze History of Present Illness clinical data for denial support.

    Extracts relevant HOPI snippets that support or contradict denied service lines,
    mapping them to coverage/medical necessity criteria.
    """

    def __init__(
        self,
        llm_generator: TwoStepToolThinkGenerator | None = None,
    ) -> None:
        """Initialize the HOPI agent node.

        Args:
            llm_generator: Optional TwoStepToolThinkGenerator instance.
                          If not provided, a new instance will be created.

        """
        self.llm_generator = llm_generator or TwoStepToolThinkGenerator()
        self.prompt_builder = PromptBuilder(template=_hopi_prompts.user_template)

    @component.output_types(clinical_evidence=ClinicalEvidenceBundle)
    def run(
        self,
        service_date: str,
        hopi: str,
        denial: Denial | dict[str, Any],
        think_budget: int = 192,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Analyze HOPI data for clinical evidence relevant to denials.

        This component only supports async execution. Use run_async() instead.
        """
        raise NotImplementedError(
            "HopiAgentNode only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(clinical_evidence=ClinicalEvidenceBundle)
    async def run_async(
        self,
        service_date: str,
        hopi: str,
        denial: Denial | dict[str, Any],
        think_budget: int = 192,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Async variant to analyze HOPI data for clinical evidence relevant to denials.

        Args:
            service_date: Date of service for denied lines.
            hopi: History of present illness context.
            denial: The structured denial object with service-line hypotheses.
            think_budget: Token budget for thinking phase. Defaults to 192.
            temperature: LLM temperature. Defaults to 0.0.

        Returns:
            Dictionary containing ClinicalEvidenceBundle under "clinical_evidence" key.

        Raises:
            ValueError: If required input fields or denial are invalid.
            RuntimeError: If LLM fails to generate valid response.

        """
        if service_date is None:
            raise ValueError("service_date cannot be None")
        if hopi is None:
            raise ValueError("hopi cannot be None")
        if not denial:
            raise ValueError("denial cannot be empty")

        claim_id = _extract_denial_field(denial, "claim_id")
        denied_lines_json = _serialize_denied_lines(denial)
        claims_info = _extract_denial_field(denial, "claims_info")

        user_prompt = self.prompt_builder.run(
            claim_id=claim_id,
            service_date=service_date,
            claims_info=claims_info,
            denied_lines_json=denied_lines_json,
            hopi=hopi,
        )

        messages = [
            ChatMessage.from_system(_hopi_prompts.system),
            ChatMessage.from_user(user_prompt["prompt"]),
        ]

        schema = ClinicalEvidenceBundle.model_json_schema()

        try:
            result = await self.llm_generator.run_async(
                messages=messages,
                schema=schema,
                think_budget=think_budget,
                temperature=temperature,
            )

            parsed_result = result.get("parsed_result")
            if not parsed_result:
                raise RuntimeError("HOPI agent returned empty result")

            if isinstance(parsed_result, dict):
                parsed_result["claim_id"] = claim_id
                parsed_result["source"] = "hopi"
                evidence = ClinicalEvidenceBundle(**parsed_result)
            else:
                evidence = parsed_result

            return {"clinical_evidence": evidence}

        except Exception as e:
            raise RuntimeError(f"HOPI analysis failed for claim {claim_id}: {e}") from e


@component
class PhysicalExamAgentNode:
    """Node to analyze physical examination findings for denial support.

    Extracts relevant exam snippets that support or contradict denied service lines,
    focusing on objective findings and functional limitations.
    """

    def __init__(
        self,
        llm_generator: TwoStepToolThinkGenerator | None = None,
    ) -> None:
        """Initialize the Physical Exam agent node.

        Args:
            llm_generator: Optional TwoStepToolThinkGenerator instance.
                          If not provided, a new instance will be created.

        """
        self.llm_generator = llm_generator or TwoStepToolThinkGenerator()
        self.prompt_builder = PromptBuilder(template=_pe_prompts.user_template)

    @component.output_types(clinical_evidence=ClinicalEvidenceBundle)
    def run(
        self,
        service_date: str,
        phys_ex: str,
        denial: Denial | dict[str, Any],
        think_budget: int = 160,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Analyze physical exam data for clinical evidence relevant to denials.

        This component only supports async execution. Use run_async() instead.
        """
        raise NotImplementedError(
            "PhysicalExamAgentNode only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(clinical_evidence=ClinicalEvidenceBundle)
    async def run_async(
        self,
        service_date: str,
        phys_ex: str,
        denial: Denial | dict[str, Any],
        think_budget: int = 160,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Async variant to analyze physical exam data for clinical evidence relevant to denials.

        Args:
            service_date: Date of service for denied lines.
            phys_ex: Physical exam context.
            denial: The structured denial object with service-line hypotheses.
            think_budget: Token budget for thinking phase. Defaults to 160.
            temperature: LLM temperature. Defaults to 0.0.

        Returns:
            Dictionary containing ClinicalEvidenceBundle under "clinical_evidence" key.

        Raises:
            ValueError: If required input fields or denial are invalid.
            RuntimeError: If LLM fails to generate valid response.

        """  # noqa: E501
        if service_date is None:
            raise ValueError("service_date cannot be None")
        if phys_ex is None:
            raise ValueError("phys_ex cannot be None")
        if not denial:
            raise ValueError("denial cannot be empty")

        claim_id = _extract_denial_field(denial, "claim_id")
        denied_lines_json = _serialize_denied_lines(denial)
        claims_info = _extract_denial_field(denial, "claims_info")

        user_prompt = self.prompt_builder.run(
            claim_id=claim_id,
            service_date=service_date,
            claims_info=claims_info,
            denied_lines_json=denied_lines_json,
            phys_ex=phys_ex,
        )

        messages = [
            ChatMessage.from_system(_pe_prompts.system),
            ChatMessage.from_user(user_prompt["prompt"]),
        ]

        schema = ClinicalEvidenceBundle.model_json_schema()

        try:
            result = await self.llm_generator.run_async(
                messages=messages,
                schema=schema,
                think_budget=think_budget,
                temperature=temperature,
            )

            parsed_result = result.get("parsed_result")
            if not parsed_result:
                raise RuntimeError("Physical exam agent returned empty result")

            if isinstance(parsed_result, dict):
                parsed_result["claim_id"] = claim_id
                parsed_result["source"] = "physical_exam"
                evidence = ClinicalEvidenceBundle(**parsed_result)
            else:
                evidence = parsed_result

            return {"clinical_evidence": evidence}

        except Exception as e:
            raise RuntimeError(
                f"Physical exam analysis failed for claim {claim_id}: {e}"
            ) from e


@component
class DapAgentNode:
    """Node to analyze Diagnosis/Assessment/Plan clinical data for denial support.

    Extracts relevant DAP snippets showing progression, chronicity, and clinical
    reasoning that support or contradict denied service lines.
    """

    def __init__(
        self,
        llm_generator: TwoStepToolThinkGenerator | None = None,
    ) -> None:
        """Initialize the DAP agent node.

        Args:
            llm_generator: Optional TwoStepToolThinkGenerator instance.
                          If not provided, a new instance will be created.

        """
        self.llm_generator = llm_generator or TwoStepToolThinkGenerator()
        self.prompt_builder = PromptBuilder(template=_dap_prompts.user_template)

    @component.output_types(clinical_evidence=ClinicalEvidenceBundle)
    def run(
        self,
        service_date: str,
        dap: str,
        denial: Denial | dict[str, Any],
        think_budget: int = 160,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Analyze DAP data for clinical evidence relevant to denials.

        This component only supports async execution. Use run_async() instead.
        """
        raise NotImplementedError(
            "DapAgentNode only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(clinical_evidence=ClinicalEvidenceBundle)
    async def run_async(
        self,
        service_date: str,
        dap: str,
        denial: Denial | dict[str, Any],
        think_budget: int = 160,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Async variant to analyze DAP data for clinical evidence relevant to denials.

        Args:
            service_date: Date of service for denied lines.
            dap: Diagnosis/assessment/plan context.
            denial: The structured denial object with service-line hypotheses.
            think_budget: Token budget for thinking phase. Defaults to 160.
            temperature: LLM temperature. Defaults to 0.0.

        Returns:
            Dictionary containing ClinicalEvidenceBundle under "clinical_evidence" key.

        Raises:
            ValueError: If required input fields or denial are invalid.
            RuntimeError: If LLM fails to generate valid response.

        """
        if service_date is None:
            raise ValueError("service_date cannot be None")
        if dap is None:
            raise ValueError("dap cannot be None")
        if not denial:
            raise ValueError("denial cannot be empty")

        claim_id = _extract_denial_field(denial, "claim_id")
        denied_lines_json = _serialize_denied_lines(denial)
        claims_info = _extract_denial_field(denial, "claims_info")

        user_prompt = self.prompt_builder.run(
            claim_id=claim_id,
            service_date=service_date,
            claims_info=claims_info,
            denied_lines_json=denied_lines_json,
            dap=dap,
        )

        messages = [
            ChatMessage.from_system(_dap_prompts.system),
            ChatMessage.from_user(user_prompt["prompt"]),
        ]

        schema = ClinicalEvidenceBundle.model_json_schema()

        try:
            result = await self.llm_generator.run_async(
                messages=messages,
                schema=schema,
                think_budget=think_budget,
                temperature=temperature,
            )

            parsed_result = result.get("parsed_result")
            if not parsed_result:
                raise RuntimeError("DAP agent returned empty result")

            if isinstance(parsed_result, dict):
                parsed_result["claim_id"] = claim_id
                parsed_result["source"] = "dap"
                evidence = ClinicalEvidenceBundle(**parsed_result)
            else:
                evidence = parsed_result

            return {"clinical_evidence": evidence}

        except Exception as e:
            raise RuntimeError(f"DAP analysis failed for claim {claim_id}: {e}") from e


@component
class OrdersAgentNode:
    """Node to analyze order information for denial support.

    Extracts relevant order snippets focusing on ordering patterns, timing,
    and clinical context that support or contradict denied service lines.
    """

    def __init__(
        self,
        llm_generator: TwoStepToolThinkGenerator | None = None,
    ) -> None:
        """Initialize the Orders agent node.

        Args:
            llm_generator: Optional TwoStepToolThinkGenerator instance.
                          If not provided, a new instance will be created.

        """
        self.llm_generator = llm_generator or TwoStepToolThinkGenerator()
        self.prompt_builder = PromptBuilder(template=_orders_prompts.user_template)

    @component.output_types(clinical_evidence=ClinicalEvidenceBundle)
    def run(
        self,
        service_date: str,
        orders: str,
        denial: Denial | dict[str, Any],
        think_budget: int = 160,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Analyze orders data for clinical evidence relevant to denials.

        This component only supports async execution. Use run_async() instead.
        """
        raise NotImplementedError(
            "OrdersAgentNode only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(clinical_evidence=ClinicalEvidenceBundle)
    async def run_async(
        self,
        service_date: str,
        orders: str,
        denial: Denial | dict[str, Any],
        think_budget: int = 160,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Async variant to analyze orders data for clinical evidence relevant to denials.

        Args:
            service_date: Date of service for denied lines.
            orders: Orders context.
            denial: The structured denial object with service-line hypotheses.
            think_budget: Token budget for thinking phase. Defaults to 160.
            temperature: LLM temperature. Defaults to 0.0.

        Returns:
            Dictionary containing ClinicalEvidenceBundle under "clinical_evidence" key.

        Raises:
            ValueError: If required input fields or denial are invalid.
            RuntimeError: If LLM fails to generate valid response.

        """  # noqa: E501
        if service_date is None:
            raise ValueError("service_date cannot be None")
        if orders is None:
            raise ValueError("orders cannot be None")
        if not denial:
            raise ValueError("denial cannot be empty")

        claim_id = _extract_denial_field(denial, "claim_id")
        denied_lines_json = _serialize_denied_lines(denial)
        claims_info = _extract_denial_field(denial, "claims_info")

        user_prompt = self.prompt_builder.run(
            claim_id=claim_id,
            service_date=service_date,
            claims_info=claims_info,
            denied_lines_json=denied_lines_json,
            orders=orders,
        )

        messages = [
            ChatMessage.from_system(_orders_prompts.system),
            ChatMessage.from_user(user_prompt["prompt"]),
        ]

        schema = ClinicalEvidenceBundle.model_json_schema()

        try:
            result = await self.llm_generator.run_async(
                messages=messages,
                schema=schema,
                think_budget=think_budget,
                temperature=temperature,
            )

            parsed_result = result.get("parsed_result")
            if not parsed_result:
                raise RuntimeError("Orders agent returned empty result")

            if isinstance(parsed_result, dict):
                parsed_result["claim_id"] = claim_id
                parsed_result["source"] = "orders"
                evidence = ClinicalEvidenceBundle(**parsed_result)
            else:
                evidence = parsed_result

            return {"clinical_evidence": evidence}

        except Exception as e:
            raise RuntimeError(
                f"Orders analysis failed for claim {claim_id}: {e}"
            ) from e
