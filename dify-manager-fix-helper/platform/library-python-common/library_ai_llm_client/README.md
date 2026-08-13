# LLM Service Client

A unified async client for communicating with the Service-AI-LLM API.
This will be deprecated and replaced by two new common libraries when service-ai-llm is retired.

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
library-ai-llm-client = { path = "../library-python-common/library_ai_llm_client", develop = true }
```

Then install with:

```bash
poetry install
```

## Usage

### Using Context Manager

```python
import asyncio
from library_ai_llm_client import LLMServiceClient, LLMServiceUnavailable

async def main():
    # Initialize the client
    llm_client = LLMServiceClient(
        base_url="http://localhost:8000",  # Replace with your llm service URL
        service_name="my-service"
    )

    try:
        # Get all indices
        indices = await llm_client.get_all_indices()
        print(indices)

        # Create a document
        document = await llm_client.create_document(
            index="my-index",
            document_body={"title": "Hello", "content": "World"}
        )
        print(document)

        # Search documents
        search_results = await llm_client.search_docs(
            index="my-index",
            query_body={"query": {"match_all": {}}}
        )
        print(search_results)

    except LLMServiceUnavailable as e:
        print(f"LLM service unavailable: {e}")
    finally:
        await llm_client.close()

asyncio.run(main())
```

## Dependencies

- httpx
- library-ai-logging
- library-ai-api-client