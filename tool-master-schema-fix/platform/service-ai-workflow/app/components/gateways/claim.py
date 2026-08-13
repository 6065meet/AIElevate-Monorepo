"""Components to retrieve and process claims using the Data Service API."""

import types
from datetime import date, datetime
from typing import Any, get_args, get_origin

from library_ai_claim_client.claim_service_client import ClaimServiceClient
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging
from pydantic import BaseModel
from pydantic_generated_models.claims import Claim
from pydantic_generated_models.master_schema import MasterSchema

from app.observability import described_component as component
from app.utils.master_schema_normalization import normalize_master_schema_payload

logger = setup_logging()


_normalize_master_schema_payload = normalize_master_schema_payload


def _model_to_dict_with_empty_strings(
    value: Any,
    annotation: Any | None = None,
) -> Any:
    r"""Serialize validated models while restoring missing string fields to ""."""
    if isinstance(value, BaseModel):
        serialized: dict[str, Any] = {}
        for field_name, field_info in value.__class__.model_fields.items():
            alias = field_info.alias or field_name
            serialized[alias] = _model_to_dict_with_empty_strings(
                getattr(value, field_name),
                field_info.annotation,
            )
        return serialized
    if value is None:
        return "" if _annotation_supports_empty_string(annotation) else None
    if isinstance(value, list):
        item_annotation = _sequence_item_annotation(annotation)
        return [
            _model_to_dict_with_empty_strings(item, item_annotation) for item in value
        ]
    if isinstance(value, dict):
        value_annotation = _mapping_value_annotation(annotation)
        return {
            key: _model_to_dict_with_empty_strings(item, value_annotation)
            for key, item in value.items()
        }
    if isinstance(value, datetime):
        return value.isoformat()
    if isinstance(value, date):
        return value.isoformat()
    return value


def _annotation_supports_empty_string(annotation: Any | None) -> bool:
    r"""Return True when an annotation can safely use "" as its missing value."""
    if annotation is None:
        return False
    origin = get_origin(annotation)
    if origin is None:
        return annotation is str
    if origin is types.UnionType or str(origin) == "typing.Union":
        return any(
            _annotation_supports_empty_string(arg)
            for arg in get_args(annotation)
            if arg is not type(None)
        )
    return False


def _sequence_item_annotation(annotation: Any | None) -> Any | None:
    origin = get_origin(annotation)
    if origin in {list, tuple}:
        args = get_args(annotation)
        if args:
            return args[0]
    return None


def _mapping_value_annotation(annotation: Any | None) -> Any | None:
    origin = get_origin(annotation)
    if origin is dict:
        args = get_args(annotation)
        if len(args) == 2:
            return args[1]
    return None


