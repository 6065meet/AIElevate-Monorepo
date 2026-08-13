# CD Coordination System - Environment Variables

## Required Configuration

Azure Function App Configuration (Settings → Configuration → Application settings):

### Database Configuration
```
PGHOST=sre-database.postgres.database.azure.com
PGUSER=nenad
PGDATABASE=ailevate_platform_sre
PGPORT=5432
PGPASSWORD=<secret>
```

### ADO API Configuration
```
ADO_ORGANIZATION=ailevate
ADO_PROJECT=Platform
```

**Note:** No PAT needed! Uses Managed Identity for authentication.

### Service Filtering
```
IGNORED_SERVICE_PREFIXES=service-sre-,run-
```

**Purpose:** ADO may queue builds for services that are not part of the CD coordination flow (e.g. SRE internal services, automated run pipelines). This setting tells the ADO query activity which services to exclude from tracking even if ADO queued them. Without this filter, the orchestrator would wait for these services to register and deploy, which they never will.

Note: This is different from the GH action filter. The GH action decides whether to start coordination at all. This setting filters what ADO returns during coordination.

**Format:** Comma-separated list of prefixes to ignore
**Example:** `service-sre-,run-,service-test-`

### Timeouts (all in minutes)
```
ADO_QUEUE_DELAY=5
REGISTRATION_WINDOW=15
DEPLOYMENT_TIMEOUT=20
```

**ADO_QUEUE_DELAY:** How long to wait before first ADO API query (default: 5 minutes). After initial wait, retries up to 3 times (1 min apart) if ADO returns 0 services.
**REGISTRATION_WINDOW:** Maximum time for services to register (default: 15 minutes)
**DEPLOYMENT_TIMEOUT:** Maximum total time for coordination (default: 20 minutes)

### Slack Notifications
```
SLACK_CHANNEL=#notify-sre-deployment
SLACK_ALERT_TAG=@sre-team
```

### Azure Function Settings
```
SCM_DO_BUILD_DURING_DEPLOYMENT=true
```

---

## Configuration Validation

After deployment, verify configuration:

### Test ADO API Access
```python
# From Azure Portal → Function App → Console
import os
from azure.identity import DefaultAzureCredential

credential = DefaultAzureCredential()
token = credential.get_token("499b84ac-1321-427f-aa17-267ca6975798/.default")
print("✅ Managed Identity working!" if token else "❌ Failed")
```

### Test Database Connection
```python
import psycopg2
conn = psycopg2.connect(
    host=os.environ.get('PGHOST'),
    database=os.environ.get('PGDATABASE'),
    user=os.environ.get('PGUSER'),
    password=os.environ.get('PGPASSWORD')
)
print("✅ Database connection working!")
```

---

## Troubleshooting

### "Failed to get ADO access token"
- Verify Managed Identity is enabled
- Verify identity is added to ADO with correct permissions
- Check `ADO_ORGANIZATION` and `ADO_PROJECT` are correct

### "ADO API query failed"
- Verify network access from Function App to ADO
- Check ADO API endpoint is accessible
- Verify commit hash format is correct

### "Registration failed - services never registered"
- Check ADO agent availability
- Verify CI pipelines are configured correctly
- Check `/ci-started` endpoint is being called

---

## Security Notes

✅ **No PAT tokens** - Uses Managed Identity (no expiration)
✅ **Database password** - Store as Key Vault reference (recommended)
✅ **Slack webhook** - Store as secret in Key Vault

### Using Key Vault References (Recommended)

Instead of storing secrets directly, reference them from Key Vault:

```
PGPASSWORD=@Microsoft.KeyVault(SecretUri=https://ailevate-integrations.vault.azure.net/secrets/postgres-password)
```
