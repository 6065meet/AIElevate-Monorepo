# resource-ds

Data Science resources for the platform. This directory contains pipelines and components developed by the Research team, structured for easy integration by the Platform team.

## Directory Structure

```
resource-ds/
├── README.md                           # This file
├── pipelines/
│   ├── _template/v1/                   # Template for new pipelines (copy this)
│   │   ├── README.md                   # Pipeline documentation template
│   │   ├── components/
│   │   │   └── component/              # Template for new components (copy this)
│   │   │       ├── README.md           # Component documentation (with quick reference)
│   │   │       ├── component.py        # Haystack component template
│   │   │       ├── models.py           # Pydantic schemas template
│   │   │       └── prompts.py          # LLM prompts template
│   │   └── utils/                      # Shared utilities for the pipeline
│   │
│   └── [your_pipeline]/                # Add new pipelines here
```

## Getting Started

### For Research Team: Creating a New Pipeline

#### Step 1: Copy the Template

```bash
cp -r pipelines/_template pipelines/your_pipeline_name
```

#### Step 2: Rename and Update Files

1. Rename `components/component/` to match your component name (e.g., `components/claim_analyzer/`)
2. Rename `component.py` to match your component (e.g., `claim_analyzer.py`)
3. Update all `__init__.py` files with correct imports

#### Step 3: Fill in the Documentation

Start with the **Quick Reference** section at the top of the component README—this forces you to define:
- What inputs the component accepts
- What outputs it produces
- Where it fits in the pipeline
- How to wire it in Haystack

Then complete the **Detailed Documentation** sections:
- Pipeline position diagram (mermaid)
- Data flow through the component
- Processing logic flowchart
- Error handling behavior

#### Step 4: Implement the Component

Use the template files as a starting point:

| File | Purpose |
|------|---------|
| `component.py` | Haystack `@component` decorated class with `run()` and `run_async()` methods |
| `models.py` | Pydantic `BaseModel` classes for inputs and outputs |
| `prompts.py` | `@dataclass` with `system` and `user_template` for LLM components |

### For Platform Team: Integrating Components

1. **Read the Quick Reference section first** — Top of README has interface contract and wiring snippet
2. **Check the pipeline README** — See where the component fits in the architecture
3. **Review detailed sections as needed** — Edge cases, error handling, processing logic
4. **Wire into Haystack pipeline** — Use the provided wiring examples

## Template Reference

### Pipeline Template (`pipelines/_template/`)

The pipeline template includes:

```
template/v1/
├── __init__.py              # Pipeline-level exports
├── README.md                # Full documentation with:
│                            #   - Architecture diagram (mermaid)
│                            #   - Stage breakdown with individual diagrams
│                            #   - Data model flow
│                            #   - Platform integration context
│                            #   - Usage examples
└── components/
    └── ...
```

**Key sections to complete:**

| Section | Purpose |
|---------|---------|
| Pipeline Architecture | Mermaid diagram showing all components and data flow |
| Stage Breakdown | Detailed diagram and description for each stage |
| Data Models | Table mapping models to their purpose and location |
| Integration Notes | Where/how Platform team should integrate this |

### Component Template (`pipelines/_template/v1/components/component/`)

The component template includes:

```
component/
├── __init__.py              # Component exports
├── README.md                # Documentation with quick reference + detailed sections
├── component.py             # Haystack component implementation
├── models.py                # Pydantic input/output schemas
└── prompts.py               # LLM prompts (if applicable)
```

**README.md structure:**

| Section | Audience | Purpose |
|---------|----------|---------|
| **Quick Reference** | Platform (quick look) | Interface contract, wiring snippet, error states, env vars |
| **Detailed Documentation** | Platform (deep dive) | Full diagrams, data models, behavior, examples |

**Key sections in component README:**

| Section | Purpose |
|---------|---------|
| Quick Reference | Pipeline position, interface contract, Haystack wiring, output schema, error states |
| Pipeline Context | Detailed mermaid diagram showing where this component fits |
| Interface | Input/output tables with types and descriptions |
| Data Models | Pydantic schemas with field descriptions |
| Behavior Details | Processing flowchart, edge cases, error handling |
| Prompts | System prompt summary and template variables (LLM components) |
| Usage Examples | Standalone and pipeline integration examples |
| Testing | Unit test examples and mocking patterns |
| Research Origin | Link to original code and adaptations made |

## Conventions

### Naming

| Item | Convention | Example |
|------|------------|---------|
| Pipeline directory | `snake_case` | `medical_policy/` |
| Component directory | `snake_case` | `payer_policy_mapper/` |
| Python files | `snake_case.py` | `policy_bot_gateway.py` |
| Classes | `PascalCase` | `PolicyBotGateway` |
| Pydantic fields | `snake_case` | `coverage_outcome` |

### Haystack Components

All components should:

1. Use the `@component` decorator from `haystack`
2. Define outputs with `@component.output_types(...)`
3. Implement both `run()` and `run_async()` methods
4. Return `dict[str, OutputType]` matching declared output types
5. Accept dependency injection for external services (LLM clients, API clients)

```python
from haystack import component

@component
class MyComponent:
    def __init__(self, client: SomeClient | None = None):
        self.client = client or SomeClient()

    @component.output_types(result=OutputModel)
    def run(self, input_data: str) -> dict[str, OutputModel]:
        # Implementation
        return {"result": OutputModel(...)}

    @component.output_types(result=OutputModel)
    async def run_async(self, input_data: str) -> dict[str, OutputModel]:
        return self.run(input_data=input_data)
```

### Documentation Requirements

**Minimum for handoff to Platform:**

- [ ] Quick Reference section completed with interface contract
- [ ] Pipeline position diagram showing upstream/downstream components
- [ ] Haystack wiring example
- [ ] Error states documented
- [ ] Environment variables listed

**Recommended:**

- [ ] Full detailed documentation completed
- [ ] Processing logic flowchart
- [ ] Unit test examples
- [ ] Research origin documented

## Existing Pipelines

| Pipeline | Description | Status |
|----------|-------------|--------|
| [`medical_policy`](pipelines/medical_policy/) | Evaluates claims against medical policies | Ready for Integration |
| [`template`](pipelines/_template/v1/) | Template for new pipelines | Template |

## Workflow

```mermaid
flowchart LR
    subgraph Research["Research Team"]
        R1[Develop in research repo]
        R2[Copy template]
        R3[Implement component]
        R4[Document interfaces]
    end

    subgraph Handoff["Handoff"]
        H1[PR to resource-ds]
        H2[Platform review]
    end

    subgraph Platform["Platform Team"]
        P1[Integrate into service]
        P2[Add to production pipeline]
    end

    R1 --> R2 --> R3 --> R4 --> H1 --> H2 --> P1 --> P2
```

## Questions?

- **Template questions**: See the template README files
- **Haystack patterns**: See `service-ai-workflow/app/components/` for production examples
- **Integration questions**: Contact the Platform team
