# CD Coordinator - PostgreSQL Cheatsheet

## Quick Reference Queries

Replace `{COMMIT_HASH}`, `{SERVICE_NAME}`, `{PR_NUMBER}` with actual values.

---

## 1. Check Session Status

**Purpose:** See overall coordination status for a commit
```sql
SELECT 
    commit_hash,
    pr_number,
    status,
    e2e_triggered,
    e2e_pipeline_id,
    timeout_at,
    created_at,
    completed_at
FROM cd_coordination_sessions
WHERE commit_hash = '{COMMIT_HASH}';
```

**Example:**
```sql
SELECT * FROM cd_coordination_sessions WHERE commit_hash = 'abc123def456';
```

**Expected Status Values:**
- `waiting_for_registration` - Initial state, waiting for services to register via /ci-started
- `polling` - Services registered, orchestrator waiting for deployments
- `completed` - All services deployed, E2E triggered
- `failed` - One or more services failed OR zero services registered
- `timeout` - 20 minutes elapsed without completion

---

## 2. Check All Services for a Commit

**Purpose:** See deployment status of all services for a commit
```sql
SELECT 
    service_name,
    status,
    ci_build_id,
    cd_build_id,
    created_at,
    updated_at
FROM cd_commit_history
WHERE commit_hash = '{COMMIT_HASH}'
ORDER BY service_name;
```

**Example:**
```sql
SELECT * FROM cd_commit_history WHERE commit_hash = 'abc123def456' ORDER BY service_name;
```

**Expected Status Values:**
- `registered` - CI pipeline started, deployment in progress
- `deployed` - Successfully deployed
- `failed` - Deployment failed

---

## 3. Check Specific Service Status

**Purpose:** Check status of a single service deployment
```sql
SELECT 
    commit_hash,
    service_name,
    status,
    ci_build_id,
    cd_build_id,
    updated_at
FROM cd_commit_history
WHERE commit_hash = '{COMMIT_HASH}' 
  AND service_name = '{SERVICE_NAME}';
```

**Example:**
```sql
SELECT * FROM cd_commit_history 
WHERE commit_hash = 'abc123def456' 
  AND service_name = 'user-service';
```

---

## 4. Get Deployment Summary (Counts)

**Purpose:** Quick overview of how many services are in each state
```sql
SELECT 
    commit_hash,
    COUNT(CASE WHEN status = 'deployed' THEN 1 END) as deployed_count,
    COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_count,
    COUNT(CASE WHEN status = 'registered' THEN 1 END) as registered_count,
    COUNT(*) as total_services
FROM cd_commit_history
WHERE commit_hash = '{COMMIT_HASH}'
GROUP BY commit_hash;
```

**Example:**
```sql
SELECT 
    commit_hash,
    COUNT(CASE WHEN status = 'deployed' THEN 1 END) as deployed,
    COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed,
    COUNT(CASE WHEN status = 'registered' THEN 1 END) as registered,
    COUNT(*) as total
FROM cd_commit_history
WHERE commit_hash = 'abc123def456'
GROUP BY commit_hash;
```

---

## 5. Find Recent Sessions

**Purpose:** List recent coordination sessions
```sql
SELECT 
    commit_hash,
    pr_number,
    status,
    e2e_triggered,
    created_at,
    completed_at
FROM cd_coordination_sessions
ORDER BY created_at DESC
LIMIT 10;
```

---

## 6. Find All Sessions for a PR

**Purpose:** See all commits/deployments for a specific PR
```sql
SELECT 
    commit_hash,
    status,
    e2e_triggered,
    created_at,
    completed_at
FROM cd_coordination_sessions
WHERE pr_number = {PR_NUMBER}
ORDER BY created_at DESC;
```

**Example:**
```sql
SELECT * FROM cd_coordination_sessions WHERE pr_number = 5420 ORDER BY created_at DESC;
```

---

## 7. Find Failed Deployments

