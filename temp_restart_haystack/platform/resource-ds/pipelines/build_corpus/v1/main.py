import logging
from typing import Dict, Any

from haystack import Pipeline

from build_corpus.v1.components.plan_fetcher.component import PlanFetcher
from build_corpus.v1.components.corpus_augmentor.component import CorpusAugmentor
from build_corpus.v1.components.corpus_indexer.component import CorpusIndexer
from build_corpus.v1.models import IndexingResult

logger = logging.getLogger(__name__)


class BuildCorpusPipeline:
    """
    Pipeline for building and indexing the augmented plan corpus.

    This pipeline fetches raw plans from PolicyBot, augments them with
    LLM-generated metadata, and indexes the results into Elasticsearch.
    """

    def __init__(
        self,
        fetch_limit: int = 5000,
        index_name: str = "policybot_plan_augmented_corpus",
        recreate_index: bool = False,
    ):
        """
        Initialize the BuildCorpusPipeline.

        Args:
            fetch_limit: Maximum number of plans to fetch.
            index_name: The name of the Elasticsearch index.
            recreate_index: Whether to recreate the index if it exists.
        """
        self.pipeline = Pipeline()

        # Initialize components
        fetcher = PlanFetcher(limit=fetch_limit)
        augmentor = CorpusAugmentor()
        indexer = CorpusIndexer(index_name=index_name, recreate_index=recreate_index)

        # Add components to pipeline
        self.pipeline.add_component("fetcher", fetcher)
        self.pipeline.add_component("augmentor", augmentor)
        self.pipeline.add_component("indexer", indexer)

        # Connect components
        self.pipeline.connect("fetcher.plans", "augmentor.plans")
        self.pipeline.connect("augmentor.augmented_plans", "indexer.augmented_plans")

    def run(self) -> Dict[str, Any]:
        """
        Runs the pipeline.

        Returns:
            A dictionary containing the pipeline execution results.
        """
        logger.info("Starting BuildCorpusPipeline...")
        try:
            results = self.pipeline.run({})
            logger.info("BuildCorpusPipeline completed successfully.")
            return results
        except Exception as e:
            logger.error(f"BuildCorpusPipeline failed: {e}")
            raise


if __name__ == "__main__":
    logging.basicConfig(
        level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s"
    )

    pipeline = BuildCorpusPipeline(recreate_index=True)
    result = pipeline.run()

    indexing_result: IndexingResult = result["indexer"]["result"]
    print("\n--- Pipeline Summary ---")
    print(f"Status: {indexing_result.status}")
    print(f"Indexed: {indexing_result.indexed_count}")
    print(f"Failed: {indexing_result.failed_count}")
