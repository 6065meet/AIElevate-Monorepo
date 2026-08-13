# Unified Pipeline Feature Flag Implementation

## Overview
This document outlines the implementation of the unified pipeline feature flag for the service-ai-executor. This feature allows the executor to conditionally trigger a single unified claim processing endpoint instead of the normal batch Haystack pipeline, based on a LaunchDarkly feature flag.

## Problem Statement
- Regression tests in the test environment were failing due to issues with the standard Haystack pipeline
- The test environment needed an alternative flow to process a single hardcoded claim
- A unified endpoint exists that can process individual claims more reliably than the batch pipeline

## Solution
Implemented a conditional workflow that checks a feature flag and routes execution to one of two pipelines:
1. **Unified Pipeline** (when feature flag is enabled): Processes a single hardcoded claim
2. **Normal Pipeline** (when feature flag is disabled): Processes connections normally using the Haystack pipeline

## Changes Made

### 1. Configuration Updates (`app/core/config.py`)
Added LaunchDarkly configuration settings:
- `LAUNCHDARKLY_SDK_KEY`: The SDK key for LaunchDarkly integration
- `AILEVATE_CUSTOMER_ENVIRONMENT`: The environment name (e.g., "dev-env", "test-env")

### 2. Workflow Manager Updates (`app/managers/workflow_manager.py`)

#### New Constants
```python
UNIFIED_PIPELINE_FLAG = "release-plat-ai-11010-use-unified-pipeline"
UNIFIED_PIPELINE_CLAIM_ID = "BDCEC235-0104-4FDD-8B1F-B3DEFCE8F101"
UNIFIED_PIPELINE_TRANS_ID = "750AF959-617E-4B80-A995-72272B2D1F3F"
```

#### New Methods

**`_fetch_latest_organization()`**
- Fetches the latest organization document from the organizations index
- Sorts by `created_at` in descending order to get the most recent
- Returns organization details including `org_id`, `connection_id`, and `is_notes`

**`_trigger_unified_pipeline(org_id, connection_id, is_notes)`**
- Triggers the unified single-claim processing endpoint: `/api/v1/workflows/compute/unified_claim_process`
- Uses hardcoded claim_id and trans_id from the constants
- Request body includes: `claim_id`, `org_id`, `trans_id`, `connection_id`, `is_notes`
- Includes retry logic (max 3 attempts) using the `@build_retry` decorator

**`_run_unified_pipeline_workflow()`**
- Executes when the feature flag is enabled
- Fetches the latest organization
- Triggers the unified pipeline endpoint with that organization's details
- Logs success/failure appropriately

**`_run_normal_workflow()`**
- Executes when the feature flag is disabled
- Contains the original workflow execution logic
- Processes connections in parallel with semaphore (max 5 concurrent)

#### Modified Methods

**`__init__()`**
- Added `self.feature_flag_service = None` to store the feature flag service instance

**`initialize()`**
- Added initialization of `FeatureFlagService` with SDK key and environment from settings

**`run_workflows()`**
- Now checks the feature flag at the start
- Routes execution to either unified or normal pipeline based on flag value
- Logs which pipeline is being used

### 3. Project Dependencies (`pyproject.toml`)
Added the feature flags library:
```
library-ai-feature-flags = { path = "../library-python-common/library_ai_feature_flags", develop = true }
```

### 4. Test Coverage (`tests/test_managers/test_workflow_manager.py`)

Added comprehensive tests for the new functionality:

**Organization Fetching Tests:**
- `test_fetch_latest_organization_success`: Verifies latest org is fetched correctly
- `test_fetch_latest_organization_not_found`: Handles case when no org exists
- `test_fetch_latest_organization_error`: Handles exceptions gracefully

**Unified Pipeline Tests:**
- `test_trigger_unified_pipeline_success`: Verifies successful API call
- `test_trigger_unified_pipeline_request_body`: Validates correct request structure
- `test_trigger_unified_pipeline_failure`: Handles API errors

**Workflow Routing Tests:**
- `test_run_workflows_unified_pipeline_enabled`: Routes to unified when flag is ON
- `test_run_workflows_normal_pipeline_disabled`: Routes to normal when flag is OFF
- `test_run_unified_pipeline_workflow_success`: Unified workflow executes correctly
- `test_run_unified_pipeline_workflow_no_org`: Handles no organization found
- `test_run_unified_pipeline_workflow_trigger_fails`: Handles unified trigger failure
- `test_run_normal_workflow_with_connections`: Normal workflow processes connections
- `test_run_normal_workflow_no_connections`: Normal workflow handles no connections

