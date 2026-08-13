# MappingCache

> **Type**: Gateway
> **Status**: Ready for Integration

## Component Context

Checks the `plan_mappings` Elasticsearch index for existing mappings to avoid re-processing identical inputs.

### Processing Logic
1.  **Normalization**: The `raw_plan_name` is converted to lowercase, special characters are removed, and whitespace is collapsed.
2.  **Lookup**: Performs an exact-match query on `normalized_plan_name`. Optionally filters by `payer_number_id` and `insurance_type_code` if provided.
3.  **Branching**: 
    *   If found: Returns the `MappingResult` in the `hit` output.
    *   If not found: Returns the `raw_plan_name` in the `miss` output to trigger downstream components.

## Interface

### Inputs
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `raw_plan_name` | `str` | Yes | The uncleaned plan name from the source system. |
| `payer_number_id` | `str` | No | Internal payer identifier. |
| `insurance_type_code` | `str` | No | Code for the plan type (e.g., MC, HM). |

### Outputs
| Output Key | Type | Description |
|------------|------|-------------|
| `hit` | `MappingResult \| None` | The cached mapping result, if found. |
| `miss` | `str` | The raw plan name, returned only if cache is missed. |

## Methods
### `save_mapping(result: MappingResult)`
Persists a new successful mapping to the cache index for future lookups.
