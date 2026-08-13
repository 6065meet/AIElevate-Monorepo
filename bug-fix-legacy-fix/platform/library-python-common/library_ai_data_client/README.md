# Data Service Client

A unified async client for communicating with the Service-AI-Data API.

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
library-ai-data-client = { path = "../library-python-common/library_ai_data_client", develop = true }
```

Then install with:

```bash
poetry install
```

## Usage

### Using Context Manager

```python
import asyncio
from library_ai_data_client import DataServiceClient, DataServiceUnavailable

async def main():
    # Initialize the client
    data_client = DataServiceClient(
        base_url="http://localhost:8000",  # Replace with your data service URL
        service_name="my-service"
    )

    try:
        # Get all indices
        indices = await data_client.get_all_indices()
        print(indices)

        # Create a document
        document = await data_client.create_document(
            index="my-index",
            document_body={"title": "Hello", "content": "World"}
        )
        print(document)

        # Search documents
        search_results = await data_client.search_docs(
            index="my-index",
            query_body={"query": {"match_all": {}}}
        )
        print(search_results)

    except DataServiceUnavailable as e:
        print(f"Data service unavailable: {e}")
    finally:
        await data_client.close()

asyncio.run(main())
```

## Dependencies

- httpx
- library-ai-logging
- library-ai-api-client