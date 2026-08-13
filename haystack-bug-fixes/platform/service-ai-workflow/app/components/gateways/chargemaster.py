"""Component to write standard charge records to Elasticsearch."""

from library_ai_logging.logging_config import setup_logging
from pydantic import BaseModel
from pydantic_generated_models.contract_standard_charge import ContractStandardCharge

from app.components.gateways.data_service import DataServicePydanticBulkUpdater
from app.core.config import settings
from app.models.chargemaster import StandardChargeList
from app.observability import described_component as component

logger = setup_logging()


@component
class StandardChargeWriter:
    """Component to write standard charge records to Elasticsearch."""

    @component.output_types(success=list[BaseModel], failed=list[BaseModel])
    def run(self, entities: list[BaseModel]) -> dict[str, list[BaseModel]]:
        """Throw error to enforce async usage for writing to Elasticsearch."""
        raise NotImplementedError("Use run_async for asynchronous execution.")

    @component.output_types(success=list[BaseModel], failed=list[BaseModel])
    async def run_async(self, entities: list[BaseModel]) -> dict[str, list[BaseModel]]:
        """Wrap DataServicePydanticBulkUpdater to write standard charges."""
        logger.info(f"StandardChargeWriter received {len(entities)} entity/entities")

        standard_charge_writer = DataServicePydanticBulkUpdater(
            index=settings.STANDARD_CHARGE_INDEX,
        )
        success_items = []
        failed_items = []

        for entity in entities:
            result = {"success": [], "failed": []}

            if isinstance(entity, StandardChargeList):
                charges: list[BaseModel] = list(
                    filter(lambda x: isinstance(x, BaseModel), entity.charges)
                )

                logger.info(
                    f"Processing StandardChargeList: extracting "
                    f"{len(charges)} charges to write"
                )

                try:
                    result = await standard_charge_writer.run_async(charges)
                except Exception as e:
                    logger.error(f"Error writing {entity.__class__.__name__}: {e}")
                    result = {"success": [], "failed": charges}

            if isinstance(entity, ContractStandardCharge):
                logger.info("Writing single ContractStandardCharge")

                try:
                    result = await standard_charge_writer.run_async([entity])
                except Exception as e:
                    logger.error(f"Error writing {entity.__class__.__name__}: {e}")
                    result = {"success": [], "failed": [entity]}

            success_items.extend(result.get("success", []))
            failed_items.extend(result.get("failed", []))

        output = {}

        if len(success_items) > 0:
            output["success"] = success_items
            logger.info(
                f"StandardChargeWriter: {len(success_items)} charges "
                f"written successfully"
            )
        if len(failed_items) > 0:
            output["failed"] = failed_items
            logger.warning(
                f"StandardChargeWriter: {len(failed_items)} charges failed to write"
            )

        return output
