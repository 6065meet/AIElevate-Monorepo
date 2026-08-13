# Clinical Physical Exam Component

## Overview

The **ClinicalPhysicalExam** component is a Haystack-based clinical documentation analyst that extracts and synthesizes physical examination findings relevant to denied medical procedures. It provides RCM directors with objective clinical evidence that supports the medical necessity of denied services.

## Purpose

This component analyzes physical examination records to:
- Document objective exam findings that support medical necessity
- Extract vital signs and measurements relevant to the denied procedure
- Identify abnormal findings that justify the procedure
- Correlate clinical signs with reported symptoms

## Architecture

### Component Structure

```
clinical_physical_exam/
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
   - `phys_ex`: List of physical exam records with:
     - `create_timestamp`: Exam timestamp
     - `ExamName`: Body system/exam area (M/S, Cardiac, Skin, EXT, Resp, etc.)
     - `ExamFindings`: Description of findings
     - `ExamResult`: Result type (Pos, Note, Neg)

2. `denial_analysis` (Dict[str, Any]): Denial analysis from DenialAnalyzer containing:
   - `denied_service_lines`: List of denied service lines
   - `claims_info`: Claim-level denial information (optional)

**Optional Parameters:**

- `temperature` (float, default=0.3): LLM temperature for narrative generation

### Output

Returns Dict with:

- `physical_exam_analysis` (Dict[str, Any]): 
  ```python
  {
      "analysis": str  # 2-3 paragraph narrative of physical exam findings
  }
  ```
- `error` (Optional[str]): Error message if processing failed, otherwise None

### Special Cases

- **No Physical Exam Data**: Returns analysis with message "No physical examination data available for this claim."
- **Validation Error**: Returns empty dict with error message in `error` field
- **Processing Error**: Logs exception and returns error message

## Usage

### Basic Usage

```python
from components.clinical_physical_exam import ClinicalPhysicalExam

# Initialize component
pe_component = ClinicalPhysicalExam(temperature=0.3)

# Run analysis
result = pe_component.run(
    working_memory=working_memory,
    denial_analysis=denial_analysis,
)

# Access results
if result.get("error"):
    print(f"Error: {result['error']}")
else:
    pe_analysis = result["physical_exam_analysis"]
    print(pe_analysis["analysis"])
```

### In Haystack Pipeline

```python
from haystack import Pipeline
from components.clinical_physical_exam import ClinicalPhysicalExam

pipeline = Pipeline()
pipeline.add_component("clinical_pe", ClinicalPhysicalExam(temperature=0.3))

# Connect to other components
pipeline.connect("claim_retrieval.working_memory", "clinical_pe.working_memory")
pipeline.connect("denial_analyzer.denial_analysis", "clinical_pe.denial_analysis")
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
- Max tokens: 4096 (sufficient for physical exam narratives)
- Response format: JSON schema validated by Pydantic

## Analysis Guidelines

The component follows these principles:

1. **Audience**: Written for RCM directors needing objective clinical evidence
2. **Organization**: By body system or clinical theme (NOT chronological)
3. **Focus**: Only findings relevant to denied procedures
4. **Exclusions**: 
   - Does NOT restate denial details
   - Does NOT provide recommendations or next steps
5. **Style**: Professional medical language with clear explanations of findings

## Data Flow

```
working_memory (Physical exam data)
        ↓
    Format physical exam data
        ↓
denial_analysis → Extract denial summary
        ↓
    Build LLM prompt
        ↓
    Call LLM (Qwen3)
        ↓
    Validate response (Pydantic)
        ↓
    Return PhysicalExamAnalysis
```

## Error Handling

The component handles:

- **Missing physical exam data**: Returns informative message
- **Pydantic validation errors**: Logs and returns error
- **LLM failures**: Catches exceptions and returns error message
- **Invalid JSON**: Validation catches malformed responses

## Logging

Uses Python `logging` module at INFO level:

```python
logger.info(f"ClinicalPhysicalExam initialized with temperature={temperature}")
logger.warning(f"No physical exam data for claim {claim_id}")
logger.info(f"Calling LLM for physical exam analysis (claim {claim_id})")
logger.info(f"Physical exam analysis complete for claim {claim_id}")
logger.error(f"Physical exam validation failed: {str(e)}")
logger.exception(f"Physical exam analysis failed: {str(e)}")
```

