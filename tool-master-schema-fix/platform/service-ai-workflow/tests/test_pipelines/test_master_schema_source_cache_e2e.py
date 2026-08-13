"""End-to-end coverage for master-schema source lookup cache wiring."""
# ruff: noqa: D101,D102,D103,D107

from __future__ import annotations

import asyncio
import json
from typing import Any

import pytest
from haystack import component

from app.pipelines.master_schema.processors import pipeline_builder
from app.pipelines.master_schema.processors.master_schema import MasterSchemaProcessor
from app.utils.source_lookup_cache import SourceLookupCache


class FakeAthenaClaimSource:
    """Shared fake source used to observe cache behavior through the full graph."""

    def __init__(self) -> None:
        self.claim_loads = 0
        self.cache_ids: list[int] = []

    def record_cache(self, source_cache: SourceLookupCache | None) -> None:
        assert isinstance(source_cache, SourceLookupCache)
        self.cache_ids.append(id(source_cache))

    async def get_claim(
        self,
        *,
        claim_id: str,
        source_cache: SourceLookupCache | None,
    ) -> dict[str, Any]:
        self.record_cache(source_cache)

        async def load_claim() -> dict[str, Any]:
            self.claim_loads += 1
            await asyncio.sleep(0)
            return {
                "claimid": claim_id,
                "patientid": "PAT-1",
                "departmentid": "DEP-1",
                "billedservicedate": "06/25/2026",
                "procedures": [{"transactionid": "TRANS-1", "procedurecode": "99215"}],
            }

        return await source_cache.get_or_create(f"athena.claim.{claim_id}", load_claim)


