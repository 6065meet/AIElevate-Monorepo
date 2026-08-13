import json
from datetime import date, datetime
from unittest.mock import patch

import pytest
from httpx import HTTPStatusError, Request, Response

from library_ai_athena_api import (
    AthenaApiClient,
    AthenaClaim,
    AthenaClaimTransaction,
    AthenaDepartment,
    AthenaEntitlementError,
    AthenaInsurance,
    AthenaPatient,
    AthenaPatientOutstandingClaims,
    AthenaProvider,
    ChangedClaimsQueryParams,
    ClaimFilter,
    ClaimNotesQueryParams,
    ClaimsQueryParams,
    CreateClaimNoteRequest,
    DepartmentsQueryParams,
    PatientInsurancesQueryParams,
    PatientOutstandingClaimsQueryParams,
    ProviderQueryParams,
)


class FakeResponse:
    def __init__(self, payload):
        self.payload = payload
        self.status_code = 200
        self.text = json.dumps(payload)

    def json(self):
        return self.payload


class FakeApiClient:
    def __init__(self, responses=None, exception=None):
        self.responses = list(responses or [])
        self.exception = exception
        self.calls = []
        self.closed = False

    async def get(self, endpoint, **kwargs):
        self.calls.append(("get", endpoint, kwargs))
        if self.exception is not None:
            raise self.exception
        return FakeResponse(self.responses.pop(0))

    async def post(self, endpoint, **kwargs):
        self.calls.append(("post", endpoint, kwargs))
        if self.exception is not None:
            raise self.exception
        return FakeResponse(self.responses.pop(0))

    async def post_form(self, endpoint, **kwargs):
        self.calls.append(("post_form", endpoint, kwargs))
        if self.exception is not None:
            raise self.exception
        return FakeResponse(self.responses.pop(0))

    async def close(self):
        self.closed = True


def make_client(fake):
    patcher = patch("library_ai_athena_api.athena_api_client.APIClient")
    mock_api_client = patcher.start()
    mock_api_client.return_value = fake
    client = AthenaApiClient(
        base_url="https://api.preview.platform.athenahealth.com",
        auth=None,
        practice_id=195900,
    )
    patcher.stop()
    return client