## Testing

### Unit Testing

```python
def test_physical_exam_analysis():
    component = ClinicalPhysicalExam(temperature=0.0)
    
    working_memory = {
        "claim_id_nbr": "2089420",
        "service_date": "2024-01-15",
        "phys_ex": [
            {
                "create_timestamp": "2024-01-15T10:30:00Z",
                "ExamName": "M/S",
                "ExamFindings": "Gait - Uses Cane.",
                "ExamResult": "Pos"
            },
            {
                "create_timestamp": "2024-01-15T10:30:00Z",
                "ExamName": "Cardiac",
                "ExamFindings": "Murmurs - I/VI systolic ejection murmur.",
                "ExamResult": "Pos"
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
    assert "analysis" in result["physical_exam_analysis"]
    assert len(result["physical_exam_analysis"]["analysis"]) > 100
```

## Performance Considerations

- **LLM Calls**: Single LLM call per claim (typically 2-5 seconds)
- **Token Usage**: Varies by exam complexity (typically 800-2000 tokens)
- **Caching**: No built-in caching (implement upstream if needed)

## Related Components

- **ClaimRetrieval**: Provides `working_memory` with physical exam data
- **DenialAnalyzer**: Provides `denial_analysis` with denial context
- **ClinicalHOPI**: Analyzes HOPI notes (subjective findings)
- **ClinicalDAP**: Analyzes DAP notes (assessment and plan)
- **ClinicalOrders**: Analyzes clinical orders

## Physical Exam Data Structure

Physical exam records are organized by body system/exam area in `ExamName`:

- **Common ExamName Values**:
  - `M/S` - Musculoskeletal (gait, mobility, assistive devices)
  - `Cardiac` - Cardiovascular exam (heart sounds, murmurs)
  - `Resp` - Respiratory exam (lung sounds, breathing)
  - `Skin` - Skin/integumentary exam (incisions, bruising, lesions)
  - `EXT` - Extremities (edema, pulses, peripheral findings)
  - `Neuro` - Neurological exam
  - `Abd` - Abdominal exam
  - `HEENT` - Head, eyes, ears, nose, throat

- **ExamResult Types**:
  - `Pos` - Positive/abnormal finding
  - `Neg` - Negative/normal finding
  - `Note` - Additional note or observation

Each exam record has:
- Finding description in `ExamFindings`
- Categorized by body system in `ExamName`
- Result type in `ExamResult`

## Future Enhancements

Potential improvements:
- Abnormal finding flagging
- Trend analysis for vital signs
- Body system relevance scoring
- Integration with clinical guidelines for required exams

## Troubleshooting

### Common Issues

**Issue**: Empty analysis returned
- **Check**: Physical exam data exists in working_memory
- **Solution**: Verify ClaimRetrieval populated phys_ex field

**Issue**: Vital signs not included
- **Check**: Data structure in phys_ex
- **Solution**: Review formatting in utils.py

**Issue**: Analysis too generic
- **Check**: Denial summary extraction
- **Solution**: Ensure denial_analysis has specific procedure codes

## Clinical Significance

Physical exam findings provide:

- **Objective Evidence**: Unlike symptoms (subjective), exam findings are objective
- **Medical Necessity**: Abnormal findings justify diagnostic/therapeutic procedures
- **Severity Indicators**: Vital signs and measurements document acuity
- **Correlation**: Physical signs validate patient-reported symptoms
- **Baseline Documentation**: Establishes pre-procedure status

## Best Practices

When using this component:

1. **Ensure Complete Exams**: Verify physical exam data includes relevant body systems
2. **Include Vital Signs**: Critical for establishing medical necessity
3. **Document Abnormals**: Abnormal findings are key to justifying procedures
4. **System Organization**: Structure analysis by body system for clarity
5. **Temporal Context**: Include exam date/time when relevant to denial

## Version History

- **version_sprint5**: Initial implementation with Qwen3 Azure LLM
