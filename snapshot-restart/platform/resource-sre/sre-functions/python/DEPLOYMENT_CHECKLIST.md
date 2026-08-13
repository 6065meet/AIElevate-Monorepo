# Deployment Checklist - ADO Integration

## Pre-Deployment

### 1. Database
- [ ] Run `database-setup-v4-fresh.sql` to create new schema
- [ ] Verify tables created: `cd_coordination_sessions`, `cd_commit_history`
- [ ] Verify new columns: `expected_service_count`, `expected_services`
- [ ] Verify new states in constraint: `waiting_for_ado_queue`, `registration_failed`

### 2. Managed Identity
- [ ] Enable System-assigned Managed Identity on Function App
- [ ] Add Managed Identity to ADO Organization → Users
- [ ] Grant **Build (Read)** permission
- [ ] Note the Principal ID for verification

### 3. Environment Variables
- [ ] Add all required env vars (see ENVIRONMENT_VARIABLES.md)
- [ ] Verify `ADO_ORGANIZATION=ailevate`
- [ ] Verify `ADO_PROJECT=Platform`
- [ ] Verify `IGNORED_SERVICE_PREFIXES=service-sre-`
- [ ] Verify timeout values (ADO_QUEUE_DELAY, REGISTRATION_WINDOW, DEPLOYMENT_TIMEOUT)

---

## Deployment

### 4. Function App Code
- [ ] Update `requirements.txt` (add `azure-identity`)
- [ ] Deploy new function: `cd-coordinator-activity-query-ado`
- [ ] Update function: `cd-coordinator-orchestrator` (v2)
- [ ] Update function: `cd-coordinator-activity-update-status` (v2)
- [ ] Update function: `cd-coordinator-activity-check-status` (v2)
- [ ] Keep unchanged: `ci-started`, `deployment-complete`, `check-idempotency`, `trigger-e2e`

### 5. Verification
```bash
# Deploy
az functionapp deployment source config-zip \
  --resource-group ailevate-sre \
  --name sre-python-funk \
  --src cd-coordinator-functions.zip

# Verify deployment
az functionapp function list \
  --resource-group ailevate-sre \
  --name sre-python-funk \
  --query "[].name" -o table
```

Expected functions:
- cd-coordinator-starter
- cd-coordinator-orchestrator
- cd-coordinator-activity-check-idempotency
- cd-coordinator-activity-check-status
- cd-coordinator-activity-query-ado ✨ NEW
- cd-coordinator-activity-trigger-e2e
- cd-coordinator-activity-update-status
- ci-started
- deployment-complete

---

## Post-Deployment Testing

### 6. Manual Test - ADO API Query
Create a test orchestration:

```bash
# Call /cd-coordinator
curl -X POST https://ailevate-sre-apim.azure-api.net/cd/cd-coordinator \
  -H "Ocp-Apim-Subscription-Key: $APIM_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "commit_hash": "test-ado-integration-001",
    "pr_number": 9999
  }'
```

**Check logs:**
- [ ] "Waiting 1 minute(s) for ADO to queue builds..."
- [ ] "Querying ADO API for expected services..."
- [ ] "ADO queued X services: [...]"
- [ ] No errors about authentication or API access

### 7. Manual Test - Zero Services (service-sre-only)
Use a commit that only touched `service-sre-virgo`:

```sql
-- Should complete immediately with status 'completed'
SELECT status, expected_service_count 
FROM cd_coordination_sessions 
WHERE commit_hash = '<commit>';

-- Should show: status='completed', expected_service_count=0
```

### 8. Manual Test - Registration Timeout
Intentionally use a commit with no queued builds:

```sql
-- After 15 minutes, should show 'registration_failed'
SELECT status, expected_service_count, expected_services
FROM cd_coordination_sessions 
WHERE commit_hash = '<commit>';
```

### 9. Database Verification
```sql
-- Check recent sessions
SELECT 
    commit_hash,
    status,
    expected_service_count,
    expected_services,
    created_at
FROM cd_coordination_sessions
ORDER BY created_at DESC
LIMIT 5;

-- Verify expected_services is populated
SELECT commit_hash, array_length(expected_services, 1) as service_count
FROM cd_coordination_sessions
WHERE expected_services IS NOT NULL;
```

---

## Rollback Plan

If issues arise:

### 1. Quick Rollback (Keep Database)
```bash
# Revert function code to previous version
az functionapp deployment source config-zip \
  --resource-group ailevate-sre \
  --name sre-python-funk \
  --src cd-coordinator-functions-previous.zip
```

### 2. Full Rollback (Revert Database)
```sql
-- Remove new columns (safe - only tracking data)
ALTER TABLE cd_coordination_sessions 
DROP COLUMN expected_service_count,
DROP COLUMN expected_services;

-- Revert status constraint
ALTER TABLE cd_coordination_sessions DROP CONSTRAINT chk_status;
ALTER TABLE cd_coordination_sessions ADD CONSTRAINT chk_status
CHECK (status IN ('waiting_for_registration', 'polling', 'completed', 'failed', 'timeout'));
```

---

## Monitoring

### 10. Set Up Alerts
Monitor for:
- [ ] `registration_failed` status (ADO agent starvation)
- [ ] ADO API errors in logs
- [ ] Orchestrator failures
- [ ] Timeouts

### 11. Grafana Dashboard
Add panels for:
- Registration failures over time
- Average registration time
- Services queued vs registered
- ADO agent starvation incidents

---

## Success Criteria

✅ ADO API queries succeed
✅ Expected services populated in database
✅ Registration window exits early when all services register
✅ Registration failures trigger Slack alerts
✅ Service-sre-only changes complete immediately
✅ No PAT expiration issues (using Managed Identity)

---

## Known Limitations

⚠️ Requires ADO API access (if ADO is down, coordination fails)
⚠️ Manual intervention needed if ADO API fails during orchestration
⚠️ No automatic retry if registration window expires
⚠️ Assumes service names match ADO build definition names

---

## Support

If issues occur:
1. Check Function App logs (Application Insights)
2. Check database state (queries in POSTGRESQL_CHEATSHEET.md)
3. Verify Managed Identity has ADO permissions
4. Check environment variables are set correctly
