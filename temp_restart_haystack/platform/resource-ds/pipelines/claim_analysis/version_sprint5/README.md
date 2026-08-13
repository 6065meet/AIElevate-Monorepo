# Claim Analysis Pipeline version_sprint5

An AI-powered medical claims analysis system that performs comprehensive evaluation of denied insurance claims through clinical context extraction, service line recommendations, and policy verification.

## Overview

This pipeline orchestrates 10 active components to analyze denied medical claims, extract clinical context, recommend appropriate billing codes, and verify against insurance policies inline via tool calling during the recommendation step.

### Key Features

- **Comprehensive Clinical Analysis**: Extracts context from multiple clinical data sources (HOPI, Physical Exam, DAP, Orders, Images)
- **Intelligent Service Line Recommendations**: AI-powered billing code recommendations based on clinical evidence
- **Inline Policy Verification**: ServiceLineRecommender uses real tool calls (BM25 policy search + deterministic code list check) to verify against payer policy before finalising recommendations
 - **Dedicated ICD-10 Analysis Phase**: An explicit ICD-10 Analyzer stage produces structured `icd10_analysis` from assembled denial, coverage, and clinical context and exposes it in the pipeline outputs
- **Debug Bundle Generation**: Full traceability with intermediate outputs and working memory snapshots

## Architecture

### Pipeline Flow

```mermaid
flowchart TD
    A([Claim ID]) --> B

    subgraph Phase1["Phase 1 · Claim & Denial"]
        B["ClaimRetrieval\n(Elasticsearch)"]
        C["DenialAnalyzer"]
        B -- working_memory --> C
    end

    subgraph Phase2["Phase 2 · Coverage"]
        D["CoverageEvaluator\n(PolicyBot API · LLM policy select · LLM text verify)"]
    end

    subgraph Phase3["Phase 3 · Clinical Context  (logically parallel)"]
        E["ClinicalHOPI"]
        F["ClinicalPhysicalExam"]
        G["ClinicalDAP"]
        H["ClinicalOrders"]
        I["ClinicalImages\n(not yet implemented)"]
    end

    subgraph Phase4["Phase 4 · Recommendation  (per denied line)"]
        J1["Assemble context\n(denial + coverage + clinical)"]
        J2(["Tool calls\n(max 5 iterations)"])
        K["select_policy\n(catalog lookup)"]
        L["search_policy_text\n(BM25)"]
        M["check_code_coverage\n(deterministic)"]
        J3["Produce recommendation"]
        J1 --> J2
        J2 <--> K
        J2 <--> L
        J2 <--> M
        J2 --> J3
    end

    OUT[/"action_path · denial_root_cause · reasoning · policy_evidence · clinical_support_points · recommended_icd10_codes · icd10_rationale · appeal_arguments · appeal_strength · documentation_needed · summary · confidence_score"/]

    C -- denial_analysis --> D
    C -- working_memory\ndenial_analysis --> Phase3
    B -- working_memory --> Phase2
    B -- working_memory --> Phase3

    D -- "policy_evaluation\npolicy_text\npolicy_catalog" --> J1
    C -- denial_analysis --> J1
    B -- working_memory --> J1

    E -- hopi_analysis --> J1
    F -- physical_exam_analysis --> J1
    G -- dap_analysis --> J1
    H -- orders_analysis --> J1
    I -. "future: images_analysis" .-> J1

    J3 -- "recommendations[ ]" --> OUT
```

### Components

| Component | Purpose | Type |
|-----------|---------|------|
| **ClaimRetrieval** | Fetch claim data from Elasticsearch | Data Fetching |
| **DenialAnalyzer** | Analyze denial reasons and patterns | Analysis |
| **CoverageEvaluator** | Fetch all matching policies into `PolicyCatalog`; LLM policy selection (when ≥2 candidates); deterministic code-list check; LLM tool-enabled text verification | Analysis |
| **ClinicalHOPI** | Extract History of Present Illness | Clinical Context |
| **ClinicalPhysicalExam** | Extract physical examination findings | Clinical Context |
| **ClinicalDAP** | Extract Diagnosis/Assessment/Plan | Clinical Context |
| **ClinicalOrders** | Extract clinical orders and tests | Clinical Context |
| **ClinicalImages** | Extract and analyze clinical images/PDFs _(not yet implemented)_ | Clinical Context |
| **ServiceLineRecommender** | Recommend remediation path with inline policy verification (tool calling) | Recommendation |

## Installation

### Prerequisites

- Python 3.9+
- Elasticsearch access (for claim data)
- LLM API access (OpenAI or compatible)
- Required environment variables configured

### Setup

1. **Install dependencies**:
```bash
pip install -r requirements.txt
```

