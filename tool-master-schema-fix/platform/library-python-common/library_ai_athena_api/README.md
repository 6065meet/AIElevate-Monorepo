# library-ai-athena-api

Async Python client for athenahealth athenaOne athenaCollector billing REST APIs.

The package imports as `library_ai_athena_api` and uses
`library_ai_api_client` for HTTP transport and `library_ai_auth` for OAuth2
client-credentials authentication.

## Installation

```bash
cd library-python-common/library_ai_athena_api
poetry install
```

## Client Setup

```python
from library_ai_auth import OAuthClientCredentialsAuth
from library_ai_athena_api import AthenaApiClient

auth = OAuthClientCredentialsAuth(
    token_url="https://api.preview.platform.athenahealth.com/oauth2/v1/token",
    client_id=client_id,
    client_secret=client_secret,
    scope="athena/service/Athenanet.MDP.*",
)

client = AthenaApiClient(
    base_url="https://api.preview.platform.athenahealth.com",
    auth=auth,
    practice_id="195900",
)
```

Use the Athena platform host for the target environment and pass the practice ID
separately. The client builds REST paths as `/v1/{practiceid}/...`.

| Environment | API base URL | OAuth token URL |
|---|---|---|
| Preview | `https://api.preview.platform.athenahealth.com` | `https://api.preview.platform.athenahealth.com/oauth2/v1/token` |
| Production | `https://api.platform.athenahealth.com` | `https://api.platform.athenahealth.com/oauth2/v1/token` |

## Authentication

`AthenaApiClient` accepts the configured `OAuthClientCredentialsAuth` object and
passes it to `library_ai_api_client`. REST billing calls use the Athena service
scope `athena/service/Athenanet.MDP.*`.

```python
auth = OAuthClientCredentialsAuth(
    token_url=token_url,
    client_id=client_id,
    client_secret=client_secret,
    scope="athena/service/Athenanet.MDP.*",
)

try:
    async with AthenaApiClient(
        base_url=base_url,
        auth=auth,
        practice_id=practice_id,
    ) as client:
        claims = await client.list_claims()
finally:
    await auth.aclose()
```

## Supported Endpoints

- `GET /v1/{practiceid}/claims`
- `GET /v1/{practiceid}/claims/{claimid}`
- `GET /v1/{practiceid}/claims/{claimid}/claimnotes`
- `POST /v1/{practiceid}/claims/{claimid}/note`
- `GET /v1/{practiceid}/claims/{claimid}/claimtransactions`
- `GET /v1/{practiceid}/claims/changed`
- `GET /v1/{practiceid}/departments`
- `GET /v1/{practiceid}/providers/{providerid}`
- `GET /v1/{practiceid}/patients/{patientid}/insurances`
- `GET /v1/{practiceid}/patients/{patientid}/claims/patientoutstanding`

## Usage

```python
from library_ai_athena_api import AthenaApiClient, ClaimFilter, ClaimsQueryParams

async with AthenaApiClient(
    base_url=base_url,
    auth=auth,
    practice_id=practice_id,
) as client:
    page = await client.list_claims(
        ClaimsQueryParams(
            claim_filters=[ClaimFilter.OPEN, ClaimFilter.INSURANCEBALANCE],
            patient_id=patient_id,
            department_id=department_id,
            service_start_date="01/01/2026",
            service_end_date="01/31/2026",
            show_custom_fields=True,
            limit=100,
            offset=0,
        )
    )

    claim = await client.get_claim(page.items[0].claim_id)
    transactions = await client.list_claim_transactions(claim.claim_id)
```

## Pagination

List-style endpoints support manual `limit` and `offset` parameters through
their query models.

```python
page = await client.list_claims(ClaimsQueryParams(limit=100, offset=200))
```

Async iterators are also available for offset/limit endpoints.

```python
async for claim in client.iter_claims(
    ClaimsQueryParams(patient_id=patient_id),
    limit=100,
):
    process(claim)
```

Iteration stops when Athena returns an empty page or fewer items than the
requested limit.

`GET /v1/{practiceid}/patients/{patientid}/claims/patientoutstanding` returns an
`AthenaPatientOutstandingClaims` object with `openclaims` grouped by provider
group and a top-level `totalcount`.

## Claim Notes Entitlement Errors

Athena may return HTTP 402 when claim notes access is not enabled for the app's
external access track entitlement or scopes. The client raises
`AthenaEntitlementError` and includes the endpoint, practice ID, claim ID, status
code, and response body.

```python
from library_ai_athena_api import AthenaEntitlementError

try:
    notes = await client.list_claim_notes(claim_id)
except AthenaEntitlementError as exc:
    logger.warning("claim notes blocked by Athena entitlement: %s", exc)
```

## Changed Claims

`GET /v1/{practiceid}/claims/changed` requires Athena claim-changed subscription
setup for the app and practice. If the subscription is not configured, Athena may
return HTTP 403 from the changed-claims feed.

## Models

Response models are permissive Pydantic v2 models with `extra="allow"`. Known
fields are exposed as typed attributes while additional Athena fields remain
available to callers.

## References

- Athena API endpoint index: https://docs.athenahealth.com/api/resources/complete_list_athena_apis
- Athena official OpenAPI collection: https://docs.athenahealth.com/v1/api/swagger/portalNavigation/api-documentation?filter=athenaOne%20APIs
