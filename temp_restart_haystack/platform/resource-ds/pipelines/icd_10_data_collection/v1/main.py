"""ICD-10 Data Collection & Indexing Pipeline.

This pipeline automates the collection, parsing, and indexing of ICD-10-CM
Fiscal Year releases into Elasticsearch.
"""

import logging
from typing import Optional

from haystack import Pipeline

from .components.acquire_release.component import AcquireReleaseComponent
from .components.tabular_parser.component import TabularParserComponent
from .components.rule_deriver.component import RuleDeriverComponent
from .components.es_indexer.component import ESIndexerComponent
from .models import PipelineInput, PipelineOutput

logger = logging.getLogger(__name__)


class ICD10CollectionPipeline:
    """The main ICD-10 Data Collection Pipeline."""

    def __init__(self, es_host: Optional[str] = None):
        """Initialize the pipeline with its components."""
        self.pipeline = Pipeline()
        self.pipeline.add_component("acquire", AcquireReleaseComponent())
        self.pipeline.add_component("parse", TabularParserComponent())
        self.pipeline.add_component("derive", RuleDeriverComponent())
        self.pipeline.add_component("index", ESIndexerComponent(es_host=es_host))

        # Wire connections
        self.pipeline.connect("acquire.release_path", "parse.release_path")
        self.pipeline.connect("acquire.fy", "parse.fy")

        self.pipeline.connect("parse.codes", "derive.codes")
        self.pipeline.connect("parse.notes", "derive.notes")
        self.pipeline.connect("parse.fy", "derive.fy")

        self.pipeline.connect("parse.codes", "index.codes")
        self.pipeline.connect("parse.notes", "index.notes")
        self.pipeline.connect("derive.rules", "index.rules")
        self.pipeline.connect("derive.fy", "index.fy")

    async def run(self, input_data: PipelineInput) -> PipelineOutput:
        """Execute the pipeline.

        Args:
            input_data: The input data including Fiscal Year and refresh flag.
        """
        logger.info(f"Running ICD-10 Collection Pipeline for FY{input_data.fy}.")

        try:
            result = await self.pipeline.run_async(
                {
                    "acquire": {
                        "fy": input_data.fy,
                        "force_refresh": input_data.force_refresh,
                    }
                }
            )

            index_result = result["index"]

            return PipelineOutput(
                fy=index_result["fy"],
                codes_indexed=index_result["codes_indexed"],
                notes_indexed=index_result["notes_indexed"],
                rules_indexed=index_result["rules_indexed"],
                success=index_result["success"],
            )
        except Exception as e:
            logger.error(f"Pipeline execution failed: {e}")
            return PipelineOutput(
                fy=input_data.fy,
                codes_indexed=0,
                notes_indexed=0,
                rules_indexed=0,
                success=False,
                error_message=str(e),
            )


__all__ = [
    "AcquireReleaseComponent",
    "TabularParserComponent",
    "RuleDeriverComponent",
    "ESIndexerComponent",
    "PipelineInput",
    "PipelineOutput",
    "ICD10CollectionPipeline",
]
