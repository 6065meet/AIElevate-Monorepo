# RuleDeriverComponent

Derives deterministic logic (e.g., 7th character requirements) from parsed ICD-10 codes and notes.

## Input

| Parameter | Type | Description |
|-----------|------|-------------|
| `codes` | `List[ICD10Code]` | List of parsed ICD-10 codes |
| `notes` | `List[ICD10Note]` | List of parsed instructional notes |
| `fy` | `str` | Fiscal Year processed |

## Output

| Parameter | Type | Description |
|-----------|------|-------------|
| `rules` | `List[ICD10Rule]` | List of derived rules |
| `fy` | `str` | Fiscal Year processed |
