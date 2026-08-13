"""Resolve an organization's supported EHR vendor for workflow routing."""

from __future__ import annotations

from library_ai_data_client.data_service_client import DataServiceClient

from app.utils.ehr_vendor_ids import (
    SUPPORTED_EHR_VENDORS,
    canonicalize_ehr_vendor_id,
)
from app.utils.source_connection_resolver import (
    SourceConnectionResolutionError,
    SourceConnectionResolver,
)


class OrganizationVendorResolutionError(RuntimeError):
    """Base error for organization EHR vendor resolution failures."""


class OrganizationVendorMissing(OrganizationVendorResolutionError):
    """Raised when an organization has no usable EHR vendor id."""


class UnsupportedOrganizationVendor(OrganizationVendorResolutionError):
    """Raised when an organization EHR vendor is not supported by workflow."""


class OrganizationEhrVendorResolver:
    """Read and normalize an organization's EHR vendor id."""

    def __init__(
        self,
        data_client: DataServiceClient | None = None,
        source_connection_resolver: SourceConnectionResolver | None = None,
    ) -> None:
        """Initialize the resolver with a data service client."""
        self.source_connection_resolver = (
            source_connection_resolver
            or SourceConnectionResolver(data_client=data_client or DataServiceClient())
        )

    async def resolve(self, org_id: str) -> str:
        """Return a normalized supported EHR vendor id for the organization."""
        try:
            raw_vendor = await self.source_connection_resolver.get_ehr_vendor_id(org_id)
        except SourceConnectionResolutionError as exc:
            message = str(exc)
            if "missing ehr_vendor_id" in message:
                raise OrganizationVendorMissing(message) from exc
            raise OrganizationVendorMissing(
                f"Organization '{org_id}' could not be loaded."
            ) from exc

        if not isinstance(raw_vendor, str) or not raw_vendor.strip():
            raise OrganizationVendorMissing(
                f"Organization '{org_id}' is missing ehr_vendor_id."
            )

        vendor = canonicalize_ehr_vendor_id(raw_vendor)
        if vendor not in SUPPORTED_EHR_VENDORS:
            raise UnsupportedOrganizationVendor(
                f"Organization '{org_id}' has unsupported ehr_vendor_id "
                f"'{raw_vendor}'. "
                f"Supported values: {', '.join(sorted(SUPPORTED_EHR_VENDORS))}."
            )

        return vendor
