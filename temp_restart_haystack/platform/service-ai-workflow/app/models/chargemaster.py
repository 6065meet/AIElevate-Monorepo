"""Data models for the chargemaster pipeline."""

from pydantic import BaseModel, Field
from pydantic_generated_models.contract_standard_charge import ContractStandardCharge

from app.core.config import settings


class StandardChargeList(BaseModel):
    """Data model for a list of standard charge entries in the chargemaster."""

    charges: list["ContractStandardCharge"] = Field(
        ..., min_length=1, max_length=settings.STANDARD_CHARGE_BATCH_SIZE
    )
