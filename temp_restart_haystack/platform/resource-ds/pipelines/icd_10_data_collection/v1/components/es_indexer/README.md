# ESIndexerComponent

Indexes the ICD-10 codes, notes, and rules into Elasticsearch.

## Input

| Parameter | Type | Description |
|-----------|------|-------------|
| `codes` | `List[ICD10Code]` | List of parsed ICD-10 codes |
| `notes` | `List[ICD10Note]` | List of parsed instructional notes |
| `rules` | `List[ICD10Rule]` | List of derived rules |
| `fy` | `str` | Fiscal Year processed |

## Output

| Parameter | Type | Description |
|-----------|------|-------------|
| `fy` | `str` | Fiscal Year indexed |
| `codes_indexed` | `int` | Number of codes indexed |
| `notes_indexed` | `int` | Number of notes indexed |
| `rules_indexed` | `int` | Number of rules indexed |
| `success` | `bool` | Whether indexing succeeded |
