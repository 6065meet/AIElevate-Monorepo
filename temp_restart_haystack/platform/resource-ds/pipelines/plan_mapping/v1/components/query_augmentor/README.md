# QueryAugmentor

> **Type**: LLM Agent
> **Status**: Ready for Integration

## Component Context

Uses an LLM to "understand" and expand uncleaned plan names into rich search parameters.

### Processing Logic
1.  **Context Construction**: Combines the raw name, payer ID, and insurance type into a prompt.
2.  **LLM Reasoning**: Asks the LLM to provide a definition and expand abbreviations.
3.  **Pattern Generation**: Generates an Elasticsearch-compatible regex pattern for rule-based matching.
4.  **Validation**: Ensures the LLM response matches the requested JSON schema.

## Interface

### Inputs
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `raw_plan_name` | `str` | Yes | The uncleaned plan name. |
| `payer_number_id` | `str` | No | Internal payer identifier. |
| `insurance_type_code` | `str` | No | Code for the plan type. |

### Outputs
| Output Key | Type | Description |
|------------|------|-------------|
| `augmented_query` | `AugmentedQuery` | Model containing the definition, keywords, and regexes. |
