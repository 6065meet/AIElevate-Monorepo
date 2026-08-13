"""Client for communicating with Azure API Management (APIM) services."""

from typing import Any

from library_ai_api_client.api_client import APIClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings

logger = setup_logging(settings.service_name)


class AzureAPIMClient:
    """Client for Azure APIM services (DNS checks, deployment requests)."""

    def __init__(self, base_url: str | None = None):
        """Initialize the Azure APIM Client.

        Args:
            base_url: Base URL for the Azure APIM service.
                     Defaults to settings.azure_dns_apim_base_url.

        """
        self.base_url = base_url or settings.azure_dns_apim_base_url
        self.client = APIClient(base_url=self.base_url)
        self.subscription_key = settings.azure_dns_apim_subscription_key
        logger.info(f"AzureAPIMClient initialized with base_url: {self.base_url}")

    async def check_dns_availability(self, dns_prefix: str) -> dict[str, Any]:
        """Check if a DNS prefix is available via Azure APIM.

        Makes a POST request to the APIM DNS check endpoint with the
        subscription key in the Ocp-Apim-Subscription-Key header and
        the record name in the JSON body.

        Args:
            dns_prefix: DNS prefix to check availability for

        Returns:
            Response JSON from the APIM endpoint.

        Raises:
            Exception: If the APIM request fails

        """
        endpoint = "/check-dns-prefix"
        headers = {
            "Ocp-Apim-Subscription-Key": self.subscription_key,
            "Content-Type": "application/json",
        }
        payload = {"recordName": dns_prefix}

        logger.debug(
            "Checking DNS availability",
            dns_prefix=dns_prefix,
            endpoint=endpoint,
        )

        try:
            response = await self.client.post(
                endpoint, data=payload, headers=headers
            )
            result = response.json()
            # Normalize APIM response: Azure returns "nameAvailable",
            # but our codebase expects "available"
            if "nameAvailable" in result and "available" not in result:
                result["available"] = result["nameAvailable"]
            logger.debug(
                "DNS availability check complete",
                dns_prefix=dns_prefix,
                result=result,
            )
            return result
        except Exception as e:
            logger.error(
                "DNS availability check failed",
                service=settings.service_name,
                dns_prefix=dns_prefix,
                error_type=type(e).__name__,
                error_message=str(e),
                exc_info=True,
            )
            raise

    async def suggest_alternatives(
        self, base_prefix: str, count: int = 3
    ) -> list[str]:
        """Generate available alternative DNS prefixes.

        Appends incrementing numbers (-1, -2, -3, etc.) to the base prefix
        and checks each for availability.

        Args:
            base_prefix: Base DNS prefix to generate alternatives from
            count: Number of alternatives to generate (default: 3)

        Returns:
            List of available alternative DNS prefixes

        """
        alternatives = []
        attempt = 1
        max_attempts = 10  # Safety limit

        logger.debug(
            "Generating DNS prefix alternatives",
            base_prefix=base_prefix,
            requested_count=count,
        )

        while len(alternatives) < count and attempt <= max_attempts:
            candidate = f"{base_prefix}-{attempt}"

            try:
                result = await self.check_dns_availability(candidate)
                if result.get("available", False):
                    alternatives.append(candidate)
                    logger.debug(
                        "Found available alternative",
                        candidate=candidate,
                        alternatives_count=len(alternatives),
                    )
            except Exception as e:
                logger.warning(
                    "Failed to check alternative",
                    candidate=candidate,
                    error=str(e),
                )

            attempt += 1

        logger.debug(
            "DNS prefix alternatives generated",
            base_prefix=base_prefix,
            alternatives_count=len(alternatives),
            attempts=attempt - 1,
        )

        return alternatives

    async def create_deployment_request(
        self, payload: dict[str, Any]
    ) -> dict[str, Any]:
        """Submit a deployment request via Azure APIM.

        Args:
            payload: Deployment request body with fields:
                customer, environment, location, dns_prefix,
                tag, scenario, elasticsearch, tenstorrent, lab.

        Returns:
            Response JSON from the APIM endpoint.

        Raises:
            Exception: If the APIM request fails.

        """
        endpoint = "/deployment-request"
        headers = {
            "Ocp-Apim-Subscription-Key": self.subscription_key,
            "Content-Type": "application/json",
        }

        logger.debug(
            "Submitting deployment request",
            customer=payload.get("customer"),
            environment=payload.get("environment"),
        )

        try:
            response = await self.client.post(
                endpoint, data=payload, headers=headers
            )
            result = response.json()
            logger.info(
                "Deployment request submitted",
                customer=payload.get("customer"),
                environment=payload.get("environment"),
                result=result,
            )
            return result
        except Exception as e:
            logger.error(
                "Deployment request failed",
                service=settings.service_name,
                customer=payload.get("customer"),
                error_type=type(e).__name__,
                error_message=str(e),
                exc_info=True,
            )
            raise


# Global client instance
apim_client = AzureAPIMClient()


def get_apim_client() -> AzureAPIMClient:
    """FastAPI dependency for getting AzureAPIMClient instance.

    Returns:
        Configured AzureAPIMClient instance

    """
    return apim_client
