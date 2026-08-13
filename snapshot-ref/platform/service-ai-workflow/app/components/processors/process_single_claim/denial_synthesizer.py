"""Processor component for denial reason synthesis using structured LLM outputs."""

import json
from typing import Any

from haystack.components.builders import PromptBuilder
from haystack.dataclasses import ChatMessage

from app.components.llm.thinking_budget_generator import TwoStepToolThinkGenerator
from app.components.prompts import DenialSynthesisPrompts
from app.models.denial import Denial
from app.observability import described_component as component

# Load prompts
_prompts = DenialSynthesisPrompts()


@component
class DenialSynthesizerNode:
    """Node to synthesize denial reasons from claim and remittance data.

    Uses a structured LLM with thinking capability to analyze claim denials,
    normalize payer messaging, and identify root causes for both claim-level
    and service-line-level denials.

    This component composes:
      - PromptBuilder to construct the user prompt from working memory
      - TwoStepToolThinkGenerator to call the LLM with structured output
      - DenialOutputFormatter to validate and format the result
    """

    def __init__(
        self,
        llm_generator: TwoStepToolThinkGenerator | None = None,
    ) -> None:
        """Initialize the denial synthesizer node.

        Args:
            llm_generator: Optional TwoStepToolThinkGenerator instance.
                          If not provided, a new instance will be created.

        """
        self.llm_generator = llm_generator or TwoStepToolThinkGenerator()
        self.prompt_builder = PromptBuilder(template=_prompts.user_template)
        self.output_formatter = DenialOutputFormatter()

    @component.output_types(denial=Denial)
    def run(
        self,
        claim_id: str,
        working_memory: dict[str, Any],
        think_budget: int = 512,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Synthesize denial information for a claim.

        This component only supports async execution. Use run_async() instead.
        """
        raise NotImplementedError(
            "DenialSynthesizerNode only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(denial=Denial)
    async def run_async(
        self,
        claim_id: str,
        working_memory: dict[str, Any],
        think_budget: int = 512,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Async variant to synthesize denial information for a claim.

        Args:
            claim_id: The ID of the claim being analyzed.
            working_memory: The working memory object containing claim,
                           service line, and remittance data.
            think_budget: Token budget for the thinking phase. Defaults to 512.
            temperature: LLM temperature for output generation. Defaults to 0.0.

        Returns:
            Dictionary containing the structured denial analysis under the "denial" key.

        Raises:
            ValueError: If working_memory is empty or missing required fields.
            RuntimeError: If the LLM fails to generate a valid structured response.

        """
        llm_result = await self._synthesize_denial_with_llm_async(
            working_memory, think_budget, temperature
        )

        # Format and validate the output using asynchronous formatter
        denial_result = await self.output_formatter.run_async(
            claim_id=claim_id,
            parsed_result=llm_result.get("parsed_result"),
        )
        return denial_result

    async def _synthesize_denial_with_llm_async(
        self,
        working_memory: dict[str, Any],
        think_budget: int,
        temperature: float,
    ) -> dict[str, Any]:
        """Call the LLM to synthesize denial information.

        Args:
            working_memory: The working memory object containing claim,
                           service line, and remittance data.
            think_budget: Token budget for the thinking phase.
            temperature: LLM temperature for output generation.

        Returns:
            Dictionary containing the raw LLM result with "parsed_result" key.

        Raises:
            ValueError: If working_memory is empty or missing required fields.
            RuntimeError: If the LLM fails to generate a valid structured response.

        """
        if not working_memory:
            raise ValueError("working_memory cannot be empty")

        try:
            # Build user prompt from template and working memory
            svc_lines = working_memory.get("service_lines", [])
            service_lines_json = json.dumps(svc_lines, default=str)
            user_prompt = self.prompt_builder.run(service_lines_json=service_lines_json)

            # Build messages for the two-step generator
            messages = [
                ChatMessage.from_system(_prompts.system),
                ChatMessage.from_user(user_prompt["prompt"]),
            ]

            # Get the JSON schema for the Denial model
            schema = Denial.model_json_schema()

            # Call the async LLM generator
            result = await self.llm_generator.run_async(
                messages=messages,
                schema=schema,
                think_budget=think_budget,
                temperature=temperature,
            )

            return result

        except Exception as e:
            raise RuntimeError(f"Denial synthesis LLM call failed: {e}") from e


@component
class DenialOutputFormatter:
    """Component to format and validate denial synthesis LLM output.

    Ensures the LLM output conforms to the Denial model schema and
    includes the claim_id in the final result.
    """

    @component.output_types(denial=Denial)
    def run(
        self,
        claim_id: str,
        parsed_result: Any,
    ) -> dict[str, Any]:
        """Format and validate the denial synthesis output.

        Args:
            claim_id: The claim ID to associate with this denial analysis.
            parsed_result: The parsed result from the LLM (dict or Denial instance).

        Returns:
            Dictionary containing the validated Denial object under the "denial" key.

        Raises:
            ValueError: If the parsed result is empty or invalid.

        """
        return self._format_denial(claim_id, parsed_result)

    @component.output_types(denial=Denial)
    async def run_async(
        self,
        claim_id: str,
        parsed_result: Any,
    ) -> dict[str, Any]:
        """Async variant to format and validate the denial synthesis output.

        Args:
            claim_id: The claim ID to associate with this denial analysis.
            parsed_result: The parsed result from the LLM (dict or Denial instance).

        Returns:
            Dictionary containing the validated Denial object under the "denial" key.

        Raises:
            ValueError: If the parsed result is empty or invalid.

        """
        return self._format_denial(claim_id, parsed_result)

    def _format_denial(
        self,
        claim_id: str,
        parsed_result: Any,
    ) -> dict[str, Any]:
        """Format and validating denial output.

        Args:
            claim_id: The claim ID to associate with this denial analysis.
            parsed_result: The parsed result from the LLM (dict or Denial instance).

        Returns:
            Dictionary containing the validated Denial object under the "denial" key.

        Raises:
            ValueError: If the parsed result is empty or invalid.

        """
        if not parsed_result:
            raise ValueError("Parsed result cannot be empty")

        try:
            # Ensure we have a Denial instance with claim_id set
            if isinstance(parsed_result, dict):
                parsed_result["claim_id"] = claim_id
                denial = Denial(**parsed_result)
            elif isinstance(parsed_result, Denial):
                # Update claim_id if needed
                parsed_result.claim_id = claim_id
                denial = parsed_result
            else:
                raise ValueError(
                    f"Expected dict or Denial instance, got {type(parsed_result)}"
                )

            return {"denial": denial}

        except ValueError as e:
            raise e
        except Exception as e:
            raise ValueError(
                f"Failed to format denial output for claim {claim_id}: {e}"
            ) from e
