"""Unit tests for the DeniedClaimsManager class."""

import httpx
import pytest

from app.services.denied_claims_manager import DeniedClaimsManager

pytest_plugins = ["pytest_httpx"]


@pytest.fixture(autouse=True)
def mock_settings(mocker):
    """Mock settings to ensure consistent DATA_SERVICE_URL."""
    mocker.patch("app.core.config.settings.DATA_SERVICE_URL", "http://data-service-url")


@pytest.mark.asyncio
async def test_get_denied_claims_success(httpx_mock):
    """Test successful retrieval of denied claims metrics."""
    list_url = "http://data-service-url/api/v1/data/indices/claim_results/docs"
    httpx_mock.add_response(
        url=list_url,
        method="GET",
        json={"docs": [{"id": "doc1"}, {"id": "doc2"}]},
    )

    doc1_url = "http://data-service-url/api/v1/data/indices/claim_results/docs/doc1"
    httpx_mock.add_response(
        url=doc1_url,
        method="GET",
        json={
            "properties": {
                "was_denied": True,
                "resolved_837": "resubmitted",
                "revenue_recovered": 100.0,
            }
        },
    )

    doc2_url = "http://data-service-url/api/v1/data/indices/claim_results/docs/doc2"
    httpx_mock.add_response(
        url=doc2_url,
        method="GET",
        json={"properties": {"was_denied": False}},
    )

    manager = DeniedClaimsManager()
    result = await manager.get_denied_claims()

    assert result["denied_claims"] == 1
    assert result["denied_claims_resubmitted"] == 1
    assert result["denied_claims_fixed"] == 1
    assert result["total_revenue_recovered"] == 100.0
    assert result["last_updated"].endswith("Z")


@pytest.mark.asyncio
async def test_http_error_on_list(httpx_mock):
    """Test handling of HTTP error when fetching document list."""
    list_url = "http://data-service-url/api/v1/data/indices/claim_results/docs"
    httpx_mock.add_response(
        url=list_url,
        method="GET",
        status_code=500,
        json={"error": "Internal server error"},
    )

    manager = DeniedClaimsManager()
    with pytest.raises(RuntimeError, match="Failed to process claims data"):
        await manager.get_denied_claims()


@pytest.mark.asyncio
async def test_error_processing_document(httpx_mock, caplog):
    """Test error logging when processing a document fails."""
    list_url = "http://data-service-url/api/v1/data/indices/claim_results/docs"
    httpx_mock.add_response(
        url=list_url,
        json={"docs": [{"id": "doc1"}, {"id": "doc2"}]},
    )

    doc1_url = "http://data-service-url/api/v1/data/indices/claim_results/docs/doc1"
    httpx_mock.add_response(url=doc1_url, status_code=404)

    doc2_url = "http://data-service-url/api/v1/data/indices/claim_results/docs/doc2"
    httpx_mock.add_response(
        url=doc2_url,
        json={
            "properties": {
                "was_denied": True,
                "resolved_837": "yes",
                "revenue_recovered": 200.0,
            }
        },
    )

    manager = DeniedClaimsManager()
    result = await manager.get_denied_claims()

    assert "Error processing doc1" in caplog.text
    assert result["denied_claims"] == 1
    assert result["total_revenue_recovered"] == 200.0


@pytest.mark.asyncio
async def test_missing_was_denied(httpx_mock):
    """Test handling of documents missing the was_denied field."""
    list_url = "http://data-service-url/api/v1/data/indices/claim_results/docs"
    httpx_mock.add_response(
        url=list_url,
        json={"docs": [{"id": "doc1"}]},
    )

    doc1_url = "http://data-service-url/api/v1/data/indices/claim_results/docs/doc1"
    httpx_mock.add_response(
        url=doc1_url,
        json={"properties": {}},
    )

    manager = DeniedClaimsManager()
    result = await manager.get_denied_claims()

    assert result["denied_claims_fixed"] == 1
    assert result["denied_claims"] == 0


@pytest.mark.asyncio
async def test_invalid_revenue_recovered(httpx_mock, caplog):
    """Test error handling for invalid revenue_recovered values."""
    list_url = "http://data-service-url/api/v1/data/indices/claim_results/docs"
    httpx_mock.add_response(
        url=list_url,
        json={"docs": [{"id": "doc1"}]},
    )

    doc1_url = "http://data-service-url/api/v1/data/indices/claim_results/docs/doc1"
    httpx_mock.add_response(
        url=doc1_url,
        json={
            "properties": {
                "was_denied": True,
                "revenue_recovered": "invalid",
            }
        },
    )

    manager = DeniedClaimsManager()
    result = await manager.get_denied_claims()

    assert "Error processing doc1" not in caplog.text
    assert result["denied_claims"] == 1
    assert result["total_revenue_recovered"] == 0.0


@pytest.mark.asyncio
async def test_resolved_837_empty_string(httpx_mock):
    """Test resolved_837 with empty string does not increment resubmitted count."""
    list_url = "http://data-service-url/api/v1/data/indices/claim_results/docs"
    httpx_mock.add_response(
        url=list_url,
        json={"docs": [{"id": "doc1"}]},
    )

    doc1_url = "http://data-service-url/api/v1/data/indices/claim_results/docs/doc1"
    httpx_mock.add_response(
        url=doc1_url,
        json={
            "properties": {
                "was_denied": True,
                "resolved_837": "",  # Empty string
                "revenue_recovered": 50.0,
            }
        },
    )

    manager = DeniedClaimsManager()
    result = await manager.get_denied_claims()

    assert result["denied_claims_resubmitted"] == 0
    assert result["total_revenue_recovered"] == 50.0


@pytest.mark.asyncio
async def test_network_error_exception(httpx_mock):
    """Test handling of network errors during data fetch."""
    httpx_mock.add_exception(httpx.NetworkError("Connection failed"))

    manager = DeniedClaimsManager()
    with pytest.raises(RuntimeError, match="Failed to process claims data"):
        await manager.get_denied_claims()


@pytest.mark.asyncio
async def test_missing_id_in_list(httpx_mock):
    """Test documents without id are skipped."""
    list_url = "http://data-service-url/api/v1/data/indices/claim_results/docs"
    httpx_mock.add_response(
        url=list_url,
        method="GET",
        json={"docs": [{"no_id": "invalid"}, {"id": "valid_doc"}]},
    )

    valid_doc_url = (
        "http://data-service-url/api/v1/data/indices/claim_results/docs/valid_doc"
    )
    httpx_mock.add_response(
        url=valid_doc_url,
        json={
            "properties": {
                "was_denied": True,
                "resolved_837": "resubmitted",
                "revenue_recovered": 150.0,
            }
        },
    )

    manager = DeniedClaimsManager()
    result = await manager.get_denied_claims()

    assert result["denied_claims"] == 1
    assert result["denied_claims_resubmitted"] == 1
    assert result["total_revenue_recovered"] == 150.0
