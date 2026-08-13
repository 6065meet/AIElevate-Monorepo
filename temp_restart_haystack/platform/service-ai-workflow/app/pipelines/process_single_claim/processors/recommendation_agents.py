"""Processor components for claim-level remediation and recommendation agents."""

import json
from typing import Any

from haystack.components.builders import PromptBuilder
from haystack.dataclasses import ChatMessage

from app.components.llm.thinking_budget_generator import TwoStepToolThinkGenerator
from app.models.recommendation import (
    ClaimFrontendRecommendation,
    FinalServiceLineRecommendations,
    Updated837,
)
from app.observability import described_component as component
from app.pipelines.process_single_claim.prompts.recommendation import (
    FinalServiceLineRecommendationsPrompts,
    RecToFrontendPrompts,
    Update837Prompts,
)

# Load prompts
_final_recs_prompts = FinalServiceLineRecommendationsPrompts()
_update_837_prompts = Update837Prompts()
_rec_to_frontend_prompts = RecToFrontendPrompts()


@component
class FinalServiceLineRecommendationsAgentNode:
    """Node that produces final one-sentence recommendations per service line.

    Takes an array of service line analyses and produces a structured list
    of final recommendations (service_line_id + instruction pairs).
    """

    def __init__(
        self,
        llm_generator: TwoStepToolThinkGenerator | None = None,
    ) -> None:
        """Initialize the final recommendations agent node.

        Args:
            llm_generator: Optional TwoStepToolThinkGenerator instance.
                          If not provided, a new instance will be created.

        """
        self.llm_generator = llm_generator or TwoStepToolThinkGenerator()
        self.prompt_builder = PromptBuilder(template=_final_recs_prompts.user_template)

    @component.output_types(recommendations=FinalServiceLineRecommendations)
    def run(
        self,
        service_line_data: list[dict[str, Any]] | dict[str, Any],
        think_budget: int = 512,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Produce final recommendations for all service lines.

        This is a synchronous stub. Use run_async() for actual execution.

        Raises:
            NotImplementedError: Always. Use run_async() instead.

        """
        raise NotImplementedError(
            "FinalServiceLineRecommendationsAgentNode only supports async execution. "
            "Use run_async() instead."
        )

    @component.output_types(recommendations=FinalServiceLineRecommendations)
    async def run_async(
        self,
        service_line_data: list[dict[str, Any]] | dict[str, Any],
        think_budget: int = 512,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Produce final recommendations for all service lines.

        Args:
            service_line_data: Array of service line analysis objects.
            think_budget: Token budget for thinking phase. Defaults to 512.
            temperature: LLM temperature. Defaults to 0.0.

        Returns:
            Dictionary containing FinalServiceLineRecommendations under "recommendations" key.

        Raises:
            ValueError: If inputs are invalid.

        """  # noqa: E501
        # Serialize service line data for display
        if isinstance(service_line_data, list):
            data_json = json.dumps(service_line_data, ensure_ascii=False, indent=2)
        elif hasattr(service_line_data, "model_dump_json"):
            data_json = service_line_data.model_dump_json(ensure_ascii=False, indent=2)
        else:
            data_json = json.dumps(service_line_data, ensure_ascii=False, indent=2)

        # Build user prompt
        user_prompt = self.prompt_builder.run(service_line_data=data_json)

        # Create messages for LLM
        messages = [
            ChatMessage.from_system(_final_recs_prompts.system),
            ChatMessage.from_user(user_prompt["prompt"]),
        ]

        # Get schema for structured output
        schema = FinalServiceLineRecommendations.model_json_schema()

        # Call LLM with structured output (async method)
        result = await self.llm_generator.run_async(
            messages=messages,
            schema=schema,
            think_budget=think_budget,
            temperature=temperature,
        )

        # Extract and validate response
        response_data = result.get("parsed_result")
        if not response_data:
            raise ValueError("Final recommendations agent returned empty response")

        # Create recommendations from parsed result
        if isinstance(response_data, dict):
            recommendations = FinalServiceLineRecommendations(**response_data)
        else:
            recommendations = response_data

        return {"recommendations": recommendations}


@component
class Update837AgentNode:
    """Node that updates the original 837 document with recommendations.

    Takes final service line recommendations and the original 837 claim document,
    applies the recommended changes to the 837, and returns the updated document.
    """

    def __init__(
        self,
        llm_generator: TwoStepToolThinkGenerator | None = None,
    ) -> None:
        """Initialize the update 837 agent node.

        Args:
            llm_generator: Optional TwoStepToolThinkGenerator instance.
                          If not provided, a new instance will be created.

        """
        self.llm_generator = llm_generator or TwoStepToolThinkGenerator()
        self.prompt_builder = PromptBuilder(template=_update_837_prompts.user_template)

    @component.output_types(updated_837=Updated837)
    def run(
        self,
        final_recommendations: FinalServiceLineRecommendations | dict[str, Any],
        original_837: str = "",
        think_budget: int = 512,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Update the 837 document with recommended changes.

        This is a synchronous stub. Use run_async() for actual execution.

        Raises:
            NotImplementedError: Always. Use run_async() instead.

        """
        raise NotImplementedError(
            "Update837AgentNode only supports async execution. Use run_async() instead."
        )

    @component.output_types(updated_837=Updated837)
    async def run_async(
        self,
        final_recommendations: FinalServiceLineRecommendations | dict[str, Any],
        original_837: str = "",
        think_budget: int = 512,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Update the 837 document with recommended changes.

        Args:
            final_recommendations: Structured final recommendations for each service line.
            original_837: The original 837 claim document text.
            think_budget: Token budget for thinking phase. Defaults to 512.
            temperature: LLM temperature. Defaults to 0.0.

        Returns:
            Dictionary containing Updated837 under "updated_837" key.

        Raises:
            ValueError: If inputs are invalid.

        """  # noqa: E501
        # Serialize recommendations for display
        if hasattr(final_recommendations, "model_dump_json"):
            recs_json = final_recommendations.model_dump_json(
                ensure_ascii=False, indent=2
            )
        else:
            recs_json = json.dumps(final_recommendations, ensure_ascii=False, indent=2)

        # Build user prompt
        user_prompt = self.prompt_builder.run(
            final_recommendations_json=recs_json,
            original_837=original_837,
        )

        # Create messages for LLM
        messages = [
            ChatMessage.from_system(_update_837_prompts.system),
            ChatMessage.from_user(user_prompt["prompt"]),
        ]

        # Get schema for structured output
        schema = Updated837.model_json_schema()

        # Call LLM with structured output (async method)
        result = await self.llm_generator.run_async(
            messages=messages,
            schema=schema,
            think_budget=think_budget,
            temperature=temperature,
        )

        # Extract and validate response
        response_data = result.get("parsed_result")
        if not response_data:
            raise ValueError("Update 837 agent returned empty response")

        # Create Updated837 from parsed result
        if isinstance(response_data, dict):
            updated_837 = Updated837(**response_data)
        else:
            updated_837 = response_data

        return {"updated_837": updated_837}


@component
class RecToFrontendAgentNode:
    """Node that creates claim-level recommendations for the frontend.

    Takes service line analyses and produces a claim-level summary with
    instructions, rationale, confidence score, and overall summary.
    """

    def __init__(
        self,
        llm_generator: TwoStepToolThinkGenerator | None = None,
    ) -> None:
        """Initialize the rec to frontend agent node.

        Args:
            llm_generator: Optional TwoStepToolThinkGenerator instance.
                          If not provided, a new instance will be created.

        """
        self.llm_generator = llm_generator or TwoStepToolThinkGenerator()
        self.prompt_builder = PromptBuilder(
            template=_rec_to_frontend_prompts.user_template
        )

    @component.output_types(frontend_recommendation=ClaimFrontendRecommendation)
    def run(
        self,
        service_line_data: list[dict[str, Any]] | dict[str, Any],
        think_budget: int = 256,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Create claim-level frontend recommendations.

        This is a synchronous stub. Use run_async() for actual execution.

        Raises:
            NotImplementedError: Always. Use run_async() instead.

        """
        raise NotImplementedError(
            "RecToFrontendAgentNode only supports async execution. "
            "Use run_async() instead."
        )

    @component.output_types(frontend_recommendation=ClaimFrontendRecommendation)
    async def run_async(
        self,
        service_line_data: list[dict[str, Any]] | dict[str, Any],
        think_budget: int = 256,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Create claim-level frontend recommendations.

        Args:
            service_line_data: Array of service line analysis objects.
            think_budget: Token budget for thinking phase. Defaults to 256.
            temperature: LLM temperature. Defaults to 0.0.

        Returns:
            Dictionary containing ClaimFrontendRecommendation under "frontend_recommendation" key.

        Raises:
            ValueError: If inputs are invalid.

        """  # noqa: E501
        # Serialize service line data for display
        if isinstance(service_line_data, list):
            data_json = json.dumps(service_line_data, ensure_ascii=False, indent=2)
        elif hasattr(service_line_data, "model_dump_json"):
            data_json = service_line_data.model_dump_json(ensure_ascii=False, indent=2)
        else:
            data_json = json.dumps(service_line_data, ensure_ascii=False, indent=2)

        # Build user prompt
        user_prompt = self.prompt_builder.run(service_line_data=data_json)

        # Create messages for LLM
        messages = [
            ChatMessage.from_system(_rec_to_frontend_prompts.system),
            ChatMessage.from_user(user_prompt["prompt"]),
        ]

        # Get schema for structured output
        schema = ClaimFrontendRecommendation.model_json_schema()

        # Call LLM with structured output (async method)
        result = await self.llm_generator.run_async(
            messages=messages,
            schema=schema,
            think_budget=think_budget,
            temperature=temperature,
        )

        # Extract and validate response
        response_data = result.get("parsed_result")
        if not response_data:
            raise ValueError("Rec to frontend agent returned empty response")

        # Create ClaimFrontendRecommendation from parsed result
        if isinstance(response_data, dict):
            frontend_recommendation = ClaimFrontendRecommendation(**response_data)
        else:
            frontend_recommendation = response_data

        return {"frontend_recommendation": frontend_recommendation}
