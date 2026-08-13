"""DNS validation endpoints for tenant creation wizard."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from library_ai_logging import setup_logging
from pydantic import BaseModel, Field, field_validator

from app.clients.azure_apim_client import AzureAPIMClient, get_apim_client
from app.core.config import settings
from app.utils.text_transforms import is_dns_prefix_valid

logger = setup_logging(settings.service_name)

router = APIRouter(prefix="/dns", tags=["DNS Validation"])


class DNSValidateRequest(BaseModel):
    """Request model for DNS prefix validation."""

    dns_prefix: str = Field(..., min_length=3, max_length=63)

    @field_validator("dns_prefix")
    @classmethod
    def validate_dns_prefix_format(cls, v: str) -> str:
        """Validate DNS prefix format and reserved words.

        Args:
            v: DNS prefix to validate

        Returns:
            Validated DNS prefix

        Raises:
            ValueError: If DNS prefix is invalid

        """
        is_valid, error_message = is_dns_prefix_valid(v)
        if not is_valid:
            raise ValueError(error_message)
        return v


class DNSValidateResponse(BaseModel):
    """Response model for DNS prefix validation."""

    dns_prefix: str
    available: bool
    error: str | None = None
    alternatives: list[str] = []


@router.post(
    "/validate",
    response_model=DNSValidateResponse,
    summary="Validate DNS prefix availability",
    description="""Validate DNS prefix format and check availability via Azure APIM.

**Validation rules:**
- Length: 3-63 characters
- Start with lowercase letter
- End with lowercase letter or digit
- Only lowercase letters, digits, and hyphens
- Not in reserved words list

**Reserved prefixes:** api, admin, www, mail, smtp, ftp, test, staging, prod,
production, dev, development, internal, localhost, example, demo, sandbox

**Response:**
- If available: returns `available: true`
- If taken: returns `available: false` with suggested alternatives
- If invalid format: returns 422 error with validation details
- If Azure APIM service unavailable: returns 502 error
    """,
)
async def validate_dns_prefix(
    request: DNSValidateRequest,
    apim_client: Annotated[AzureAPIMClient, Depends(get_apim_client)],
) -> DNSValidateResponse:
    """Validate DNS prefix availability.

    Step 1: Format and reserved word validation (handled by Pydantic validator)
    Step 2: Check availability via Azure APIM
    Step 3: Generate alternatives if taken

    Args:
        request: DNS validation request with dns_prefix
        apim_client: Azure APIM client for availability checks

    Returns:
        DNS validation response with availability status and alternatives

    Raises:
        HTTPException: 422 for invalid format, 502 for upstream service failure

    """
    dns_prefix = request.dns_prefix

    logger.info(
        "DNS validation request received",
        dns_prefix=dns_prefix,
    )

    # Step 2: Check availability via Azure APIM
    try:
        apim_result = await apim_client.check_dns_availability(dns_prefix)
        is_available = apim_result.get("available", False)

        logger.info(
            "DNS availability check complete",
            dns_prefix=dns_prefix,
            available=is_available,
        )

        # Step 3: If taken, generate alternatives
        if not is_available:
            alternatives = await apim_client.suggest_alternatives(
                dns_prefix, count=3
            )
            logger.info(
                "Generated DNS alternatives",
                dns_prefix=dns_prefix,
                alternatives=alternatives,
            )
            return DNSValidateResponse(
                dns_prefix=dns_prefix,
                available=False,
                alternatives=alternatives,
            )

        # Step 4: If available, return success
        return DNSValidateResponse(
            dns_prefix=dns_prefix,
            available=True,
        )

    except Exception as e:
        logger.error(
            "DNS availability check failed",
            dns_prefix=dns_prefix,
            error_type=type(e).__name__,
            error_message=str(e),
            exc_info=True,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="DNS availability check service unavailable",
        ) from e
