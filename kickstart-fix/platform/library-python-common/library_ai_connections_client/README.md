# Connections Service Client

A unified async client for communicating with the Service-AI-Connections API.

## Features

- Get connection by ID
- List all connections  
- Update connection
- Comprehensive error handling

## Installation

Add to your `pyproject.toml`:

```toml
[tool.poetry.dependencies]
library-ai-connections-client = { path = "../library-python-common/library_ai_connections_client", develop = true }
```

## Usage

### Basic Usage

```python
import asyncio
from library_ai_connections_client import ConnectionsServiceClient, ConnectionsServiceUnavailable

async def main():
    # Initialize the client
    connections_client = ConnectionsServiceClient(
        base_url="http://localhost:8001",  # Replace with your connections service URL
        service_name="my-service"
    )

    try:
        # List all connections
        connections = await connections_client.list_connections()
        print(connections)

        # Get a specific connection
        connection = await connections_client.get_connection("connection-id")
        print(connection)

        # Update a connection
        updated_connection = await connections_client.update_connection(
            "connection-id", 
            {"name": "Updated Connection"}
        )
        print(updated_connection)

    except ConnectionsServiceUnavailable as e:
        print(f"Connections service unavailable: {e}")
    finally:
        await connections_client.close()

asyncio.run(main())
```

## Dependencies

- httpx
- library-ai-logging
- library-ai-api-client