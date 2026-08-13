# Schema Versioning Strategy

## Problem Statement

### Current Scenario
We implemented legacy field detection and removal in `ReindexManager._get_legacy_fields()`:
- Detects fields in documents that are **not** in the target schema
- Removes them during reindex via Painless script

### The Issue
**Legacy fields only exist in documents, not in the mapping definition.**

Example:
- ES mapping for `organizations` index: `{properties: {id, name, description, ...}}`
- Schema in library-schemas-common: Same `{properties: {id, name, description, ...}}`
- Actual documents: `{id, name, description, ..., frequency_start_time, ...}` ← Legacy field

**Comparison problem:**
```python
# Current logic
current_mapping_properties = get_current_mapping()  # {id, name, description, ...}
target_schema_properties = get_target_schema()      # {id, name, description, ...}
legacy_fields = current_mapping - target_schema     # EMPTY! Neither has the field
# Result: No legacy fields detected, no reindex triggered
```

### Correct Detection Requires Document Scanning
To find actual legacy fields in documents:
```python
# What we need
fields_in_documents = aggregate_all_fields_from_docs()  # {id, name, ..., frequency_start_time, ...}
target_schema_properties = get_target_schema()          # {id, name, description, ...}
legacy_fields = fields_in_documents - target_schema     # [frequency_start_time] ← Found!
# Result: Reindex triggered, field removed
```

### The Performance Problem
**On every startup**, if we scan documents:
- Thousands of documents = slow bootstrap
- Aggregations on large indices = expensive ES operations
- **This happens even if:**
  - Schema hasn't changed
  - Documents are already clean
  - No legacy fields exist anymore

**Example timeline:**
```
Startup 1: New schema deployed → Scan docs, remove frequency_start_time
  Time: 30-60 seconds (full aggregation)
  Documents cleaned: frequency_start_time removed

Startup 2-100: Same schema → Scan docs again (unnecessary!)
  Time: 30-60 seconds EVERY TIME
  Result: Waste of resources
```

---

## What is Schema Versioning?

### Definition
**Schema versioning** is a mechanism to track when a schema changes so we only perform legacy field detection/cleanup when the schema actually differs from the last known state.

### How It Works

```
Schema Version = Hash of current schema definition
  e.g., "abc123def456..." = SHA256(organization.json content)

When reindex starts:
1. Calculate current schema version (hash)
2. Retrieve last-known schema version (from storage)
3. Compare:
   ✓ If SAME → Schema hasn't changed, skip document scan
   ✓ If DIFFERENT → Schema changed, scan documents for legacy fields
4. After cleanup completes → Store current schema version
```

### Why Needed in This Scenario

| Scenario | Without Versioning | With Versioning |
|----------|-------------------|-----------------|
| **First startup after schema change** | ❌ Miss legacy fields (mapping comparison fails) | ✅ Detect & remove legacy fields (document scan) |
| **Subsequent startups (no change)** | ❌ Scan documents every time (slow) | ✅ Skip scan, use stored version (fast) |
| **Multiple schema changes** | ❌ Always scan (inefficient) | ✅ Only scan when schema differs |
| **Large indices (10k+ docs)** | ❌ 30-60s per startup | ✅ <1s after first cleanup |

---

## Implementation Options

### Option 1: Metadata Document in Same Index (Recommended)

**Mechanism:**
Store a special document with schema version info inside each index.

**Implementation:**
```python
# Document stored in each index
Document ID: "_cleanup_metadata"  (or "_schema_metadata")
Index: organizations
Content: {
  "schema_hash": "abc123def456...",
  "last_cleanup_timestamp": "2026-02-12T10:30:00Z",
  "schema_version": "1.2.3",
  "cleaned_fields": ["frequency_start_time"],
  "document_count_at_cleanup": 1250
}
```

**Flow:**
```
On ReindexManager startup:
1. Try to get: GET organizations/_doc/_cleanup_metadata
2. If not found → First time, calculate schema hash, proceed with scan
3. If found:
   - Compare stored schema_hash vs current schema_hash
   - If DIFFERENT → Schema changed, scan documents, then update metadata
   - If SAME → Schema unchanged, skip scan, early exit
4. After cleanup → PUT organizations/_doc/_cleanup_metadata (update)
```

**Pros:**
- ✅ Simple implementation
- ✅ No extra index
- ✅ Metadata lives in the index it describes
- ✅ Single document read = instant
- ✅ Easy to query/debug: `GET organizations/_doc/_cleanup_metadata`
- ✅ Migrations easy (document can be updated/deleted manually)