@component
class ClaimRetrieverNode:
    """Node to retrieve a single claim by ID and organization from the Data Service.

    Fetches the complete claim document from Elasticsearch via the Data Service
    API using an Elasticsearch query that filters by both claim ID and organization ID
    to ensure proper multi-tenant data isolation. Includes all nested fields required
    for downstream processing.
    """

    def __init__(
        self,
        data_client: DataServiceClient | None = None,
        index: str = "master_schema",
    ) -> None:
        """Initialize the claim retriever node.

        Args:
            data_client: Optional DataServiceClient instance. If not provided,
                        a new client will be created.
            index: The Elasticsearch index to query. Defaults to "claims".

        """
        self.data_client = data_client or DataServiceClient()
        self.index = index

    @component.output_types(claim=dict[str, Any], claim_id=str, organization_id=str)
    def run(self, claim_id: str, organization_id: str) -> dict[str, Any]:
        """Retrieve a single claim document by claim ID and organization ID.

        This component only supports async execution. Use run_async() instead.
        """
        raise NotImplementedError(
            "ClaimRetrieverNode only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(claim=dict[str, Any], claim_id=str, organization_id=str)
    async def run_async(self, claim_id: str, organization_id: str) -> dict[str, Any]:
        """Async variant to retrieve a single claim document by claim ID and organization ID.

        Uses an Elasticsearch query to fetch the claim, ensuring that the claim
        belongs to the requesting organization (multi-tenant data isolation).

        Args:
            claim_id: The ID of the claim to retrieve (document.id).
            organization_id: The organization ID (document.organization_id).

        Returns:
            Dictionary containing:
            - "claim": Retrieved claim document (or empty dict if not found)
            - "claim_id": The claim ID (for pipeline wiring)
            - "organization_id": The organization ID (for pipeline wiring)

        Raises:
            RuntimeError: If claim retrieval fails.

        """  # noqa: E501
        try:
            # Build Elasticsearch query to fetch by both claim ID and organization ID
            query_body = {
                "query": {
                    "bool": {
                        "must": [
                            {
                                "bool": {
                                    "should": [
                                        {"term": {"claim_id": claim_id}},
                                        {"term": {"claim_id.keyword": claim_id}},
                                        {"term": {"claim.claimIdNumber": claim_id}},
                                        {
                                            "term": {
                                                "claim.claimIdNumber.keyword": claim_id
                                            }
                                        },
                                    ],
                                    "minimum_should_match": 1,
                                }
                            },
                            {
                                "bool": {
                                    "should": [
                                        {"term": {"org_id": organization_id}},
                                        {"term": {"org_id.keyword": organization_id}},
                                    ],
                                    "minimum_should_match": 1,
                                }
                            },
                        ]
                    }
                }
            }

            # Execute the search query asynchronously
            result = await self.data_client.search_docs(
                index=self.index,
                query_body=query_body,
            )

            # Extract the first hit from the results
            hits = result.get("hits", {}).get("hits", [])
            if hits:
                # Return the document source
                claim_doc = hits[0].get("_source", {})

                # Validate that the claim document is not empty
                if not claim_doc:
                    raise ValueError(
                        f"Claim document is empty for claim_id: {claim_id}"
                    )

                normalized_claim_doc = _normalize_master_schema_payload(claim_doc)
                validated_claim_model = MasterSchema.model_validate(
                    normalized_claim_doc
                )
                validated_claim_doc = _model_to_dict_with_empty_strings(
                    validated_claim_model
                )

                return {
                    "claim": validated_claim_doc,
                    "claim_id": claim_id,
                    "organization_id": organization_id,
                }
            else:
                # No matching claim found
                raise ValueError(
                    f"Claim document cannot be empty. "
                    f"No claim found with claim_id: {claim_id} "
                    f"for organization: {organization_id}"
                )

        except Exception as e:
            raise RuntimeError(
                f"Failed to retrieve claim {claim_id} from {self.index} index: {e}"
            ) from e


@component
class SearchMedicalCodesNode:
    """Node to search medical codes index for ICD-10 and CPT-4 codes."""

    def __init__(
        self,
        data_client: DataServiceClient | None = None,
        index: str = "medical_codes",
    ) -> None:
        """Initialize the medical codes search node.

        Args:
            data_client: Optional DataServiceClient instance.
            index: The medical codes index. Defaults to "medical_codes".

        """
        self.data_client = data_client or DataServiceClient()
        self.index = index

    @component.output_types(codes_result=dict[str, Any])
    def run(
        self,
        icd10: list[str] | None = None,
        cpt4: list[str] | None = None,
    ) -> dict[str, Any]:
        """Search for ICD-10 and CPT-4 codes.

        This component only supports async execution. Use run_async() instead.
        """
        raise NotImplementedError(
            "SearchMedicalCodesNode only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(codes_result=dict[str, Any])
    async def run_async(
        self,
        icd10: list[str] | None = None,
        cpt4: list[str] | None = None,
    ) -> dict[str, Any]:
        """Async variant to search for ICD-10 and CPT-4 codes.

        Args:
            icd10: List of ICD-10 codes to search.
            cpt4: List of CPT-4 codes to search.

        Returns:
            Dictionary with Elasticsearch response under "codes_result" key.

        """
        should_clauses = []

        if icd10:
            should_clauses.append(
                {
                    "nested": {
                        "path": "codes",
                        "query": {
                            "bool": {
                                "must": [
                                    {"term": {"codes.type": "ICD10"}},
                                    {"terms": {"codes.code": icd10}},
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
            )

        if cpt4:
            should_clauses.append(
                {
                    "nested": {
                        "path": "codes",
                        "query": {
                            "bool": {
                                "must": [
                                    {"term": {"codes.type": "CPT4"}},
                                    {"terms": {"codes.code": cpt4}},
                                ]
                            }
                        },
                        "inner_hits": {
                            "name": "proc",
                            "_source": [
                                "codes.code",
                                "codes.type",
                                "codes.description",
                            ],
                            "size": 100,
                        },
                    }
                }
            )

        if not should_clauses:
            return {"codes_result": {"hits": {"hits": []}}}

        query_body = {
            "query": {"bool": {"should": should_clauses, "minimum_should_match": 1}},
            "_source": True,
            "size": 100,
        }

        try:
            result = await self.data_client.search_docs(
                index=self.index,
                query_body=query_body,
            )
            return {"codes_result": result}
        except Exception as e:
            raise RuntimeError(f"Failed to search medical codes: {e}") from e


@component
class SaveProcessedClaimNode:
    """Node to save processed claim via the claim service."""

    def __init__(
        self,
        claim_client: ClaimServiceClient | None = None,
    ) -> None:
        """Initialize the save processed claim node.

        Args:
            claim_client: Optional ClaimServiceClient instance.

        """
        self.claim_client = claim_client or ClaimServiceClient()

    @component.output_types(save_result=dict[str, Any])
    def run(
        self,
        claim_data: dict[str, Any],
    ) -> dict[str, Any]:
        """Save processed claim to the data service.

        This component only supports async execution. Use run_async() instead.
        """
        raise NotImplementedError(
            "SaveProcessedClaimNode only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    def _sanitize_dates(self, obj: Any) -> None:
        """Recursively normalize ISO timestamps to date-only strings.

        For fields that must be strict_date in Elasticsearch.
        Mutates in-place.
        """
        if isinstance(obj, dict):
            for k, v in obj.items():
                if k == "birthdate" and isinstance(v, str) and "T" in v:
                    obj[k] = v.split("T")[0]
                else:
                    self._sanitize_dates(v)
        elif isinstance(obj, list):
            for item in obj:
                self._sanitize_dates(item)

    @component.output_types(save_result=dict[str, Any])
    async def run_async(
        self,
        claim_data: dict[str, Any],
    ) -> dict[str, Any]:
        """Async variant to save processed claim via the claim service.

        Args:
            claim_data: The processed claim data to save.

        Returns:
            Dictionary with save result under "save_result" key.

        Raises:
            RuntimeError: If save fails.

        """
        try:
            self._sanitize_dates(claim_data)

            claim_model = Claim.model_validate(claim_data)
            result = await self.claim_client.upsert_claim(claim_model)
            return {"save_result": result}
        except Exception as e:
            raise RuntimeError(f"Failed to save processed claim: {e}") from e