**Feature Flag Integration Tests:**
- `test_feature_flag_service_initialization`: Verifies service is initialized
- `test_feature_flag_checked_with_correct_parameters`: Validates feature flag parameters

## Workflow Diagrams

### Feature Flag Enabled Flow (Unified Pipeline)
```
run_workflows()
    ↓
Check feature flag "release-plat-ai-11010-use-unified-pipeline"
    ↓ (ENABLED)
_run_unified_pipeline_workflow()
    ↓
_fetch_latest_organization()
    ↓ (fetch from organizations index, sort by created_at DESC, limit 1)
Found latest org with org_id, connection_id, is_notes
    ↓
_trigger_unified_pipeline(org_id, connection_id, is_notes)
    ↓
POST /api/v1/workflows/compute/unified_claim_process
  {
    "claim_id": "BDCEC235-0104-4FDD-8B1F-B3DEFCE8F101",
    "org_id": "<latest_org_id>",
    "trans_id": "750AF959-617E-4B80-A995-72272B2D1F3F",
    "connection_id": "<latest_connection_id>",
    "is_notes": false
  }
    ↓
Success
```

### Feature Flag Disabled Flow (Normal Pipeline)
```
run_workflows()
    ↓
Check feature flag "release-plat-ai-11010-use-unified-pipeline"
    ↓ (DISABLED)
_run_normal_workflow()
    ↓
_fetch_connections() (existing logic)
    ↓
For each connection:
  - Check frequency
  - Test connection
  - Trigger Haystack pipeline
  - Update last_processed_at
```

## Configuration & Deployment

### Environment Variables
To enable the feature flag in a specific environment:

1. Set `LAUNCHDARKLY_SDK_KEY` in the deployment environment
2. Set `AILEVATE_CUSTOMER_ENVIRONMENT` to the appropriate environment name
3. In LaunchDarkly dashboard:
   - Create feature flag: `release-plat-ai-11010-use-unified-pipeline`
   - Target the specific environment (e.g., "test-env")
   - Enable the flag for that environment

### Kubernetes Deployment
Update the `service-ai-executor.yaml` with LaunchDarkly secrets:

```yaml
env:
- name: LAUNCHDARKLY_SDK_KEY
  valueFrom:
    secretKeyRef:
      name: ld-secret
      key: ld_sdk_key
```

## Testing

### Running Tests
```bash
pytest tests/test_managers/test_workflow_manager.py -v
```

### Running Specific Test Categories
```bash
# Unified pipeline tests
pytest tests/test_managers/test_workflow_manager.py -k "unified" -v

# Feature flag tests
pytest tests/test_managers/test_workflow_manager.py -k "feature_flag" -v

# Organization tests
pytest tests/test_managers/test_workflow_manager.py -k "organization" -v
```

## Rollout Strategy

1. **Test Environment**: Enable the feature flag for test environment
   - Set `AILEVATE_CUSTOMER_ENVIRONMENT=test-env`
   - Enable flag in LaunchDarkly targeting test environment
   - Verify regression tests pass with unified pipeline

2. **Production Environments**: Keep flag disabled by default
   - Feature remains available but inactive
   - Can be enabled on-demand if needed
   - Each environment can independently enable/disable

## Rollback Plan

If issues arise:
1. Disable the feature flag in LaunchDarkly for the affected environment
2. Normal pipeline will automatically resume
3. No code changes needed - flag-driven control only

## Logging & Monitoring

Key log messages to monitor:

- `"Unified pipeline feature flag '{flag_name}' is enabled"` - Flag enabled
- `"Using normal workflow"` - Flag disabled, normal flow active
- `"[org_id:{id}] Processing with unified pipeline for claim: {claim_id}"` - Unified processing started
- `"[org_id:{id}] Successfully completed unified pipeline workflow"` - Unified processing succeeded
- `"No organization found for unified pipeline execution"` - No org found (error condition)

## Future Enhancements

1. Add metrics/tracing for unified vs normal pipeline execution counts
2. Support multiple hardcoded claims (currently only one)
3. Allow claim_id and trans_id to be configurable (currently hardcoded)
4. Add gradual rollout strategy with percentage-based targeting
5. Create dashboard for comparing performance between pipelines

## Related Files
- [workflow_manager.py](service-ai-executor/app/managers/workflow_manager.py)
- [config.py](service-ai-executor/app/core/config.py)
- [test_workflow_manager.py](service-ai-executor/tests/test_managers/test_workflow_manager.py)
- [pyproject.toml](service-ai-executor/pyproject.toml)
- [service-ai-executor.yaml](service-ai-executor/service-ai-executor.yaml)
