# Clinical DAP Component

## Overview

The **ClinicalDAP** component is a Haystack-based clinical documentation analyst that extracts and synthesizes Diagnosis/Assessment/Plan (DAP) information relevant to denied medical procedures. It provides RCM directors with clinical reasoning context to understand the medical decision-making behind denied services.

## Purpose

This component analyzes DAP clinical notes to:
- Extract diagnostic workup and clinical reasoning
- Document assessment of patient condition and severity
- Capture treatment plan decisions and clinical justification
- Reveal clinical decision-making that led to the denied procedure

## Architecture

### Component Structure

```
clinical_dap/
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
   - `dap`: List of DAP records with:
     - `enc_id`: Encounter identifier
     - `EncounterDate`: Date of encounter
     - `Diagnosis`: Dict with Code and Description
     - `DiagnosisPriority`: Priority level
     - `Assessment`: Clinical assessment text
     - `Plan`: Treatment plan text

2. `denial_analysis` (Dict[str, Any]): Denial analysis from DenialAnalyzer containing:
   - `denied_service_lines`: List of denied service lines
   - `claims_info`: Claim-level denial information (optional)

**Optional Parameters:**

- `temperature` (float, default=0.3): LLM temperature for balanced narrative generation

### Output

Returns Dict with:

- `dap_analysis` (Dict[str, Any]): 
  ```python
  {
      "analysis": str  # 2-3 paragraph narrative of DAP clinical context
  }
  ```
- `error` (Optional[str]): Error message if processing failed, otherwise None

### Special Cases

- **No DAP Data**: Returns analysis with message "No DAP data available for this claim."
- **Validation Error**: Returns empty dict with error message in `error` field
- **Processing Error**: Logs exception and returns error message

## Usage

### Basic Usage

```python
from components.clinical_dap import ClinicalDAP

# Initialize component
dap_component = ClinicalDAP(temperature=0.3)

# Run analysis
result = dap_component.run(
    working_memory=working_memory,
    denial_analysis=denial_analysis,
)

# Access results
if result.get("error"):
    print(f"Error: {result['error']}")
else:
    dap_analysis = result["dap_analysis"]
    print(dap_analysis["analysis"])
```

### In Haystack Pipeline

```python
from haystack import Pipeline
from components.clinical_dap import ClinicalDAP

pipeline = Pipeline()
pipeline.add_component("clinical_dap", ClinicalDAP(temperature=0.3))

# Connect to other components
pipeline.connect("claim_retrieval.working_memory", "clinical_dap.working_memory")
pipeline.connect("denial_analyzer.denial_analysis", "clinical_dap.denial_analysis")
```

## Configuration

### Temperature Settings

- **0.0-0.2**: Very deterministic, consistent output
- **0.3** (default): Balanced creativity and consistency (recommended)
- **0.4-0.7**: More varied narrative style
- **0.8+**: High creativity (not recommended for clinical documentation)

### LLM Settings

Configured in `component.py`:
- Model: Qwen3 via Azure
- Max tokens: 4096 (sufficient for DAP narratives)
- Response format: JSON schema validated by Pydantic

## Analysis Guidelines

The component follows these principles:

1. **Audience**: Written for RCM directors needing clinical reasoning context
2. **Organization**: By clinical theme (NOT chronological)
3. **Focus**: Only DAP information relevant to denied procedures
4. **Exclusions**: 
   - Does NOT restate denial details
   - Does NOT provide recommendations or next steps
5. **Style**: Professional medical language with clear explanations of reasoning

## Data Flow

```
working_memory (DAP data)
        ↓
    Format DAP data
        ↓
denial_analysis → Extract denial summary
        ↓
    Build LLM prompt
        ↓
    Call LLM (Qwen3)
        ↓
    Validate response (Pydantic)
        ↓
    Return DAPAnalysis
```

## Error Handling

The component handles:

- **Missing DAP data**: Returns informative message
- **Pydantic validation errors**: Logs and returns error
- **LLM failures**: Catches exceptions and returns error message
- **Invalid JSON**: Validation catches malformed responses

## Logging

Uses Python `logging` module at INFO level:

```python
logger.info(f"ClinicalDAP initialized with temperature={temperature}")
logger.warning(f"No DAP data for claim {claim_id}")
logger.info(f"Calling LLM for DAP analysis (claim {claim_id})")
logger.info(f"DAP analysis complete for claim {claim_id}")
logger.error(f"DAP validation failed: {str(e)}")
logger.exception(f"DAP analysis failed: {str(e)}")
```

## Testing

### Unit Testing

```python
def test_dap_analysis():
    component = ClinicalDAP(temperature=0.0)
    
    working_memory = {
        "claim_id_nbr": "2089420",
        "service_date": "2024-01-15",
        "dap": [
            {
                "enc_id": "ENC123",
                "EncounterDate": "2024-01-15",
                "Diagnosis": {
                    "Code": "M54.5",
                    "Description": "Low back pain"
                },
                "DiagnosisPriority": 1,
                "Assessment": "Patient presents with chronic low back pain...",
                "Plan": "Recommend physical therapy and imaging..."
            }
        ]
    }
    
    denial_analysis = {
        "denied_service_lines": [
            {
                "referenceId": "1",
                "denial_category": "medical_necessity"
            }
        ]
    }
    
    result = component.run(
        working_memory=working_memory,
        denial_analysis=denial_analysis
    )
    
    assert result["error"] is None
    assert "analysis" in result["dap_analysis"]
    assert len(result["dap_analysis"]["analysis"]) > 100
```

## Performance Considerations

- **LLM Calls**: Single LLM call per claim (typically 2-5 seconds)
- **Token Usage**: Varies by DAP note length (typically 1000-2500 tokens)
- **Caching**: No built-in caching (implement upstream if needed)

## Related Components

- **ClaimRetrieval**: Provides `working_memory` with DAP data
- **DenialAnalyzer**: Provides `denial_analysis` with denial context
- **ClinicalHOPI**: Analyzes HOPI notes
- **ClinicalOrders**: Analyzes clinical orders
- **ClinicalPhysicalExam**: Analyzes physical exam findings

## DAP Note Structure

DAP notes typically contain:

- **Diagnosis (D)**: 
  - ICD-10 codes
  - Diagnosis descriptions
  - Priority/severity indicators

- **Assessment (A)**:
  - Clinical reasoning
  - Condition evaluation
  - Risk factors
  - Differential diagnosis

- **Plan (P)**:
  - Treatment decisions
  - Medication orders
  - Procedure recommendations
  - Follow-up scheduling

## Future Enhancements

Potential improvements:
- Clinical reasoning pathway extraction
- Treatment efficacy tracking
- Diagnosis code validation against claims
- Integration with medical necessity guidelines

## Troubleshooting

### Common Issues

**Issue**: Empty analysis returned
- **Check**: DAP data exists in working_memory
- **Solution**: Verify ClaimRetrieval populated dap field

**Issue**: Analysis missing diagnosis codes
- **Check**: DAP records have Diagnosis field
- **Solution**: Verify DAP data structure in Elasticsearch

**Issue**: Plan information not extracted
- **Check**: Plan field exists in DAP records
- **Solution**: Review data formatting in utils.py

## Version History

- **version_sprint5**: Initial implementation with Qwen3 Azure LLM