**Cons:**
- ❌ One extra document per index (negligible - 1KB per index)
- ❌ Need to exclude this document from searches/aggregations

**Code changes needed:**
```python
# New methods in ReindexManager
async def _get_schema_hash(target_mapping: dict) -> str:
    """Calculate SHA256 hash of schema"""
    
async def _get_cleanup_metadata(index_name: str) -> dict | None:
    """Retrieve cleanup metadata document"""
    
async def _save_cleanup_metadata(index_name: str, metadata: dict) -> None:
    """Save updated cleanup metadata"""
    
async def _should_scan_for_legacy_fields(index_name: str, current_hash: str) -> bool:
    """Check if document scan is needed"""
```

---

### Option 2: Mapping `_meta` Field

**Mechanism:**
Store schema version in the Elasticsearch mapping metadata (part of mapping definition).

**Implementation:**
```json
// Inside mapping for organizations index
{
  "settings": {...},
  "mappings": {
    "_meta": {
      "schema_hash": "abc123def456...",
      "last_cleanup_timestamp": "2026-02-12T10:30:00Z",
      "schema_version": "1.2.3"
    },
    "properties": {
      "id": {...},
      "name": {...},
      ...
    }
  }
}
```

**Flow:**
```
On ReindexManager startup:
1. GET organizations/_mapping
2. Extract _meta.schema_hash
3. Compare vs current schema_hash
4. Same logic as Option 1, but metadata in mapping
```

**Pros:**
- ✅ Part of standard mapping metadata
- ✅ No extra documents
- ✅ Mapping update happens when schema changes anyway
- ✅ Clean, architectural approach

**Cons:**
- ❌ Requires updating mapping (PUT request)
- ❌ Complex to implement (mapping updates have constraints)
- ❌ Harder to update metadata without reindexing
- ❌ Mixing concerns (mapping + cleanup metadata)

**Code changes needed:**
```python
# New methods in ReindexManager
async def _get_mapping_metadata(index_name: str) -> dict:
    """Extract _meta from current mapping"""
    
async def _update_mapping_metadata(index_name: str, metadata: dict) -> None:
    """Update _meta in mapping"""
```

---

### Option 3: Dedicated Metadata Index (Not Recommended)

**Mechanism:**
Create a separate `_ailevate_cleanup_metadata` index to track all indices.

**Implementation:**
```
Index: _ailevate_cleanup_metadata
Documents:
{
  "_id": "organizations",  // index name as ID
  "schema_hash": "abc123def456...",
  "last_cleanup_timestamp": "2026-02-12T10:30:00Z",
  "last_cleanup_status": "success",
  "cleaned_fields": ["frequency_start_time"]
}
```

**Pros:**
- ✅ Centralized tracking of all indices
- ✅ Easy to query cleanup history
- ✅ Can add more metadata (success rate, error logs, etc.)
- ✅ Clean separation of concerns

**Cons:**
- ❌ Extra index to maintain
- ❌ More overhead (another index to check)
- ❌ Bootstrap complexity increases
- ❌ Needs cleanup itself
- ❌ Not worth it for simple versioning

---

### Option 4: Configuration File or Secret

**Mechanism:**
Store schema versions in environment variable or external config file.

**Example:**
```yaml
# config/schema_versions.yaml
organizations:
  schema_hash: "abc123def456..."
  last_cleanup: "2026-02-12T10:30:00Z"
  
claims:
  schema_hash: "def789ghi012..."
  last_cleanup: "2026-02-12T10:25:00Z"
```

**Pros:**
- ✅ Version controlled
- ✅ Clear history
- ✅ No ES overhead

**Cons:**
- ❌ Manual updates required
- ❌ Easy to get out of sync
- ❌ Not suitable for runtime tracking
- ❌ Requires deployment to update

---

## Comparison Table

