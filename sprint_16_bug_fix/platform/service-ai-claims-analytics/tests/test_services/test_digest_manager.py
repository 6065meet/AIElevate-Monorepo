"""Unit tests for the DigestManager class."""

import httpx
import pytest

from app.services.digest_manager import DigestManager

pytest_plugins = ["pytest_httpx"]


@pytest.fixture(autouse=True)
def mock_settings(mocker):
    """Mock settings to ensure DATA_SERVICE_URL is consistent."""
    mocker.patch("app.core.config.settings.DATA_SERVICE_URL", "http://data-service-url")


@pytest.mark.asyncio
async def test_get_digest_success(httpx_mock):
    """Test successful generation of digest with multiple documents."""
    # Mock list of documents
    list_url = "http://data-service-url/api/v1/data/indices/claim_results/docs"
    httpx_mock.add_response(
        url=list_url,
        method="GET",
        json={"docs": [{"id": "doc1"}, {"id": "doc2"}]},
    )

    # Mock document details
    doc1_url = "http://data-service-url/api/v1/data/indices/claim_results/docs/doc1"
    httpx_mock.add_response(
        url=doc1_url,
        method="GET",
        json={
            "properties": {
                "record_id": "1",
                "was_denied": True,
                "resolved_837": True,
                "837_analysis": "error error",
            }
        },
    )

    doc2_url = "http://data-service-url/api/v1/data/indices/claim_results/docs/doc2"
    httpx_mock.add_response(
        url=doc2_url,
        method="GET",
        json={
            "properties": {
                "record_id": "2",
                "was_denied": False,
                "837_analysis": "error",
            }
        },
    )

    digest_manager = DigestManager()
    result = await digest_manager.get_digest()

    assert result["claim_statistics"]["denied_claims"] == 1
    assert result["claim_statistics"]["denied_claims_fixed"] == 1
    assert result["claim_statistics"]["denied_claims_resubmitted"] == 1
    assert result["platform_performance"]["common_mistakes_detected"] == 3
    assert result["platform_performance"]["ai_predictions"] == 2
    assert result["revenue_kpis"] == {
        "cost_to_collection": 12.5,
        "revenue_collection_rate": 87.2,
        "accounts_receivable": 500000,
    }
    assert result["last_updated"].endswith("Z")


@pytest.mark.asyncio
async def test_get_digest_list_error(httpx_mock):
    """Test handling of HTTP error when fetching document list."""
    list_url = "http://data-service-url/api/v1/data/indices/claim_results/docs"
    httpx_mock.add_response(
        url=list_url,
        method="GET",
        status_code=500,
        json={"error": "Internal server error"},
    )

    digest_manager = DigestManager()
    with pytest.raises(Exception) as exc:
        await digest_manager.get_digest()

    assert "Data service unavailable" in str(exc.value)


@pytest.mark.asyncio
async def test_get_digest_detail_error(httpx_mock, caplog):
    """Test error handling when fetching individual document details."""
    list_url = "http://data-service-url/api/v1/data/indices/claim_results/docs"
    httpx_mock.add_response(
        url=list_url,
        method="GET",
        json={"docs": [{"id": "doc1"}, {"id": "doc2"}]},
    )

    # First document detail returns 404
    doc1_url = "http://data-service-url/api/v1/data/indices/claim_results/docs/doc1"
    httpx_mock.add_response(url=doc1_url, method="GET", status_code=404)

    # Second document detail is valid
    doc2_url = "http://data-service-url/api/v1/data/indices/claim_results/docs/doc2"
    httpx_mock.add_response(
        url=doc2_url,
        method="GET",
        json={
            "properties": {
                "record_id": "2",
                "was_denied": True,
                "resolved_837": False,
                "837_analysis": "error",
            }
        },
    )

    digest_manager = DigestManager()
    result = await digest_manager.get_digest()

    assert "Error processing document doc1" in caplog.text
    assert result["claim_statistics"]["denied_claims"] == 1


@pytest.mark.asyncio
async def test_unique_record_ids(httpx_mock):
    """Test counting of unique record_ids."""
    list_url = "http://data-service-url/api/v1/data/indices/claim_results/docs"
    httpx_mock.add_response(
        url=list_url, json={"docs": [{"id": "doc1"}, {"id": "doc2"}]}
    )

    doc1_url = "http://data-service-url/api/v1/data/indices/claim_results/docs/doc1"
    httpx_mock.add_response(url=doc1_url, json={"properties": {"record_id": "1"}})

    doc2_url = "http://data-service-url/api/v1/data/indices/claim_results/docs/doc2"
    httpx_mock.add_response(
        url=doc2_url, json={"properties": {"record_id": "1"}}  # Same record_id
    )

    digest_manager = DigestManager()
    result = await digest_manager.get_digest()
    assert result["platform_performance"]["ai_predictions"] == 1


@pytest.mark.asyncio
async def test_missing_record_id(httpx_mock):
    """Test handling of documents without record_id."""
    list_url = "http://data-service-url/api/v1/data/indices/claim_results/docs"
    httpx_mock.add_response(url=list_url, json={"docs": [{"id": "doc1"}]})

    doc1_url = "http://data-service-url/api/v1/data/indices/claim_results/docs/doc1"
    httpx_mock.add_response(
        url=doc1_url, json={"properties": {"was_denied": True}}  # No record_id
    )

    digest_manager = DigestManager()
    result = await digest_manager.get_digest()
    assert result["platform_performance"]["ai_predictions"] == 0


@pytest.mark.asyncio
async def test_common_mistakes_count(httpx_mock):
    """Test counting of common mistakes from 837_analysis field."""
    list_url = "http://data-service-url/api/v1/data/indices/claim_results/docs"
    httpx_mock.add_response(url=list_url, json={"docs": [{"id": "doc1"}]})

    doc1_url = "http://data-service-url/api/v1/data/indices/claim_results/docs/doc1"
    httpx_mock.add_response(
        url=doc1_url, json={"properties": {"837_analysis": "error error error"}}
    )

    digest_manager = DigestManager()
    result = await digest_manager.get_digest()
    assert result["platform_performance"]["common_mistakes_detected"] == 3


@pytest.mark.asyncio
async def test_revenue_kpis_static(httpx_mock):
    """Test that revenue KPIs are static values."""
    list_url = "http://data-service-url/api/v1/data/indices/claim_results/docs"
    httpx_mock.add_response(url=list_url, json={"docs": []})  # Empty list

    digest_manager = DigestManager()
    result = await digest_manager.get_digest()
    assert result["revenue_kpis"] == {
        "cost_to_collection": 12.5,
        "revenue_collection_rate": 87.2,
        "accounts_receivable": 500000,
    }


@pytest.mark.asyncio
async def test_general_exception(httpx_mock, caplog):
    """Test handling of unexpected exceptions."""
    httpx_mock.add_exception(httpx.NetworkError("Connection failed"))

    digest_manager = DigestManager()
    with pytest.raises(Exception) as exc:
        await digest_manager.get_digest()

    assert "Failed to process digest data" in str(exc.value)
    assert "Failed to generate digest" in caplog.text
