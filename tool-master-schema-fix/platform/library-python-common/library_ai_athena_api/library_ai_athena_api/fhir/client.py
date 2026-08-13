import logging
from typing import Any, AsyncIterator, Dict, List, Type, TypeVar, Optional, Union
import httpx

from library_ai_athena_api.athena_api_client import AthenaApiClient
from library_ai_athena_api.models import AthenaInsurance

from fhir.resources.R4B.encounter import Encounter
from fhir.resources.R4B.condition import Condition
from fhir.resources.R4B.procedure import Procedure
from fhir.resources.R4B.observation import Observation
from fhir.resources.R4B.coverage import Coverage
from fhir.resources.R4B.documentreference import DocumentReference
from fhir.resources.R4B.bundle import Bundle
from fhir.resources.R4B.resource import Resource

from .exceptions import (
    AthenaFHIRError,
    AthenaFHIRNotFoundError,
    AthenaFHIRValidationError,
    UnsupportedFallbackError,
)
from .ids import validate_logical_id
from .fallback import CoverageFallbackResponse

logger = logging.getLogger(__name__)

T = TypeVar("T", bound=Resource)


class AthenaFHIRClient:
    """
    Athena FHIR R4 Client wrapper.
    Uses the underlying AthenaApiClient for transport and authentication.
    """

    def __init__(self, api_client: AthenaApiClient):
        self.api = api_client
        self.practice_id = api_client.practice_id

    async def _request_fhir(
        self, method: str, path: str, params: Optional[Dict[str, Any]] = None
    ) -> Any:
        """Execute a FHIR HTTP request and handle FHIR-specific error statuses."""
        # Athena's FHIR API requires the practice context separately from the
        # REST /v1/{practice_id} path. Always use the connection's practice ID
        # so a caller cannot accidentally send a request for another practice.
        request_params = dict(params or {})
        request_params["ah-practice"] = (
            f"Organization/a-1.Practice-{self.practice_id}"
        )
        try:
            return await self.api._request_json(
                method, f"/fhir/r4{path}", params=request_params
            )
        except httpx.HTTPStatusError as e:
            if e.response.status_code == 404:
                raise AthenaFHIRNotFoundError(
                    f"FHIR resource not found at {path}"
                ) from e
            elif e.response.status_code in (400, 422):
                raise AthenaFHIRValidationError(
                    f"FHIR validation error: {e.response.text}"
                ) from e
            raise AthenaFHIRError(
                f"FHIR HTTP error {e.response.status_code}: {e.response.text}"
            ) from e
        except Exception as e:
            raise AthenaFHIRError(f"Unexpected FHIR error: {e}") from e

    async def read(self, resource_type: str, logical_id: str, model: Type[T]) -> T:
        """Read a single FHIR resource by its logical ID."""
        validate_logical_id(logical_id)
        payload = await self._request_fhir("get", f"/{resource_type}/{logical_id}")
        return model.model_validate(payload)

    async def search(
        self, resource_type: str, params: Optional[Dict[str, Any]] = None
    ) -> Bundle:
        """Search for FHIR resources and return a parsed Bundle."""
        payload = await self._request_fhir("get", f"/{resource_type}", params=params)
        return Bundle.model_validate(payload)

    async def iter_search(
        self, resource_type: str, params: Optional[Dict[str, Any]] = None
    ) -> AsyncIterator[Bundle]:
        """
        Iterate through paginated FHIR search results using `_count` and `cursor`.
        Yields `Bundle` objects.
        """
        search_params = dict(params) if params else {}
        while True:
            bundle = await self.search(resource_type, params=search_params)
            yield bundle

            # Find the next page link
            next_url = None
            if bundle.link:
                for link in bundle.link:
                    if link.relation == "next":
                        next_url = link.url
                        break

            if not next_url:
                break

            # Parse cursor from next_url (simplified; normally would use urllib.parse)
            import urllib.parse

            parsed_url = urllib.parse.urlparse(next_url)
            query_params = urllib.parse.parse_qs(parsed_url.query)

            if "cursor" not in query_params:
                break

            search_params["cursor"] = query_params["cursor"][0]
            # preserve _count if present
            if "_count" in query_params:
                search_params["_count"] = query_params["_count"][0]

    # --- Specific Resource Readers ---

    async def read_encounter(self, logical_id: str) -> Encounter:
        return await self.read("Encounter", logical_id, Encounter)

    async def read_condition(self, logical_id: str) -> Condition:
        return await self.read("Condition", logical_id, Condition)

    async def read_procedure(self, logical_id: str) -> Procedure:
        return await self.read("Procedure", logical_id, Procedure)

    async def read_observation(self, logical_id: str) -> Observation:
        return await self.read("Observation", logical_id, Observation)

    async def read_document_reference(self, logical_id: str) -> DocumentReference:
        return await self.read("DocumentReference", logical_id, DocumentReference)

    # --- Coverage & Fallback Logic ---

    async def read_coverage(
        self, logical_id: str, patient_id: Optional[str] = None
    ) -> Union[Coverage, CoverageFallbackResponse]:
        """
        Read Coverage by ID.
        If a 500 error occurs and `patient_id` is provided, fall back to the REST insurances API.
        """
        try:
            return await self.read("Coverage", logical_id, Coverage)
        except AthenaFHIRError as e:
            if "500" in str(e):
                return await self._fallback_coverage(patient_id)
            raise e

    async def search_coverage(
        self, params: Optional[Dict[str, Any]] = None
    ) -> Union[Bundle, CoverageFallbackResponse]:
        """
        Search Coverage.
        If a 500 error occurs and `patient` parameter is present, fall back to REST insurances.
        """
        try:
            return await self.search("Coverage", params=params)
        except AthenaFHIRError as e:
            if "500" in str(e):
                patient_id = params.get("patient") if params else None
                return await self._fallback_coverage(patient_id)
            raise e

    async def _fallback_coverage(
        self, patient_id: Optional[str]
    ) -> CoverageFallbackResponse:
        """Handle the Coverage 500 fallback using the REST endpoint."""
        if not patient_id:
            raise UnsupportedFallbackError(
                "Coverage endpoint returned 500, but no patient ID is available for fallback."
            )

        logger.warning(
            "FHIR Coverage 500 error encountered. Falling back to REST insurances. "
            "patient_id_provided=%s",
            patient_id is not None,
        )

        # Iterate all insurances for the patient using the REST API
        insurances: List[AthenaInsurance] = []
        async for insurance in self.api.iter_patient_insurances(patient_id=patient_id):
            insurances.append(insurance)

        return CoverageFallbackResponse(
            source="athena_rest_insurances",
            insurances=insurances,
            patient_id=patient_id,
        )
