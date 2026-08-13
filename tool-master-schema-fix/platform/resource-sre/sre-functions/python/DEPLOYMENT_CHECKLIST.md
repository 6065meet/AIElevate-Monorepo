# CD Coordination System - Deployment Checklist

---

## Pre-Deployment

### 1. Database

Run the setup script to create all tables, constraints, and indexes:

```bash
psql -h sre-database.postgres.database.azure.com \
     -U nenad \
     -d ailevate_platform_sre \
     -f db_setup.sql
```

Verify tables and constraints:

```sql
-- Verify tables exist
SELECT table_name 
FROM information_schema.tables 
WHERE table_name IN ('cd_coordination_sessions', 'cd_commit_history');

-- Verify cd_commit_history status constraint includes CI statuses
SELECT pg_get_constraintdef(oid) as definition
FROM pg_constraint
WHERE conrelid = 'cd_commit_history'::regclass
  AND conname = 'chk_history_status';

-- Expected: registered, ci_completed, ci_failed, deployed, failed
```

If upgrading an existing database, run the migration script instead:

```bash
psql -h sre-database.postgres.database.azure.com \
     -U nenad \
     -d ailevate_platform_sre \
     -f db_migration_v4.0_to_v4.1_ci_statuses.sql
```

---

### 2. Managed Identity

**Enable System-Assigned Managed Identity on the Function App:**

```bash
az functionapp identity assign \
  --name sre-python-funk \
  --resource-group sre-functions
```

Note the `principalId` from the output - you'll need it in the next step.

**Grant ADO permissions:**

1. Go to ADO → Organization Settings → Users
2. Add `sre-python-funk` (search by principal ID if needed)
3. Grant **Build (Read)** permission

**Verify:**

```bash
az functionapp identity show \
  --name sre-python-funk \
  --resource-group sre-functions \
  --query principalId
```

---

### 3. Environment Variables

Set all required variables in Function App → Settings → Environment variables.

For full description of each variable see `ENVIRONMENT_VARIABLES.md`.

**Database:**
```
PGHOST=sre-database.postgres.database.azure.com
PGUSER=nenad
PGDATABASE=ailevate_platform_sre
PGPORT=5432
PGPASSWORD=@Microsoft.KeyVault(SecretUri=https://ailevate-integrations.vault.azure.net/secrets/postgres-password)
```

**ADO API:**
```
ADO_ORGANIZATION=ailevate
ADO_PROJECT=Platform
```

**Service Filtering:**
```
IGNORED_SERVICE_PREFIXES=<see ENVIRONMENT_VARIABLES.md>
```

Note: This tells the ADO query which services to exclude from tracking even if ADO queued them (e.g. `service-sre-*`, `run-*`). Different from the GH action filter - this runs during coordination, not before it.

**Timeouts:**
```
ADO_QUEUE_DELAY=5
REGISTRATION_WINDOW=15
DEPLOYMENT_TIMEOUT=20
```

**Slack:**
```
SLACK_CHANNEL=#notify-sre-deployment
SLACK_ALERT_TAG=@sre-team
```

**Azure Function:**
```
SCM_DO_BUILD_DURING_DEPLOYMENT=true
```

Verify all variables are set before proceeding:

- [ ] `PGHOST`
- [ ] `PGUSER`
- [ ] `PGDATABASE`
- [ ] `PGPORT`
- [ ] `PGPASSWORD`
- [ ] `ADO_ORGANIZATION`
- [ ] `ADO_PROJECT`
- [ ] `IGNORED_SERVICE_PREFIXES`
- [ ] `ADO_QUEUE_DELAY`
- [ ] `REGISTRATION_WINDOW`
- [ ] `DEPLOYMENT_TIMEOUT`
- [ ] `SLACK_CHANNEL`
- [ ] `SLACK_ALERT_TAG`

---

## Deployment

### 4. Deploy Function App

Create a zip of the function app code and deploy:

```bash
# Create zip
zip -r deploy.zip . \
  --exclude "*.pyc" \
  --exclude "__pycache__/*" \
  --exclude ".git/*" \
  --exclude ".env"

# Deploy
az functionapp deployment source config-zip \
  --resource-group sre-functions \
  --name sre-python-funk \
  --src deploy.zip \
  --build-remote true
```

Deployment output must contain `"Running oryx build..."` - if not, packages were not installed.

### 5. Verify Deployment

**Confirm all functions are deployed:**

```bash
az functionapp function list \
  --resource-group sre-functions \
  --name sre-python-funk \
  --query "[].name" -o table
```

