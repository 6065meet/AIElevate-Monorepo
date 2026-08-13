# CorpusIndexer Component

The `CorpusIndexer` component is responsible for storing augmented insurance plans into Elasticsearch. It manages the index lifecycle and uses bulk operations for efficient storage.

## Features

- **Index Lifecycle Management**: Automatically creates or recreates the Elasticsearch index based on configuration.
- **Custom Mapping**: Defines an optimized Elasticsearch mapping for both full-text search and keyword filtering.
- **Bulk Indexing**: Uses efficient `helpers.bulk` calls with configurable batch sizes to handle large datasets.
- **Detailed Reporting**: Returns an `IndexingResult` including success/failure counts for monitoring.

## Input

| Name | Type | Description |
|------|------|-------------|
| `augmented_plans` | `List[AugmentedPlan]` | A list of plans enriched with LLM-generated metadata from the `CorpusAugmentor`. |

## Output

| Name | Type | Description |
|------|------|-------------|
| `result` | `IndexingResult` | A summary of the indexing operation, including success/failure counts. |

## Configuration

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `index_name` | `str` | `policybot_plan_augmented_corpus` | The name of the Elasticsearch index. |
| `recreate_index` | `bool` | `False` | Whether to delete and recreate the index on startup. |
| `batch_size` | `int` | `500` | The number of documents to index per bulk request. |

## Usage

```python
from build_corpus.v1.components.corpus_indexer.component import CorpusIndexer

indexer = CorpusIndexer(index_name="my_index", recreate_index=True)
# result = indexer.run(augmented_plans=plans)
```
