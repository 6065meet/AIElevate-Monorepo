"""Tests for ES-backed source mapping definition loading."""
# ruff: noqa: D103

from unittest.mock import AsyncMock, MagicMock

import pytest

from app.utils.source_mapping_definitions import (
    EHR_LOOKUP_DEFINITIONS_INDEX,
    ORG_FIELD_MAPPINGS_INDEX,
    EhrLookupDefinition,
    OrgFieldMapping,
    SourceMappingDefinitionError,
    SourceMappingDefinitionLoader,
)


def _lookup_definition_doc(status: str = "active") -> dict:
    return {
        "ehr_vendor_id": "nextgen",
        "definition_name": "Default NextGen EHR lookup definition",
        "status": status,
        "version": 1,
        "connection_roles": {
            "primary_sql": {
                "connection_type": "sql",
                "resolution": "organization_connection_ids",
                "required": True,
            }
        },
        "lookup_methods": {
            "nextgen.misc.encounter_bootstrap": {
                "source_type": "sql",
                "connection_role": "primary_sql",
                "request": {"schema_path": "misc.encounter_bootstrap"},
            }
        },
    }


def _org_mapping_doc(status: str = "active") -> dict:
    return {
        "ehr_vendor_id": "nextgen",
        "mapping_name": "Default NextGen org field mapping template",
        "status": status,
        "version": 1,
        "field_mappings": {
            "misc.encounter_bootstrap": {
                "input_fields": ["claim_id"],
                "lookup_method": "nextgen.misc.encounter_bootstrap",
                "output_fields": ["person_id", "enc_id"],
            }
        },
    }


@pytest.mark.asyncio
async def test_loader_fetches_default_ehr_lookup_definition():
    data_client = MagicMock()
    data_client.get_doc_properties = AsyncMock(return_value=_lookup_definition_doc())

    definition = await SourceMappingDefinitionLoader(
        data_client=data_client
    ).get_ehr_lookup_definition("nextgen")

    data_client.get_doc_properties.assert_awaited_once_with(
        EHR_LOOKUP_DEFINITIONS_INDEX,
        "nextgen.default",
    )
    assert definition.ehr_vendor_id == "nextgen"
    assert (
        definition.lookup_methods["nextgen.misc.encounter_bootstrap"].source_type
        == "sql"
    )


@pytest.mark.asyncio
async def test_loader_canonicalizes_athena_lookup_definition_id():
    data_client = MagicMock()
    data_client.get_doc_properties = AsyncMock(
        return_value={
            "properties": {
                "ehr_vendor_id": "athena",
                "definition_name": "Default Athena EHR lookup definition",
                "status": "active",
                "version": 1,
                "connection_roles": {
                    "athena_rest": {
                        "connection_type": "api",
                        "resolution": "organization_connection_ids",
                        "required": True,
                    }
                },
                "lookup_methods": {},
            }
        }
    )

    definition = await SourceMappingDefinitionLoader(
        data_client=data_client
    ).get_ehr_lookup_definition("athenahealth")

    data_client.get_doc_properties.assert_awaited_once_with(
        EHR_LOOKUP_DEFINITIONS_INDEX,
        "athena.default",
    )
    assert definition.ehr_vendor_id == "athena"


@pytest.mark.asyncio
async def test_loader_fetches_org_mapping_before_ehr_default_template():
    data_client = MagicMock()
    data_client.get_doc_properties = AsyncMock()
    data_client.search_docs = AsyncMock(
        return_value={
            "hits": {
                "hits": [
                    {
                        "_id": "org-1.default",
                        "_source": _org_mapping_doc(),
                    },
                    {
                        "_id": "nextgen.default",
                        "_source": _org_mapping_doc(),
                    },
                ]
            }
        }
    )

    mapping = await SourceMappingDefinitionLoader(
        data_client=data_client
    ).get_org_field_mapping("org-1", "nextgen")

    data_client.search_docs.assert_awaited_once_with(
        ORG_FIELD_MAPPINGS_INDEX,
        {
            "query": {"ids": {"values": ["org-1.default", "nextgen.default"]}},
            "size": 2,
        },
    )
    data_client.get_doc_properties.assert_not_called()
    assert mapping.field_mappings["misc.encounter_bootstrap"].lookup_method == (
        "nextgen.misc.encounter_bootstrap"
    )


