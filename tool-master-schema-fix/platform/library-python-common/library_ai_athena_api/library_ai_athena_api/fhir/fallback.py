from typing import List, Literal
from pydantic import BaseModel, Field
from library_ai_athena_api.models import AthenaInsurance


class CoverageFallbackResponse(BaseModel):
    """
    Response returned when FHIR Coverage read/search falls back
    to the Athena REST insurances endpoint (HTTP 500 workaround).
    """

    source: Literal["athena_rest_insurances"] = "athena_rest_insurances"
    insurances: List[AthenaInsurance] = Field(default_factory=list)
    patient_id: str | int | None = None
