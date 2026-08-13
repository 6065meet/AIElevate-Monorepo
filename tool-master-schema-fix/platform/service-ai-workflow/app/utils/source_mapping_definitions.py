"""Elasticsearch-backed source mapping definition loading."""

from __future__ import annotations

import logging
from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    ValidationError,
    field_validator,
    model_validator,
)

from app.utils.ehr_vendor_ids import canonicalize_ehr_vendor_id

EHR_LOOKUP_DEFINITIONS_INDEX = "ehr_lookup_definitions"
ORG_FIELD_MAPPINGS_INDEX = "org_field_mappings"
DEFAULT_MAPPING_SUFFIX = "default"

logger = logging.getLogger(__name__)


class SourceMappingDefinitionError(RuntimeError):
    """Raised when source mapping configuration is invalid."""


class SourceMappingDefinitionNotFoundError(SourceMappingDefinitionError):
    """Raised when a source mapping document is missing."""


class SourceConnectionRole(BaseModel):
    """Logical connection role required by an EHR lookup definition."""

    model_config = ConfigDict(extra="allow")

    connection_type: str
    resolution: str = "organization_connection_ids"
    required: bool = True


class SourceLookupRequest(BaseModel):
    """Source request configuration for one EHR lookup method."""

    model_config = ConfigDict(extra="allow")

    kind: str | None = None
    schema_path: str | None = None
    source_metadata: str | None = None
    sql: str | None = None
    parameters: list[dict[str, Any]] = Field(default_factory=list)
    method: str | None = None
    path: str | None = None
    url: str | None = None
    headers: dict[str, Any] = Field(default_factory=dict)
    query_params: dict[str, Any] = Field(default_factory=dict)
    body: dict[str, Any] | list[Any] | str | None = None
    auth: dict[str, Any] = Field(default_factory=dict)
    client_method: str | None = None
    args: dict[str, Any] = Field(default_factory=dict)
    kwargs: dict[str, Any] = Field(default_factory=dict)
    pagination: dict[str, Any] = Field(default_factory=dict)
    post_filter: dict[str, Any] = Field(default_factory=dict)
    resource_type: str | None = None
    id_template: str | None = None
    fhir_version: str | None = None

    @field_validator(
        "kind",
        "schema_path",
        "source_metadata",
        "sql",
        "method",
        "path",
        "url",
        "client_method",
        "resource_type",
        "id_template",
        "fhir_version",
    )
    @classmethod
    def _strip_empty(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped or None


class SourceLookupResponse(BaseModel):
    """Response normalization metadata for one lookup method."""

    model_config = ConfigDict(extra="allow")

    rows_path: str = "$.rows"
    shape: str = "rows"
    merge_strategy: str | None = None
    resource_type: str | None = None


class SourceLookupMethod(BaseModel):
    """Executable EHR lookup method selected by an org field mapping."""

    model_config = ConfigDict(extra="allow")

    source_type: str
    connection_role: str
    request: SourceLookupRequest
    response: SourceLookupResponse = Field(default_factory=SourceLookupResponse)
    status: str = "active"
    protocol: str | None = None
    description: str | None = None
    extract: dict[str, str] = Field(default_factory=dict)

    @field_validator("source_type")
    @classmethod
    def _normalize_source_type(cls, value: str) -> str:
        normalized = value.lower().strip()
        if not normalized:
            raise ValueError("source_type is required")
        return normalized

    @property
    def active(self) -> bool:
        """Return whether this lookup method is executable."""
        return self.status == "active"


class SourceLookupPlanStep(BaseModel):
    """One step in a multi-call EHR lookup plan."""

    model_config = ConfigDict(extra="allow")

    id: str
    lookup_method: str
    inputs: dict[str, Any] = Field(default_factory=dict)
    outputs: dict[str, Any] = Field(default_factory=dict)
    optional: bool = False
    for_each: str | None = None


class SourceLookupPlan(BaseModel):
    """Executable multi-step lookup plan selected by an org field mapping."""

    model_config = ConfigDict(extra="allow")

    status: str = "active"
    schema_path: str | None = None
    description: str | None = None
    steps: list[SourceLookupPlanStep]
    response: SourceLookupResponse = Field(default_factory=SourceLookupResponse)

    @property
    def active(self) -> bool:
        """Return whether this lookup plan is executable."""
        return self.status == "active"


class EhrLookupDefinition(BaseModel):
    """Validated per-EHR executable lookup definition."""

    model_config = ConfigDict(extra="allow")

    id: str | None = None
    ehr_vendor_id: str
    definition_name: str
    status: str
    version: int
    connection_roles: dict[str, SourceConnectionRole]
    lookup_methods: dict[str, SourceLookupMethod]
    lookup_plans: dict[str, SourceLookupPlan] = Field(default_factory=dict)
    created_at: str | None = None
    updated_at: str | None = None

    @property
    def active(self) -> bool:
        """Return whether this definition is active for runtime use."""
        return self.status == "active"


class OrgFieldMappingEntry(BaseModel):
    """Org-specific mapping from workflow input fields to an EHR lookup target."""

    lookup_method: str | None = None
    lookup_plan: str | None = None
    input_fields: list[str] = Field(default_factory=list)
    output_fields: list[str] = Field(default_factory=list)
    source_field: str | None = None
    output_field: str | None = None

    @model_validator(mode="after")
    def validate_lookup_target(self) -> OrgFieldMappingEntry:
        """Require exactly one executable lookup target reference."""
        targets = [self.lookup_method, self.lookup_plan]
        if sum(bool(target) for target in targets) != 1:
            raise ValueError("exactly one of lookup_method or lookup_plan is required")
        return self


class OrgFieldMapping(BaseModel):
    """Validated org-to-EHR field mapping document."""

    ehr_vendor_id: str
    mapping_name: str
    status: str
    version: int
    org_id: str | None = None
    field_mappings: dict[str, OrgFieldMappingEntry]
    created_at: str | None = None
    updated_at: str | None = None

    @property
    def active(self) -> bool:
        """Return whether this mapping is active for runtime use."""
        return self.status == "active"


class SourceMappingDefinitionLoader:
    """Load source mapping definitions from service-ai-data/Elasticsearch."""

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the mapping definition loader."""
        self.data_client = data_client or DataServiceClient()

    async def get_ehr_lookup_definition(
        self,
        ehr_vendor_id: str,
        definition_suffix: str = DEFAULT_MAPPING_SUFFIX,
    ) -> EhrLookupDefinition:
        """Fetch and validate the active executable lookup definition for an EHR."""
        ehr_vendor_id = canonicalize_ehr_vendor_id(ehr_vendor_id)
        definition_id = f"{ehr_vendor_id}.{definition_suffix}"
        raw_doc = await self._fetch_doc(
            EHR_LOOKUP_DEFINITIONS_INDEX,
            definition_id,
            "EHR lookup definition",
        )
        raw_definition = self._unwrap_document(raw_doc, "EHR lookup definition")
        try:
            definition = EhrLookupDefinition.model_validate(raw_definition)
        except ValidationError as exc:
            raise SourceMappingDefinitionError(
                f"EHR lookup definition '{definition_id}' is malformed: {exc}"
            ) from exc

        if not definition.active:
            raise SourceMappingDefinitionError(
                f"EHR lookup definition '{definition_id}' is not active."
            )

        return definition

    async def get_org_field_mapping(
        self,
        org_id: str,
        ehr_vendor_id: str,
        mapping_suffix: str = DEFAULT_MAPPING_SUFFIX,
    ) -> OrgFieldMapping:
        """Fetch an org mapping, falling back to the EHR default template."""
        ehr_vendor_id = canonicalize_ehr_vendor_id(ehr_vendor_id)
        mapping_ids = [
            f"{org_id}.{mapping_suffix}",
            f"{ehr_vendor_id}.{mapping_suffix}",
        ]
        raw_mappings = await self._search_org_field_mapping_candidates(mapping_ids)
        for mapping_id in mapping_ids:
            raw_mapping = raw_mappings.get(mapping_id)
            if raw_mapping is None:
                continue
            if mapping_id == mapping_ids[1] and mapping_ids[0] not in raw_mappings:
                logger.debug(
                    "Org field mapping '%s' not found; using EHR default '%s'.",
                    mapping_ids[0],
                    mapping_id,
                )
            return self._validate_org_field_mapping(mapping_id, raw_mapping)

        raise SourceMappingDefinitionError(
            f"No active org field mapping found for org '{org_id}' "
            f"or EHR '{ehr_vendor_id}'."
        )

    async def _search_org_field_mapping_candidates(
        self,
        mapping_ids: list[str],
    ) -> dict[str, dict[str, Any]]:
        """Fetch optional org/default mapping candidates without noisy 404 GETs."""
        try:
            response = await self.data_client.search_docs(
                ORG_FIELD_MAPPINGS_INDEX,
                {
                    "query": {
                        "ids": {
                            "values": mapping_ids,
                        }
                    },
                    "size": len(mapping_ids),
                },
            )
        except Exception as exc:
            raise SourceMappingDefinitionError(
                "Org field mappings could not be searched."
            ) from exc

        hits = response.get("hits", {}).get("hits", [])
        if not isinstance(hits, list):
            return {}

        docs_by_id: dict[str, dict[str, Any]] = {}
        for hit in hits:
            if not isinstance(hit, dict):
                continue
            doc_id = hit.get("_id") or hit.get("id")
            source = hit.get("_source") or hit.get("source")
            if isinstance(doc_id, str) and isinstance(source, dict):
                docs_by_id[doc_id] = source
        return docs_by_id

    async def _get_org_field_mapping_by_id(self, mapping_id: str) -> OrgFieldMapping:
        raw_doc = await self._fetch_doc(
            ORG_FIELD_MAPPINGS_INDEX,
            mapping_id,
            "org field mapping",
        )
        raw_mapping = self._unwrap_document(raw_doc, "org field mapping")
        return self._validate_org_field_mapping(mapping_id, raw_mapping)

    @staticmethod
    def _validate_org_field_mapping(
        mapping_id: str,
        raw_mapping: dict[str, Any],
    ) -> OrgFieldMapping:
        try:
            mapping = OrgFieldMapping.model_validate(raw_mapping)
        except ValidationError as exc:
            raise SourceMappingDefinitionError(
                f"Org field mapping '{mapping_id}' is malformed: {exc}"
            ) from exc

        if not mapping.active:
            raise SourceMappingDefinitionError(
                f"Org field mapping '{mapping_id}' is not active."
            )

        return mapping

    async def _fetch_doc(
        self,
        index: str,
        doc_id: str,
        label: str,
    ) -> dict[str, Any]:
        try:
            return await self.data_client.get_doc_properties(index, doc_id)
        except Exception as exc:
            raise SourceMappingDefinitionNotFoundError(
                f"{label} '{doc_id}' was not found."
            ) from exc

    @staticmethod
    def _unwrap_document(raw_doc: dict[str, Any], label: str) -> dict[str, Any]:
        """Handle raw service-ai-data documents and legacy property envelopes."""
        if not isinstance(raw_doc, dict):
            raise SourceMappingDefinitionError(f"{label} is not an object.")

        properties = raw_doc.get("properties")
        if isinstance(properties, dict):
            return properties

        return raw_doc
