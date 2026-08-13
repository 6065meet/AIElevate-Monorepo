# CD Coordinator - PostgreSQL Cheatsheet (ADO Integration)

## New Queries for ADO Integration

### Check Expected Services (From ADO)

**Purpose:** See what ADO queued for this commit
```sql
SELECT 
    commit_hash,
    pr_number,
    status,
    expected_service_count,
    expected_services,
    created_at
FROM cd_coordination_sessions
WHERE commit_hash = '{COMMIT_HASH}';
```

**Example:**
```sql
SELECT 
    commit_hash,
    expected_service_count,
    expected_services
FROM cd_coordination_sessions 
WHERE commit_hash = 'abc123def456';
```

---

### Compare Expected vs Registered Services

**Purpose:** See if all expected services registered
```sql
SELECT 
    s.commit_hash,
    s.expected_service_count,
    s.expected_services,
    COUNT(h.service_name) as registered_count,
    array_agg(h.service_name ORDER BY h.service_name) as registered_services
FROM cd_coordination_sessions s
LEFT JOIN cd_commit_history h ON s.commit_hash = h.commit_hash
WHERE s.commit_hash = '{COMMIT_HASH}'
GROUP BY s.commit_hash, s.expected_service_count, s.expected_services;
```

**Interpret results:**
- If `registered_count` < `expected_service_count` → Some services never registered
- Compare `expected_services` array with `registered_services` array to see which are missing

---

### Find Registration Failures

**Purpose:** List sessions where services never registered
```sql
SELECT 
    commit_hash,
    pr_number,
    expected_service_count,
    expected_services,
    created_at,
    completed_at
FROM cd_coordination_sessions
WHERE status = 'registration_failed'
ORDER BY created_at DESC;
```

---

### Find Missing Services

**Purpose:** For a failed registration, see exactly which services never started
```sql
SELECT 
    s.commit_hash,
    s.expected_services,
    array_agg(h.service_name) as registered_services,
    array(
        SELECT unnest(s.expected_services)
        EXCEPT
        SELECT unnest(array_agg(h.service_name))
    ) as missing_services
FROM cd_coordination_sessions s
LEFT JOIN cd_commit_history h ON s.commit_hash = h.commit_hash
WHERE s.commit_hash = '{COMMIT_HASH}'
  AND s.status = 'registration_failed'
GROUP BY s.commit_hash, s.expected_services;
```

---

### Service-SRE-Only Changes

**Purpose:** Find commits that only affected service-sre-* (zero trackable services)
```sql
SELECT 
    commit_hash,
    pr_number,
    status,
    expected_service_count,
    created_at
FROM cd_coordination_sessions
WHERE expected_service_count = 0
  AND status = 'completed'
ORDER BY created_at DESC;
```

---

### Registration Time Analysis

**Purpose:** How long did it take for all services to register?
```sql
SELECT 
    s.commit_hash,
    s.expected_service_count,
    s.created_at as orchestrator_start,
    MIN(h.created_at) as first_registration,
    MAX(h.created_at) as last_registration,
    EXTRACT(EPOCH FROM (MIN(h.created_at) - s.created_at)) / 60 as minutes_to_first,
    EXTRACT(EPOCH FROM (MAX(h.created_at) - s.created_at)) / 60 as minutes_to_last
FROM cd_coordination_sessions s
JOIN cd_commit_history h ON s.commit_hash = h.commit_hash
WHERE s.commit_hash = '{COMMIT_HASH}'
GROUP BY s.commit_hash, s.expected_service_count, s.created_at;
```

---

### Agent Starvation Detection

**Purpose:** Find sessions where registration took >5 minutes (indicates agent starvation)
```sql
SELECT 
    s.commit_hash,
    s.pr_number,
    s.expected_service_count,
    EXTRACT(EPOCH FROM (MAX(h.created_at) - s.created_at)) / 60 as registration_time_minutes,
    s.status
FROM cd_coordination_sessions s
JOIN cd_commit_history h ON s.commit_hash = h.commit_hash
GROUP BY s.commit_hash, s.pr_number, s.expected_service_count, s.created_at, s.status
HAVING EXTRACT(EPOCH FROM (MAX(h.created_at) - s.created_at)) / 60 > 5
ORDER BY registration_time_minutes DESC;
```

---

### New Status Breakdown

