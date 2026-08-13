# ClinicalImagesComponent

> **Type**: Gateway / Processor
>
> **Status**: Ready for Integration

Given a list of encounter IDs, this component queries `dbo.patient_images` for image metadata, downloads each PDF from Azure Blob Storage, and extracts the full text via an MCP `read_pdf_text` tool call. No LLM is involved — raw extracted text is forwarded as-is for downstream reasoning.

## Quick Start

### What It Does

Accepts a list of encounter IDs, looks up associated PDF images in SQL, downloads each PDF from Azure Blob Storage, and returns structured extracted text alongside processing statistics.
### Component Architecture

```mermaid
flowchart TB
    subgraph Input["Component Input"]
        I1["enc_ids: list[str]"]
    end

    subgraph Stage1["Stage 1: Normalisation"]
        A["Deduplicate & strip enc_ids"]
    end

    subgraph Stage2["Stage 2: SQL Lookup"]
        B["query_image_ids_from_sql()"]
        DB[("dbo.patient_images")]
    end

    subgraph Stage3["Stage 3: MCP Session Init"]
        C["initialize_mcp_session()"]
        MCP[("MCP Server")]
    end

    subgraph Stage4["Stage 4: PDF Extraction · per image"]
        D["extract_pdf_text_from_url()"]
        BLOB[("Azure Blob Storage")]
        MCP2[("MCP Server<br/>read_pdf_text")]
    end

    subgraph Output["Component Output"]
        O1["result: ClinicalImagesResult"]
    end

    I1 --> A
    A -->|"empty list"| O1
    A --> B
    B <-->|"SELECT"| DB
    B -->|"no records"| O1
    B --> C
    C <-->|"POST /mcp initialize"| MCP
    C -->|"session_info + headers"| D
    D <-->|"GET pdf bytes"| BLOB
    D <-->|"tools/call read_pdf_text"| MCP2
    D --> O1
```

### Pipeline Integration Points

| Direction | Component | Connection | Data Type |
|-----------|-----------|------------|-----------|
| **Receives from** | `InputDataGateway` | `.enc_ids` → `.enc_ids` | `list[str]` |
| **Sends to** | master-schema pipeline runner | `.result` persisted to Elasticsearch `dm_master_schema` index | `ClinicalImagesResult` |

### Data Flow

```mermaid
flowchart LR
    subgraph Models["Data Models"]
        M1["list[str]<br/>enc_ids"]
        M2["list[dict]<br/>image records"]
        M3["session_info<br/>dict"]
        M4["extraction<br/>dict · per image"]
        M5["ClinicalImagesResult"]
    end

    M1 -->|"query_image_ids_from_sql"| M2
    M2 -->|"initialize_mcp_session"| M3
    M3 -->|"extract_pdf_text_from_url × N"| M4
    M4 -->|"aggregate"| M5
```

## Detailed Architecture

### Stage 1 — Normalisation

Converts the raw `enc_ids` list into a sorted, deduplicated set of non-empty strings. Short-circuits immediately if the result is empty.

### Stage 2 — SQL Lookup

```mermaid
flowchart LR
    Input["enc_ids: list[str]"] --> Q["query_image_ids_from_sql()"]
    Q -->|"CAST AS UNIQUEIDENTIFIER IN (...)"| DB[("dbo.patient_images")]
    DB --> Q
    Q -->|"empty list"| NO["no_data result"]
    Q -->|"records"| Next["Stage 3"]
```

`query_image_ids_from_sql()` builds a parameterised `SELECT` with explicit `CAST(... AS UNIQUEIDENTIFIER)` placeholders (required by pyodbc) and returns a list of dicts with keys `enc_id`, `image_id`, `image_desc`, `create_timestamp`, `person_id`, `image_file`. SQL errors are caught and logged; an empty list is returned, which resolves to a `no_data` result.

### Stage 3 — MCP Session Initialisation

```mermaid
flowchart LR
    URL["MCP_URL"] --> Init["initialize_mcp_session()"]
    Init -->|"POST /mcp initialize"| MCP[("MCP Server")]
    MCP --> Init
    Init -->|"None"| ERR["RuntimeError raised"]
    Init -->|"session_info dict<br/>session_id · headers"| Next["Stage 4"]
```

A single session is created before the image loop and reused for all PDF extractions. Failure raises `RuntimeError` because there is no point continuing without a working MCP connection.

### Stage 4 — PDF Extraction (per image)

