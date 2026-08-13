"""Async Athena athenaOne REST client."""

from __future__ import annotations

from collections.abc import AsyncIterator, Awaitable, Callable
from typing import Any, TypeVar

from httpx import Auth, HTTPStatusError, Timeout
from library_ai_api_client.api_client import APIClient
from library_ai_logging.logging_config import setup_logging
from pydantic import BaseModel

from library_ai_athena_api.exceptions import (
    AthenaEntitlementError,
    AthenaNotFoundError,
)
from library_ai_athena_api.models import (
    AthenaBaseModel,
    AthenaClaim,
    AthenaClaimNote,
    AthenaClaimTransaction,
    AthenaDepartment,
    AthenaInsurance,
    AthenaPagedResponse,
    AthenaPatient,
    AthenaPatientOutstandingClaims,
    AthenaProvider,
    AthenaQueryParams,
    ChangedClaimsQueryParams,
    ClaimNotesQueryParams,
    ClaimsQueryParams,
    CreateClaimNoteRequest,
    DepartmentsQueryParams,
    PatientInsurancesQueryParams,
    PatientOutstandingClaimsQueryParams,
    ProviderQueryParams,
    ensure_list,
    serialize_param_value,
)


T = TypeVar("T", bound=AthenaBaseModel)


class AthenaApiClient:
    """Async client for athenahealth athenaOne billing REST APIs."""

    def __init__(
        self,
        base_url: str,
        auth: Auth | None,
        practice_id: str | int,
        *,
        timeout: float | Timeout | None = None,
        throttle_hook: Callable[[], Awaitable[None]] | None = None,
    ) -> None:
        practice_id_text = str(practice_id).strip()
        if not practice_id_text:
            raise ValueError("practice_id is required")

        self.practice_id = practice_id_text
        self.logger = setup_logging()
        self.client = APIClient(
            base_url=base_url,
            auth=auth,
            timeout=timeout,
            throttle_hook=throttle_hook,
        )

    async def __aenter__(self) -> "AthenaApiClient":
        return self

    async def __aexit__(self, exc_type: Any, exc_val: Any, exc_tb: Any) -> None:
        await self.close()

    async def close(self) -> None:
        await self.client.close()

    def _endpoint(self, path: str) -> str:
        if path.startswith("/fhir"):
            return path
        return f"/v1/{self.practice_id}/{path.lstrip('/')}"

    async def _request_json(
        self,
        method: str,
        path: str,
        *,
        params: AthenaQueryParams | dict[str, Any] | None = None,
        data: BaseModel | dict[str, Any] | None = None,
        claim_id: str | int | None = None,
        form_encoded: bool = False,
    ) -> Any:
        endpoint = self._endpoint(path)
        request_params = self._serialize_params(params)
        request_data = self._serialize_data(data)

        try:
            http_method = getattr(self.client, method)
            if method == "post" and form_encoded:
                response = await self._post_form(endpoint, request_data)
            elif method == "post":
                response = await http_method(endpoint, data=request_data)
            else:
                response = await http_method(endpoint, params=request_params)
            return response.json()
        except HTTPStatusError as exc:
            if exc.response.status_code == 402:
                raise AthenaEntitlementError(
                    endpoint=endpoint,
                    practice_id=self.practice_id,
                    claim_id=str(claim_id) if claim_id is not None else None,
                    status_code=exc.response.status_code,
                    response_body=self._response_text(exc),
                ) from exc
            raise

    async def _post_form(
        self,
        endpoint: str,
        data: dict[str, Any] | None,
    ) -> Any:
        if hasattr(self.client, "post_form"):
            return await self.client.post_form(endpoint, data=data)
        return await self.client.post(endpoint, data=data)

    def _serialize_params(
        self,
        params: AthenaQueryParams | dict[str, Any] | None,
    ) -> dict[str, Any]:
        if params is None:
            return {}
        if isinstance(params, AthenaQueryParams):
            return params.to_params()
        return {
            key: serialize_param_value(value)
            for key, value in params.items()
            if value is not None
        }

    def _serialize_data(
        self,
        data: BaseModel | dict[str, Any] | None,
    ) -> dict[str, Any] | None:
        if data is None:
            return None
        if isinstance(data, BaseModel):
            return data.model_dump(mode="json", by_alias=True, exclude_none=True)
        return data

    def _response_text(self, exc: HTTPStatusError) -> str:
        try:
            return exc.response.text
        except Exception:  # noqa: BLE001
            return ""

    def _parse_page(
        self,
        payload: Any,
        *,
        item_key: str | tuple[str, ...],
        model_type: type[T],
        limit: int | None = None,
        offset: int | None = None,
    ) -> AthenaPagedResponse[T]:
        if isinstance(payload, dict):
            raw_items = self._items_for_key(payload, item_key)
            total_count = payload.get("totalcount")
            if raw_items == [] and total_count is None:
                raw_items = payload
        else:
            raw_items = payload
            total_count = None

        return AthenaPagedResponse[T](
            items=[model_type.model_validate(item) for item in ensure_list(raw_items)],
            totalcount=total_count,
            limit=limit,
            offset=offset,
            raw=payload,
        )

    def _items_for_key(
        self,
        payload: dict[str, Any],
        item_key: str | tuple[str, ...],
    ) -> Any:
        item_keys = (item_key,) if isinstance(item_key, str) else item_key
        for key in item_keys:
            if key in payload:
                return payload[key]
        return []

    def _parse_single(
        self,
        payload: Any,
        *,
        item_key: str,
        model_type: type[T],
        resource_name: str,
    ) -> T:
        if isinstance(payload, dict) and item_key in payload:
            items = ensure_list(payload.get(item_key))
            if not items:
                raise AthenaNotFoundError(f"No {resource_name} returned")
            return model_type.model_validate(items[0])
        if isinstance(payload, list):
            if not payload:
                raise AthenaNotFoundError(f"No {resource_name} returned")
            return model_type.model_validate(payload[0])
        return model_type.model_validate(payload)

    async def list_claims(
        self,
        query: ClaimsQueryParams | dict[str, Any] | None = None,
    ) -> AthenaPagedResponse[AthenaClaim]:
        params = self._serialize_params(query)
        payload = await self._request_json("get", "/claims", params=params)
        return self._parse_page(
            payload,
            item_key="claims",
            model_type=AthenaClaim,
            limit=params.get("limit"),
            offset=params.get("offset"),
        )

    async def iter_claim_pages(
        self,
        query: ClaimsQueryParams | dict[str, Any] | None = None,
        *,
        limit: int = 1000,
        offset: int = 0,
    ) -> AsyncIterator[AthenaPagedResponse[AthenaClaim]]:
        async for page in self._iter_offset_pages(
            self.list_claims,
            query=query,
            limit=limit,
            offset=offset,
        ):
            yield page

    async def iter_claims(
        self,
        query: ClaimsQueryParams | dict[str, Any] | None = None,
        *,
        limit: int = 1000,
        offset: int = 0,
    ) -> AsyncIterator[AthenaClaim]:
        async for page in self.iter_claim_pages(query, limit=limit, offset=offset):
            for item in page.items:
                yield item

    async def get_claim(self, claim_id: str | int) -> AthenaClaim:
        payload = await self._request_json("get", f"/claims/{claim_id}")
        return self._parse_single(
            payload,
            item_key="claims",
            model_type=AthenaClaim,
            resource_name=f"claim {claim_id}",
        )

    async def list_claim_notes(
        self,
        claim_id: str | int,
        query: ClaimNotesQueryParams | dict[str, Any] | None = None,
    ) -> AthenaPagedResponse[AthenaClaimNote]:
        params = self._serialize_params(query)
        payload = await self._request_json(
            "get",
            f"/claims/{claim_id}/claimnotes",
            params=params,
            claim_id=claim_id,
        )
        return self._parse_page(
            payload,
            item_key="claimnotes",
            model_type=AthenaClaimNote,
            limit=params.get("limit"),
            offset=params.get("offset"),
        )

    async def create_claim_note(
        self,
        claim_id: str | int,
        request: CreateClaimNoteRequest | dict[str, Any],
    ) -> dict[str, Any]:
        data = (
            request
            if isinstance(request, CreateClaimNoteRequest)
            else CreateClaimNoteRequest.model_validate(request)
        )
        payload = await self._request_json(
            "post",
            f"/claims/{claim_id}/note",
            data=data,
            claim_id=claim_id,
            form_encoded=True,
        )
        return payload if isinstance(payload, dict) else {"result": payload}

    async def list_claim_transactions(
        self,
        claim_id: str | int,
    ) -> AthenaPagedResponse[AthenaClaimTransaction]:
        payload = await self._request_json(
            "get",
            f"/claims/{claim_id}/claimtransactions",
        )
        return self._parse_page(
            payload,
            item_key="claimtransactions",
            model_type=AthenaClaimTransaction,
        )

    async def list_changed_claims(
        self,
        query: ChangedClaimsQueryParams | dict[str, Any] | None = None,
    ) -> AthenaPagedResponse[AthenaClaim]:
        params = self._serialize_params(query)
        payload = await self._request_json("get", "/claims/changed", params=params)
        return self._parse_page(
            payload,
            item_key="claims",
            model_type=AthenaClaim,
            limit=params.get("limit"),
            offset=params.get("offset"),
        )

    async def iter_changed_claim_pages(
        self,
        query: ChangedClaimsQueryParams | dict[str, Any] | None = None,
        *,
        limit: int = 1000,
        offset: int = 0,
    ) -> AsyncIterator[AthenaPagedResponse[AthenaClaim]]:
        async for page in self._iter_offset_pages(
            self.list_changed_claims,
            query=query,
            limit=limit,
            offset=offset,
        ):
            yield page

    async def iter_changed_claims(
        self,
        query: ChangedClaimsQueryParams | dict[str, Any] | None = None,
        *,
        limit: int = 1000,
        offset: int = 0,
    ) -> AsyncIterator[AthenaClaim]:
        async for page in self.iter_changed_claim_pages(
            query,
            limit=limit,
            offset=offset,
        ):
            for item in page.items:
                yield item

    async def list_departments(
        self,
        query: DepartmentsQueryParams | dict[str, Any] | None = None,
    ) -> AthenaPagedResponse[AthenaDepartment]:
        params = self._serialize_params(query)
        payload = await self._request_json("get", "/departments", params=params)
        return self._parse_page(
            payload,
            item_key="departments",
            model_type=AthenaDepartment,
            limit=params.get("limit"),
            offset=params.get("offset"),
        )

    async def iter_department_pages(
        self,
        query: DepartmentsQueryParams | dict[str, Any] | None = None,
        *,
        limit: int = 1000,
        offset: int = 0,
    ) -> AsyncIterator[AthenaPagedResponse[AthenaDepartment]]:
        async for page in self._iter_offset_pages(
            self.list_departments,
            query=query,
            limit=limit,
            offset=offset,
        ):
            yield page

    async def iter_departments(
        self,
        query: DepartmentsQueryParams | dict[str, Any] | None = None,
        *,
        limit: int = 1000,
        offset: int = 0,
    ) -> AsyncIterator[AthenaDepartment]:
        async for page in self.iter_department_pages(
            query,
            limit=limit,
            offset=offset,
        ):
            for item in page.items:
                yield item

    async def get_provider(
        self,
        provider_id: str | int,
        query: ProviderQueryParams | dict[str, Any] | None = None,
    ) -> AthenaProvider:
        payload = await self._request_json(
            "get",
            f"/providers/{provider_id}",
            params=query,
        )
        return self._parse_single(
            payload,
            item_key="providers",
            model_type=AthenaProvider,
            resource_name=f"provider {provider_id}",
        )

    async def get_patient(self, patient_id: str | int) -> AthenaPatient:
        """Return demographics for an Athena REST patient ID."""
        payload = await self._request_json("get", f"/patients/{patient_id}")
        return self._parse_single(
            payload,
            item_key="patients",
            model_type=AthenaPatient,
            resource_name=f"patient {patient_id}",
        )

    async def list_patient_insurances(
        self,
        patient_id: str | int,
        query: PatientInsurancesQueryParams | dict[str, Any] | None = None,
    ) -> AthenaPagedResponse[AthenaInsurance]:
        params = self._serialize_params(query)
        payload = await self._request_json(
            "get",
            f"/patients/{patient_id}/insurances",
            params=params,
        )
        return self._parse_page(
            payload,
            item_key="insurances",
            model_type=AthenaInsurance,
            limit=params.get("limit"),
            offset=params.get("offset"),
        )

    async def iter_patient_insurance_pages(
        self,
        patient_id: str | int,
        query: PatientInsurancesQueryParams | dict[str, Any] | None = None,
        *,
        limit: int = 1000,
        offset: int = 0,
    ) -> AsyncIterator[AthenaPagedResponse[AthenaInsurance]]:
        async for page in self._iter_offset_pages(
            lambda next_query: self.list_patient_insurances(patient_id, next_query),
            query=query,
            limit=limit,
            offset=offset,
        ):
            yield page

    async def iter_patient_insurances(
        self,
        patient_id: str | int,
        query: PatientInsurancesQueryParams | dict[str, Any] | None = None,
        *,
        limit: int = 1000,
        offset: int = 0,
    ) -> AsyncIterator[AthenaInsurance]:
        async for page in self.iter_patient_insurance_pages(
            patient_id,
            query,
            limit=limit,
            offset=offset,
        ):
            for item in page.items:
                yield item

    async def list_patient_outstanding_claims(
        self,
        patient_id: str | int,
        query: PatientOutstandingClaimsQueryParams | dict[str, Any] | None = None,
    ) -> AthenaPatientOutstandingClaims:
        params = self._serialize_params(query)
        payload = await self._request_json(
            "get",
            f"/patients/{patient_id}/claims/patientoutstanding",
            params=params,
        )
        return AthenaPatientOutstandingClaims.model_validate(payload)

    async def _iter_offset_pages(
        self,
        page_fetcher: Any,
        *,
        query: AthenaQueryParams | dict[str, Any] | None,
        limit: int,
        offset: int,
    ) -> AsyncIterator[AthenaPagedResponse[Any]]:
        if limit <= 0:
            raise ValueError("limit must be positive")
        next_offset = offset
        base_params = self._serialize_params(query)

        while True:
            params = {**base_params, "limit": limit, "offset": next_offset}
            page = await page_fetcher(params)
            yield page

            if len(page.items) < limit:
                break
            next_offset += limit
