"""Data models for the chargemaster pipeline."""

from pydantic import BaseModel
from pydantic_generated_models.contract_standard_charge import ContractStandardCharge


class StandardChargeList(BaseModel):
    """Data model for a list of standard charge entries in the chargemaster."""

    charges: list["ContractStandardCharge"]
