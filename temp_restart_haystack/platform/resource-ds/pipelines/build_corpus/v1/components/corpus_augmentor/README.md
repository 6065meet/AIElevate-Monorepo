# CorpusAugmentor Component

The `CorpusAugmentor` component uses an LLM to generate semantic metadata for insurance plans. It transforms a simple plan name and payer into a rich "document" that improves search accuracy.

## Features

- **LLM-Driven Metadata**: Generates detailed descriptions, identifies alternative keywords, and classifies plans into categories.
- **Structured Prompts**: Uses Jinja2 templates and JSON schema validation to ensure consistent LLM outputs.
- **Resilient Processing**: Includes fallback logic for individual plan failures, allowing the pipeline to continue even if an LLM call fails.
- **Search Optimization**: Combines original plan name, description, and keywords into a single `doc_text` field for high-precision matching.

## Input

| Name | Type | Description |
|------|------|-------------|
| `plans` | `List[RawPlan]` | A list of raw plans fetched by the `PlanFetcher`. |

## Output

| Name | Type | Description |
|------|------|-------------|
| `augmented_plans` | `List[AugmentedPlan]` | A list of plans enriched with LLM-generated metadata and search text. |

## Usage

```python
from build_corpus.v1.components.corpus_augmentor.component import CorpusAugmentor

augmentor = CorpusAugmentor()
# result = augmentor.run(plans=raw_plans)
```
