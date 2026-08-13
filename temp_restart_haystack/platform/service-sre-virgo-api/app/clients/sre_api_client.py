"""SRE API client protocol and stub implementation.

Defines the interface for granting/revoking/querying temporary production access.
Phase 13 (SREA-03) will replace the hardcoded stub with a real SRE API client.
To swap: replace `SREAPIClientStub()` with the real client on the module-level
instance line.
"""

from dataclasses import dataclass
from typing import Protocol

from library_ai_api_client.api_client import APIClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings

logger = setup_logging(settings.service_name)


@dataclass
class GrantResult:
    """Result of a grant_access call."""

    success: bool = False
    access_id: str | None = None
    error: str | None = None
    expires_at: str | None = None


class SREAPIClientProtocol(Protocol):
    """Protocol defining the SRE API client interface.

    Downstream phases (10, 11, 13) depend on these three methods.
    Structural subtyping — implementations do not need to explicitly inherit this class.
    """

    async def grant_access(
        self,
        customer: str,
        environment: str,
        location: str,
        requester_email: str,
    ) -> GrantResult:
        """Notify SRE platform to grant temporary production access.

        Args:
            customer: Tenant platform_id (e.g. "ailevate-prod").
            environment: Deployment environment (e.g. "Production").
            location: Azure region code (e.g. "eastus2").
            requester_email: Email of the user receiving access.

        Returns:
            GrantResult with success=True on success,
            or success=False with error message on failure.

        """
        ...

    async def revoke_access(
        self,
        customer: str,
        environment: str,
        location: str,
        requester_email: str,
    ) -> bool:
        """Notify SRE platform to revoke temporary production access.

        Args:
            customer: Tenant platform_id (e.g. "ailevate-prod").
            environment: Deployment environment (e.g. "Production").
            location: Azure region code (e.g. "eastus2").
            requester_email: Email of the user whose access is revoked.

        Returns:
            True if revocation was successful, False otherwise.

        """
        ...

    async def get_access_status(self, access_id: str) -> str:
        """Query the current status of an access grant.

        Args:
            access_id: Identifier of the access grant to query.

        Returns:
            Status string (e.g., "ACTIVE", "EXPIRED", "REVOKED").

        """
        ...


class SREAPIClientStub:
    """Stub SRE API client that returns instant success responses.

    Used for end-to-end workflow development while the real SRE API contract
    is being finalized. No artificial delays or error simulation — all methods
    return success immediately.

    Phase 13 (SREA-03) will replace the module-level instance with a real client.
    """

    async def grant_access(
        self,
        customer: str,
        environment: str,
        location: str,
        requester_email: str,
    ) -> GrantResult:
        """Grant access stub — returns instant success."""
        logger.info(
            "SRE stub: grant_access called",
            customer=customer,
            environment=environment,
            requester_email=requester_email,
        )
        return GrantResult(success=True)

    async def revoke_access(
        self,
        customer: str,
        environment: str,
        location: str,
        requester_email: str,
    ) -> bool:
        """Revoke access stub — always returns True."""
        logger.info(
            "SRE stub: revoke_access called",
            customer=customer,
            environment=environment,
            requester_email=requester_email,
        )
        return True

    async def get_access_status(self, access_id: str) -> str:
        """Get access status stub — always returns ACTIVE."""
        logger.info("SRE stub: get_access_status called", access_id=access_id)
        return "ACTIVE"


class SREAPIClientReal:
    """SRE API client calling the Azure APIM break-the-glass endpoint.

    POSTs grant/revoke notifications to the SRE platform when BTG access
    is approved or closed. Reuses the same APIM base URL and subscription
    key as the DNS availability check.
    """

    def __init__(self) -> None:
        self._client = APIClient(base_url=settings.azure_dns_apim_base_url)
        self._subscription_key = settings.azure_dns_apim_subscription_key

    def _headers(self) -> dict[str, str]:
        return {
            "Ocp-Apim-Subscription-Key": self._subscription_key,
            "Content-Type": "application/json",
        }

    async def grant_access(
        self,
        customer: str,
        environment: str,
        location: str,
        requester_email: str,
    ) -> GrantResult:
        """POST break-the-glass grant action to the SRE APIM endpoint."""
        payload = {
            "customer": customer,
            "environment": environment,
            "location": location,
            "action": "grant",
            "requester": requester_email,
        }
        try:
            await self._client.post(
                "/break-the-glass", data=payload, headers=self._headers()
            )
            logger.info(
                "SRE grant_access succeeded",
                customer=customer,
                environment=environment,
                requester_email=requester_email,
            )
            return GrantResult(success=True)
        except Exception as e:
            logger.error(
                "SRE grant_access failed",
                customer=customer,
                environment=environment,
                error_type=type(e).__name__,
                error_message=str(e),
                exc_info=True,
            )
            return GrantResult(success=False, error=str(e))

    async def revoke_access(
        self,
        customer: str,
        environment: str,
        location: str,
        requester_email: str,
    ) -> bool:
        """POST break-the-glass revoke action to the SRE APIM endpoint."""
        payload = {
            "customer": customer,
            "environment": environment,
            "location": location,
            "action": "revoke",
            "requester": requester_email,
        }
        try:
            await self._client.post(
                "/break-the-glass", data=payload, headers=self._headers()
            )
            logger.info(
                "SRE revoke_access succeeded",
                customer=customer,
                environment=environment,
                requester_email=requester_email,
            )
            return True
        except Exception as e:
            logger.error(
                "SRE revoke_access failed",
                customer=customer,
                environment=environment,
                error_type=type(e).__name__,
                error_message=str(e),
                exc_info=True,
            )
            return False

    async def get_access_status(self, access_id: str) -> str:
        """Status polling not supported by SRE API."""
        logger.debug("SRE status check not implemented", access_id=access_id)
        return "UNKNOWN"


# Module-level client instance. Swap SREAPIClientReal() for SREAPIClientStub()
# in local dev if needed — no env-configurable toggle by design.
sre_api_client: SREAPIClientProtocol = SREAPIClientReal()


def get_sre_api_client() -> SREAPIClientProtocol:
    """FastAPI dependency for SRE API client."""
    return sre_api_client