```mermaid
flowchart TD
    Record["image record"] --> URL["Build blob URL<br/>from template + image_id"]
    URL --> DL["GET PDF bytes<br/>from Azure Blob"]
    DL -->|"HTTP error / timeout"| FAIL["ClinicalImage<br/>status: failed"]
    DL -->|"bytes"| B64["base64-encode"]
    B64 --> MCP["MCP tools/call<br/>read_pdf_text"]
    MCP -->|"error"| FAIL
    MCP -->|"extracted_text"| OK["ClinicalImage<br/>status: success"]
```

Each image is processed independently. Failures are non-fatal — the image is still appended to the result with `status: "failed"` and `error` populated. After the loop, the aggregate status is derived:

| Condition | `ClinicalImagesResult.status` |
|-----------|-------------------------------|
| All images succeeded | `"success"` |
| Mix of success + failure | `"partial"` |
| All images failed | `"failed"` |
| No records found / no enc_ids | `"no_data"` |

## Interface

### Inputs

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `enc_ids` | `list[str]` | Yes | Encounter IDs to look up in `dbo.patient_images`. Duplicates and blank strings are silently removed. |

### Outputs

| Output Key | Type | Description |
|------------|------|-------------|
| `result` | `ClinicalImagesResult` | All image records with extracted text and processing stats. |

#### `ClinicalImagesResult` fields

| Field | Type | Description |
|-------|------|-------------|
| `images` | `list[ClinicalImage]` | One entry per image record returned from SQL. |
| `stats` | `ClinicalImagesStats` | Counts for enc_ids requested, records found, PDFs extracted/failed. |
| `status` | `"success" \| "partial" \| "failed" \| "no_data"` | Aggregate extraction status. |
| `message` | `str \| None` | Human-readable summary. |

#### `ClinicalImage` fields

| Field | Type | Description |
|-------|------|-------------|
| `enc_id` | `str` | Encounter ID this image belongs to. |
| `image_id` | `str` | Unique image identifier from SQL. |
| `image_desc` | `str` | Description from SQL (e.g. `"Operative Report"`). |
| `pdf_url` | `str` | Direct Azure Blob URL used to download the PDF. |
| `extracted_text` | `str` | Full text extracted from the PDF. Empty on failure. |
| `status` | `"success" \| "failed"` | Per-image extraction outcome. |
| `error` | `str \| None` | Failure reason when `status == "failed"`. |
| `total_pages` | `int` | Page count of the PDF (0 on failure). |
| `create_timestamp` | `str \| None` | Record creation timestamp from SQL. |
| `person_id` | `str \| None` | Patient identifier from SQL. |

#### `ClinicalImagesStats` fields

| Field | Type | Description |
|-------|------|-------------|
| `enc_ids_requested` | `int` | Unique enc_ids submitted. |
| `image_records_found` | `int` | Records returned from SQL. |
| `pdfs_attempted` | `int` | PDFs for which extraction was attempted. |
| `pdfs_extracted` | `int` | PDFs successfully extracted. |
| `pdfs_failed` | `int` | PDFs that failed extraction. |

## Usage

### Standalone

```python
from components.clinical_images.component import ClinicalImagesComponent

component = ClinicalImagesComponent(
    mcp_url="http://localhost:8000/mcp",       # or set MCP_URL env var
)
output = component.run(enc_ids=["CE0FA5D8-...", "B277E18F-..."])
result = output["result"]

print(result.status, result.message)
for img in result.images:
    print(img.image_id, img.status, img.extracted_text[:200])
```

### In a Haystack Pipeline

```python
from haystack import Pipeline
from components.clinical_images.component import ClinicalImagesComponent

pipeline = Pipeline()
pipeline.add_component("clinical_images", ClinicalImagesComponent())

result = pipeline.run({"clinical_images": {"enc_ids": ["12345", "67890"]}})
images_result = result["clinical_images"]["result"]

for img in images_result.images:
    print(img.image_id, img.status, img.extracted_text[:100])
```

### Development / Step-by-Step

Use the notebook at [`nb/dev_test.ipynb`](nb/dev_test.ipynb) to walk through each layer individually:

1. **Cell 3** — imports & path setup
2. **Cell 4** — set `TEST_ENC_IDS`
3. **Cells 5–7** — SQL: build engine → test connection → query records
4. **Cell 8** — MCP: initialise session
5. **Cells 9–10** — PDF: construct blob URL → download & extract a single image
6. **Cells 11–12** — full `component.run()` end-to-end
7. **Cells 13–14** — inspect outputs (DataFrame table + per-image text preview)

## Edge Cases & Error Handling