Expected functions:
- [ ] `cd-coordinator-starter`
- [ ] `cd-coordinator-orchestrator`
- [ ] `cd-coordinator-activity-check-idempotency`
- [ ] `cd-coordinator-activity-check-status`
- [ ] `cd-coordinator-activity-query-ado`
- [ ] `cd-coordinator-activity-trigger-e2e`
- [ ] `cd-coordinator-activity-update-status`
- [ ] `ci-started`
- [ ] `deployment-complete`

**Confirm all packages from requirements.txt are installed:**

Run this in Kudu → Debug Console → Bash (`https://sre-python-funk.scm.azurewebsites.net`):

```bash
cat /home/site/wwwroot/requirements.txt | grep -v '^#' | grep -v '^$' | while read package; do
  pkg_name=$(echo $package | tr '[:upper:]' '[:lower:]' | sed 's/-/_/g')
  if ls /home/site/wwwroot/.python_packages/lib/site-packages/ | grep -qi "^${pkg_name}"; then
    echo "✅ $package"
  else
    echo "❌ $package - MISSING"
  fi
done
```

All packages must show ✅ before proceeding.

---

## Post-Deployment Testing

### 6. Test Full Flow - Fake Commit

Call `/cd-coordinator` with a fake commit hash. ADO will return 0 services. After 5 min wait + 3 retries, session should end with `registration_failed`.

```bash
curl -X POST https://ailevate-sre-apim.azure-api.net/cd/cd-coordinator \
  -H "Ocp-Apim-Subscription-Key: $APIM_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "commit_hash": "test-deployment-verification-001",
    "pr_number": 9999
  }'
```

Check Application Insights logs:

```kusto
traces
| where timestamp > ago(15m)
| where message contains "test-deployment-verification-001"
| project timestamp, message
| order by timestamp asc
```

Expected log sequence:
- [ ] "Orchestrator started for commit test-deployment-verification-001"
- [ ] "Waiting 5 minute(s) for ADO to queue builds..."
- [ ] "ADO query attempt 1/4"
- [ ] "ADO returned 0 services on attempt 1. Retrying in 60s..."
- [ ] "ADO query attempt 2/4"
- [ ] "ADO query attempt 3/4"
- [ ] "ADO query attempt 4/4"
- [ ] "ADO returned 0 services after 4 attempts..."

Check database after ~9 minutes:

```sql
SELECT status, expected_service_count, completed_at
FROM cd_coordination_sessions
WHERE commit_hash = 'test-deployment-verification-001';

-- Expected: status='registration_failed', expected_service_count=NULL
```

Clean up test data:

```sql
DELETE FROM cd_commit_history WHERE commit_hash = 'test-deployment-verification-001';
DELETE FROM cd_coordination_sessions WHERE commit_hash = 'test-deployment-verification-001';
```

### 7. Test Real PR Flow

Merge a real PR that touches trackable files. Monitor the session:

```sql
SELECT 
    commit_hash,
    status,
    expected_service_count,
    expected_services,
    created_at,
    completed_at
FROM cd_coordination_sessions
ORDER BY created_at DESC
LIMIT 1;
```

Expected progression:
- [ ] `waiting_for_ado_queue` (t=0s)
- [ ] `waiting_for_registration` (t=~5min, expected_services populated)
- [ ] `polling` (once all services registered)
- [ ] `completed` (E2E triggered)

---

## Rollback Plan

### Quick Rollback (Keep Database)

```bash
az functionapp deployment source config-zip \
  --resource-group sre-functions \
  --name sre-python-funk \
  --src cd-coordinator-functions-previous.zip \
  --build-remote true
```

### Full Rollback (Revert Database)

Only needed if rolling back to a version before CI status support:

```sql
ALTER TABLE cd_commit_history DROP CONSTRAINT chk_history_status;
ALTER TABLE cd_commit_history ADD CONSTRAINT chk_history_status
CHECK (status IN ('registered', 'deployed', 'failed'));
```

---

## Monitoring

After deployment, confirm the following are set up:

- [ ] Application Insights alerts for `registration_failed` status
- [ ] Application Insights alerts for orchestrator exceptions
- [ ] Slack channel `#notify-sre-deployment` receiving alerts
- [ ] Grafana dashboard panels for registration failures and deployment times

---

## Support

If issues occur:
1. Check Function App logs in Application Insights
2. Check database state using queries in `POSTGRESQL_CHEATSHEET.md`
3. Verify Managed Identity has ADO permissions
4. Verify environment variables are set correctly
5. Follow manual recovery steps in `README.md`