| Feature | Option 1: Metadata Doc | Option 2: Mapping Meta | Option 3: Separate Index | Option 4: Config File |
|---------|----------------------|----------------------|------------------------|----------------------|
| **Performance** | ⭐⭐⭐⭐⭐ (1 doc read) | ⭐⭐⭐⭐ (mapping read) | ⭐⭐⭐ (extra index check) | ⭐⭐⭐ (file read) |
| **Complexity** | ⭐⭐⭐ (Simple) | ⭐⭐⭐⭐ (Complex) | ⭐⭐⭐⭐ (Multiple steps) | ⭐⭐ (Very Simple) |
| **Maintenance** | ⭐⭐⭐⭐ (Automatic) | ⭐⭐⭐⭐ (Automatic) | ⭐⭐⭐ (Manual cleanup) | ⭐⭐ (Manual updates) |
| **Scalability** | ⭐⭐⭐⭐⭐ (Per-index) | ⭐⭐⭐⭐⭐ (Per-index) | ⭐⭐⭐ (Centralized) | ⭐⭐ (Centralized) |
| **Debuggability** | ⭐⭐⭐⭐⭐ (Easy query) | ⭐⭐⭐⭐ (Mapping query) | ⭐⭐⭐⭐⭐ (Centralized) | ⭐⭐⭐ (File based) |
| **Extra Resources** | ❌ (1 doc/index) | ❌ (None) | ✅ (New index) | ❌ (File only) |

---

## Recommended Approach: Option 1

### Why Option 1 (Metadata Document in Same Index)?

1. **Best Performance**
   - Single document read = instant
   - No additional ES operations
   - Negligible storage (< 1KB per index)

2. **Simplicity**
   - Easy to implement
   - Easy to understand
   - Easy to debug: `GET organizations/_doc/_cleanup_metadata`

3. **Self-contained**
   - Metadata lives with its data
   - No external dependencies
   - Migrations simple (delete if needed)

4. **Automatic Updates**
   - Updated after each cleanup
   - No manual intervention
   - Always current

5. **Perfect for This Use Case**
   - One hash check per startup
   - Only triggers scan when schema changes
   - Minimal overhead

### Implementation Pattern

```python
class ReindexManager:
    METADATA_DOC_ID = "_cleanup_metadata"
    
    async def run(self) -> None:
        """Main reindex orchestration."""
        # 1. Load target schema
        target_mapping = await self._load_target_mapping()
        
        # 2. Calculate schema hash
        schema_hash = self._get_schema_hash(target_mapping)
        
        # 3. Check if cleanup needed
        metadata = await self._get_cleanup_metadata()
        if metadata and metadata["schema_hash"] == schema_hash:
            self.logger.info(f"Index {self.index} already cleaned for this schema")
            return  # Skip reindex
        
        # 4. Scan documents for legacy fields
        legacy_fields = await self._detect_legacy_fields_from_documents()
        
        if not legacy_fields:
            self.logger.info(f"No legacy fields found in {self.index}")
            await self._save_cleanup_metadata(schema_hash, [])
            return
        
        # 5. Perform reindex with cleanup
        await self._reindex_with_field_removal(legacy_fields)
        
        # 6. Update metadata
        await self._save_cleanup_metadata(schema_hash, legacy_fields)
```

---

## Timeline: With vs Without Versioning

### Without Schema Versioning
```
Startup 1: 45 seconds (aggregation scan + reindex)
Startup 2: 45 seconds (unnecessary scan)
Startup 3: 45 seconds (unnecessary scan)
Startup 4: 45 seconds (unnecessary scan)
...
Total for 10 startups: 450 seconds of wasted scanning
```

### With Schema Versioning (Option 1)
```
Startup 1: 45 seconds (aggregation scan + reindex)
  └─ Store: schema_hash_v1 + cleaned_fields
  
Startup 2: <1 second (hash match, skip scan)
Startup 3: <1 second (hash match, skip scan)
Startup 4: <1 second (hash match, skip scan)
...
Startup 11 (schema changes): 45 seconds (new hash detected, rescan + reindex)
  └─ Store: schema_hash_v2 + cleaned_fields

Total for 20 startups: ~90 seconds instead of 900 seconds
```

**Savings: 90% reduction in bootstrap time after first cleanup**

---

## Summary

| Aspect | Details |
|--------|---------|
| **What** | Schema versioning tracks when to perform legacy field cleanup |
| **Why** | Avoid redundant document scans on every startup when schema hasn't changed |
| **How** | Hash current schema, compare against stored version, only scan if different |
| **Best Implementation** | Metadata document in same index (Option 1) |
| **Storage** | 1 special document per index containing: schema_hash, timestamp, cleaned_fields |
| **Performance Gain** | 90%+ reduction in startup time after first cleanup |
| **Bootstrap Impact** | First time: normal (includes scan); Subsequent: instant (if schema unchanged) |

---

## Next Steps

Once approved, implementation will:
1. ✅ Add schema hashing utility
2. ✅ Implement metadata document read/write methods
3. ✅ Add document aggregation for field detection
4. ✅ Integrate versioning check into ReindexManager.run()
5. ✅ Update tests with versioning scenarios
6. ✅ Update logging with version info
