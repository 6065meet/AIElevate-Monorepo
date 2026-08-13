# Clinical Orders Component

## Overview

The **ClinicalOrders** component is a Haystack-based clinical documentation analyst that extracts and synthesizes clinical orders information relevant to denied medical procedures. It provides RCM directors with evidence of physician-ordered tests, treatments, and procedures that support medical necessity.

## Purpose

This component analyzes clinical orders to:
- Document orders placed and their clinical rationale
- Track diagnostic tests ordered to support clinical decision-making
- Capture treatment orders and their justification
- Establish clinical context demonstrating medical necessity

## Architecture

### Component Structure

```
clinical_orders/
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
   - `orders`: List of order records with:
     - `create_timestamp`: Order creation timestamp
     - `actClass`: Activity class (LAB, DIAGSTUDY, REFR, EDU, INSTRUCT)
     - `actSubClass`: Activity subclass (Lab, Echo, Stress Test, EP, etc.)
     - `actStatus`: Order status (ordered, completed, result received, deleted)
     - `actText`: Order name/code
     - `actTextDisplay`: Human-readable order description
     - `actDescription`: Additional description (often empty)
     - `actDiagnosis`: Associated diagnosis description
     - `actDiagnosisCode`: Associated ICD-10 code
     - `actComments`: Additional comments
     - `obsValue`: Observation value (for lab results)

2. `denial_analysis` (Dict[str, Any]): Denial analysis from DenialAnalyzer containing:
   - `denied_service_lines`: List of denied service lines
   - `claims_info`: Claim-level denial information (optional)

**Optional Parameters:**

- `temperature` (float, default=0.3): LLM temperature for narrative generation

### Output

Returns Dict with:

- `orders_analysis` (Dict[str, Any]): 
  ```python
  {
      "analysis": str  # 2-3 paragraph narrative of clinical orders and rationale
  }
  ```
- `error` (Optional[str]): Error message if processing failed, otherwise None

### Special Cases

- **No Orders Data**: Returns analysis with message "No orders data available for this claim."
- **Validation Error**: Returns empty dict with error message in `error` field
- **Processing Error**: Logs exception and returns error message

## Usage

### Basic Usage

```python
from components.clinical_orders import ClinicalOrders

# Initialize component
orders_component = ClinicalOrders(temperature=0.3)

# Run analysis
result = orders_component.run(
    working_memory=working_memory,
    denial_analysis=denial_analysis,
)

# Access results
if result.get("error"):
    print(f"Error: {result['error']}")
else:
    orders_analysis = result["orders_analysis"]
    print(orders_analysis["analysis"])
```

### In Haystack Pipeline

```python
from haystack import Pipeline
from components.clinical_orders import ClinicalOrders

pipeline = Pipeline()
pipeline.add_component("clinical_orders", ClinicalOrders(temperature=0.3))

# Connect to other components
pipeline.connect("claim_retrieval.working_memory", "clinical_orders.working_memory")
pipeline.connect("denial_analyzer.denial_analysis", "clinical_orders.denial_analysis")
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
- Max tokens: 4096 (sufficient for orders narratives)
- Response format: JSON schema validated by Pydantic

## Analysis Guidelines

The component follows these principles:

1. **Audience**: Written for RCM directors needing orders context
2. **Organization**: By clinical theme (NOT chronological)
3. **Focus**: Only orders relevant to denied procedures
4. **Exclusions**: 
   - Does NOT restate denial details
   - Does NOT provide recommendations or next steps
5. **Style**: Professional medical language with clear explanations

## Data Flow

```
working_memory (Orders data)
        ↓
    Format orders data
        ↓
denial_analysis → Extract denial summary
        ↓
    Build LLM prompt
        ↓
    Call LLM (Qwen3)
        ↓
    Validate response (Pydantic)
        ↓
    Return OrdersAnalysis
```

## Error Handling

The component handles:

