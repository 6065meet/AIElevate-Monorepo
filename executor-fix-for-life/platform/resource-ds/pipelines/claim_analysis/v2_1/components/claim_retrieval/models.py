"""Pydantic models for ClaimRetrieval component.

This component primarily returns dictionaries, but this module
can be used for future structured outputs if needed.
"""

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, Field


# Currently ClaimRetrieval returns raw dicts, but we can define
# structured models here if needed for future enhancements

class WorkingMemory(BaseModel):
    """Optional structured model for working memory (currently returned as dict)."""
    
    model_config = ConfigDict(extra="allow")
    
    service_lines: List[Dict[str, Any]] = Field(
        ...,
        description="Array of service lines with submission and remittance data"
    )
    dap: str = Field(..., description="Diagnosis/Assessment/Plan clinical data")
    orders: str = Field(..., description="Clinical orders data")
    phys_ex: str = Field(..., description="Physical exam history")
    hopi: str = Field(..., description="History of present illness")
    procedures: List[str] = Field(..., description="Unique CPT codes with descriptions")
    loop2000s: Any = Field(..., description="Loop 2000s data from 837")
    original_837: Any = Field(..., description="Original 837 data")
    person_id: str = Field(..., description="Patient person ID")
    practice_id: str = Field(..., description="Practice ID")
    claim_id_nbr: str = Field(..., description="Claim ID number")
    service_date: str = Field(..., description="Service date")
