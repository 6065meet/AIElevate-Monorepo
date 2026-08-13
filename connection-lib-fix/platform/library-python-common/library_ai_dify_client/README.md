# Dify Service Client

A unified async client for communicating with the Service-AI-Workflow API.
This will be deprecated and replaced by two new common libraries when service-ai-workflow is retired.

## Features

- Core document operations (CRUD)
- Search operations
- Bulk operations
- Query operations (delete by query, update by query)
- Metadata operations (index mapping)

## Installation

Add to your `pyproject.toml`:

```toml
[tool.poetry.dependencies]
library-ai-dify-client = { path = "../library-python-common/library_ai_dify_client", develop = true }
```

Then install with:

```bash
poetry install
```

## Usage

### Using Context Manager

```python
import asyncio
from library_ai_dify_client import DifyServiceClient, DifyServiceUnavailable

async def main():
    # Initialize the client
    dify_client = DifyServiceClient(
        base_url="http://localhost:8000",  # Replace with your dify service URL
        service_name="my-service"
    )

    try:
        # Get all indices
        indices = await dify_client.get_all_indices()
        print(indices)

        # Create a document
        document = await dify_client.create_document(
            index="my-index",
            document_body={"title": "Hello", "content": "World"}
        )
        print(document)

        # Search documents
        search_results = await dify_client.search_docs(
            index="my-index",
            query_body={"query": {"match_all": {}}}
        )
        print(search_results)

    except DifyServiceUnavailable as e:
        print(f"Dify service unavailable: {e}")
    finally:
        await dify_client.close()

asyncio.run(main())
```

## Dependencies

- httpx
- library-ai-logging
- library-ai-api-client