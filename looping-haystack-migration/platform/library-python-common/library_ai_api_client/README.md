# Common API Client

A lightweight, asynchronous HTTP client wrapper for making authenticated REST API requests between services.

## Features

- Simple interface for common HTTP methods (GET, POST, PUT, DELETE)
- Async support with context manager
- Built-in error handling and logging
- Authentication support

## Installation

Add to your `pyproject.toml`:

```toml
[tool.poetry.dependencies]
library-ai-api-client = { path = "../library-python-common/library_ai_api_client", develop = true }
```

Then install with:

```bash
poetry install
```

## Usage

### Using Context Manager

```python
import asyncio
from library-ai-api-client.common_api_client import APIClient

async def main():
    # Create a client with context manager
    async with APIClient("https://api.example.com") as client:
        # Make a GET request
        response = await client.get("/users", params={"limit": 10})
        users = response.json()
        print(users)

asyncio.run(main())
```

### Using Manual Close with API Token Authentication

```python
from library-ai-api-client.auth import APITokenAuth
from library-ai-api-client.common_api_client import APIClient

async def main():
    # Create an authenticated client with API token
    auth = APITokenAuth(token="your-api-token")
    client = APIClient("https://api.example.com", auth=auth)
    
    try:
        # Make a POST request with JSON data
        response = await client.post(
            "/resources",
            data={"name": "New Resource"},
            headers={"X-Custom-Header": "value"}
        )
        print(response.status_code)
        print(response.json())
    finally:
        # Close when not using a with statement
        await client.close()
```

## Dependencies

- httpx
- library-ai-logging