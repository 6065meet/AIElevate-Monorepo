# ICD-10 Elasticsearch Data Collection & Indexing Pipeline

Production Implementation Plan (Extended Version)

Audience: Coding agent implementing ingestion, validation, and indexing
pipeline.

Architecture: Three-index model - icd10_codes\_* - icd10_notes\_* -
icd10_rules\_\*

------------------------------------------------------------------------

# 1. Authoritative Data Source

Source of truth: CDC / NCHS ICD-10-CM Fiscal Year Release Files

Artifacts required: - Tabular List - Alphabetic Index - Addenda -
Official Guidelines (reference only)

Each FY release becomes active October 1.

Pipeline requirements: - Download FY-specific release - Store raw
artifact + checksum - Version all outputs - Never mutate historical FY
indices

------------------------------------------------------------------------

# 2. Elasticsearch Index Mappings

## 2.1 Codes Index Mapping (Example)

``` json
{
  "mappings": {
    "properties": {
      "code": {"type": "keyword"},
      "short_desc": {"type": "text", "fields": {"raw": {"type": "keyword"}}},
      "long_desc": {"type": "text"},
      "chapter": {"type": "keyword"},
      "chapter_range": {"type": "keyword"},
      "category3": {"type": "keyword"},
      "parent_code": {"type": "keyword"},
      "is_billable": {"type": "boolean"},
      "is_header": {"type": "boolean"},
      "effective_fy": {"type": "keyword"},
      "effective_start": {"type": "date"},
      "effective_end": {"type": "date"}
    }
  }
}
```

## 2.2 Notes Index Mapping (Example)

``` json
{
  "mappings": {
    "properties": {
      "note_id": {"type": "keyword"},
      "note_type": {"type": "keyword"},
      "anchor_code": {"type": "keyword"},
      "applies_to": {"type": "keyword"},
      "targets": {
        "type": "nested",
        "properties": {
          "code": {"type": "keyword"},
          "range_start": {"type": "keyword"},
          "range_end": {"type": "keyword"}
        }
      },
      "note_text": {"type": "text"},
      "effective_fy": {"type": "keyword"}
    }
  }
}
```

## 2.3 Rules Index Mapping (Example)

``` json
{
  "mappings": {
    "properties": {
      "rule_type": {"type": "keyword"},
      "category3": {"type": "keyword"},
      "exclusion_kind": {"type": "keyword"},
      "sequencing_kind": {"type": "keyword"},
      "from_scope": {"type": "keyword"},
      "to_code": {"type": "keyword"},
      "requires_7th": {"type": "boolean"},
      "requires_placeholder_x": {"type": "boolean"},
      "min_base_chars_before_7th": {"type": "integer"},
      "note_id": {"type": "keyword"}
    }
  }
}
```

------------------------------------------------------------------------

# 3. Example Bulk Index Payload

``` json
{ "index": { "_index": "icd10_codes_fy2026", "_id": "S43.50XA" } }
{ "code": "S43.50XA", "category3": "S43", "is_billable": true }

{ "index": { "_index": "icd10_rules_fy2026", "_id": "rule_S43_requires7th" } }
{ "rule_type": "requires_7th_char", "category3": "S43", "requires_7th": true, "requires_placeholder_x": true }
```

------------------------------------------------------------------------

# 4. Example \_msearch Query Pattern

``` json
POST _msearch
{"index": "icd10_codes_current"}
{"query": {"terms": {"code": ["S43.50A", "E11.9"]}}}
{"index": "icd10_rules_current"}
{"query": {"terms": {"category3": ["S43", "E11"]}}}
```

------------------------------------------------------------------------

# 5. Haystack-Compatible Component Stubs (Conceptual)

``` python
class AcquireReleaseComponent:
    def run(self, fy: str) -> dict:
        ...

class ParseTabularComponent:
    def run(self, artifact_path: str) -> dict:
        ...

class ParseNotesComponent:
    def run(self, artifact_path: str) -> dict:
        ...

class DeriveRulesComponent:
    def run(self, codes: list, notes: list) -> dict:
        ...

class IndexToElasticsearchComponent:
    def run(self, dataset: list, index_name: str) -> None:
        ...

class PromoteAliasesComponent:
    def run(self, fy: str) -> None:
        ...
```

Each component: - Has deterministic inputs/outputs - Is independently
testable - Avoids side effects outside of defined scope

------------------------------------------------------------------------

# 6. CI Validation Checklist

Pipeline must fail if:

-   Code count mismatch vs official FY total
-   Any rule references missing note_id
-   Any malformed ICD code pattern detected
-   Duplicate code IDs found
-   Bulk indexing error rate \> 0
-   Alias promotion attempted before validation success

CI should include:

-   Sample denial scenario tests
-   Format validation tests (7th char, placeholder X)
-   Excludes1 edge detection test
-   Sequencing rule validation test
-   Performance smoke test (existence lookup \< 10ms typical)

------------------------------------------------------------------------

# 7. Runtime Denial Flow (Final)

1.  Validate code existence (codes index)
2.  Apply deterministic rules (rules index)
3.  Fetch instructional text for triggered rules (notes index)
4.  Return structured recommendation payload

------------------------------------------------------------------------

END OF EXTENDED PRODUCTION PLAN
