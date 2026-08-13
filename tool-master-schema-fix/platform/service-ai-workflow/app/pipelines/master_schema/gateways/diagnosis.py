"""Diagnosis code retrieval gateway node for master schema."""

from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component

logger = setup_logging()


@component
class DiagnosisCodeRetrieverNode:
    """Node to retrieve diagnosis code descriptions from Elasticsearch.

    Queries the medical_codes index for ICD10 codes and returns their descriptions
    for enriching claim service lines.
    """

    def __init__(
        self,
        data_client: DataServiceClient | None = None,
        index: str = "main_medical_codes",
    ) -> None:
        """Initialize the diagnosis code retriever node.

        Args:
            data_client: Optional DataServiceClient instance.
            index: The medical codes index. Defaults to "main_medical_codes".

        """
        self.data_client = data_client or DataServiceClient()
        self.index = index

    @component.output_types(es_response=dict[str, Any])
    def run(self, dx_codes: list[str]) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(es_response=dict[str, Any])
    async def run_async(
        self,
        dx_codes: list[str],
    ) -> dict[str, Any]:
        """Query Elasticsearch for diagnosis code descriptions.

        Args:
            dx_codes: List of ICD-10 diagnosis codes to look up.

        Returns:
            Dictionary with Elasticsearch response under "es_response" key.

        """
        logger.info(f"Retrieving diagnosis code descriptions for {len(dx_codes)} codes")

        if not dx_codes:
            logger.info("No diagnosis codes to look up")
            return {"es_response": {"hits": {"hits": []}}}

        # Build nested query for ICD10 codes with inner_hits
        query_body = {
            "size": 100,
            "query": {
                "bool": {
                    "should": [
                        {
                            "nested": {
                                "path": "codes",
                                "query": {
                                    "bool": {
                                        "must": [
                                            {"term": {"codes.type": "ICD10"}},
                                            {"terms": {"codes.code": dx_codes}},
                                        ]
                                    }
                                },
                                "inner_hits": {
                                    "name": "dx",
                                    "_source": [
                                        "codes.code",
                                        "codes.type",
                                        "codes.description",
                                    ],
                                    "size": 100,
                                },
                            }
                        }
                    ],
                    "minimum_should_match": 1,
                }
            },
        }

        try:
            result = await self.data_client.search_docs(
                index=self.index,
                query_body=query_body,
            )
            logger.info("Retrieved diagnosis code descriptions from Elasticsearch")
            return {"es_response": result}
        except Exception as e:
            # Handle missing index or ES connection issues gracefully
            # Return empty response so pipeline can continue without dx descriptions
            logger.warning(f"Failed to search diagnosis codes (non-fatal): {e}")
            return {"es_response": {"hits": {"hits": []}}}


# ============================================================================
# Stage 5: Encounter Timestamp Retrieval
# ============================================================================
