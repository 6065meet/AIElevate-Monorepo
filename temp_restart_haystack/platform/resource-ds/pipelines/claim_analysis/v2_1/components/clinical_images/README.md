# ClinicalImages

LLM agent that analyzes pre-extracted clinical imaging text and returns a structured assessment of documentation quality and medical necessity support.

> **Pipeline status:** stub directory exists; component is **not yet wired** into the active pipeline.

---

## Quick Reference

### Contract

**Input** — `run(working_memory: dict)`

| Key | Required | Description |
|-----|----------|-------------|
| `working_memory["clinical_images"]` | Yes | `ClinicalImagesResult` produced by the upstream PDF extraction step |
| `working_memory["service_lines"]` | No | Used to extract CPT and diagnosis codes for LLM context |

**Output** — `dict`

| Key | Type | Description |
|-----|------|-------------|
| `analysis` | `dict` | `ClinicalImagesAnalysis` (see fields below) |
| `pdf_texts` | `dict[str, str]` | `{image_id: extracted_text}` — passed through for debug bundle |
| `errors` | `Optional[str]` | Non-`None` only on unexpected exceptions; early-exit paths set this to `None` |

`ClinicalImagesAnalysis` fields:

| Field | Type | Description |
|-------|------|-------------|
| `enc_ids_analyzed` | `List[str]` | Encounter IDs from successfully extracted images |
| `pdfs_processed` | `int` | Count of images that reached the LLM |
| `images_extracted` | `int` | `stats.image_records_found` from upstream (total found, not just processed) |
| `analysis` | `str` | 2–3 paragraph narrative of documentation quality and findings |
| `documentation_quality` | `str` | `"HIGH"` / `"MEDIUM"` / `"LOW"` |
| `supports_medical_necessity` | `bool` | Whether imaging docs support necessity for billed services |
| `key_findings` | `List[str]` | Key imaging findings extracted from the reports |

### Wiring (when active)

```
upstream_extraction → working_memory["clinical_images"]
                    → ClinicalImages.run(working_memory)
                    → working_memory["clinical_images_analysis"]
```

### Error states

| Condition | Behavior |
|-----------|----------|
| `upstream_status` is `"no_data"` or `"failed"` | Early exit — `documentation_quality: LOW`, `errors: None` |
| `images` list is empty | Early exit — `documentation_quality: LOW`, `errors: None` |
| No images with `status == "success"` and non-empty `extracted_text` | Early exit — `documentation_quality: LOW`, `errors: None` |
| LLM returns invalid response type | Returns `documentation_quality: LOW`, `errors: "Invalid LLM response format"` |
| Unexpected exception | Returns `documentation_quality: LOW`, `errors: "<exception message>"` |

### Env vars

| Variable | Required | Description |
|----------|----------|-------------|
| `QWEN3_BASE_URL` | Yes | Azure endpoint base URL for the Qwen3 model |
| `QWEN3_API_KEY` | Yes | API key for the Azure Qwen3 endpoint |

---

## What it does

1. Reads `working_memory["clinical_images"]` (a `ClinicalImagesResult` from the upstream extraction step)
2. Filters to images where `status == "success"` and `extracted_text` is non-empty
3. Extracts CPT and diagnosis codes from `working_memory["service_lines"]` for LLM context
4. Combines image texts with metadata headers
5. Calls the LLM for a structured `ClinicalImagesAnalysis`
6. Backfills `enc_ids_analyzed`, `pdfs_processed`, and `images_extracted` from working memory stats

---

## Input schema

`working_memory["clinical_images"]` shape (produced by upstream extraction step):

```python
{
    "status":  "success",   # "success" | "partial" | "failed" | "no_data"
    "message": "Extracted text from 3/3 PDFs.",
    "images": [
        {
            "image_id":      "abc123",
            "enc_id":        "enc456",
            "image_desc":    "Operative Report",
            "extracted_text": "...",
            "status":        "success",   # only these reach the LLM
            "error":         None,
            "total_pages":   2,
        },
        ...
    ],
    "stats": {
        "enc_ids_requested":  3,
        "image_records_found": 3,
        "pdfs_attempted":     3,
        "pdfs_extracted":     3,
        "pdfs_failed":        0,
    }
}
```

`working_memory["service_lines"][*]["submission"]["diagnosisCodes"]` entries may be either:
- `{"code": "I10", "description": "Essential (primary) hypertension"}` (dict)
- `"I10"` (plain string)

Both formats are handled.

---

## Usage

```python
from components.clinical_images import ClinicalImages

result = ClinicalImages().run(working_memory=working_memory)
analysis  = result["analysis"]
pdf_texts = result["pdf_texts"]

if result["errors"]:
    print(f"Error: {result['errors']}")
else:
    print(analysis["documentation_quality"])
    print(analysis["supports_medical_necessity"])
    for finding in analysis["key_findings"]:
        print(f"  • {finding}")
```

