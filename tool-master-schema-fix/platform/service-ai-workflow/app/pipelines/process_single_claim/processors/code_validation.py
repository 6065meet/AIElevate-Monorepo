"""Processors for code search and validation workflow."""

from typing import Any

from haystack import AsyncPipeline, super_component
from library_ai_data_client.data_service_client import DataServiceClient

from app.models.code_validation import (
    PreparedCodeInput,
)
from app.observability import described_component as component


@component
class PrepInputNode:
    """Extracts and deduplicates DX and CPT codes from service line data."""

    def __init__(self) -> None:
        """Initialize the prep input node."""
        pass

    @component.output_types(
        codes=PreparedCodeInput,
        service_line_data=list[dict[str, Any]],
    )
    def run(
        self,
        service_line_data: list[dict[str, Any]],
    ) -> dict[str, Any]:
        """Extract deduplicated codes from service line data.

        This is a synchronous stub. Use run_async() for actual execution.

        Raises:
            NotImplementedError: Always. Use run_async() instead.

        """
        raise NotImplementedError(
            "PrepInputNode only supports async execution. Use run_async() instead."
        )

    @component.output_types(
        codes=PreparedCodeInput,
        service_line_data=list[dict[str, Any]],
    )
    async def run_async(
        self,
        service_line_data: list[dict[str, Any]],
    ) -> dict[str, Any]:
        """Extract deduplicated codes from service line data.

        Args:
            service_line_data: Array of service line output dicts.

        Returns:
            Dictionary with PreparedCodeInput under "codes" key.

        """
        dx_set = set()
        cpt_set = set()

        for sl in service_line_data or []:
            # Extract diagnosis codes (array of {value, type?, description?})
            for d in sl.get("diagnosis") or []:
                v = (d.get("value") or "").strip()
                if v:
                    dx_set.add(v)

            # Extract procedure code (single {value, type?, description?})
            p = sl.get("procedure") or {}
            v = (p.get("value") or "").strip()
            if v:
                cpt_set.add(v)

        # Preserve order while deduplicating
        dx_list = list(dx_set)
        cpt_list = list(cpt_set)

        codes = PreparedCodeInput(dx=dx_list, cpt=cpt_list)

        return {
            "codes": codes,
            "service_line_data": service_line_data or [],
        }