**Purpose:** Count sessions by status (including new states)
```sql
SELECT 
    status,
    COUNT(*) as count,
    ROUND(AVG(expected_service_count), 2) as avg_services
FROM cd_coordination_sessions
WHERE created_at > NOW() - INTERVAL '7 days'
GROUP BY status
ORDER BY count DESC;
```

**Expected statuses:**
- `waiting_for_ado_queue` - Waiting to query ADO (should be quick)
- `waiting_for_registration` - Waiting for services to register
- `polling` - Waiting for deployments
- `completed` - Success
- `failed` - Deployment failure
- `registration_failed` - Services never registered (ADO agent starvation)
- `timeout` - Overall timeout

---

## Updated Session Status Query

```sql
SELECT 
    commit_hash,
    pr_number,
    status,
    expected_service_count,  -- NEW
    expected_services,        -- NEW
    e2e_triggered,
    e2e_pipeline_id,
    timeout_at,
    created_at,
    completed_at
FROM cd_coordination_sessions
WHERE commit_hash = '{COMMIT_HASH}';
```

---

## Debugging Registration Failures

### Step 1: Check what ADO queued
```sql
SELECT expected_services 
FROM cd_coordination_sessions 
WHERE commit_hash = '{COMMIT_HASH}';
```

### Step 2: Check what actually registered
```sql
SELECT array_agg(service_name ORDER BY service_name)
FROM cd_commit_history
WHERE commit_hash = '{COMMIT_HASH}';
```

### Step 3: Find the difference
```sql
SELECT 
    array(
        SELECT unnest(s.expected_services)
        EXCEPT
        SELECT h.service_name
        FROM cd_commit_history h
        WHERE h.commit_hash = s.commit_hash
    ) as missing_services
FROM cd_coordination_sessions s
WHERE s.commit_hash = '{COMMIT_HASH}';
```

---

## Performance Queries

### Registration Window Efficiency

**Purpose:** How often do we exit the registration window early?
```sql
SELECT 
    CASE 
        WHEN registration_minutes < 2 THEN 'Under 2 min'
        WHEN registration_minutes < 5 THEN '2-5 min'
        WHEN registration_minutes < 10 THEN '5-10 min'
        WHEN registration_minutes < 15 THEN '10-15 min'
        ELSE '15+ min (timeout)'
    END as registration_time_bucket,
    COUNT(*) as count
FROM (
    SELECT 
        EXTRACT(EPOCH FROM (MAX(h.created_at) - s.created_at)) / 60 as registration_minutes
    FROM cd_coordination_sessions s
    JOIN cd_commit_history h ON s.commit_hash = h.commit_hash
    WHERE s.created_at > NOW() - INTERVAL '7 days'
    GROUP BY s.commit_hash, s.created_at
) subquery
GROUP BY registration_time_bucket
ORDER BY registration_time_bucket;
```

---

### ADO Agent Starvation Rate

**Purpose:** What % of sessions had registration failures?
```sql
SELECT 
    status,
    COUNT(*) as count,
    ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER(), 2) as percentage
FROM cd_coordination_sessions
WHERE created_at > NOW() - INTERVAL '7 days'
  AND expected_service_count > 0  -- Exclude service-sre-only
GROUP BY status
ORDER BY count DESC;
```

---

## Cleanup Queries

### Delete Old Completed Sessions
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

### Delete Test Data
```sql
DELETE FROM cd_commit_history WHERE commit_hash LIKE 'test-%';
DELETE FROM cd_coordination_sessions WHERE commit_hash LIKE 'test-%';
```

---

## Full Diagnostic Query

**Purpose:** Complete view of a commit's coordination state with ADO comparison
```sql
SELECT 
    s.commit_hash,
    s.pr_number,
    s.status as session_status,
    s.expected_service_count,
    s.expected_services,
    COUNT(h.service_name) as registered_count,
    array_agg(h.service_name ORDER BY h.service_name) as registered_services,
    array_agg(h.status ORDER BY h.service_name) as service_statuses,
    s.e2e_triggered,
    s.e2e_pipeline_id,
    s.created_at,
    s.completed_at
FROM cd_coordination_sessions s
LEFT JOIN cd_commit_history h ON s.commit_hash = h.commit_hash
WHERE s.commit_hash = '{COMMIT_HASH}'
GROUP BY s.commit_hash, s.pr_number, s.status, s.expected_service_count, 
         s.expected_services, s.e2e_triggered, s.e2e_pipeline_id, 
         s.created_at, s.completed_at;
```