2. **Configure environment variables** (create `.env` file):
```bash
# Elasticsearch Configuration
ES_HOST=https://your-elasticsearch-host:9200
ES_USER=your-username
ES_PASSWORD=your-password
BASELINE_INDEX=your-claims-index

# LLM Configuration (Qwen3 via Azure-compatible endpoint)
QWEN3_API_KEY=your-api-key
QWEN3_BASE_URL=https://your-llm-endpoint/v1

# PolicyBot API (CoverageEvaluator)
POLICYBOT_API_KEY=your-policybot-api-key
POLICYBOT_GET_POLICY_TEXT_URL=https://api.policybot.app/api/v1/external/policies/getPolicyText?policy_id=

# Optional: MCP Server for Clinical Images
MCP_SERVER_COMMAND=path-to-mcp-server  # If using clinical images component
```

## Usage

### Running the Full Pipeline

#### Python Script

```python
from run_full_pipeline import ClaimAnalysisOrchestrator

# Initialize orchestrator
orchestrator = ClaimAnalysisOrchestrator(
    output_dir="./output"
)

# Run analysis
result = orchestrator.run(
    claim_id="2353934",
    save_debug_bundle=True
)

# Access results
print(f"Status: {result['status']}")
print(f"Final recommendations: {result['recommendations']}")
```

#### Command Line

```bash
# Via orchestrator directly (run_full_pipeline.py)
python run_full_pipeline.py --claim-id 2353934 --skip-images
python run_full_pipeline.py --claim-id 2353934 --no-debug-bundle  # skip debug bundle output
```

### Using Individual Components

Each component can be used independently:

```python
from components.claim_retrieval import ClaimRetrieval
from components.denial_analyzer import DenialAnalyzer

# Fetch claim data
retrieval = ClaimRetrieval()
result = retrieval.run(claim_id_number="2353934")
working_memory = result["working_memory"]

# Analyze denials
analyzer = DenialAnalyzer()
denial_result = analyzer.run(working_memory=working_memory)
```

See individual component READMEs in `components/*/README.md` for detailed usage.

## Configuration

### Pipeline Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `output_dir` | str | "./output" | Directory for results and debug bundles |

### Component Configuration

Components can be configured individually. Most support:
- Custom LLM settings (temperature, model, max_tokens)
- Custom prompts
- Timeout and retry settings

Example:
```python
from components.denial_analyzer import DenialAnalyzer
from components.coverage_evaluator import CoverageEvaluator

# DenialAnalyzer: temperature is the only constructor param (default 0.0)
analyzer = DenialAnalyzer(temperature=0.0)

# CoverageEvaluator: override plan_id or inject a custom LLM client
evaluator = CoverageEvaluator(plan_id="plan_12345")

# ServiceLineRecommender: no constructor params — temperature (0.3) is fixed per call
from components.service_line_recommender import ServiceLineRecommender
recommender = ServiceLineRecommender()
```

## Output Structure

The pipeline returns a list of `recommendations`, one per denied service line:

```json
[
  {
    "referenceId": "78202A35-...",
    "action_path": "appeal_admin",
    "denial_root_cause": "frequency_limit",
    "reasoning": "search_policy_text returned the CCM frequency clause...",
    "policy_evidence": ["Policy sec 4.2: 'Complex CCM (99487) is covered once per calendar month...'"],
    "clinical_support_points": ["HOPI 2024-11-01: HTN, HLD, chest discomfort managed at 6-month follow-up."],
    "recommended_icd10_codes": [],
    "icd10_rationale": null,
    "recommended_procedure_code": null,
    "appeal_arguments": [
      "Per policy sec 4.2, CCM is covered monthly when medically necessary...",
      "Patient has four chronic conditions documented at the 2024-11-01 encounter (HTN, HLD, mitral regurgitation, atypical chest pain).",
      "Clinical notes confirm medication review and care-plan update — required elements of 99487."
    ],
    "appeal_strength": "strong",
    "documentation_needed": ["CCM time log ≥60 min", "Patient consent form for CCM"],
    "summary": "Appeal as frequency denial: policy covers 99487 monthly; four chronic conditions documented.",
    "confidence_score": 0.82
  }
]
```

| Field | Description |
|-------|-------------|
| `action_path` | Remediation path: `corrected_claim` (ICD-10 fix / transcription error only), `appeal_admin`, or `unclear` |
| `denial_root_cause` | Controlled vocab: `frequency_limit` · `benefit_maximum` · `prior_auth_missing` · `medical_necessity` · `coding_error_icd10` · `policy_exclusion` · `timely_filing` · `unclear` |
| `reasoning` | Full chain-of-thought: tools called, passages found, clinical evidence reviewed, decision rationale |
| `policy_evidence` | 1–5 direct quotes/paraphrases from policy text that drove the decision |
| `clinical_support_points` | 1–5 concrete clinical facts (source + finding) from HOPI/DAP/exam/orders |
| `recommended_icd10_codes` | Corrected ICD-10 codes (non-empty only for `corrected_claim`; verified by policy and clinical record) |
| `icd10_rationale` | `corrected_claim` only — why each code is more accurate and where it is documented |
| `recommended_procedure_code` | `null` unless the original submission had a proven transcription error |
| `appeal_arguments` | `List[str]` — 3–6 sentences (one per list item) citing specific policy language and clinical findings (`appeal_admin` only) |
| `appeal_strength` | `strong` / `moderate` / `weak` likelihood of appeal success (`appeal_admin` only) |
| `documentation_needed` | Concrete, actionable document checklist (`appeal_admin` only) |
| `summary` | 1–3 sentence recommendation stating appeal grounds or ICD-10 basis |
| `confidence_score` | 0.0–1.0 confidence that this fix will resolve the denial |