**Purpose:** List all failed service deployments
```sql
SELECT 
    commit_hash,
    service_name,
    ci_build_id,
    cd_build_id,
    updated_at
FROM cd_commit_history
WHERE status = 'failed'
ORDER BY updated_at DESC;
```

---

## 8. Find Timed Out Sessions

**Purpose:** List sessions that hit the 20-minute timeout
```sql
SELECT 
    commit_hash,
    pr_number,
    created_at,
    timeout_at,
    completed_at
FROM cd_coordination_sessions
WHERE status = 'timeout'
ORDER BY created_at DESC;
```

---

## 9. Full Join - Session + Services

**Purpose:** Complete picture of a commit's coordination state
```sql
SELECT 
    s.commit_hash,
    s.pr_number,
    s.status as session_status,
    s.e2e_triggered,
    s.e2e_pipeline_id,
    h.service_name,
    h.status as service_status,
    h.ci_build_id,
    h.cd_build_id
FROM cd_coordination_sessions s
LEFT JOIN cd_commit_history h ON s.commit_hash = h.commit_hash
WHERE s.commit_hash = '{COMMIT_HASH}'
ORDER BY h.service_name;
```

**Example:**
```sql
SELECT 
    s.commit_hash,
    s.status as session_status,
    s.e2e_triggered,
    h.service_name,
    h.status as service_status,
    h.ci_build_id,
    h.cd_build_id
FROM cd_coordination_sessions s
LEFT JOIN cd_commit_history h ON s.commit_hash = h.commit_hash
WHERE s.commit_hash = 'abc123def456'
ORDER BY h.service_name;
```

---

## 10. Active Registration Windows

**Purpose:** Find sessions currently in registration window (first 5 minutes)
```sql
SELECT 
    commit_hash,
    pr_number,
    created_at,
    timeout_at,
    EXTRACT(EPOCH FROM (NOW() - created_at)) / 60 as elapsed_minutes
FROM cd_coordination_sessions
WHERE status = 'waiting_for_registration'
ORDER BY created_at DESC;
```

---

## 11. Active Polling Sessions

**Purpose:** Find sessions currently being polled by orchestrator
```sql
SELECT 
    commit_hash,
    pr_number,
    created_at,
    timeout_at,
    EXTRACT(EPOCH FROM (NOW() - created_at)) / 60 as elapsed_minutes
FROM cd_coordination_sessions
WHERE status = 'polling'
ORDER BY created_at DESC;
```

---

## 12. Sessions Approaching Timeout

**Purpose:** Find sessions close to timing out (within 2 minutes)
```sql
SELECT 
    commit_hash,
    pr_number,
    status,
    timeout_at,
    timeout_at - NOW() as time_remaining
FROM cd_coordination_sessions
WHERE status IN ('waiting_for_registration', 'polling')
  AND timeout_at - NOW() < interval '2 minutes'
ORDER BY timeout_at;
```

---

## 13. E2E Trigger History

**Purpose:** List all commits where E2E was triggered
```sql
SELECT 
    commit_hash,
    pr_number,
    e2e_pipeline_id,
    completed_at
FROM cd_coordination_sessions
WHERE e2e_triggered = TRUE
ORDER BY completed_at DESC
LIMIT 20;
```

---

## 14. Services That Never Registered

**Purpose:** Find commits where session was created but zero services registered
```sql
SELECT 
    s.commit_hash,
    s.pr_number,
    s.status,
    s.created_at,
    COUNT(h.id) as registered_services
FROM cd_coordination_sessions s
LEFT JOIN cd_commit_history h ON s.commit_hash = h.commit_hash
GROUP BY s.commit_hash, s.pr_number, s.status, s.created_at
HAVING COUNT(h.id) = 0
ORDER BY s.created_at DESC;
```

---

## 15. Services Still Registering (In Progress)

**Purpose:** Find services that registered but haven't finished deploying
```sql
SELECT 
    commit_hash,
    service_name,
    status,
    created_at,
    EXTRACT(EPOCH FROM (NOW() - created_at)) / 60 as minutes_since_registration
FROM cd_commit_history
WHERE status = 'registered'
ORDER BY created_at DESC;
```

