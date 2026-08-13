"""Service for generating candidate tenant values based on enterprise and product."""

from typing import Annotated

from fastapi import Depends
from library_ai_logging import setup_logging

from app.clients.azure_apim_client import AzureAPIMClient, get_apim_client
from app.clients.virgo_data_client import VirgoDataClient, get_virgo_data_client
from app.core.config import settings
from app.utils.text_transforms import (
    abbreviate_product,
    is_dns_prefix_valid,
    to_kebab_case,
)

logger = setup_logging(settings.service_name)


class CandidateService:
    """Service for generating candidate tenant values."""

    def __init__(
        self, data_client: VirgoDataClient, apim_client: AzureAPIMClient
    ):
        """Initialize the candidate service.

        Args:
            data_client: VirgoDataClient instance for entity lookups
            apim_client: AzureAPIMClient instance for DNS availability checks

        """
        self.data_client = data_client
        self.apim_client = apim_client

    async def generate_candidates(
        self, enterprise_id: str, product_id: str
    ) -> dict[str, str]:
        """Generate candidate tenant values based on enterprise and product.

        Args:
            enterprise_id: Enterprise UUID
            product_id: Product UUID

        Returns:
            Dictionary with platform_name, platform_id, and dns_prefix candidates

        Raises:
            ValueError: If enterprise or product not found

        """
        logger.info(
            "Generating candidate values",
            enterprise_id=enterprise_id,
            product_id=product_id,
        )

        # Fetch enterprise
        try:
            enterprise = await self.data_client.get_entity(
                "customer_enterprise", enterprise_id
            )
        except Exception as e:
            logger.error(
                "Failed to fetch enterprise",
                enterprise_id=enterprise_id,
                error=str(e),
            )
            raise ValueError(f"Enterprise {enterprise_id} not found") from e

        # Fetch product (entity type is "tenant_product" which pluralizes to
        # "tenantproducts")
        try:
            product = await self.data_client.get_entity(
                "tenant_product", product_id
            )
        except Exception as e:
            logger.error(
                "Failed to fetch product",
                product_id=product_id,
                error=str(e),
            )
            raise ValueError(f"Product {product_id} not found") from e

        enterprise_name = enterprise.get("name", "")
        product_name = product.get("name", "")

        logger.debug(
            "Retrieved enterprise and product",
            enterprise_name=enterprise_name,
            product_name=product_name,
        )

        # Generate platform_name: "Enterprise Name - Product Name"
        platform_name = f"{enterprise_name} - {product_name}"

        # Generate platform_id base: "enterprise-name-rr" (kebab-case + abbreviation)
        enterprise_kebab = to_kebab_case(enterprise_name)
        product_abbrev = abbreviate_product(product_name)
        platform_id_base = f"{enterprise_kebab}-{product_abbrev}"

        # Generate dns_prefix base: "enterprise-name" (kebab-case)
        dns_prefix_base = enterprise_kebab

        logger.debug(
            "Generated base candidates",
            platform_name=platform_name,
            platform_id_base=platform_id_base,
            dns_prefix_base=dns_prefix_base,
        )

        # Find available platform_id
        platform_id = await self._find_available_platform_id(platform_id_base)

        # Find available dns_prefix
        dns_prefix = await self._find_available_dns(dns_prefix_base)

        logger.info(
            "Generated candidate values",
            platform_name=platform_name,
            platform_id=platform_id,
            dns_prefix=dns_prefix,
        )

        return {
            "platform_name": platform_name,
            "platform_id": platform_id,
            "dns_prefix": dns_prefix,
        }

    async def _find_available_platform_id(self, base: str) -> str:
        """Find available platform_id by checking uniqueness.

        Tries base, then base-1, base-2, etc. up to 10 attempts.

        Args:
            base: Base platform_id to try

        Returns:
            Available platform_id

        """
        candidate = base
        counter = 1
        max_attempts = 10

        while counter <= max_attempts:
            logger.debug(
                "Checking platform_id availability",
                candidate=candidate,
                attempt=counter,
            )

            try:
                # Check uniqueness via list_entities with eq: filter
                results = await self.data_client.list_entities(
                    "tenant",
                    page=1,
                    page_size=1,
                    filters={"platform_id": f"eq:{candidate}"},
                )

                total = results.get("total", 0)
                if total == 0:
                    logger.info(
                        "Found available platform_id",
                        candidate=candidate,
                        attempts=counter,
                    )
                    return candidate

                logger.debug(
                    "Platform_id taken, trying next",
                    candidate=candidate,
                    attempt=counter,
                )

                # Try next candidate
                counter += 1
                candidate = f"{base}-{counter - 1}"

            except Exception as e:
                logger.warning(
                    "Error checking platform_id availability",
                    candidate=candidate,
                    error=str(e),
                )
                # Return best candidate even if check fails
                return candidate

        # Safety fallback: return last candidate even if not verified
        logger.warning(
            "Max attempts reached for platform_id, returning last candidate",
            candidate=candidate,
            max_attempts=max_attempts,
        )
        return candidate

    async def _find_available_dns(self, base: str) -> str:
        """Find available DNS prefix by validating format and checking APIM.

        Tries base, then base-1, base-2, etc. up to 10 attempts.

        Args:
            base: Base DNS prefix to try

        Returns:
            Available DNS prefix

        """
        candidate = base
        counter = 1
        max_attempts = 10

        while counter <= max_attempts:
            logger.debug(
                "Checking DNS prefix availability",
                candidate=candidate,
                attempt=counter,
            )

            # Validate format first
            is_valid, error_msg = is_dns_prefix_valid(candidate)
            if not is_valid:
                logger.debug(
                    "DNS prefix format invalid",
                    candidate=candidate,
                    error=error_msg,
                )
                # Try next candidate
                counter += 1
                candidate = f"{base}-{counter - 1}"
                continue

            # Check APIM availability
            try:
                result = await self.apim_client.check_dns_availability(candidate)
                if result.get("nameAvailable", False):
                    logger.info(
                        "Found available DNS prefix",
                        candidate=candidate,
                        attempts=counter,
                    )
                    return candidate

                logger.debug(
                    "DNS prefix taken, trying next",
                    candidate=candidate,
                    attempt=counter,
                )

                # Try next candidate
                counter += 1
                candidate = f"{base}-{counter - 1}"

            except Exception as e:
                logger.warning(
                    "APIM unavailable, returning base prefix",
                    candidate=candidate,
                    error=str(e),
                )
                # APIM unavailable: return best-effort candidate
                return candidate

        # Safety fallback: return last candidate even if not verified
        logger.warning(
            "Max attempts reached for DNS prefix, returning last candidate",
            candidate=candidate,
            max_attempts=max_attempts,
        )
        return candidate


def get_candidate_service(
    data_client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
    apim_client: Annotated[AzureAPIMClient, Depends(get_apim_client)],
) -> CandidateService:
    """FastAPI dependency for getting CandidateService instance.

    Args:
        data_client: VirgoDataClient instance
        apim_client: AzureAPIMClient instance

    Returns:
        Configured CandidateService instance

    """
    return CandidateService(data_client, apim_client)
