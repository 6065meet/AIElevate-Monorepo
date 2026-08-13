# MappingEvaluator

> **Type**: Processor
> **Status**: Ready for Integration

## Component Context

Evaluates search results and applies business rules to determine if a match should be accepted automatically.

### Processing Logic
1.  **Selection**: Picks the top-ranked document from the retriever.
2.  **Thresholding**: Compares the Elasticsearch score against a pre-defined threshold (default: 1.0).
3.  **Status Assignment**: 
    *   If score >= threshold: Status = `SUCCESS`.
    *   If score < threshold: Status = `NEEDS_REVIEW`.
    *   If no documents: Status = `NO_MATCH`.

## Interface

### Inputs
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `documents` | `List[Document]` | Yes | Candidate plans from the retriever. |
| `raw_plan_name` | `str` | Yes | The uncleaned plan name. |
| `payer_number_id` | `str` | No | Internal payer identifier. |
| `insurance_type_code` | `str` | No | Code for the plan type. |

### Outputs
| Output Key | Type | Description |
|------------|------|-------------|
| `result` | `MappingResult` | The final decision including the matched ID and status. |