---

## Cleanup Queries

### Delete Test Data for Specific Commit
```sql
-- Delete services first (foreign key constraint)
DELETE FROM cd_commit_history WHERE commit_hash = '{COMMIT_HASH}';

-- Then delete session
DELETE FROM cd_coordination_sessions WHERE commit_hash = '{COMMIT_HASH}';
```

**Example:**
```sql
DELETE FROM cd_commit_history WHERE commit_hash = 'e2e-test-001';
DELETE FROM cd_coordination_sessions WHERE commit_hash = 'e2e-test-001';
```

### Delete All Test Data (commits starting with 'e2e-test-' or 'test-')
```sql
DELETE FROM cd_commit_history WHERE commit_hash LIKE 'e2e-test-%' OR commit_hash LIKE 'test-%';
DELETE FROM cd_coordination_sessions WHERE commit_hash LIKE 'e2e-test-%' OR commit_hash LIKE 'test-%';
```

### Delete Old Completed Sessions (older than 30 days)
```sql
DELETE FROM cd_commit_history 
WHERE commit_hash IN (
    SELECT commit_hash FROM cd_coordination_sessions 
    WHERE status = 'completed' 
      AND completed_at < NOW() - interval '30 days'
);

DELETE FROM cd_coordination_sessions 
WHERE status = 'completed' 
  AND completed_at < NOW() - interval '30 days';
```

---

## Debugging Queries

### Why is my session stuck in 'waiting_for_registration'?
```sql
-- Check if any services registered yet
SELECT 
    s.commit_hash,
    s.status,
    s.created_at,
    EXTRACT(EPOCH FROM (NOW() - s.created_at)) / 60 as elapsed_minutes,
    COUNT(h.id) as registered_services
FROM cd_coordination_sessions s
LEFT JOIN cd_commit_history h ON s.commit_hash = h.commit_hash
WHERE s.commit_hash = '{COMMIT_HASH}'
  AND s.status = 'waiting_for_registration'
GROUP BY s.commit_hash, s.status, s.created_at;
```

**If registered_services = 0 after 5+ minutes, no pipelines registered.**

---

### Why is my session stuck in 'polling'?
```sql
-- Check what's still in progress
SELECT 
    h.service_name,
    h.status,
    h.ci_build_id,
    h.cd_build_id,
    h.updated_at,
    EXTRACT(EPOCH FROM (NOW() - h.updated_at)) / 60 as minutes_since_update
FROM cd_commit_history h
JOIN cd_coordination_sessions s ON h.commit_hash = s.commit_hash
WHERE s.commit_hash = '{COMMIT_HASH}'
  AND s.status = 'polling'
ORDER BY h.service_name;
```

---

### Did the orchestrator start?
```sql
SELECT 
    commit_hash,
    status,
    created_at,
    EXTRACT(EPOCH FROM (NOW() - created_at)) / 60 as elapsed_minutes
FROM cd_coordination_sessions
WHERE commit_hash = '{COMMIT_HASH}';
```

**If status is still 'waiting_for_registration' after a few seconds, orchestrator never started.**

---

### Which services are still registered but not deployed?
```sql
SELECT service_name, status, created_at, updated_at
FROM cd_commit_history
WHERE commit_hash = '{COMMIT_HASH}'
  AND status = 'registered'
ORDER BY service_name;
```

---

## Performance Queries

### Count Sessions by Status
```sql
SELECT 
    status,
    COUNT(*) as count
FROM cd_coordination_sessions
GROUP BY status
ORDER BY count DESC;
```

### Average Time to Completion
```sql
SELECT 
    AVG(EXTRACT(EPOCH FROM (completed_at - created_at)) / 60) as avg_minutes,
    MIN(EXTRACT(EPOCH FROM (completed_at - created_at)) / 60) as min_minutes,
    MAX(EXTRACT(EPOCH FROM (completed_at - created_at)) / 60) as max_minutes
FROM cd_coordination_sessions
WHERE status = 'completed'
  AND completed_at IS NOT NULL;
```