| Scenario | Behavior | Result |
|----------|----------|--------|
| `enc_ids` is empty | Returns immediately | `status: "no_data"`, empty `images` |
| No SQL records found | Returns immediately | `status: "no_data"`, empty `images` |
| SQL query error | Caught and logged | `status: "no_data"`, empty `images` |
| MCP server unavailable | Raises `RuntimeError` | Exception — pipeline should catch and halt |
| PDF download fails (404 / timeout) | Records failure, continues to next image | `status: "failed"` on that `ClinicalImage`, `error` populated |
| MCP text extraction returns empty text | Marks `status: "success"`, `extracted_text` is `""` | Downstream must handle empty strings |
| Mix of success / failure across PDFs | Both included in `images` list | `status: "partial"` on `ClinicalImagesResult` |

**SQL errors** are caught and logged; an empty `no_data` result is returned.  
**MCP init failure** raises `RuntimeError` — there is no point continuing without a session since all image extractions would fail.  
**Per-image failures** are non-fatal; the image is included with `status: "failed"` and the error message.

## Environment Setup

### Environment Variables

| Variable | Description | Required | Default |
|----------|-------------|----------|---------|
| `SQL_DATABASE_URL` | Full SQLAlchemy connection URL | No (A) | — |
| `DB_SERVER` | SQL Server host | No (B) | — |
| `DB_UID` | SQL login username | No (B) | — |
| `DB_PWD` | SQL login password | No (B) | — |
| `DB_DATABASE` | Database name | No (B) | — |
| `SQL_PORT` | SQL Server port | No | `1433` |
| `ODBC_DRIVER` | ODBC driver name | No | `ODBC Driver 17 for SQL Server` |
| `ENCRYPT` | ODBC Encrypt flag | No | `yes` |
| `TRUST_SERVER_CERT` | ODBC TrustServerCertificate | No | `yes` |
| `MCP_URL` | MCP server endpoint | No | `http://localhost:8000/mcp` |
| `AZURE_BLOB_URL_TEMPLATE` | Blob URL with `{image_id}` placeholder | No | Built-in production URL |

> **(A)** If `SQL_DATABASE_URL` is set, it takes precedence and the individual `DB_*` vars are ignored.
> **(B)** All four `DB_SERVER`, `DB_UID`, `DB_PWD`, `DB_DATABASE` must be set together when `SQL_DATABASE_URL` is absent.

### External Service Dependencies

| Service | Purpose | Required | Failure Mode |
|---------|---------|----------|--------------|
| SQL Server (`dbo.patient_images`) | Image metadata lookup | Yes | Returns `no_data` |
| Azure Blob Storage | PDF file download | Yes | Per-image `failed` status |
| MCP server (`read_pdf_text`) | PDF text extraction | Yes | Raises `RuntimeError` |

### Python Dependencies

```
haystack-ai>=2.0.0
pydantic>=2.0.0
requests>=2.28.0
sqlalchemy>=2.0.0
pyodbc
python-dotenv
```

## Testing

Integration tests live in [`tests/clinical_images/`](../../../../tests/clinical_images/) and run against **real external services** — SQL Server, Azure Blob Storage, and the MCP server. No mocks.

```bash
# from the v2 root (activate venv first)
python -m pytest tests/clinical_images/ -v
# 62 tests, ~20 s
```

### Test Structure

| File | Scope | What it proves |
|------|-------|----------------|
| `conftest.py` | session | Loads `.env`; creates shared SQL record set and MCP session once |
| `test_utils.py` | unit / integration | Each utility function in isolation: engine build, DB ping, SQL query, MCP session init, PDF download + extraction |
| `test_component.py` | end-to-end | Full `component.run(TEST_ENC_IDS)` with content assertions |

### Key assertions (will fail if the pipeline is silently broken)

- **`test_status_is_success`** — fails if any PDF extraction fails (`partial` / `failed` / `no_data` are not acceptable)
- **`test_no_pdfs_failed`** — `stats.pdfs_failed` must be exactly 0
- **`test_all_enc_ids_have_at_least_one_image`** — every input enc_id must appear in results
- **`test_successful_images_have_substantial_text`** — `len(extracted_text) > 100` per image
- **`test_extracted_text_contains_medical_keywords`** — combined text must match ≥ 3 clinical keywords
- **`test_total_pages_is_at_least_one`** — real PDFs cannot have 0 pages
- **`test_pdf_urls_are_https_azure_blob_urls`** — URL shape is validated

### Prerequisites

- `.env` at the repo root with all required DB and MCP variables set
- MCP server running and reachable at `MCP_URL`
- Network access to SQL Server and Azure Blob Storage

If a service is unreachable the affected tests **fail** (not skip) — unavailability is treated as a regression.