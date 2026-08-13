"""Workflow-service CMS coverage collection pipeline."""

from haystack import AsyncPipeline
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.models.cms_coverage_collection import CMSCoverageCollectionResult
from app.pipelines.cms_coverage_collection.components import (
    BuildCMSCoverageCorpusComponent,
)
from app.pipelines.cms_coverage_collection.corpus_metadata import (
    get_collection_rerun_reason,
)
from app.pipelines.registry import register_pipeline

logger = setup_logging()


class CMSCoverageCollectionPipeline:
    """Collect and index CMS NCD/LCD/article reference data."""

    def __init__(self) -> None:
        """Initialize the Haystack pipeline graph."""
        self.pipeline = AsyncPipeline()
        self.pipeline.add_component("build", BuildCMSCoverageCorpusComponent())

    async def run(
        self,
        *,
        force_refresh: bool = False,
        state_ids: list[str] | None = None,
    ) -> CMSCoverageCollectionResult:
        """Collect CMS coverage data unless the ES corpus is still fresh."""
        logger.info(
            "Starting CMSCoverageCollectionPipeline",
            force_refresh=force_refresh,
            state_ids=state_ids,
        )
        try:
            if not force_refresh:
                data_client = DataServiceClient()
                try:
                    rerun_reason = await get_collection_rerun_reason(data_client)
                finally:
                    await data_client.close()
                if rerun_reason is None:
                    logger.info(
                        "Skipping CMS coverage collection because corpus is current"
                    )
                    return CMSCoverageCollectionResult(
                        success=True,
                        skipped=True,
                        skip_reason="fresh_corpus",
                    )

            result = await self.pipeline.run_async({"build": {"state_ids": state_ids}})
            build_result = result["build"]
            return CMSCoverageCollectionResult(
                success=build_result["success"],
                error_message=build_result.get("error_message"),
            )
        except Exception as exc:
            logger.error("CMSCoverageCollectionPipeline failed", error=str(exc))
            return CMSCoverageCollectionResult(
                success=False,
                error_message=str(exc),
            )


def _cms_coverage_collection_factory() -> CMSCoverageCollectionPipeline:
    return CMSCoverageCollectionPipeline()


register_pipeline("cms_coverage_collection", _cms_coverage_collection_factory)
