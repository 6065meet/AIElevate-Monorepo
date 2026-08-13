# AI Feature Flags

A Python library for LaunchDarkly feature flag integration with support for multiple environments and detailed flag evaluation.

## Features

- Simple interface for checking feature flag status
- Async-ready design
- Detailed flag evaluation with reasons
- Environment-specific configuration
- Built-in error handling and logging
- Support for both boolean flags and variations

## Installation

Add to your `pyproject.toml`:

```toml
[tool.poetry.dependencies]
library-ai-feature-flags = { path = "../library-python-common/library_ai_feature_flag", develop = true }
```

Then install with:

```bash
poetry install
```

## Usage

### Basic Feature Flag Check

```python
from library_ai_feature_flags import FeatureFlagService

# Initialize the service
feature_flag_service = FeatureFlagService(
    sdk_key="your-launchdarkly-sdk-key",
    environment="production"
)

# Check if a feature flag is enabled
is_enabled = feature_flag_service.is_enabled("my-feature-flag", False)
if is_enabled:
    print("Feature is enabled!")
else:
    print("Feature is disabled, using fallback.")
```

## Detailed Flag Evaluation

```python
# Get detailed information about flag evaluation
flag_detail = feature_flag_service.get_variation_detail("my-feature-flag", False)

print(f"Flag value: {flag_detail['value']}")
print(f"Variation index: {flag_detail['variation_index']}")
print(f"Reason: {flag_detail['reason']}")
```

## Environment Configuration

```python
# Different environments for development, staging, production
dev_service = FeatureFlagService(
    sdk_key="dev-sdk-key",
    environment="development"
)

prod_service = FeatureFlagService(
    sdk_key="prod-sdk-key", 
    environment="production"
)

# The same flag can have different values per environment
dev_flag = dev_service.is_enabled("new-ui", False)
prod_flag = prod_service.is_enabled("new-ui", False)
```

## Service Integration

```python
from library_ai_feature_flags import FeatureFlagService
from app.core.config import settings

# Create singleton instance for your service
feature_flag_service = FeatureFlagService(
    sdk_key=settings.LAUNCHDARKLY_SDK_KEY,
    environment=settings.ENVIRONMENT
)

# Use in your application logic
async def process_claim(claim_data):
    if feature_flag_service.is_enabled("enable_claims_reindexing_reset", False):
        await reset_claim_processing_status()
    else:
        logger.info("Feature flag disabled, skipping reset")
```


## Dependencies
- launchdarkly-server-sdk
- library-ai-logging

