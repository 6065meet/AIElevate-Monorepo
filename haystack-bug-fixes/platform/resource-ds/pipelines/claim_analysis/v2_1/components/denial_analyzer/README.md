# DenialAnalyzer Component

**Type**: LLM Agent  
**Status**: ✅ Complete

## Overview

The DenialAnalyzer is the first LLM-based component in the claim analysis pipeline. It analyzes denied service lines to identify denial reasons, categorize denials, and extract CARC/RARC codes from remittance data.

## Purpose

This component establishes the "why" of claim denials before other agents dive into clinical and coding data. It synthesizes denial information from 837 (original claim) and 835 (remittance) data without making remediation decisions.

## Input

- **working_memory** (Dict): Structured claim data containing:
  - `service_lines`: Array of service lines with:
    - `submission`: Contains procedureCode, diagnosisCodes, amounts, service dates
    - `remittance`: Contains status, paidAmount, allowedAmount, and arrays of:
      - `carcs`: Array of objects with `code` and `description`
      - `rarcs`: Array of objects with `code` and `description`

## Output

- **denial_analysis** (Dict): ClaimAnalysis model containing:
  - `claims_info`: Overall claim-level denial summary (narrative text)
  - `denied_service_lines`: Array of DeniedServiceLine objects with:
    - `referenceId`: Service line identifier (copied from submission.referenceId)
    - `denial_category`: Denial category string (see categories below)
    - `carc_codes`: List of CARC code strings (e.g., ["CO29", "45"])
    - `rarc_codes`: List of RARC code strings (e.g., ["N211", "M20"])
    - `analysis`: Line-specific denial narrative with codes, amounts, and reasoning

- **error** (Optional[str]): None if successful, error message otherwise

## Configuration

```python
DenialAnalyzer(
    temperature=0.0  # LLM sampling temperature (0.0 = deterministic)
)
```

## Usage

```python
from components.denial_analyzer import DenialAnalyzer

analyzer = DenialAnalyzer(temperature=0.0)
result = analyzer.run(working_memory=claim_data)

if not result["error"]:
    denial_analysis = result["denial_analysis"]
    denied_lines = denial_analysis["denied_service_lines"]
    print(f"Found {len(denied_lines)} denied service lines")
```

## Denial Categories

The LLM categorizes denials into one of these high-level categories:
- `coding`: Incorrect CPT, modifiers, or diagnosis codes
- `coverage/benefit`: Service not covered by plan or patient not eligible
- `clinical/medical-necessity`: Medical necessity criteria not met
- `duplicate`: Duplicate claim submission
- `timely-filing`: Claim filed past timely filing deadline
- `other`: Other denial reasons not fitting above categories

## Key Behaviors

1. **Code Extraction**: Extracts CARC/RARC code strings from remittance objects (just the codes, not descriptions)
2. **Strict Data Copying**: All CPT codes, ICD-10 codes, amounts copied exactly from input JSON
3. **One Entry Per Denied Line**: Creates exactly one analysis entry for each service line where `remittance.status == "denial"`
4. **No Remediation Decisions**: Only identifies denial reasons; does NOT recommend corrected claim vs appeal/admin paths
5. **Deterministic by Default**: Uses temperature=0.0 for reproducible results

## LLM Configuration

- **Model**: Qwen3 (via LLMClientQwen3Azure)
- **Temperature**: 0.0 (default, configurable)
- **Max Tokens**: 8000
- **Retries**: 3 with exponential backoff
- **Schema Validation**: Strict Pydantic validation with `extra="forbid"`

## Error Handling

- Validates LLM response against Pydantic schema
- Returns sInput (working_memory structure)

```json
{
  "service_lines": [
    {
      "submission": {
        "referenceId": "8BF1899C-AF7A-40F3-B82B-E8140AE5D795",
        "lineNumber": "01",
        "procedureCode": "93298",
        "diagnosisCodes": [{"code": "R55", "description": "Syncope and collapse"}],
        "amountBilled": 92.0
      },
      "remittance": {
        "status": "denial",
        "paidAmount": 0.0,
        "allowedAmount": 0.0,
        "carcs": [
          {"code": "CO29", "description": "Time Limit For Filing Has Expired", "amount": 92.0}
        ],
        "rarcs": [
          {"code": "N211", "description": "Alert: You May Not Appeal This Decision"}
        ]
      }
    }
  ]
}
```

## Example Output

```json
{
  "denial_analysis": {
    "claims_info": "This claim was submitted for CPT 93298 (ILR Remote Global 2024) with diagnosis R55 (Syncope and collapse). The total billed amount was $92.00, with $0 paid and $92 denied. The primary denial reason is timely filing (CARC CO29).",
    "denied_service_lines": [
      {
        "referenceId": "8BF1899C-AF7A-40F3-B82B-E8140AE5D795",
        "denial_category": "timely-filing",
        "carc_codes": ["CO29"],
        "rarc_codes": ["N211"],
        "analysis": "CPT 93298 (ILR Remote Global 2024) with diagnosis R55 (Syncope and collapse) was denied $92.00 due to timely filing limit expiration. CARC CO29 indicates the claim was submitted past the filing deadline. RARC N211 alerts that this decision cannot be appealed."
      }
    ]
  },
  "error": null
}
```

## Notes

- CARC/RARC codes in output are **strings only** (descriptions are in working_memory but not stored in denial_analysis)
- The LLM references code descriptions in its narrative analysis but only stores code strings
- Reference IDs used are the stable `submission.referenceId` values, NOT line numbers   {
        "referenceId": "line-001",
        "denial_category": "clinical/medical-necessity",
        "carc_codes": ["50"],
        "rarc_codes": ["N386"],
        "analysis": "CPT 93880 billed with ICD-10 I65.21, denied $250 due to medical necessity criteria not met..."
      }
    ]
  },
  "error": null
}
```
