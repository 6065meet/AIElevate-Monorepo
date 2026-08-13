# Quick Reference: Unified Pipeline Feature Flag

## TL;DR Changes

### What Changed?
The service-ai-executor now supports two execution modes:
1. **Unified Mode** (when feature flag enabled): Processes a single hardcoded claim for regression testing
2. **Normal Mode** (when feature flag disabled): Processes connections normally using Haystack pipeline

### Key Constants
- **Flag Name**: `release-plat-ai-11010-use-unified-pipeline`
- **Claim ID**: `BDCEC235-0104-4FDD-8B1F-B3DEFCE8F101`
- **Transaction ID**: `750AF959-617E-4B80-A995-72272B2D1F3F`
- **Endpoint**: `/api/v1/workflows/compute/unified_claim_process`

### New Methods
```python
_fetch_latest_organization()     # Get the most recently created org
_trigger_unified_pipeline()       # Call the unified endpoint
_run_unified_pipeline_workflow()  # Unified mode execution
_run_normal_workflow()            # Normal mode execution (refactored)
```

### Modified Methods
- `__init__()` - Added feature flag service initialization
- `initialize()` - Initializes feature flag service
- `run_workflows()` - Routes to unified or normal based on flag

## Files Modified

| File | Changes |
|------|---------|
| `app/core/config.py` | Added LaunchDarkly SDK key and environment config |
| `app/managers/workflow_manager.py` | Implemented feature flag logic and dual pipeline support |
| `tests/test_managers/test_workflow_manager.py` | Added 24 new test cases |
| `pyproject.toml` | Added library-ai-feature-flags dependency |

## Enabling the Feature

### Step 1: Set Environment Variables
```yaml
LAUNCHDARKLY_SDK_KEY: "your-sdk-key"
AILEVATE_CUSTOMER_ENVIRONMENT: "test-env"
```

### Step 2: Configure LaunchDarkly
1. Create flag: `release-plat-ai-11010-use-unified-pipeline`
2. Target environment: `test-env`
3. Set to ON/enabled
4. Save and deploy

### Step 3: Verify
When the executor runs, you should see:
```
Unified pipeline feature flag 'release-plat-ai-11010-use-unified-pipeline' is enabled
Starting unified pipeline workflow
[org_id:xxxxx] Processing with unified pipeline for claim: BDCEC235-0104-4FDD-8B1F-B3DEFCE8F101
```

## Disabling the Feature

Simply turn off the feature flag in LaunchDarkly for that environment. The executor will automatically fall back to the normal pipeline without any code changes.

## Testing

### Run All Tests
```bash
cd platform/service-ai-executor
pytest tests/test_managers/test_workflow_manager.py -v
```

### Run New Feature Tests Only
```bash
pytest tests/test_managers/test_workflow_manager.py -k "unified or feature_flag or organization" -v
```

### Expected Test Count
- Total: 24 new tests related to feature flag implementation
- Plus: All existing tests remain unchanged and pass

## How It Works

### When Flag is ON (Unified Mode)
```
1. Fetch latest organization from organizations index
2. Get its org_id, connection_id, is_notes
3. Call /api/v1/workflows/compute/unified_claim_process with:
   - claim_id: BDCEC235-0104-4FDD-8B1F-B3DEFCE8F101 (hardcoded)
   - org_id: <from latest organization>
   - trans_id: 750AF959-617E-4B80-A995-72272B2D1F3F (hardcoded)
   - connection_id: <from latest organization>
   - is_notes: <from latest organization>
```

### When Flag is OFF (Normal Mode)
```
1. Fetch all connections from organizations index
2. For each connection:
   - Check frequency rules
   - Test connection
   - Call Haystack pipeline
   - Update last_processed_at
```

## Organization Index Document Example

The executor looks for this structure in the organizations index:
```json
{
  "_id": "org_document_id",
  "_source": {
    "connection_id": "connection_id",
    "notes": false,
    "created_at": "2025-01-20T10:30:45Z",
    "name": "jesse's org",
    "status": "healthy"
    // ... other fields
  }
}
```

It fetches the one with the most recent `created_at` timestamp.

## Error Handling

### No Organization Found
```
Warning: "No organization found for unified pipeline execution"
→ Process exits gracefully, no crash
```

### API Call Fails
```
Error: "[org_id:xxx] Error triggering unified pipeline for claim xxx"
→ Returns False, retry logic activates (up to 3 attempts)
→ If all retries fail, process logs error and continues
```

## Dependencies Added

- `library-ai-feature-flags`: LaunchDarkly integration library
  - Already available in: `platform/library-python-common/library_ai_feature_flags`
  - No additional external dependencies needed

## Backwards Compatibility

✅ **Fully Backwards Compatible**
- Feature flag defaults to OFF
- When OFF, executor behaves exactly as before
- No breaking changes to existing workflow logic
- All existing tests continue to pass

## Troubleshooting

### Issue: "Feature flag always evaluates to false"
**Solution**: Check that LAUNCHDARKLY_SDK_KEY is set and feature flag is enabled in LaunchDarkly dashboard

### Issue: "No organization found" error
**Solution**: Ensure the organizations index has at least one document. The test environment regression pipeline creates organizations on setup.

### Issue: "Request to unified endpoint fails"
**Solution**: Verify the workflow service is running and the unified endpoint `/api/v1/workflows/compute/unified_claim_process` exists and is accessible

### Issue: Tests fail with "FeatureFlagService not found"
**Solution**: Run `poetry install` to ensure all dependencies are installed including the feature flags library

## Performance Impact

- **Negligible**: Feature flag check happens once per execution cycle
- **Minimal**: Unified mode is faster (single org/claim vs. batch processing)
- **No overhead**: Normal mode is unchanged
