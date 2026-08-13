"""Data models for the chargemaster pipeline."""

from pydantic import BaseModel
from pydantic_generated_models.contract_standard_charge import ContractStandardCharge
from pydantic_generated_models.truepay_contract import TruepayContract


class StandardChargeList(BaseModel):
    """Data model for a list of standard charge entries in the chargemaster."""

    charges: list["ContractStandardCharge"]


class ContractList(BaseModel):
    """Data model for a list of contracts."""

    contracts: list["TruepayContract"]
