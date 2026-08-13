"""Tests for corpus_manager helpers.

Covers corpus trigger helpers and fiscal-year resolution.
"""

from datetime import UTC, datetime
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.managers.corpus_manager import (
    current_icd10_fiscal_year,
    recent_icd10_fiscal_years,
    trigger_build_corpus,
    trigger_cms_coverage_collection,
    trigger_icd10_collection,
)

# ── trigger_build_corpus ──────────────────────────────────────────────────────


def _mock_api_client(status_code: int) -> MagicMock:
    mock_response = MagicMock()
    mock_response.status_code = status_code
    mock_response.is_success = 200 <= status_code < 300
    api_client = AsyncMock()
    api_client.post = AsyncMock(return_value=mock_response)
    return api_client


@pytest.mark.asyncio
async def test_trigger_build_corpus_returns_true_on_200():
    """Returns True when workflow service responds with 200."""
    api_client = _mock_api_client(200)
    assert await trigger_build_corpus(api_client) is True


@pytest.mark.asyncio
async def test_trigger_build_corpus_returns_false_on_409():
    """409 (already in progress) is not a success — caller should know."""
    api_client = _mock_api_client(409)
    assert await trigger_build_corpus(api_client) is False


@pytest.mark.asyncio
async def test_trigger_build_corpus_returns_false_on_500():
    """Returns False on server error."""
    api_client = _mock_api_client(500)
    assert await trigger_build_corpus(api_client) is False


@pytest.mark.asyncio
async def test_trigger_build_corpus_returns_false_on_exception():
    """Returns False when the HTTP call itself raises."""
    api_client = AsyncMock()
    api_client.post = AsyncMock(side_effect=Exception("connection refused"))
    assert await trigger_build_corpus(api_client) is False


def test_current_icd10_fiscal_year_before_october():
    """Fiscal year matches calendar year before October."""
    result = current_icd10_fiscal_year(datetime(2026, 4, 10, tzinfo=UTC))
    assert result == "2026"


def test_current_icd10_fiscal_year_from_october_forward():
    """Fiscal year rolls forward on October 1."""
    result = current_icd10_fiscal_year(datetime(2026, 10, 1, tzinfo=UTC))
    assert result == "2027"


def test_recent_icd10_fiscal_years_before_october():
    """Returns the current fiscal year plus the two prior fiscal years."""
    result = recent_icd10_fiscal_years(datetime(2026, 4, 10, tzinfo=UTC))
    assert result == ("2026", "2025", "2024")


def test_recent_icd10_fiscal_years_from_october_forward():
    """Carries the fiscal-year rollover into the recent-year window."""
    result = recent_icd10_fiscal_years(datetime(2026, 10, 1, tzinfo=UTC))
    assert result == ("2027", "2026", "2025")


@pytest.mark.asyncio
async def test_trigger_icd10_collection_returns_true_on_200():
    """Returns True when workflow service accepts ICD-10 collection."""
    api_client = _mock_api_client(200)
    assert await trigger_icd10_collection(api_client, fiscal_year="2026") is True


@pytest.mark.asyncio
async def test_trigger_icd10_collection_returns_false_on_409():
    """409 is treated as unsuccessful trigger for ICD-10 collection."""
    api_client = _mock_api_client(409)
    assert await trigger_icd10_collection(api_client, fiscal_year="2026") is False


@pytest.mark.asyncio
async def test_trigger_icd10_collection_returns_false_on_exception():
    """Returns False when the ICD-10 HTTP call itself raises."""
    api_client = AsyncMock()
    api_client.post = AsyncMock(side_effect=Exception("connection refused"))
    assert await trigger_icd10_collection(api_client, fiscal_year="2026") is False


@pytest.mark.asyncio
async def test_trigger_cms_coverage_collection_returns_true_on_200():
    """Returns True when workflow service accepts CMS coverage collection."""
    api_client = _mock_api_client(200)

    assert await trigger_cms_coverage_collection(api_client) is True
    api_client.post.assert_awaited_once_with(
        "/api/v1/workflows/compute/cms_coverage_collection",
        data={"force_refresh": False},
        raise_for_status=False,
    )


@pytest.mark.asyncio
async def test_trigger_cms_coverage_collection_returns_false_on_409():
    """409 is treated as an unsuccessful CMS coverage trigger."""
    api_client = _mock_api_client(409)

    result = await trigger_cms_coverage_collection(api_client, force_refresh=True)

    assert result is False
    api_client.post.assert_awaited_once_with(
        "/api/v1/workflows/compute/cms_coverage_collection",
        data={"force_refresh": True},
        raise_for_status=False,
    )


@pytest.mark.asyncio
async def test_trigger_cms_coverage_collection_returns_false_on_exception():
    """Returns False when the CMS coverage HTTP call itself raises."""
    api_client = AsyncMock()
    api_client.post = AsyncMock(side_effect=Exception("connection refused"))

    assert await trigger_cms_coverage_collection(api_client) is False
