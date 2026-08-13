"""Unified client for Service-AI-Claim API."""

from typing import Any, Optional

from httpx import HTTPStatusError, RequestError, TimeoutException, USE_CLIENT_DEFAULT
from library_ai_api_client.api_client import APIClient
from library_ai_logging.logging_config import setup_logging

from library_ai_claim_client.core.config import settings
from library_ai_claim_client.models import CreateNoteRequest, CreateNoteResponse

try:
    from pydantic_generated_models.claims import Claim
except ModuleNotFoundError as e:
    if getattr(e, "name", "").startswith("pydantic_generated_models"):
        try:
            from pydantic_scripts.generate_pydantic_models import (
                main as generate_pydantic_models,
            )

            generate_pydantic_models()
            from pydantic_generated_models.claims import Claim
        except Exception as exc:
            raise ImportError(
                "Generated models are unavailable. Ensure "
                "'library-ai-pydantic-model-generator' is installed and run "
                "'poetry run generate-pydantic-models'."
            ) from exc
    else:
        raise


class ClaimServiceUnavailable(Exception):
    """Raised when claim service is unavailable due to connection or timeout errors."""


class ClaimServiceClient:
    """Async client for communicating with Service-AI-Claim endpoints."""

    def __init__(self, timeout: Optional[int] = USE_CLIENT_DEFAULT):
        self.logger = setup_logging()
        self.client = APIClient(base_url=settings.CLAIM_SERVICE_URL)
        self.timeout = timeout

    async def _request(
        self,
        method: str,
        endpoint: str,
        *,
        timeout: Optional[int] = USE_CLIENT_DEFAULT,
        parse_json: bool = True,
        **kwargs: Any,
    ) -> Any:
        request_timeout = self.timeout if timeout is USE_CLIENT_DEFAULT else timeout

        try:
            self.logger.debug(f"{method.upper()} {endpoint} | Payload: {kwargs}")
            http_method = getattr(self.client, method)
            response = await http_method(endpoint, timeout=request_timeout, **kwargs)
            self.logger.debug(f"Response status: {response.status_code}")
            return response.json() if parse_json else response.text
        except (TimeoutException, RequestError) as exc:
            self.logger.error(f"Claim service request failed: {exc}")
            raise ClaimServiceUnavailable(f"Failed to contact {endpoint}") from exc
        except HTTPStatusError as exc:
            self.logger.error(
                f"HTTP error on {method.upper()} {endpoint}: {exc.response.text}"
            )
            raise

    async def upsert_claim(
        self,
        claim: Claim | dict[str, Any],
        *,
        timeout: Optional[int] = USE_CLIENT_DEFAULT,
    ) -> dict[str, Any]:
        """Create or update a claim."""
        if hasattr(claim, "model_dump"):
            payload = claim.model_dump(mode="json", exclude_none=True)
        else:
            payload = claim

        return await self._request(
            "put",
            "/api/v1/claims",
            data=payload,
            timeout=timeout,
        )

    async def create_claim_note(
        self,
        claim_id: str,
        note_request: CreateNoteRequest | dict[str, Any],
        *,
        timeout: Optional[int] = USE_CLIENT_DEFAULT,
    ) -> CreateNoteResponse:
        """Create a claim note for a claim identifier."""
        if hasattr(note_request, "model_dump"):
            payload = note_request.model_dump(mode="json", by_alias=True)
        else:
            payload = CreateNoteRequest.model_validate(note_request).model_dump(
                mode="json", by_alias=True
            )

        response = await self._request(
            "post",
            f"/api/v1/claims/{claim_id}/notes",
            data=payload,
            timeout=timeout,
        )
        return CreateNoteResponse.model_validate(response)

    async def get_health(self, *, timeout: Optional[int] = USE_CLIENT_DEFAULT) -> dict:
        """Get service health status."""
        return await self._request("get", "/health", timeout=timeout)

    async def get_metrics(self, *, timeout: Optional[int] = USE_CLIENT_DEFAULT) -> str:
        """Get Prometheus metrics text."""
        return await self._request(
            "get",
            "/metrics",
            timeout=timeout,
            parse_json=False,
        )

    async def close(self) -> None:
        """Gracefully close the underlying HTTP client."""
        await self.client.close()
