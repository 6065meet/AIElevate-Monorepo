# CAR Engine: Productionization Roadmap

## Status
- **Current State**: Functional Prototype (`scratch/car_engine_plan_mapping/`)
- **Target State**: Production Haystack Pipeline (`pipelines/plan_mapping/v1/`)
- **Research Owner**: Gemini Agent / Senior Data Scientist

## 1. Architectural Vision
The transition from scratch to production involves moving from a monolithic component to a decoupled, event-driven architecture. The core logic will be split into specialized Haystack 2.x components to improve maintainability, observability, and scalability.

### Core Philosophy
- **Decoupled Augmentation**: LLM reasoning (Query) is separate from Retrieval (Search).
- **Persistent Knowledge**: No local JSONs. Use Elasticsearch for the master corpus.
- **Auditability**: Every mapping decision is indexed for human-in-the-loop review.

## 2. Component Decomposition

### A. `QueryAugmentor` (LLM Agent)
- **Input**: `raw_plan_name` (str)
- **Output**: `AugmentedQuery` (Pydantic Model)
- **Function**: Uses the LLM to generate definitions, keywords, and regex patterns.
- **Why**: Allows swapping LLMs or adding a cache (Redis) without affecting search logic.

### B. `CARRetriever` (Hybrid Search)
- **Input**: `AugmentedQuery`
- **Output**: `List[Document]` (Top matches from Elasticsearch)
- **Function**: Performs a hybrid search (BM25 semantic + Regex/Percolator) against the `policybot_plan_augmented_corpus` (or whatever we call this index).
- **Why**: Offloads compute to Elastic; handles thousands of plans with sub-second latency.

The Mapping Evaluator below is a nice to have (for this sprint), but not necessary for initial plan mapping and sourcing
### C. `MappingEvaluator` (Business Logic) 
- **Input**: `List[Document]`
- **Output**: `FinalMapping` (Matched ID, Confidence Score, Status)
- **Function**: Applies confidence thresholds. If the top score is < X, marks status as `NEEDS_REVIEW`.
- **Why**: Prevents "hallucinated" matches from being accepted as ground truth automatically.

**The final output (i.e. the mapping of the 'ugly name' to policybot plan, plan_id, etc) gets stored in another index (name to be decided, taking suggestions)**

## 3. Data Strategy

| Asset | Current Format | Production Format |
|-------|----------------|-------------------|
| Master Corpus | `corpus_augmented.json` | Elasticsearch Index: `policybot_plan_augmented_corpus` |
| Test Cases | `payers.csv` | Batch Validation Script |
| Results | `payer_mapping_validation.csv` | Final Mapping Output Index: `plan_mappings` |

## 4. Search Logic Evolution (The CAR Engine)
The transition from a manual Python loop to Elasticsearch (ES) involves re-implementing the "Hybrid Scoring" using the ES Domain Specific Language (DSL).

### A. Semantic Scoring: BM25 vs. Manual TF-IDF
- **Current**: Manual TF-IDF calculation using `math.log` and `Counter` in `utils.py`.
- **Production**: Native Elasticsearch **BM25**. 
- **Refinement**: While TF-IDF is a global statistic, BM25 is optimized for shorter document fields and provides better saturation (diminishing returns for keyword stuffing), which is ideal for plan names.

### B. Rule-Based Scoring: ES Regex vs. Python `re`
- **Current**: Iterating through the entire list and applying `re.search()` via the CPU.
- **Production**: ES `regexp` query within a `should` clause.
- **Refinement**: Moving regex to the data layer allows us to use Elastic's inverted index to skip documents that don't match the regex "prefix" or "shingle," significantly increasing speed.

### C. Composite Weighting (70/30 Split)
In production, the 70/30 weighting is handled by a `function_score` query:
- **Semantic Part**: A `match` query on `doc_text` (Weight: 0.7).
- **Rules Part**: A `regexp` query on `doc_text` (Weight: 0.3).
- **Normalization**: Since BM25 scores are unbounded, we will use a `script_score` to normalize the final output to a `[0, 1]` range, ensuring the "Confidence Threshold" remains consistent.

This below is also nice to have for this sprint, but not needed currently
### D. New Production Refinements
1. **Hard Filtering (Boolean Must)**: If the LLM identifies a category (e.g., `TRICARE`), the retriever will apply a hard filter to the index. This prevents "Semantic Hallucinations" where a Medicare plan might look textually similar to a Tricare plan.
2. **Fuzzy Matching**: Enable Levenshtein distance (e.g., `fuzziness: "AUTO"`) on the raw plan name field to catch common OCR or typing errors (e.g., "UHC Choice" vs "UHC Choise") before the heavy LLM logic is triggered.

## 5. Implementation Plan

### Phase 1: Scaffolding & Models
1. Create directory: `pipelines/plan_mapping/v1/`.
2. Define Pydantic models in `models.py` for input/output consistency.
3. Migrate `LLMClient` usage to the pipeline's `utils/`.

### Phase 2: Knowledge Migration
1. Create a "Migration Script" to index `corpus_augmented.json` into Elasticsearch.
2. Configure Elastic mappings (Keyword, Text, and potentially Dense Vector).

### Phase 3: Component Development
1. Rebuild the logic as discrete Haystack components.

### Phase 4: Pipeline Assembly & Validation
1. Connect the components in `main.py`.
2. Run the `payers.csv` bulk validation again to compare performance vs. the scratch version.

One more addition to implementation: if the raw_plan_name (normalized) already is present and mapped in the output index, don't map it and simply lookup