@component
class FakeEncounterRetrieverNode:
    def __init__(self, source: FakeAthenaClaimSource) -> None:
        self.source = source

    @component.output_types(person_id=str, enc_id=str)
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    @component.output_types(person_id=str, enc_id=str)
    async def run_async(
        self,
        claim_id: str,
        connection_id: str,
        org_id: str,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        claim = await self.source.get_claim(
            claim_id=claim_id,
            source_cache=source_cache,
        )
        return {"person_id": str(claim["patientid"]), "enc_id": f"ENC-{claim_id}"}


@component
class FakeTransDetailRetrieverNode:
    @component.output_types(trans_detail=list[dict[str, Any]])
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    @component.output_types(trans_detail=list[dict[str, Any]])
    async def run_async(
        self,
        claim_id: str,
        trans_id: str | None,
        connection_id: str,
        org_id: str,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        assert isinstance(source_cache, SourceLookupCache)
        return {"trans_detail": [{"claim_id": claim_id, "trans_id": trans_id}]}


@component
class FakeAdjustmentsRetrieverNode:
    @component.output_types(adjustments=list[dict[str, Any]])
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    @component.output_types(adjustments=list[dict[str, Any]])
    async def run_async(
        self,
        claim_id: str,
        trans_id: str | None,
        connection_id: str,
        org_id: str,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        assert isinstance(source_cache, SourceLookupCache)
        return {"adjustments": [{"claim_id": claim_id, "trans_id": trans_id}]}


@component
class FakeLoop2300And2000ARetrieverNode:
    def __init__(self, source: FakeAthenaClaimSource) -> None:
        self.source = source

    @component.output_types(loop_2300_2000a=list[dict[str, Any]])
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    @component.output_types(loop_2300_2000a=list[dict[str, Any]])
    async def run_async(
        self,
        claim_id: str,
        connection_id: str,
        org_id: str,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        claim = await self.source.get_claim(
            claim_id=claim_id,
            source_cache=source_cache,
        )
        return {
            "loop_2300_2000a": [
                {"claim_id": claim["claimid"], "department_id": claim["departmentid"]}
            ]
        }


@component
class FakeLoop2400RetrieverNode:
    def __init__(self, source: FakeAthenaClaimSource) -> None:
        self.source = source

    @component.output_types(loop_2400=list[dict[str, Any]])
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    @component.output_types(loop_2400=list[dict[str, Any]])
    async def run_async(
        self,
        claim_id: str,
        connection_id: str,
        org_id: str,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        claim = await self.source.get_claim(
            claim_id=claim_id,
            source_cache=source_cache,
        )
        return {"loop_2400": claim["procedures"]}


@component
class FakeLoop2000BRetrieverNode:
    def __init__(self, source: FakeAthenaClaimSource) -> None:
        self.source = source

    @component.output_types(loop_2000b=list[dict[str, Any]])
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    @component.output_types(loop_2000b=list[dict[str, Any]])
    async def run_async(
        self,
        claim_id: str,
        connection_id: str,
        org_id: str,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        claim = await self.source.get_claim(
            claim_id=claim_id,
            source_cache=source_cache,
        )
        return {"loop_2000b": [{"patient_id": claim["patientid"]}]}


@component
class FakePlanMappingBridgeNode:
    @component.output_types(plan_mapping_result=dict[str, Any])
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    @component.output_types(plan_mapping_result=dict[str, Any])
    async def run_async(
        self,
        loop_2000b: list[dict[str, Any]],
    ) -> dict[str, Any]:
        return {"plan_mapping_result": {"rows": loop_2000b}}


@component
class FakeClaimFormatterNode:
    @component.output_types(claim_object=dict[str, Any])
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    @component.output_types(claim_object=dict[str, Any])
    async def run_async(
        self,
        trans_detail: list[dict[str, Any]],
        adjustments: list[dict[str, Any]],
        loop_2300_2000a: list[dict[str, Any]],
        loop_2000b: list[dict[str, Any]],
        loop_2400: list[dict[str, Any]],
    ) -> dict[str, Any]:
        claim_id = loop_2300_2000a[0]["claim_id"]
        return {
            "claim_object": {
                "claim": {
                    "claimIdNumber": claim_id,
                    "transDetail": trans_detail,
                    "adjustments": adjustments,
                    "serviceLines": loop_2400,
                    "subscriber": loop_2000b,
                }
            }
        }


@component
class FakeDiagnosisCodeExtractorNode:
    @component.output_types(dx_codes=list[str])
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    @component.output_types(dx_codes=list[str])
    async def run_async(self, claim_object: dict[str, Any]) -> dict[str, Any]:
        return {"dx_codes": ["J06.9"]}


@component
class FakeDiagnosisCodeRetrieverNode:
    @component.output_types(es_response=list[dict[str, Any]])
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    @component.output_types(es_response=list[dict[str, Any]])
    async def run_async(self, dx_codes: list[str]) -> dict[str, Any]:
        return {"es_response": [{"code": code} for code in dx_codes]}


@component
class FakeDiagnosisCodeEnricherNode:
    @component.output_types(enriched_claim_object=dict[str, Any])
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    @component.output_types(enriched_claim_object=dict[str, Any])
    async def run_async(
        self,
        es_response: list[dict[str, Any]],
        claim_object: dict[str, Any],
    ) -> dict[str, Any]:
        claim_object["diagnosisCodeMetadata"] = es_response
        return {"enriched_claim_object": claim_object}


@component
class FakePolicyEnrichmentNode:
    @component.output_types(policy_enrichment=dict[str, Any])
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    @component.output_types(policy_enrichment=dict[str, Any])
    async def run_async(
        self,
        claim_object: dict[str, Any],
        plan_mapping_result: dict[str, Any],
    ) -> dict[str, Any]:
        return {"policy_enrichment": {"policy_bot_enrichment": []}}


@component
class FakeEncounterTimestampRetrieverNode:
    def __init__(self, source: FakeAthenaClaimSource) -> None:
        self.source = source

    @component.output_types(timestamp_data=list[dict[str, Any]])
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    @component.output_types(timestamp_data=list[dict[str, Any]])
    async def run_async(
        self,
        claim_id: str,
        enc_id: str,
        connection_id: str,
        org_id: str,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        claim = await self.source.get_claim(
            claim_id=claim_id,
            source_cache=source_cache,
        )
        return {
            "timestamp_data": [{"enc_id": enc_id, "date": claim["billedservicedate"]}]
        }


@component
class FakeEncounterTimestampFormatterNode:
    @component.output_types(encounter_timestamp=str)
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    @component.output_types(encounter_timestamp=str)
    async def run_async(
        self,
        timestamp_data: list[dict[str, Any]],
    ) -> dict[str, Any]:
        return {"encounter_timestamp": timestamp_data[0]["date"]}


@component
class FakeClinicalRetrieverNode:
    def __init__(self, source: FakeAthenaClaimSource, output_name: str) -> None:
        self.source = source
        self.output_name = output_name

    @component.output_types(physical_exam_data=dict[str, Any])
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    async def _retrieve(
        self,
        person_id: str,
        encounter_timestamp: str,
        connection_id: str,
        org_id: str,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        self.source.record_cache(source_cache)
        return {self.output_name: {"person_id": person_id, "date": encounter_timestamp}}


@component
class FakePhysicalExamRetrieverNode(FakeClinicalRetrieverNode):
    @component.output_types(physical_exam_data=dict[str, Any])
    async def run_async(
        self,
        person_id: str,
        encounter_timestamp: str,
        connection_id: str,
        org_id: str,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        return await self._retrieve(
            person_id=person_id,
            encounter_timestamp=encounter_timestamp,
            connection_id=connection_id,
            org_id=org_id,
            source_cache=source_cache,
        )


@component
class FakeHOPIRetrieverNode(FakeClinicalRetrieverNode):
    @component.output_types(hopi_data=dict[str, Any])
    async def run_async(
        self,
        person_id: str,
        encounter_timestamp: str,
        connection_id: str,
        org_id: str,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        return await self._retrieve(
            person_id=person_id,
            encounter_timestamp=encounter_timestamp,
            connection_id=connection_id,
            org_id=org_id,
            source_cache=source_cache,
        )


@component
class FakeOrdersRetrieverNode(FakeClinicalRetrieverNode):
    @component.output_types(orders_data=dict[str, Any])
    async def run_async(
        self,
        person_id: str,
        encounter_timestamp: str,
        connection_id: str,
        org_id: str,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        return await self._retrieve(
            person_id=person_id,
            encounter_timestamp=encounter_timestamp,
            connection_id=connection_id,
            org_id=org_id,
            source_cache=source_cache,
        )


@component
class FakeDAPRetrieverNode(FakeClinicalRetrieverNode):
    @component.output_types(dap_data=dict[str, Any])
    async def run_async(
        self,
        person_id: str,
        encounter_timestamp: str,
        connection_id: str,
        org_id: str,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        return await self._retrieve(
            person_id=person_id,
            encounter_timestamp=encounter_timestamp,
            connection_id=connection_id,
            org_id=org_id,
            source_cache=source_cache,
        )


@component
class FakePassThroughFormatterNode:
    def __init__(self, input_name: str, output_name: str) -> None:
        self.input_name = input_name
        self.output_name = output_name

    @component.output_types(result=dict[str, Any])
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    async def run_async(self, **kwargs: Any) -> dict[str, Any]:
        return {self.output_name: kwargs[self.input_name]}


@component
class FakePhysicalExamFormatterNode(FakePassThroughFormatterNode):
    @component.output_types(physical_exam_history=dict[str, Any])
    async def run_async(self, physical_exam_data: dict[str, Any]) -> dict[str, Any]:
        return {"physical_exam_history": physical_exam_data}


@component
class FakeHOPIFormatterNode(FakePassThroughFormatterNode):
    @component.output_types(hopi_history=dict[str, Any])
    async def run_async(self, hopi_data: dict[str, Any]) -> dict[str, Any]:
        return {"hopi_history": hopi_data}


@component
class FakeOrdersFormatterNode(FakePassThroughFormatterNode):
    @component.output_types(orders_history=dict[str, Any])
    async def run_async(self, orders_data: dict[str, Any]) -> dict[str, Any]:
        return {"orders_history": orders_data}


@component
class FakeDAPFormatterNode(FakePassThroughFormatterNode):
    @component.output_types(dap_data=dict[str, Any])
    async def run_async(self, dap_data: dict[str, Any]) -> dict[str, Any]:
        return {"dap_data": dap_data}


@component
class FakeFrontendEncounterRetrieverNode:
    def __init__(self, source: FakeAthenaClaimSource) -> None:
        self.source = source

    @component.output_types(frontend_encounter_data=dict[str, Any])
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    @component.output_types(frontend_encounter_data=dict[str, Any])
    async def run_async(
        self,
        claim_id: str,
        enc_id: str,
        connection_id: str,
        org_id: str,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        claim = await self.source.get_claim(
            claim_id=claim_id,
            source_cache=source_cache,
        )
        return {
            "frontend_encounter_data": {
                "patient_encounter": {
                    "claim_id": claim["claimid"],
                    "encounter_id": enc_id,
                }
            }
        }


@component
class FakeFrontendEncounterFormatterNode:
    @component.output_types(patient_encounter=dict[str, Any])
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    @component.output_types(patient_encounter=dict[str, Any])
    async def run_async(
        self,
        frontend_encounter_data: dict[str, Any],
    ) -> dict[str, Any]:
        return {"patient_encounter": frontend_encounter_data}


@component
class FakeX837ReconstructorNode:
    @component.output_types(original_837=str, loop2000s=str)
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    @component.output_types(original_837=str, loop2000s=str)
    async def run_async(
        self,
        loop_2300_2000a: list[dict[str, Any]],
        loop_2400: list[dict[str, Any]],
        loop_2000b: list[dict[str, Any]],
    ) -> dict[str, str]:
        return {"original_837": "ISA...", "loop2000s": "HL..."}


@component
class FakeClinicalNoteMetadataRetrieverNode:
    def __init__(self, source: FakeAthenaClaimSource) -> None:
        self.source = source

    @component.output_types(image_records=list[dict[str, Any]])
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    @component.output_types(image_records=list[dict[str, Any]])
    async def run_async(
        self,
        claim_id: str,
        enc_id: str,
        connection_id: str,
        org_id: str,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        claim = await self.source.get_claim(
            claim_id=claim_id,
            source_cache=source_cache,
        )
        return {"image_records": [{"claim_id": claim["claimid"], "enc_id": enc_id}]}


@component
class FakeClinicalNoteContentRetrieverNode:
    @component.output_types(clinical_notes=list[dict[str, Any]])
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    @component.output_types(clinical_notes=list[dict[str, Any]])
    async def run_async(
        self,
        image_records: list[dict[str, Any]],
        enc_id: str,
        org_id: str,
    ) -> dict[str, Any]:
        return {"clinical_notes": [{"records": image_records, "text": "note text"}]}


@component
class FakeClinicalNoteTextExtractorNode:
    @component.output_types(clinical_notes=list[dict[str, Any]])
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    @component.output_types(clinical_notes=list[dict[str, Any]])
    async def run_async(
        self,
        clinical_notes: list[dict[str, Any]],
    ) -> dict[str, Any]:
        return {"clinical_notes": clinical_notes}


@component
class FakeMasterSchemaAssemblerNode:
    @component.output_types(result=str)
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    @component.output_types(result=str)
    async def run_async(
        self,
        claim_id: str,
        encounter_id: str,
        trans_id: str | None,
        org_id: str,
        claim_object: dict[str, Any],
        dap: dict[str, Any],
        phys_ex: dict[str, Any],
        hopi: dict[str, Any],
        orders: dict[str, Any],
        original_837: str,
        loop2000s: str,
        patient_encounter: dict[str, Any],
        clinical_notes: list[dict[str, Any]],
        policy_enrichment: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        return {
            "result": json.dumps(
                {
                    "claim_id": claim_id,
                    "encounter_id": encounter_id,
                    "trans_id": trans_id,
                    "org_id": org_id,
                    "claim": claim_object["claim"],
                    "clinical": {
                        "dap": dap,
                        "phys_ex": phys_ex,
                        "hopi": hopi,
                        "orders": orders,
                        "notes": clinical_notes,
                    },
                    "misc": {
                        "original_837": original_837,
                        "loop2000s": loop2000s,
                        "patient_encounter": patient_encounter,
                    },
                    "policy_enrichment": policy_enrichment,
                }
            )
        }


@component
class FakeElasticsearchPusherNode:
    @component.output_types(save_result=dict[str, Any], master_schema_json=str)
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    @component.output_types(save_result=dict[str, Any], master_schema_json=str)
    async def run_async(self, master_schema_json: str) -> dict[str, Any]:
        return {
            "save_result": {"result": "created", "doc_id": "master-schema-1"},
            "master_schema_json": master_schema_json,
        }


@component
class FakeOutputFormatterNode:
    @component.output_types(claim_id=str, elastic_write_result=dict[str, Any])
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        raise NotImplementedError

    @component.output_types(claim_id=str, elastic_write_result=dict[str, Any])
    async def run_async(
        self,
        claim_object: dict[str, Any],
        elastic_write_result: dict[str, Any],
    ) -> dict[str, Any]:
        return {
            "claim_id": claim_object["claim"]["claimIdNumber"],
            "elastic_write_result": elastic_write_result,
        }


for _component_cls in [
    FakeEncounterRetrieverNode,
    FakeTransDetailRetrieverNode,
    FakeAdjustmentsRetrieverNode,
    FakeLoop2300And2000ARetrieverNode,
    FakeLoop2400RetrieverNode,
    FakeLoop2000BRetrieverNode,
    FakePlanMappingBridgeNode,
    FakeClaimFormatterNode,
    FakeDiagnosisCodeExtractorNode,
    FakeDiagnosisCodeRetrieverNode,
    FakeDiagnosisCodeEnricherNode,
    FakePolicyEnrichmentNode,
    FakeEncounterTimestampRetrieverNode,
    FakeEncounterTimestampFormatterNode,
    FakePhysicalExamRetrieverNode,
    FakeHOPIRetrieverNode,
    FakeOrdersRetrieverNode,
    FakeDAPRetrieverNode,
    FakePhysicalExamFormatterNode,
    FakeHOPIFormatterNode,
    FakeOrdersFormatterNode,
    FakeDAPFormatterNode,
    FakeFrontendEncounterRetrieverNode,
    FakeFrontendEncounterFormatterNode,
    FakeX837ReconstructorNode,
    FakeClinicalNoteMetadataRetrieverNode,
    FakeClinicalNoteContentRetrieverNode,
    FakeClinicalNoteTextExtractorNode,
    FakeMasterSchemaAssemblerNode,
    FakeElasticsearchPusherNode,
    FakeOutputFormatterNode,
]:
    _component_cls.run = _component_cls.run_async


def _patch_master_schema_components(
    monkeypatch: pytest.MonkeyPatch,
    source: FakeAthenaClaimSource,
) -> None:
    monkeypatch.setattr(
        pipeline_builder,
        "EncounterRetrieverNode",
        lambda: FakeEncounterRetrieverNode(source),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "TransDetailRetrieverNode",
        lambda: FakeTransDetailRetrieverNode(),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "AdjustmentsRetrieverNode",
        lambda: FakeAdjustmentsRetrieverNode(),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "Loop2300And2000ARetrieverNode",
        lambda: FakeLoop2300And2000ARetrieverNode(source),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "Loop2400RetrieverNode",
        lambda: FakeLoop2400RetrieverNode(source),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "Loop2000BRetrieverNode",
        lambda: FakeLoop2000BRetrieverNode(source),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "PlanMappingBridgeNode",
        lambda: FakePlanMappingBridgeNode(),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "ClaimFormatterNode",
        lambda: FakeClaimFormatterNode(),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "DiagnosisCodeExtractorNode",
        lambda: FakeDiagnosisCodeExtractorNode(),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "DiagnosisCodeRetrieverNode",
        lambda: FakeDiagnosisCodeRetrieverNode(),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "DiagnosisCodeEnricherNode",
        lambda: FakeDiagnosisCodeEnricherNode(),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "PolicyEnrichmentNode",
        lambda: FakePolicyEnrichmentNode(),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "EncounterTimestampRetrieverNode",
        lambda: FakeEncounterTimestampRetrieverNode(source),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "EncounterTimestampFormatterNode",
        lambda: FakeEncounterTimestampFormatterNode(),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "PhysicalExamRetrieverNode",
        lambda: FakePhysicalExamRetrieverNode(source, "physical_exam_data"),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "PhysicalExamFormatterNode",
        lambda: FakePhysicalExamFormatterNode(
            "physical_exam_data",
            "physical_exam_history",
        ),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "HOPIRetrieverNode",
        lambda: FakeHOPIRetrieverNode(source, "hopi_data"),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "HOPIFormatterNode",
        lambda: FakeHOPIFormatterNode("hopi_data", "hopi_history"),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "OrdersRetrieverNode",
        lambda: FakeOrdersRetrieverNode(source, "orders_data"),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "OrdersFormatterNode",
        lambda: FakeOrdersFormatterNode("orders_data", "orders_history"),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "DAPRetrieverNode",
        lambda: FakeDAPRetrieverNode(source, "dap_data"),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "DAPFormatterNode",
        lambda: FakeDAPFormatterNode("dap_data", "dap_data"),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "FrontendEncounterRetrieverNode",
        lambda: FakeFrontendEncounterRetrieverNode(source),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "FrontendEncounterFormatterNode",
        lambda: FakeFrontendEncounterFormatterNode(),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "X837ReconstructorNode",
        lambda: FakeX837ReconstructorNode(),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "ClinicalNoteMetadataRetrieverNode",
        lambda: FakeClinicalNoteMetadataRetrieverNode(source),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "ClinicalNoteContentRetrieverNode",
        lambda: FakeClinicalNoteContentRetrieverNode(),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "ClinicalNoteTextExtractorNode",
        lambda: FakeClinicalNoteTextExtractorNode(),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "MasterSchemaAssemblerNode",
        lambda: FakeMasterSchemaAssemblerNode(),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "ElasticsearchPusherNode",
        lambda: FakeElasticsearchPusherNode(),
    )
    monkeypatch.setattr(
        pipeline_builder,
        "OutputFormatterNode",
        lambda: FakeOutputFormatterNode(),
    )


@pytest.mark.asyncio
async def test_master_schema_pipeline_reuses_one_source_cache_for_athena_claim_payload(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    source = FakeAthenaClaimSource()
    _patch_master_schema_components(monkeypatch, source)

    result = await MasterSchemaProcessor().run_async(
        claim_id="CLM-ATHENA-1",
        trans_id="TRANS-1",
        connection_id="ATHENA-CONN-1",
        org_id="ORG-1",
    )

    assert result["claim_id"] == "CLM-ATHENA-1"
    assert result["elastic_write_result"] == {
        "result": "created",
        "doc_id": "master-schema-1",
    }
    assert json.loads(result["master_schema_json"])["claim_id"] == "CLM-ATHENA-1"
    assert source.claim_loads == 1
    assert len(set(source.cache_ids)) == 1
    assert len(source.cache_ids) > 8


@pytest.mark.asyncio
async def test_master_schema_pipeline_does_not_reuse_source_cache_across_runs(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    source = FakeAthenaClaimSource()
    _patch_master_schema_components(monkeypatch, source)
    processor = MasterSchemaProcessor()

    await processor.run_async(
        claim_id="CLM-ATHENA-1",
        trans_id="TRANS-1",
        connection_id="ATHENA-CONN-1",
        org_id="ORG-1",
    )
    assert source.claim_loads == 1

    await processor.run_async(
        claim_id="CLM-ATHENA-1",
        trans_id="TRANS-1",
        connection_id="ATHENA-CONN-1",
        org_id="ORG-1",
    )
    assert source.claim_loads == 2
