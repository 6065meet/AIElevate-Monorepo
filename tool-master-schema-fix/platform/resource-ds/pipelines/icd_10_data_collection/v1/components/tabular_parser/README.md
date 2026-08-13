# TabularParserComponent

Parses the ICD-10-CM Tabular List XML artifact into structured Code and Note objects.

## Input

| Parameter | Type | Description |
|-----------|------|-------------|
| `release_path` | `str` | Path to the downloaded/located release files |
| `fy` | `str` | Fiscal Year acquired |

## Output

| Parameter | Type | Description |
|-----------|------|-------------|
| `codes` | `List[ICD10Code]` | List of parsed ICD-10 codes |
| `notes` | `List[ICD10Note]` | List of parsed instructional notes |
| `fy` | `str` | Fiscal Year acquired |
