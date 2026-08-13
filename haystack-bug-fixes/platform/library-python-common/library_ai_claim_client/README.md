# Claim Service Client

Async client for interacting with the Service-AI-Claim API.

## Features

- Upsert claims with generated `Claim` model support
- Create claim notes with typed request/response models
- Health and metrics endpoints
- Consistent timeout/network error handling

## Installation

Add to your `pyproject.toml`:

```toml
[tool.poetry.dependencies]
library-ai-claim-client = { path = "../library-python-common/library_ai_claim_client", develop = true }
```

Install dependencies:

```bash
poetry install
```

## Generated Model Dependency

This client imports `Claim` from `pydantic_generated_models.claims`.
If generated models are missing, it attempts to run `generate-pydantic-models` automatically (same pattern used by `library_ai_executions`).

## Usage

```python
import asyncio

from library_ai_claim_client import ClaimServiceClient, CreateNoteRequest


async def main() -> None:
    claim_client = ClaimServiceClient()

    claim_payload = {
        "id": "claim-123",
        "organization_id": "org-001",
        "encounter": {"id": "enc-001"},
        "summary": "Example claim",
        "patient": {"id": "pat-001", "firstname": "Jane", "lastname": "Doe"},
        "provider": {"firstname": "John", "lastname": "Smith", "npi": "1234567890"},
        "payer": {"id": "payer-1", "name": "Medicare"},
        "status": "in_progress",
        "created_at": "2025-01-01T00:00:00Z",
        "updated_at": "2025-01-01T00:00:00Z",
    }

    await claim_client.upsert_claim(claim_payload)

    note_request = CreateNoteRequest.model_validate(
        {
            "noteContent": {
                "practiceId": "0001",
                "createTimestamp": "2025-08-11T16:08:40.333",
                "subject": "AI Recommendation",
                "text": "AI recommends approving this claim.",
                "description": "Generated note",
                "personId": "7986F921-2A26-42BA-A381-C8701930EC18",
                "deleteInd": "N",
                "createdBy": "540",
                "modifiedBy": "540",
                "modifyTimestamp": "2025-08-11T16:08:40.333",
                "lockoutUserId": None,
                "lockoutInd": "N",
                "createTimestampTz": 0,
                "modifyTimestampTz": 0,
            },
            "createdBy": "ai-system",
            "timestamp": "2025-08-11T16:08:40.333Z",
            "connectionId": "conn-123",
        }
    )

    await claim_client.create_claim_note("claim-123", note_request)

    health = await claim_client.get_health()
    print(health)

    await claim_client.close()


asyncio.run(main())
```
