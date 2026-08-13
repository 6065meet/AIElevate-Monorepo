# Feature Flag Gating for Pipeline Interruption

## Overview

Pipeline interruption functionality is now gated behind the feature flag `release-ai-11224-allow-pipeline-interruption` to allow safe deployment across environments where Redis may not yet be available.

## Feature Flag Details

- **Flag Key**: `release-ai-11224-allow-pipeline-interruption`
- **Service Name**: `service-ai-workflow`
- **Feature Area**: `enable-interruption`
- **Default**: `False` (disabled)

## Behavior When Disabled

When the feature flag is **disabled**:

1. **API Endpoint** (`POST /api/v1/executions/interrupt`):
   - Returns **403 Forbidden**
   - Error message: "Pipeline interruption is not enabled in this environment"
   
2. **Haystack Tracer** (`HaystackExecutionTracer`):
   - Skips all interrupt checks during pipeline execution
   - Skips ownership lease acquisition/heartbeat functionality
   - Pipelines execute normally without Redis interaction

## Behavior When Enabled

When the feature flag is **enabled**:

1. **API Endpoint**:
   - Accepts interrupt requests
   - Interacts with Redis to set interrupt signals
   - Returns 200 OK on success, 503 if Redis unavailable

2. **Haystack Tracer**:
   - Checks for interrupt signals before each component execution
   - Acquires ownership leases when `owner_id` provided
   - Starts heartbeat to maintain lease ownership
   - Raises `InterruptException` when interrupt signal detected

## Implementation Details

### Files Modified

- **`app/services/feature_flag_service.py`** (NEW)
  - Initializes LaunchDarkly feature flag service
  
- **`app/api/v1/endpoints/executions.py`**
  - Added feature flag check at start of `interrupt_execution()` endpoint
  - Returns 403 Forbidden if flag is disabled

- **`app/observability/haystack_tracer.py`**
  - Added feature flag check in `trace()` method before interrupt checks
  - Added feature flag check in `execution_context()` before ownership acquisition
  - Skips all Redis operations when flag is disabled

- **`pyproject.toml`**
  - Added `library-ai-feature-flags` dependency

- **`app/core/config.py`** (already updated by user)
  - Added `LAUNCHDARKLY_SDK_KEY`
  - Added `AILEVATE_CUSTOMER_ENVIRONMENT`

### Test Updates

All tests updated to mock `feature_flag_service` appropriately:

- **API Tests** (`tests/test_api/test_executions.py`)
  - Added test for feature flag disabled scenario (`test_interrupt_execution_feature_disabled`)
  - All other tests mock flag as enabled

- **Integration Tests** (`tests/test_execution/test_integration.py`)
  - Tests requiring ownership/heartbeat mock flag as enabled
  - Tests without interrupt functionality don't need the mock

## Deployment Strategy

1. **Deploy code** with feature flag **disabled** (default)
2. **Verify deployments** across all environments
3. **Enable Redis** in each environment
4. **Enable feature flag** in LaunchDarkly for each environment once Redis is ready
5. **Monitor** metrics and logs for interruption functionality

## Configuration

Set these environment variables:

```bash
LAUNCHDARKLY_SDK_KEY=<your-sdk-key>
AILEVATE_CUSTOMER_ENVIRONMENT=<env-name>  # e.g., "dev-env", "staging", "production"
```

## Enabling the Feature

In LaunchDarkly:

1. Navigate to feature flag: `release-ai-11224-allow-pipeline-interruption`
2. Enable for target environment
3. Verify Redis is accessible in that environment
4. Monitor logs for any issues

## Monitoring

Key log messages to watch:

- **Flag disabled**: `"Interrupt endpoint disabled by feature flag"`
- **Flag enabled, Redis unavailable**: `"Redis unavailable for interrupt check, continuing execution"`
- **Interrupt signal detected**: `"Interrupt signal detected for execution ..."`

## Rollback

To disable the feature:

1. Toggle feature flag to **off** in LaunchDarkly
2. Changes take effect immediately (no deployment needed)
3. All interrupt functionality stops gracefully
