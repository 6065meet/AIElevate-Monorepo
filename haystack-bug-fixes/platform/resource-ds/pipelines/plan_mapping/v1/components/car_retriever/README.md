# CARRetriever

> **Type**: Gateway
> **Status**: Ready for Integration

## Component Context

Performs a hybrid search against the master PolicyBot plan corpus in Elasticsearch.

### Processing Logic
1.  **Hybrid Query**: Builds an ES `bool` query combining a semantic `match` and a rule-based `regexp`.
2.  **Weighting**: Applies a 0.7 boost to the semantic part and a 0.3 boost to the regex part.
3.  **Field Targeting**: Searches specifically against the `doc_text` field (pre-concatenated name, description, and keywords).
4.  **Error Handling**: If the LLM-provided regex is invalid for ES, it automatically retries with a semantic-only search to ensure resilience.

## Interface

### Inputs
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `augmented_query` | `AugmentedQuery` | Yes | Expanded search parameters from the LLM. |
| `raw_plan_name` | `str` | Yes | The uncleaned plan name. |
| `payer_number_id` | `str` | No | Internal payer identifier. |
| `insurance_type_code` | `str` | No | Code for the plan type. |

### Outputs
| Output Key | Type | Description |
|------------|------|-------------|
| `documents` | `List[Document]` | The top K matching plans from the corpus. |