- **Missing orders data**: Returns informative message
- **Pydantic validation errors**: Logs and returns error
- **LLM failures**: Catches exceptions and returns error message
- **Invalid JSON**: Validation catches malformed responses

## Logging

Uses Python `logging` module at INFO level:

```python
logger.info(f"ClinicalOrders initialized with temperature={temperature}")
logger.warning(f"No orders data for claim {claim_id}")
logger.info(f"Calling LLM for orders analysis (claim {claim_id})")
logger.info(f"Orders analysis complete for claim {claim_id}")
logger.error(f"Orders validation failed: {str(e)}")
logger.exception(f"Orders analysis failed: {str(e)}")
```

## Testing

### Unit Testing

```python
def test_orders_analysis():
    component = ClinicalOrders(temperature=0.0)
    
    working_memory = {
        "claim_id_nbr": "2089420",
        "service_date": "2024-01-15",
        "orders": [
            {
                "create_timestamp": "2024-01-15T09:00:00Z",
                "actClass": "DIAGSTUDY",
                "actSubClass": "Echo",
                "actStatus": "ordered",
                "actText": "2-D w/ CFD Echocardiogram",
                "actTextDisplay": "2-D w/ CFD Echocardiogram on Friday, 01/15/2024.",
                "actDescription": "",
                "actDiagnosis": "Low back pain",
                "actDiagnosisCode": "M54.5",
                "actComments": "",
                "obsValue": ""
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
    assert "analysis" in result["orders_analysis"]
    assert len(result["orders_analysis"]["analysis"]) > 100
```

## Performance Considerations

- **LLM Calls**: Single LLM call per claim (typically 2-5 seconds)
- **Token Usage**: Varies by number of orders (typically 800-2000 tokens)
- **Caching**: No built-in caching (implement upstream if needed)

## Related Components

- **ClaimRetrieval**: Provides `working_memory` with orders data
- **DenialAnalyzer**: Provides `denial_analysis` with denial context
- **ClinicalHOPI**: Analyzes HOPI notes
- **ClinicalDAP**: Analyzes DAP notes
- **ClinicalPhysicalExam**: Analyzes physical exam findings

## Order Types

Common order categories (actClass) in the data:

- **Diagnostic Orders (DIAGSTUDY)**:
  - Echocardiograms (actSubClass: Echo)
  - Stress tests (actSubClass: Stress Test)
  - Holter monitors (actSubClass: EP)
  - Other diagnostic studies

- **Laboratory Orders (LAB)**:
  - Blood tests (CBC, CMP, BMP)
  - Lipid panels
  - Chemistry panels
  - Metabolic panels

- **Education/Instructions (EDU, INSTRUCT)**:
  - Diet education (actSubClass: DIET)
  - Lifestyle counseling
  - Patient education

- **Referrals (REFR)**:
  - Specialist consultations
  - External provider referrals

**Order Statuses**:
- `ordered` - Order placed, pending
- `completed` - Order completed
- `result received` - Results available
- `deleted` - Order cancelled
- `verbally ordered` - Verbal order documented

## Future Enhancements

Potential improvements:
- Order completion tracking
- Correlation with service lines
- Treatment pathway analysis
- Guidelines-based order validation

## Troubleshooting

### Common Issues

**Issue**: Empty analysis returned
- **Check**: Orders data exists in working_memory
- **Solution**: Verify ClaimRetrieval populated orders field

**Issue**: Analysis missing key orders
- **Check**: Order status filters
- **Solution**: Review utils.py formatting logic

**Issue**: Order descriptions unclear
- **Check**: actDescription field quality
- **Solution**: Verify source data from Elasticsearch

## Clinical Context

Orders provide critical evidence for:

- **Medical Necessity**: Physician-ordered tests demonstrate clinical need
- **Clinical Decision Tree**: Sequence of orders shows diagnostic workup
- **Treatment Rationale**: Orders justify therapeutic interventions
- **Standard of Care**: Appropriate testing for the condition

## Version History

- **version_sprint5**: Initial implementation with Qwen3 Azure LLM
