"""Tests for organization EHR vendor resolution."""
# ruff: noqa: D103

from unittest.mock import AsyncMock, MagicMock

import pytest

from app.utils.ehr_vendor_resolver import (
    OrganizationEhrVendorResolver,
    OrganizationVendorMissing,
    UnsupportedOrganizationVendor,
)


@pytest.mark.asyncio
async def test_resolver_returns_normalized_nextgen_from_properties():
    data_client = MagicMock()
    data_client.get_doc_properties = AsyncMock(
        return_value={"properties": {"ehr_vendor_id": " NextGen "}}
    )

    resolver = OrganizationEhrVendorResolver(data_client=data_client)

    assert await resolver.resolve("org-1") == "nextgen"


@pytest.mark.asyncio
async def test_resolver_returns_normalized_athena_from_direct_document():
    data_client = MagicMock()
    data_client.get_doc_properties = AsyncMock(return_value={"ehr_vendor_id": "Athena"})

    resolver = OrganizationEhrVendorResolver(data_client=data_client)

    assert await resolver.resolve("org-1") == "athena"


@pytest.mark.asyncio
async def test_resolver_canonicalizes_athenahealth_alias():
    data_client = MagicMock()
    data_client.get_doc_properties = AsyncMock(
        return_value={"ehr_vendor_id": "athenahealth"}
    )

    resolver = OrganizationEhrVendorResolver(data_client=data_client)

    assert await resolver.resolve("org-1") == "athena"


@pytest.mark.asyncio
async def test_resolver_raises_for_missing_vendor():
    data_client = MagicMock()
    data_client.get_doc_properties = AsyncMock(return_value={"properties": {}})
    resolver = OrganizationEhrVendorResolver(data_client=data_client)

    with pytest.raises(OrganizationVendorMissing, match="missing ehr_vendor_id"):
        await resolver.resolve("org-1")


@pytest.mark.asyncio
async def test_resolver_raises_for_unsupported_vendor():
    data_client = MagicMock()
    data_client.get_doc_properties = AsyncMock(return_value={"ehr_vendor_id": "epic"})
    resolver = OrganizationEhrVendorResolver(data_client=data_client)

    with pytest.raises(UnsupportedOrganizationVendor, match="unsupported"):
        await resolver.resolve("org-1")


@pytest.mark.asyncio
async def test_resolver_raises_for_missing_organization():
    data_client = MagicMock()
    data_client.get_doc_properties = AsyncMock(side_effect=RuntimeError("not found"))
    resolver = OrganizationEhrVendorResolver(data_client=data_client)

    with pytest.raises(OrganizationVendorMissing, match="could not be loaded"):
        await resolver.resolve("org-1")