### Services with Most Failures
```sql
SELECT 
    service_name,
    COUNT(*) as failure_count
FROM cd_commit_history
WHERE status = 'failed'
GROUP BY service_name
ORDER BY failure_count DESC
LIMIT 10;
```

### Average Registration Window Usage
```sql
SELECT 
    AVG(EXTRACT(EPOCH FROM (first_registration - created_at)) / 60) as avg_minutes_to_first_registration
FROM (
    SELECT 
        s.commit_hash,
        s.created_at,
        MIN(h.created_at) as first_registration
    FROM cd_coordination_sessions s
    JOIN cd_commit_history h ON s.commit_hash = h.commit_hash
    WHERE s.status IN ('polling', 'completed')
    GROUP BY s.commit_hash, s.created_at
) subquery;
```

---

## Common Scenarios

### Scenario: "My E2E tests didn't trigger"

**Check 1:** Was E2E trigger attempted?
```sql
SELECT e2e_triggered, e2e_pipeline_id, status 
FROM cd_coordination_sessions 
WHERE commit_hash = '{COMMIT_HASH}';
```

**Check 2:** Did all services deploy?
```sql
SELECT service_name, status FROM cd_commit_history 
WHERE commit_hash = '{COMMIT_HASH}' 
ORDER BY service_name;
```

**Check 3:** Did it time out?
```sql
SELECT status, timeout_at, created_at, completed_at 
FROM cd_coordination_sessions 
WHERE commit_hash = '{COMMIT_HASH}';
```

---

### Scenario: "No services registered for my commit"

**Check 1:** Does the session exist?
```sql
SELECT * FROM cd_coordination_sessions WHERE commit_hash = '{COMMIT_HASH}';
```

**Check 2:** Did any pipelines call /ci-started?
```sql
SELECT * FROM cd_commit_history WHERE commit_hash = '{COMMIT_HASH}';
```

**If no rows:** Pipelines never triggered or /ci-started API call failed.

---

### Scenario: "Service shows 'registered' but pipeline finished"

```sql
SELECT 
    commit_hash,
    service_name,
    status,
    ci_build_id,
    cd_build_id,
    created_at,
    updated_at
FROM cd_commit_history
WHERE commit_hash = '{COMMIT_HASH}'
  AND service_name = '{SERVICE_NAME}';
```

**If status is 'registered':** /deployment-complete API was never called or failed.

---

### Scenario: "How long until timeout?"
```sql
SELECT 
    commit_hash,
    status,
    timeout_at - NOW() as time_remaining,
    EXTRACT(EPOCH FROM (NOW() - created_at)) / 60 as elapsed_minutes
FROM cd_coordination_sessions
WHERE commit_hash = '{COMMIT_HASH}';
```

---

## Quick Copy-Paste Templates

### New Test Session Lookup
```sql
-- Replace: abc123
SELECT * FROM cd_coordination_sessions WHERE commit_hash = 'abc123';
SELECT * FROM cd_commit_history WHERE commit_hash = 'abc123' ORDER BY service_name;
```

### Cleanup Test Session
```sql
-- Replace: e2e-test-001
DELETE FROM cd_commit_history WHERE commit_hash = 'e2e-test-001';
DELETE FROM cd_coordination_sessions WHERE commit_hash = 'e2e-test-001';
```

### Full Debug View
```sql
-- Replace: abc123
SELECT 
    s.commit_hash,
    s.status as session_status,
    s.e2e_triggered,
    s.timeout_at - NOW() as time_until_timeout,
    h.service_name,
    h.status as service_status,
    h.ci_build_id,
    h.cd_build_id
FROM cd_coordination_sessions s
LEFT JOIN cd_commit_history h ON s.commit_hash = h.commit_hash
WHERE s.commit_hash = 'abc123'
ORDER BY h.service_name;
```