@pytest.mark.asyncio
async def test_url_construction_and_query_serialization_for_all_rest_endpoints():
    fake = FakeApiClient(
        responses=[
            {"claims": [{"claimid": "6033"}], "totalcount": 1},
            [{"claimid": "6033"}],
            {"claimnotes": [{"claimnoteid": "n1"}]},
            {"success": True},
            {
                "claimtransactions": [
                    {"transactionid": "tx1", "payments": 0, "adjustments": 0}
                ]
            },
            {"claims": [{"claimid": "changed"}], "totalcount": 1},
            {"departments": [{"departmentid": "1"}], "totalcount": 1},
            [{"providerid": "99"}],
            [{"patientid": "1", "dob": "05/15/1980", "sex": "f"}],
            {"insurances": [{"insuranceid": "ins1"}], "totalcount": 1},
            {
                "openclaims": [
                    {
                        "providergroupid": 7,
                        "claims": [{"claimid": 6033, "outstanding": 42.5}],
                    }
                ],
                "totalcount": 1,
            },
        ]
    )
    client = make_client(fake)

    claims = await client.list_claims(
        ClaimsQueryParams(
            claim_filters=[ClaimFilter.OPEN, ClaimFilter.INSURANCEBALANCE],
            appointment_id=[10],
            service_start_date=date(2026, 1, 2),
            service_end_date="01/31/2026",
            patient_id=1,
            provider_id=2,
            provider_ids=[2, 4],
            department_id=3,
            show_custom_fields=True,
            show_service_type_addons=True,
            show_supervising_provider=True,
            limit=50,
            offset=100,
        )
    )
    claim = await client.get_claim("6033")
    notes = await client.list_claim_notes(
        "6033",
        ClaimNotesQueryParams(show_hold_only=True, pending_flags=True),
    )
    note_response = await client.create_claim_note(
        "6033",
        CreateClaimNoteRequest(claim_note="Follow up payer denial."),
    )
    transactions = await client.list_claim_transactions("6033")
    changed = await client.list_changed_claims(
        ChangedClaimsQueryParams(
            patient_id=[1],
            department_id=[3],
            leave_unprocessed=True,
            show_processed_start_datetime=datetime(2026, 1, 2, 3, 4, 5),
            show_processed_end_datetime="01/03/2026 00:00:00",
            show_service_type_addons=True,
            limit=10,
            offset=0,
        )
    )
    departments = await client.list_departments(
        DepartmentsQueryParams(
            hospital_only=True,
            provider_list=True,
            show_all_departments=True,
            limit=5,
            offset=10,
        )
    )
    provider = await client.get_provider(
        99,
        ProviderQueryParams(show_all_provider_ids=1),
    )
    patient = await client.get_patient(1)
    insurances = await client.list_patient_insurances(
        1,
        PatientInsurancesQueryParams(
            show_cancelled=True,
            department_id=3,
            limit=20,
            offset=40,
        ),
    )
    outstanding = await client.list_patient_outstanding_claims(
        1,
        PatientOutstandingClaimsQueryParams(
            department_id=3,
            procedure_codes=["99213"],
            ignore_restrictions=True,
        ),
    )

    assert claims.items[0].claim_id == "6033"
    assert claim.claim_id == "6033"
    assert notes.items[0].claim_note_id == "n1"
    assert note_response == {"success": True}
    assert isinstance(transactions.items[0], AthenaClaimTransaction)
    assert changed.items[0].claim_id == "changed"
    assert isinstance(departments.items[0], AthenaDepartment)
    assert isinstance(provider, AthenaProvider)
    assert isinstance(patient, AthenaPatient)
    assert patient.date_of_birth == "19800515"
    assert patient.sex == "F"
    assert isinstance(insurances.items[0], AthenaInsurance)
    assert isinstance(outstanding, AthenaPatientOutstandingClaims)
    assert outstanding.open_claims[0].claims[0].claim_id == 6033

    assert fake.calls == [
        (
            "get",
            "/v1/195900/claims",
            {
                "params": {
                    "appointmentid": [10],
                    "claimfilters": ["OPEN", "INSURANCEBALANCE"],
                    "departmentid": 3,
                    "limit": 50,
                    "offset": 100,
                    "patientid": 1,
                    "providerid": 2,
                    "providerids": [2, 4],
                    "serviceenddate": "01/31/2026",
                    "servicestartdate": "01/02/2026",
                    "showcustomfields": True,
                    "showservicetypeaddons": True,
                    "showsupervisingprovider": True,
                }
            },
        ),
        ("get", "/v1/195900/claims/6033", {"params": {}}),
        (
            "get",
            "/v1/195900/claims/6033/claimnotes",
            {"params": {"pendingflags": True, "showholdonly": True}},
        ),
        (
            "post_form",
            "/v1/195900/claims/6033/note",
            {"data": {"claimnote": "Follow up payer denial."}},
        ),
        ("get", "/v1/195900/claims/6033/claimtransactions", {"params": {}}),
        (
            "get",
            "/v1/195900/claims/changed",
            {
                "params": {
                    "departmentid": [3],
                    "leaveunprocessed": True,
                    "limit": 10,
                    "offset": 0,
                    "patientid": [1],
                    "showprocessedenddatetime": "01/03/2026 00:00:00",
                    "showprocessedstartdatetime": "01/02/2026 03:04:05",
                    "showservicetypeaddons": True,
                }
            },
        ),
        (
            "get",
            "/v1/195900/departments",
            {
                "params": {
                    "hospitalonly": True,
                    "limit": 5,
                    "offset": 10,
                    "providerlist": True,
                    "showalldepartments": True,
                }
            },
        ),
        (
            "get",
            "/v1/195900/providers/99",
            {"params": {"showallproviderids": 1}},
        ),
        ("get", "/v1/195900/patients/1", {"params": {}}),
        (
            "get",
            "/v1/195900/patients/1/insurances",
            {
                "params": {
                    "departmentid": 3,
                    "limit": 20,
                    "offset": 40,
                    "showcancelled": True,
                }
            },
        ),
        (
            "get",
            "/v1/195900/patients/1/claims/patientoutstanding",
            {
                "params": {
                    "departmentid": 3,
                    "ignorerestrictions": True,
                    "procedurecodes": ["99213"],
                }
            },
        ),
    ]


@pytest.mark.asyncio
async def test_claim_transactions_accepts_live_top_level_list_payload():
    payload = [
        {
            "transactionid": 16653,
            "transactiondate": "06/05/2026",
            "outstandingamount": 120,
            "payments": 0,
            "adjustments": 0,
            "transactiontype": "CHARGE",
        }
    ]
    fake = FakeApiClient(responses=[payload])
    client = make_client(fake)

    transactions = await client.list_claim_transactions("6033")

    assert len(transactions.items) == 1
    assert transactions.items[0].transaction_id == 16653
    assert transactions.items[0].transaction_date == "06/05/2026"
    assert transactions.items[0].outstanding_amount == 120
    assert transactions.raw == payload


