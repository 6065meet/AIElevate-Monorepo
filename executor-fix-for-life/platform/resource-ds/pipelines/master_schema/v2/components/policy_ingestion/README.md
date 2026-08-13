# Policy Ingestion Component

> **Type**: Processor | Enricher
>
> **Status**: Ready for Integration

## Component Context

This component is the core logic for the Data Collection pipeline. It enriches raw claim documents with relevant medical policies fetched from PolicyBot. It encapsulates the complexity of API interaction, plan mapping, and relevance scoring.

## internal Logic & Utilities (`utils.py`)

The `utils.py` module contains the business logic driving the component.

### 1. Plan Classification (`classify_plan`)
Note: A more applicable and broader plan mapping strategy is being worked on currently.
Maps raw payer names (e.g., "UHC Medicare Advantage PPO") to standardized PolicyBot Plan IDs.
- **Logic**: Uses deterministic string matching rules.
- **Example**: If name contains "uhc" AND ("medicare" or "advantage") -> Maps to "UHC Medicare Advantage".

### 2. Policy Scoring (`PolicyPickerService`)
This is the heart of the component. It scores candidate policies to determine which are most relevant to a specific service line.

**Scoring Rubric:**

| Criteria | Score | Reasoning |
|----------|-------|-----------|
| **Exact CPT Match** | **+50** | The policy explicitly lists the procedure code found in the claim. This is the strongest signal of relevance. |
| **CPT Range Match** | **+30** | The policy covers a range of codes (e.g., 99200-99215) that includes the claim's CPT. |
| **Service Date Match** | **+20** | The claim's `service_date` falls strictly within the policy's `effective_date` and `termination_date`. Critical for validity. |
| **Active Policy Bonus** | **+5** | Fallback: If no service date is available, but the policy is currently active. |
| **Place of Service (POS)** | **+12** | The claim's POS code matches the policy's allowed POS list (e.g., Inpatient vs. Office). |
| **Claim Type** | **+8** | Matches the claim form type (e.g., Professional vs. Institutional). |
| **Specific Scope** | **+10** | Bonus for "Procedure Specific" policies over general "Provider Manuals". |

**Contextual Adjustments (Billing vs. Coverage):**
The scorer adjusts based on the denial category (inferred from CARC codes like `CO-50`):
- **Billing Denial**: Bonus (+12) for "Reimbursement/Payment" policies.
- **Coverage Denial**: Bonus (+12) for "Medical/Clinical" policies; Penalty (-4) for "Payment" policies.

### 3. Smart Selection
After scoring, the component doesn't just take the top 1. It selects all relevant policies to ensure diversity:
1.  **Top Score**: Always selected.
2.  **Complementary Type**: If the top policy is "Medical", it explicitly hunts for a high-scoring "Payment" policy (and vice versa) to provide a complete picture.

## Data Models (`models.py`)

Strict Pydantic models ensure data integrity.

- **`PolicyEnrichmentResult`**: The top-level return object containing the `status` and list of `updates`.
- **`PolicyUpdate`**: Represents the enrichment for a single CPT code line. Contains:
    - `cpt`: The procedure code.
    - `payer` / `plan`: Normalized payer/plan info.
    - `relevant_policies`: List of `PolicyInfo` objects found.
- **`PolicyInfo`**: The specific policy details (ID, Title, Score, Effective Date).

## Interface

### Inputs

| Parameter | Type | Description |
|-----------|------|-------------|
| `doc_id` | `str` | The unique ID of the document being processed. |
| `source` | `dict[str, Any]` | The raw source dictionary of the claim document (from Elasticsearch). |

### Outputs

| Output Key | Type | Description |
|------------|------|-------------|
| `result` | `PolicyEnrichmentResult` | Structured result containing policy updates and status. |

## Environment Variables

All variables below are **Required** for the component to function correctly.

| Variable | Description | Required | Notes |
|----------|-------------|----------|-------|
| `POLICYBOT_API_KEY` | API Key for PolicyBot | **Yes** | Authentication will fail without this. |
| `POLICYBOT_BASE_URL` | Base URL for PolicyBot API | **Yes** | E.g., `https://api.policybot.io/v1`(not the real url) |
| `POLICYBOT_PAYERS_URL`| Payer Service Endpoint | **No** | **Optional Override**. Only set this if the Payer service is hosted on a different URL than the Base URL. |

## Usage Examples

```python
from components.policy_ingestion.component import PolicyIngestionComponent

component = PolicyIngestionComponent()
component.warm_up() # Preloads plans/payers

output = component.run(doc_id="123", source=doc_source)
result = output["result"]

if result.status == "success":
    for update in result.updates:
        print(f"CPT {update.cpt}: Found {len(update.relevant_policies)} policies")
```