@component
class SearchCodesNode:
    """Searches the medical codes index for ICD-10 and CPT-4 codes."""

    def __init__(
        self,
        data_client: DataServiceClient | None = None,
        index: str = "medical_codes",
    ) -> None:
        """Initialize the search codes node.

        Args:
            data_client: Optional DataServiceClient instance.
            index: The medical codes index. Defaults to "medical_codes".

        """
        self.data_client = data_client or DataServiceClient()
        self.index = index

    @component.output_types(codes_result=dict[str, Any])
    def run(
        self,
        codes: PreparedCodeInput,
    ) -> dict[str, Any]:
        """Search for medical codes in Elasticsearch.

        This is a synchronous stub. Use run_async() for actual execution.

        Raises:
            NotImplementedError: Always. Use run_async() instead.

        """
        raise NotImplementedError(
            "SearchCodesNode only supports async execution. Use run_async() instead."
        )

    @component.output_types(codes_result=dict[str, Any])
    async def run_async(
        self,
        codes: PreparedCodeInput,
    ) -> dict[str, Any]:
        """Search for medical codes in Elasticsearch.

        Args:
            codes: Prepared code input with DX and CPT lists.

        Returns:
            Dictionary with Elasticsearch response under "codes_result" key.

        """
        should_clauses = []

        # Build nested query for ICD-10 codes
        if codes.dx:
            should_clauses.append(
                {
                    "nested": {
                        "path": "codes",
                        "query": {
                            "bool": {
                                "must": [
                                    {"term": {"codes.type": "ICD10"}},
                                    {"terms": {"codes.code": codes.dx}},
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

        # Build nested query for CPT codes
        if codes.cpt:
            should_clauses.append(
                {
                    "nested": {
                        "path": "codes",
                        "query": {
                            "bool": {
                                "must": [
                                    {"term": {"codes.type": "CPT4"}},
                                    {"terms": {"codes.code": codes.cpt}},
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

        result = await self.data_client.search_docs(
            index=self.index,
            query_body=query_body,
        )

        return {"codes_result": result}


@component
class CodeValidatorNode:
    """Enriches service line data with code metadata from search results."""

    def __init__(self) -> None:
        """Initialize the code validator node."""
        pass

    @component.output_types(enriched_data=list[dict[str, Any]])
    def run(
        self,
        service_line_data: list[dict[str, Any]],
        codes_result: dict[str, Any],
    ) -> dict[str, Any]:
        """Enrich service line data with code metadata.

        This is a synchronous stub. Use run_async() for actual execution.

        Raises:
            NotImplementedError: Always. Use run_async() instead.

        """
        raise NotImplementedError(
            "CodeValidatorNode only supports async execution. Use run_async() instead."
        )

    @component.output_types(enriched_data=list[dict[str, Any]])
    async def run_async(
        self,
        service_line_data: list[dict[str, Any]],
        codes_result: dict[str, Any],
    ) -> dict[str, Any]:
        """Enrich service line data with code metadata.

        Args:
            service_line_data: Original service line output dicts.
            codes_result: Elasticsearch response with code metadata.

        Returns:
            Dictionary with enriched data under "enriched_data" key.

        """
        # Parse ES response
        hits = (codes_result.get("hits") or {}).get("hits") or []

        # Type classification
        DX_TYPES = {"ICD10", "ICD-10", "ICD10CM", "ICD-10-CM"}
        CPT_TYPES = {"CPT4", "CPT"}

        # Build lookup tables from inner hits
        lut_dx: dict[str, dict] = {}
        lut_cpt: dict[str, dict] = {}

        def add_entry(code: str, typ: str, desc: str) -> None:
            if not code:
                return
            t_up = (typ or "").upper()
            entry = {
                "code": code,
                "type": typ or "",
                "description": desc or "",
                "source": "es",
            }
            if t_up in DX_TYPES and code not in lut_dx:
                lut_dx[code] = entry
            if t_up in CPT_TYPES and code not in lut_cpt:
                lut_cpt[code] = entry

        for h in hits:
            ih_container = h.get("_inner_hits") or h.get("inner_hits") or {}
            for _name, seg in ih_container.items():
                inner = (seg.get("hits") or {}).get("hits") or []
                for nh in inner:
                    src = nh.get("_source") or {}
                    code = (src.get("code") or "").strip()
                    typ = (src.get("type") or "").strip()
                    desc = (src.get("description") or "").strip()
                    add_entry(code, typ, desc)

        # Enrich service line data
        enriched = []
        for sl in service_line_data or []:
            dx_codes = sl.get("original_dx_codes") or []
            original_cpt = sl.get("original_cpt")

            # Build DX metadata mapping
            dx_meta = {}
            for code in dx_codes:
                c = (code or "").strip()
                if not c:
                    continue
                hit = lut_dx.get(c)
                if hit:
                    dx_meta[c] = hit

            # Build CPT metadata
            _cpt_meta = None
            if original_cpt:
                c = original_cpt.strip()
                if c:
                    hit = lut_cpt.get(c)
                    if hit:
                        _cpt_meta = hit

            # this didn't match our current data model,
            # but it was in the data science implementation
            # commented out for now

            # Enrich service line
            sl_enriched = dict(sl)
            # sl_enriched["dx_metadata"] = dx_meta
            # sl_enriched["cpt_metadata"] = cpt_meta

            enriched.append(sl_enriched)

        return {"enriched_data": enriched}


@super_component
class CodeSearchAndValidationPipeline:
    """SuperComponent for code search and validation workflow.

    Chains together:
    1. PrepInputNode: Extracts and deduplicates codes
    2. SearchCodesNode: Queries medical codes index
    3. CodeValidatorNode: Enriches service line data with metadata

    Designed to be called once per claim with all service line data.
    """

    def __init__(
        self,
        data_client: DataServiceClient | None = None,
    ) -> None:
        """Initialize the code search and validation pipeline.

        Args:
            data_client: Optional DataServiceClient instance.

        """
        self.pipeline = AsyncPipeline()

        # Add components
        self.pipeline.add_component("prep_input", PrepInputNode())
        self.pipeline.add_component(
            "search_codes", SearchCodesNode(data_client=data_client)
        )
        self.pipeline.add_component("code_validator", CodeValidatorNode())

        # Wire: prep_input → search_codes
        self.pipeline.connect("prep_input.codes", "search_codes.codes")

        # Wire: both prep_input and search_codes → code_validator
        self.pipeline.connect(
            "prep_input.service_line_data", "code_validator.service_line_data"
        )
        self.pipeline.connect(
            "search_codes.codes_result", "code_validator.codes_result"
        )
