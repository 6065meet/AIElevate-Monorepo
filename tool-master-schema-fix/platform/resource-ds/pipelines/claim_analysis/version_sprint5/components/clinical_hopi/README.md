# Clinical HOPI Component

## Overview

The **ClinicalHOPI** component is a Haystack-based clinical documentation analyst that extracts and synthesizes History of Present Illness (HOPI) information relevant to denied medical procedures. It provides RCM directors with clinical grounding to understand denial context through patient-reported symptoms, timelines, and treatment history.

## Purpose

This component analyzes HOPI clinical notes to:
- Extract patient-reported symptoms and chief complaints
- Track symptom development and progression timelines
- Document previous treatments attempted and their outcomes
- Establish clinical context supporting medical necessity of denied procedures

## Architecture

### Component Structure

```
clinical_hopi/
├── component.py      # Haystack component implementation
├── models.py         # Pydantic output models
├── prompts.py        # LLM system and user prompts
├── utils.py          # Helper functions for data formatting
└── __init__.py       # Package initialization
```

### Dependencies

- **Haystack**: Component framework
- **Pydantic**: Data validation and schema definition
- **LLMClientQwen3Azure**: Azure-based Qwen3 LLM client
- **logging**: Standard Python logging

## Input/Output

### Input

**Required Parameters:**

1. `working_memory` (Dict[str, Any]): Claim data from ClaimRetrieval containing:
   - `claim_id_nbr`: Claim identifier
   - `service_date`: Service date
   - `hopi`: List of HOPI records with:
     - `ChiefComplaint`: Patient's chief complaint
     - `Note`: Full HOPI clinical note
     - `create_timestamp`: Note creation timestamp

2. `denial_analysis` (Dict[str, Any]): Denial analysis from DenialAnalyzer containing:
   - `denied_service_lines`: List of denied service lines with CARC/RARC codes
   - `claims_info`: Claim-level denial information (optional)

**Optional Parameters:**

- `temperature` (float, default=0.3): LLM temperature for controlled narrative generation

### Output

Returns Dict with:

- `hopi_analysis` (Dict[str, Any]): 
  ```python
  {
      "analysis": str  # 2-3 paragraph narrative of HOPI context
  }
  ```
- `error` (Optional[str]): Error message if processing failed, otherwise None

### Special Cases

- **No HOPI Data**: Returns analysis with message "No HOPI data available for this claim."
- **Validation Error**: Returns empty dict with error message in `error` field
- **Processing Error**: Logs exception and returns error message

## Usage

### Basic Usage

```python
from components.clinical_hopi import ClinicalHOPI

# Initialize component
hopi_component = ClinicalHOPI(temperature=0.3)

# Run analysis
result = hopi_component.run(
    working_memory=working_memory,
    denial_analysis=denial_analysis,
)

# Access results
if result.get("error"):
    print(f"Error: {result['error']}")
else:
    hopi_analysis = result["hopi_analysis"]
    print(hopi_analysis["analysis"])
```

### In Haystack Pipeline

```python
from haystack import Pipeline
from components.clinical_hopi import ClinicalHOPI

pipeline = Pipeline()
pipeline.add_component("clinical_hopi", ClinicalHOPI(temperature=0.3))

# Connect to other components
pipeline.connect("claim_retrieval.working_memory", "clinical_hopi.working_memory")
pipeline.connect("denial_analyzer.denial_analysis", "clinical_hopi.denial_analysis")
```

## Configuration

### Temperature Settings

- **0.0-0.2**: Very deterministic, consistent output (use for testing)
- **0.3** (default): Balanced creativity and consistency (recommended)
- **0.4-0.7**: More varied narrative style
- **0.8+**: High creativity (not recommended for clinical documentation)

### LLM Settings

Configured in `component.py`:
- Model: Qwen3 via Azure
- Max tokens: 8096 (sufficient for comprehensive HOPI narratives)
- Response format: JSON schema validated by Pydantic

## Analysis Guidelines

The component follows these principles:

1. **Audience**: Written for RCM directors needing clinical grounding
2. **Organization**: By clinical themes (NOT chronological)
3. **Focus**: Only information relevant to denied procedures
4. **Exclusions**: 
   - Does NOT restate denial details
   - Does NOT provide recommendations or next steps
5. **Style**: Professional medical language with clear explanations

## Data Flow

```
working_memory (HOPI data)
        ↓
    Format HOPI data
        ↓
denial_analysis → Extract denial summary
        ↓
    Build LLM prompt
        ↓
    Call LLM (Qwen3)
        ↓
    Validate response (Pydantic)
        ↓
    Return HOPIAnalysis
```

## Error Handling

The component handles:

- **Missing HOPI data**: Returns informative message
- **Pydantic validation errors**: Logs and returns error
- **LLM failures**: Catches exceptions and returns error message
- **Invalid JSON**: Validation catches malformed responses

## Logging

Uses Python `logging` module at INFO level:

```python
logger.info(f"ClinicalHOPI initialized with temperature={temperature}")
logger.warning(f"No HOPI data for claim {claim_id}")
logger.info(f"Calling LLM for HOPI analysis (claim {claim_id})")
logger.info(f"HOPI analysis complete for claim {claim_id}")
logger.error(f"HOPI validation failed: {str(e)}")
logger.exception(f"HOPI analysis failed: {str(e)}")
```

## Testing

### Unit Testing

```python
def test_hopi_analysis():
    component = ClinicalHOPI(temperature=0.0)
    
    working_memory = {
        "claim_id_nbr": "2089420",
        "service_date": "2024-01-15",
        "hopi": [
            {
                "ChiefComplaint": "Lower back pain",
                "Note": "Patient presents with 3 weeks of lower back pain...",
                "create_timestamp": "2024-01-15T10:30:00Z"
            }
        ]
    }
    
    denial_analysis = {
        "denied_service_lines": [
            {
                "referenceId": "1",
                "denial_category": "medical_necessity",
                "carc_codes": ["50"],
                "rarc_codes": ["N115"]
            }
        ]
    }
    
    result = component.run(
        working_memory=working_memory,
        denial_analysis=denial_analysis
    )
    
    assert result["error"] is None
    assert "analysis" in result["hopi_analysis"]
    assert len(result["hopi_analysis"]["analysis"]) > 100
```

## Performance Considerations

- **LLM Calls**: Single LLM call per claim (can take 2-5 seconds)
- **Token Usage**: Varies by HOPI note length (typically 1000-3000 tokens)
- **Caching**: No built-in caching (implement upstream if needed)

## Related Components

- **ClaimRetrieval**: Provides `working_memory` with HOPI data
- **DenialAnalyzer**: Provides `denial_analysis` with denial context
- **ClinicalDAP**: Similar component for DAP notes
- **ClinicalOrders**: Analyzes clinical orders
- **ClinicalPhysicalExam**: Analyzes physical exam findings

## Future Enhancements

Potential improvements:
- Timeline extraction for symptom progression
- Symptom severity scoring
- Treatment response tracking
- Integration with clinical guidelines

## Troubleshooting

### Common Issues

**Issue**: Empty analysis returned
- **Check**: HOPI data exists in working_memory
- **Solution**: Verify ClaimRetrieval populated hopi field

**Issue**: Validation error
- **Check**: LLM response format
- **Solution**: Review logs for JSON parsing errors

**Issue**: Analysis not relevant to denial
- **Check**: Denial summary extraction
- **Solution**: Verify denial_analysis structure

## Version History

- **version_sprint5**: Initial implementation with Qwen3 Azure LLM
