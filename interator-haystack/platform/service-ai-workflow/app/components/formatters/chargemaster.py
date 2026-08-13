"""Nodes to compute standard charges."""

from haystack import component
from haystack.dataclasses import ChatMessage
from library_ai_logging.logging_config import setup_logging
from pydantic_generated_models.contract_standard_charge import ContractStandardCharge

from app.models.chargemaster import StandardChargeList

logger = setup_logging()


@component
class StandardChargeConverterNode:
    """Node to convert raw LLM output to ContractStandardCharge models."""

    @component.output_types(standard_charges=list[ContractStandardCharge])
    def run(
        self, messages: list[ChatMessage]
    ) -> dict[str, list[ContractStandardCharge]]:
        """Convert raw data dicts to ContractStandardCharge Pydantic models."""
        standard_charges: list[ContractStandardCharge] = []
        for entry in messages:
            try:
                if not entry.text:
                    continue
                charges = StandardChargeList.model_validate_json(entry.text).charges
                standard_charges += charges
            except Exception as e:
                # Log and skip invalid entries
                logger.error(f"Failed to convert entry to ContractStandardCharge: {e}")
                continue

        return {"standard_charges": standard_charges}