def test_models_parse_representative_payloads_and_allow_extra_fields():
    claim = AthenaClaim.model_validate(
        {
            "claimid": "6033",
            "patientid": "1",
            "appointmentid": "100",
            "claimcreateddate": "01/02/2026",
            "lastmodified": "01/03/2026",
            "primaryinsurancepayer": {
                "status": "BILLED",
                "balance": "12.34",
                "primaryinsurancepackageid": 456,
                "primarypatientinsuranceid": 789,
            },
            "patientpayer": {"status": "PATIENT", "balance": "1.23"},
            "diagnoses": [
                {
                    "diagnosisid": "d1",
                    "diagnosisrawcode": "R10.9",
                    "diagnosisdescription": "Abdominal pain",
                }
            ],
            "procedures": [
                {
                    "transactionid": "tx1",
                    "procedurecode": "99213",
                    "proceduredescription": "Office visit",
                    "chargeamount": "150.00",
                }
            ],
            "athena_only_future_field": "kept",
        }
    )

    assert claim.claim_id == "6033"
    assert claim.primary_insurance_payer.status == "BILLED"
    assert claim.primary_insurance_payer.primary_insurance_package_id == 456
    assert claim.diagnoses[0].diagnosis_raw_code == "R10.9"
    assert claim.procedures[0].transaction_id == "tx1"
    assert claim.athena_only_future_field == "kept"


@pytest.mark.asyncio
async def test_offset_pagination_stops_on_short_final_page():
    fake = FakeApiClient(
        responses=[
            {"claims": [{"claimid": "1"}, {"claimid": "2"}], "totalcount": 3},
            {"claims": [{"claimid": "3"}], "totalcount": 3},
        ]
    )
    client = make_client(fake)

    pages = [page async for page in client.iter_claim_pages(limit=2)]

    assert [item.claim_id for page in pages for item in page.items] == ["1", "2", "3"]
    assert fake.calls[0][2]["params"] == {"limit": 2, "offset": 0}
    assert fake.calls[1][2]["params"] == {"limit": 2, "offset": 2}


@pytest.mark.asyncio
async def test_offset_pagination_stops_on_empty_page():
    fake = FakeApiClient(responses=[{"claims": [], "totalcount": 0}])
    client = make_client(fake)

    pages = [page async for page in client.iter_claim_pages(limit=2)]

    assert len(pages) == 1
    assert pages[0].items == []
    assert len(fake.calls) == 1


@pytest.mark.asyncio
async def test_claim_notes_402_maps_to_entitlement_error():
    request = Request(
        "GET",
        "https://api.preview.platform.athenahealth.com/v1/195900/claims/6033/claimnotes",
    )
    response = Response(
        402,
        request=request,
        content=b'{"error":"external access entitlement required"}',
    )
    fake = FakeApiClient(
        exception=HTTPStatusError(
            "Payment Required", request=request, response=response
        )
    )
    client = make_client(fake)

    with pytest.raises(AthenaEntitlementError) as exc_info:
        await client.list_claim_notes("6033")

    assert exc_info.value.endpoint == "/v1/195900/claims/6033/claimnotes"
    assert exc_info.value.practice_id == "195900"
    assert exc_info.value.claim_id == "6033"
    assert exc_info.value.status_code == 402
    assert "external access entitlement required" in exc_info.value.response_body


@pytest.mark.asyncio
async def test_close_closes_underlying_api_client():
    fake = FakeApiClient()
    client = make_client(fake)

    await client.close()

    assert fake.closed is True


@pytest.mark.asyncio
async def test_get_departments():
    fake = FakeApiClient([{"departments": [{"departmentid": "1", "name": "Dept1"}]}])
    client = make_client(fake)
    res = [item async for item in client.iter_departments(DepartmentsQueryParams())]
    assert len(res) == 1
    assert res[0].department_id == "1"


@pytest.mark.asyncio
async def test_get_provider():
    fake = FakeApiClient([{"providers": [{"providerid": "1", "firstname": "A"}]}])
    client = make_client(fake)
    res = await client.get_provider("1")
    assert res.provider_id == "1"


@pytest.mark.asyncio
async def test_get_claims():
    fake = FakeApiClient([{"claims": [{"claimid": "1"}]}])
    client = make_client(fake)
    res = [item async for item in client.iter_claims(ClaimsQueryParams(departmentid="1"))]
    assert len(res) == 1
    assert res[0].claim_id == "1"


@pytest.mark.asyncio
async def test_get_claim():
    fake = FakeApiClient([[{"claimid": "1"}]])
    client = make_client(fake)
    res = await client.get_claim("1")
    assert res.claim_id == "1"


@pytest.mark.asyncio
async def test_get_patient_insurances():
    fake = FakeApiClient([{"insurances": [{"insuranceid": "1", "sequencenumber": 1}]}])
    client = make_client(fake)
    res = [item async for item in client.iter_patient_insurances("1", PatientInsurancesQueryParams())]
    assert len(res) == 1
    assert res[0].insurance_id == "1"
