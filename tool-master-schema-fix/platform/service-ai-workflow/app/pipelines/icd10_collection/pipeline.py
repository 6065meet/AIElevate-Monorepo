"""Workflow-service ICD-10 collection pipeline."""

from haystack import AsyncPipeline
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.models.icd10_collection import ICD10CollectionResult
from app.pipelines.icd10_collection.components import BuildIcd10CorpusComponent
from app.pipelines.icd10_collection.corpus_metadata import get_collection_rerun_reason
from app.pipelines.icd10_collection.gateways import AcquireReleaseComponent
from app.pipelines.registry import register_pipeline

logger = setup_logging()


class ICD10CollectionPipeline:
    """Collect, parse, derive, and index ICD-10 reference data."""

    def __init__(self) -> None:
        """Initialize the Haystack graph for ICD-10 collection."""
        self.pipeline = AsyncPipeline()
        self.pipeline.add_component("acquire", AcquireReleaseComponent())
        self.pipeline.add_component("build", BuildIcd10CorpusComponent())
        self.pipeline.connect("acquire.xml_path", "build.xml_path")
        self.pipeline.connect("acquire.fiscal_year", "build.fiscal_year")

    async def run(
        self,
        *,
        fiscal_year: str,
        force_refresh: bool = False,
    ) -> ICD10CollectionResult:
        """Download, parse, derive, and index ICD-10 data for a fiscal year."""
        logger.info(
            "Starting ICD10CollectionPipeline",
            fiscal_year=fiscal_year,
            force_refresh=force_refresh,
        )
        try:
            if not force_refresh:
                data_client = DataServiceClient()
                try:
                    rerun_reason = await get_collection_rerun_reason(
                        data_client,
                        fiscal_year=fiscal_year,
                    )
                finally:
                    await data_client.close()
                if rerun_reason is None:
                    logger.info(
                        "Skipping ICD-10 collection because corpus is current",
                        fiscal_year=fiscal_year,
                    )
                    return ICD10CollectionResult(
                        fiscal_year=fiscal_year,
                        success=True,
                        skipped=True,
                        skip_reason="fresh_corpus",
                    )

            result = await self.pipeline.run_async(
                {
                    "acquire": {
                        "fiscal_year": fiscal_year,
                        "force_refresh": force_refresh,
                    }
                }
            )
            build_result = result["build"]
            return ICD10CollectionResult(
                fiscal_year=fiscal_year,
                success=build_result["success"],
                error_message=build_result.get("error_message"),
            )
        except Exception as exc:
            logger.error(
                "ICD10CollectionPipeline failed",
                fiscal_year=fiscal_year,
                error=str(exc),
            )
            return ICD10CollectionResult(
                fiscal_year=fiscal_year,
                success=False,
                error_message=str(exc),
            )


def _icd10_collection_factory() -> ICD10CollectionPipeline:
    """Build the registry-backed ICD-10 collection pipeline instance."""
    return ICD10CollectionPipeline()


register_pipeline("icd10_collection", _icd10_collection_factory)