### Debug Bundle

When `save_debug_bundle=True` (default), saved to `output/debug_{claim_id}_{timestamp}/`:
- `final_output.json`: Complete pipeline results including all recommendations
- `working_memory.json`: All intermediate component outputs for traceability
- `pdf_texts/`: Extracted text from clinical image PDFs (written when `ClinicalImages` returns `pdf_texts`; directory only created when non-empty)

## Development

### Project Structure

```
version_sprint5/
├── components/              # 9 active pipeline components
│   ├── claim_retrieval/
│   ├── denial_analyzer/
│   ├── coverage_evaluator/
│   ├── clinical_hopi/
│   ├── clinical_physical_exam/
│   ├── clinical_dap/
│   ├── clinical_orders/
│   ├── clinical_images/
│   └── service_line_recommender/  # includes tools.py for inline policy verification
│       ├── component.py
│       ├── models.py
│       ├── prompts.py
│       ├── tools.py               # BM25 + code-list tool definitions and executor
│       ├── utils.py
│       └── README.md
├── utils/                   # Shared utilities
│   ├── llm_client.py       # LLM interaction
│   ├── agent_runner.py     # Tool-enabled component execution
│   ├── bm25.py             # BM25 search
│   └── json_utils.py       # JSON handling
├── run_full_pipeline.py    # Main orchestrator
├── test_full_pipeline.py   # CLI test runner
├── constants.py            # Test constants
└── requirements.txt        # Dependencies
```

## Policy Verification

Policy verification occurs at two stages:

### CoverageEvaluator (Phase 2) — `_verify_coverage_llm`
After the deterministic code-list check, a tool-enabled LLM step audits the policy's full text to confirm or override the code-list outcome. Two tools available (max 5 iterations):
1. **`search_policy_text(query, top_k)`** — BM25 search over the selected policy's full text.
2. **`check_code_coverage(procedure_code, diagnosis_codes)`** — Deterministic lookup against the selected policy's HCPCS and ICD-10 code lists.

The result is stored in `policyTextVerification` on each `lineResult` and may set `adjusted_outcome` / `adjusted_confidence`.

### ServiceLineRecommender (Phase 4) — inline tool calls
Three tools available to the agent (max 5 iterations per denied line):
1. **`select_policy(procedure_code, clinical_context)`** — Lists policies from the `PolicyCatalog` (built by `CoverageEvaluator`) that cover a given CPT code. Returns candidates with name, dates, code-list counts, and an ICD-10 sample.
2. **`search_policy_text(query, top_k)`** — BM25 search over the full concatenated policy text. Returns empty result with a stop hint when BM25 score is 0.0.
3. **`check_code_coverage(procedure_code, diagnosis_codes, policy_id)`** — Two-path lookup: catalog path (when `policy_id` supplied) or `lineResults` fallback. Returns coverage outcome, matched/unmatched DX codes.

Duplicate tool calls (same args) return a cached result with a `_cache_note` to conserve iterations. Tool call history is preserved in debug bundles.

## Migration from v1

Major changes from v1:
- Refactored into modular components (vs monolithic agents)
- Replaced consensus loop with inline policy verification via tool calling in ServiceLineRecommender
- Improved BM25 policy search
- Enhanced clinical context extraction
- Standardized working memory format


## Environment Variables Reference

| Variable | Required | Description |
|----------|----------|-------------|
| `ES_HOST` | Yes | Elasticsearch endpoint URL |
| `ES_USER` | Yes | Elasticsearch username |
| `ES_PASSWORD` | Yes | Elasticsearch password |
| `BASELINE_INDEX` | Yes | Claims index name |
| `QWEN3_API_KEY` | Yes | LLM API key |
| `QWEN3_BASE_URL` | Yes | LLM endpoint URL |
| `POLICYBOT_API_KEY` | Yes | PolicyBot API key (for coverage evaluation + policy text) |
| `POLICYBOT_GET_POLICY_TEXT_URL` | Yes | Base URL for policy text endpoint; `policy_id` is appended |
| `MCP_SERVER_COMMAND` | No | MCP server command for clinical images |

## License

Internal use only. See organization licensing terms.

## Support

For issues or questions:
1. Check component-specific READMEs in `components/*/README.md`
2. Review debug bundles in `output/` directory
3. Check logs for detailed error messages
4. Contact the Data Science team

---

**Version**: 2.1  
**Last Updated**: February 2026  
**Maintainer**: Resource DS Team