@pytest.mark.asyncio
async def test_loader_falls_back_to_ehr_default_mapping_template():
    data_client = MagicMock()
    data_client.get_doc_properties = AsyncMock()
    data_client.search_docs = AsyncMock(
        return_value={
            "hits": {
                "hits": [
                    {
                        "_id": "nextgen.default",
                        "_source": _org_mapping_doc(),
                    }
                ]
            }
        }
    )

    mapping = await SourceMappingDefinitionLoader(
        data_client=data_client
    ).get_org_field_mapping("org-1", "nextgen")

    assert mapping.ehr_vendor_id == "nextgen"
    data_client.search_docs.assert_awaited_once_with(
        ORG_FIELD_MAPPINGS_INDEX,
        {
            "query": {"ids": {"values": ["org-1.default", "nextgen.default"]}},
            "size": 2,
        },
    )
    data_client.get_doc_properties.assert_not_called()


@pytest.mark.asyncio
async def test_loader_rejects_inactive_ehr_lookup_definition():
    data_client = MagicMock()
    data_client.get_doc_properties = AsyncMock(
        return_value=_lookup_definition_doc("disabled")
    )

    with pytest.raises(SourceMappingDefinitionError, match="not active"):
        await SourceMappingDefinitionLoader(
            data_client=data_client
        ).get_ehr_lookup_definition("nextgen")


@pytest.mark.asyncio
async def test_loader_surfaces_malformed_org_mapping():
    data_client = MagicMock()
    data_client.search_docs = AsyncMock(
        return_value={
            "hits": {
                "hits": [
                    {
                        "_id": "org-1.default",
                        "_source": {"status": "active"},
                    }
                ]
            }
        }
    )

    with pytest.raises(SourceMappingDefinitionError, match="malformed"):
        await SourceMappingDefinitionLoader(
            data_client=data_client
        ).get_org_field_mapping("org-1", "nextgen")


@pytest.mark.asyncio
async def test_loader_rejects_missing_org_and_default_mapping():
    data_client = MagicMock()
    data_client.search_docs = AsyncMock(return_value={"hits": {"hits": []}})

    with pytest.raises(SourceMappingDefinitionError, match="No active"):
        await SourceMappingDefinitionLoader(
            data_client=data_client
        ).get_org_field_mapping("org-1", "nextgen")


def test_ehr_lookup_definition_accepts_athena_client_method_and_plan_shape():
    definition = EhrLookupDefinition.model_validate(
        {
            "ehr_vendor_id": "athena",
            "definition_name": "Athena API lookup definition",
            "status": "active",
            "version": 1,
            "connection_roles": {
                "primary_api": {
                    "connection_type": "api",
                    "resolution": "organization_connection_ids",
                    "required": True,
                }
            },
            "lookup_methods": {
                "athena.rest.claim.by_id": {
                    "source_type": "athena_api",
                    "connection_role": "primary_api",
                    "request": {
                        "kind": "client_method",
                        "client_method": "get_claim",
                        "args": {"claim_id": "{CLAIM_ID}"},
                    },
                    "response": {
                        "rows_path": "$",
                        "shape": "object",
                    },
                }
            },
            "lookup_plans": {
                "athena.plan.encounter_bootstrap": {
                    "schema_path": "misc.encounter_bootstrap",
                    "steps": [
                        {
                            "id": "claim",
                            "lookup_method": "athena.rest.claim.by_id",
                        }
                    ],
                    "response": {
                        "rows_path": "$steps.claim.rows",
                        "shape": "rows",
                    },
                }
            },
        }
    )

    request = definition.lookup_methods["athena.rest.claim.by_id"].request
    assert request.client_method == "get_claim"
    assert request.args == {"claim_id": "{CLAIM_ID}"}
    assert (
        definition.lookup_plans["athena.plan.encounter_bootstrap"]
        .steps[0]
        .lookup_method
        == "athena.rest.claim.by_id"
    )


def test_org_field_mapping_accepts_lookup_plan_target():
    mapping = OrgFieldMapping.model_validate(
        {
            "ehr_vendor_id": "athena",
            "mapping_name": "Default Athena phase-2 org field mapping template",
            "status": "active",
            "version": 1,
            "field_mappings": {
                "misc.encounter_bootstrap": {
                    "input_fields": ["claim_id"],
                    "lookup_plan": "athena.plan.encounter_bootstrap",
                }
            },
        }
    )

    assert (
        mapping.field_mappings["misc.encounter_bootstrap"].lookup_plan
        == "athena.plan.encounter_bootstrap"
    )
