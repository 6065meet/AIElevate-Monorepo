# AKV Client

A unified async client for communicating with Azure Key Vault.

## Features

- CRUD Ops on an Azure Key Vault

## Installation

Add to your `pyproject.toml`:

```toml
[tool.poetry.dependencies]
library-ai-akv-client = { path = "../library-python-common/library_ai_akv_client", develop = true }
```

## Usage

### Basic Usage
```python
from library_ai_akv_client.akv_manager import AKVManager

akv_manager = AKVManager(service_name: "service-ai-data")
value = akv_manager.get_value(key: "my-key")

```

## Dependencies

- httpx
- library-ai-logging
- library-ai-api-client