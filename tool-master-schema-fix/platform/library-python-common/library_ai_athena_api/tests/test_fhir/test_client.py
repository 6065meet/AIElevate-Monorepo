import pytest
from unittest.mock import AsyncMock, MagicMock
import httpx

from library_ai_athena_api.athena_api_client import AthenaApiClient
from library_ai_athena_api.fhir.client import AthenaFHIRClient
from library_ai_athena_api.fhir.exceptions import (
    AthenaFHIRNotFoundError,
    UnsupportedFallbackError,
)
from library_ai_athena_api.fhir.fallback import CoverageFallbackResponse


@pytest.fixture
def mock_api_client():
    client = MagicMock(spec=AthenaApiClient)
    client.practice_id = "195900"
    client._request_json = AsyncMock()
    return client


@pytest.fixture
def fhir_client(mock_api_client):
    return AthenaFHIRClient(api_client=mock_api_client)


@pytest.mark.asyncio
async def test_search_coverage_success(fhir_client, mock_api_client):
    mock_api_client._request_json.return_value = {
        "resourceType": "Bundle",
        "type": "searchset",
        "total": 1,
        "entry": [
            {"resource": {"resourceType": "Patient", "id": "456", "name": [{"family": "Doe"}]}}
        ],
    }

    bundle = await fhir_client.search_coverage(params={"patient": "123"})
    assert type(bundle).__name__ == "Bundle"
    assert bundle.total == 1
    assert bundle.entry[0].resource.id == "456"


@pytest.mark.asyncio
async def test_coverage_fallback_success(fhir_client, mock_api_client):
    # Simulate a 500 error from FHIR
    error_response = httpx.Response(
        500, request=httpx.Request("GET", "url"), text="Internal Server Error"
    )
    mock_api_client._request_json.side_effect = httpx.HTTPStatusError(
        "error", request=error_response.request, response=error_response
    )

    # Mock the REST insurances fallback
    async def mock_iter(*args, **kwargs):
        from library_ai_athena_api.models import AthenaInsurance

        yield AthenaInsurance(insuranceid="789", insurancepayername="Aetna")

    mock_api_client.iter_patient_insurances = mock_iter

    fallback = await fhir_client.search_coverage(params={"patient": "123"})

    assert isinstance(fallback, CoverageFallbackResponse)
    assert fallback.source == "athena_rest_insurances"
    assert fallback.patient_id == "123"
    assert len(fallback.insurances) == 1
    assert fallback.insurances[0].insurance_id == "789"


@pytest.mark.asyncio
async def test_coverage_fallback_missing_patient(fhir_client, mock_api_client):
    # Simulate a 500 error from FHIR without patient id
    error_response = httpx.Response(
        500, request=httpx.Request("GET", "url"), text="Internal Server Error"
    )
    mock_api_client._request_json.side_effect = httpx.HTTPStatusError(
        "error", request=error_response.request, response=error_response
    )

    with pytest.raises(UnsupportedFallbackError):
        await fhir_client.search_coverage(params={"status": "active"})


@pytest.mark.asyncio
async def test_not_found_error(fhir_client, mock_api_client):
    error_response = httpx.Response(
        404, request=httpx.Request("GET", "url"), text="Not Found"
    )
    mock_api_client._request_json.side_effect = httpx.HTTPStatusError(
        "error", request=error_response.request, response=error_response
    )

    with pytest.raises(AthenaFHIRNotFoundError):
        await fhir_client.read_encounter("invalid_id")

@pytest.mark.asyncio
async def test_read_encounter(fhir_client, mock_api_client):
    mock_api_client._request_json.return_value = {"resourceType": "Encounter", "id": "1", "status": "finished", "class": {"system": "sys", "code": "code"}}
    res = await fhir_client.read_encounter("1")
    assert type(res).__name__ == "Encounter"
    mock_api_client._request_json.assert_called_once_with(
        "get",
        "/fhir/r4/Encounter/1",
        params={"ah-practice": "Organization/a-1.Practice-195900"},
    )

@pytest.mark.asyncio
async def test_read_condition(fhir_client, mock_api_client):
    mock_api_client._request_json.return_value = {"resourceType": "Condition", "id": "1", "subject": {"reference": "Patient/1"}, "clinicalStatus": {"coding": [{"code": "active"}]}}
    res = await fhir_client.read_condition("1")
    assert type(res).__name__ == "Condition"

@pytest.mark.asyncio
async def test_read_procedure(fhir_client, mock_api_client):
    mock_api_client._request_json.return_value = {"resourceType": "Procedure", "id": "1", "status": "completed", "subject": {"reference": "Patient/1"}}
    res = await fhir_client.read_procedure("1")
    assert type(res).__name__ == "Procedure"

@pytest.mark.asyncio
async def test_read_observation(fhir_client, mock_api_client):
    mock_api_client._request_json.return_value = {"resourceType": "Observation", "id": "1", "status": "final", "code": {"coding": [{"code": "123"}]}}
    res = await fhir_client.read_observation("1")
    assert type(res).__name__ == "Observation"

@pytest.mark.asyncio
async def test_read_document_reference(fhir_client, mock_api_client):
    mock_api_client._request_json.return_value = {"resourceType": "DocumentReference", "id": "1", "status": "current", "content": [{"attachment": {"url": "http"}}]}
    res = await fhir_client.read_document_reference("1")
    assert type(res).__name__ == "DocumentReference"

@pytest.mark.asyncio
async def test_iter_search(fhir_client, mock_api_client):
    mock_api_client._request_json.side_effect = [
        {"resourceType": "Bundle", "type": "searchset", "link": []}
    ]
    bundles = []
    async for b in fhir_client.iter_search("Patient"):
        bundles.append(b)
    assert len(bundles) == 1
