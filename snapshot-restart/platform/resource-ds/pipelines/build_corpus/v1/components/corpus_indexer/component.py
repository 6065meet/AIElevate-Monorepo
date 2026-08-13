import logging
from typing import List, Dict

from haystack import component
from elasticsearch import helpers

from build_corpus.v1.models import AugmentedPlan, IndexingResult
from build_corpus.v1.utils.es_client import get_es_client

logger = logging.getLogger(__name__)


@component
class CorpusIndexer:
    """
    Component for indexing augmented plans into Elasticsearch.
    """

    def __init__(
        self,
        index_name: str = "policybot_plan_augmented_corpus",
        recreate_index: bool = False,
        batch_size: int = 500,
    ):
        """
        Initialize the CorpusIndexer.

        Args:
            index_name: The name of the Elasticsearch index.
            recreate_index: Whether to delete and recreate the index if it exists.
            batch_size: The number of documents to index in each bulk request.
        """
        self.index_name = index_name
        self.recreate_index = recreate_index
        self.batch_size = batch_size
        self.es = get_es_client()

    def _create_index(self):
        """
        Creates the Elasticsearch index with the defined mapping.
        """
        if self.es.indices.exists(index=self.index_name):
            if self.recreate_index:
                logger.info(f"Index {self.index_name} already exists. Recreating...")
                self.es.indices.delete(index=self.index_name)
            else:
                logger.info(
                    f"Index {self.index_name} already exists. Skipping creation."
                )
                return

        mapping = {
            "mappings": {
                "properties": {
                    "original_name": {"type": "keyword"},
                    "original_id": {"type": "keyword"},
                    "doc_text": {
                        "type": "text",
                        "analyzer": "standard",
                        "fields": {"keyword": {"type": "keyword", "ignore_above": 256}},
                    },
                    "category": {"type": "keyword"},
                    "augmented": {
                        "properties": {
                            "description": {"type": "text"},
                            "keywords": {"type": "text"},
                            "category": {"type": "keyword"},
                        }
                    },
                    "original": {"type": "object", "enabled": True},
                }
            }
        }
        self.es.indices.create(index=self.index_name, body=mapping)
        logger.info(f"Created index {self.index_name}.")

    @component.output_types(result=IndexingResult)
    def run(self, augmented_plans: List[AugmentedPlan]) -> Dict[str, IndexingResult]:
        """
        Indexes a list of augmented plans into Elasticsearch.

        Args:
            augmented_plans: A list of AugmentedPlan instances.

        Returns:
            A dictionary containing the IndexingResult.
        """
        if not augmented_plans:
            logger.warning("No plans provided for indexing.")
            return {"result": IndexingResult(indexed_count=0, status="EMPTY")}

        self._create_index()

        actions = []
        indexed_count = 0
        failed_count = 0

        for plan in augmented_plans:
            doc = {
                "_index": self.index_name,
                "_id": plan.original.id,
                "original_name": plan.original.name,
                "original_id": plan.original.id,
                "doc_text": plan.doc_text,
                "category": plan.augmented.category,
                "augmented": plan.augmented.model_dump(),
                "original": plan.original.model_dump(),
            }
            actions.append(doc)

            if len(actions) >= self.batch_size:
                success, errors = helpers.bulk(self.es, actions, raise_on_error=False)
                indexed_count += success
                failed_count += len(errors) if errors else 0
                actions = []

        if actions:
            success, errors = helpers.bulk(self.es, actions, raise_on_error=False)
            indexed_count += success
            failed_count += len(errors) if errors else 0

        logger.info(
            f"Indexed {indexed_count} documents into {self.index_name}. Failures: {failed_count}"
        )

        status = "SUCCESS" if failed_count == 0 else "PARTIAL_FAILURE"
        return {
            "result": IndexingResult(
                indexed_count=indexed_count, failed_count=failed_count, status=status
            )
        }
