"""Tests for source connection role resolution."""
# ruff: noqa: D103

from unittest.mock import AsyncMock, MagicMock

import pytest

from app.utils.source_connection_resolver import (
    SourceConnectionResolutionError,
    SourceConnectionResolver,
)
from app.utils.source_mapping_definitions import EhrLookupDefinition


def _lookup_definition() -> EhrLookupDefinition:
    return EhrLookupDefinition.model_validate(
        {
            "ehr_vendor_id": "nextgen",
            "definition_name": "Default NextGen EHR lookup definition",
            "status": "active",
            "version": 1,
            "connection_roles": {
                "primary_sql": {
                    "connection_type": "sql",
                    "resolution": "organization_connection_ids",
                    "required": True,
                },
                "clinical_smb": {
                    "connection_type": "smb",
                    "resolution": "organization_connection_ids",
                    "required": False,
                },
            },
            "lookup_methods": {
                "nextgen.misc.encounter_bootstrap": {
                    "source_type": "sql",
                    "connection_role": "primary_sql",
                    "request": {"schema_path": "misc.encounter_bootstrap"},
                }
            },
        }
    )


@pytest.mark.asyncio
async def test_resolver_picks_sql_and_smb_connections():
    data_client = MagicMock()
    data_client.get_doc_properties = AsyncMock(
        return_value={
            "ehr_vendor_id": "nextgen",
            "connection_ids": ["smb-1", "sql-1"],
        }
    )
    connections_client = MagicMock()
    connections_client.get_connection = AsyncMock(
        side_effect=[
            {"id": "smb-1", "type": "smb"},
            {"id": "sql-1", "type": "sql"},
            {"id": "smb-1", "type": "smb"},
        ]
    )

    resolver = SourceConnectionResolver(
        data_client=data_client,
        connections_client=connections_client,
    )

    sql_id = await resolver.resolve_connection_id(
        org_id="org-1",
        lookup_definition=_lookup_definition(),
        role_name="primary_sql",
    )
    smb_id = await resolver.resolve_connection_id(
        org_id="org-1",
        lookup_definition=_lookup_definition(),
        role_name="clinical_smb",
    )

    assert sql_id == "sql-1"
    assert smb_id == "smb-1"


@pytest.mark.asyncio
async def test_resolver_honors_explicit_primary_sql_connection_id():
    data_client = MagicMock()
    connections_client = MagicMock()
    resolver = SourceConnectionResolver(
        data_client=data_client,
        connections_client=connections_client,
    )

    resolved = await resolver.resolve_connection_id(
        org_id="org-1",
        lookup_definition=_lookup_definition(),
        role_name="primary_sql",
        explicit_connection_id="legacy-sql",
    )

    assert resolved == "legacy-sql"
    data_client.get_doc_properties.assert_not_called()
    connections_client.get_connection.assert_not_called()


@pytest.mark.asyncio
async def test_resolver_returns_none_for_missing_optional_role_connection():
    data_client = MagicMock()
    data_client.get_doc_properties = AsyncMock(
        return_value={
            "ehr_vendor_id": "nextgen",
            "connection_ids": ["sql-1"],
        }
    )
    connections_client = MagicMock()
    connections_client.get_connection = AsyncMock(
        return_value={"id": "sql-1", "type": "sql"}
    )
    resolver = SourceConnectionResolver(
        data_client=data_client,
        connections_client=connections_client,
    )

    resolved = await resolver.resolve_connection_id(
        org_id="org-1",
        lookup_definition=_lookup_definition(),
        role_name="clinical_smb",
    )

    assert resolved is None


@pytest.mark.asyncio
async def test_resolver_honors_org_source_connection_roles():
    data_client = MagicMock()
    data_client.get_doc_properties = AsyncMock(
        return_value={
            "ehr_vendor_id": "athena",
            "connection_ids": ["sql-1", "sql-2"],
            "source_connection_roles": {
                "primary_sql": {"connection_id": "sql-2"},
            },
        }
    )
    connections_client = MagicMock()
    resolver = SourceConnectionResolver(
        data_client=data_client,
        connections_client=connections_client,
    )

    resolved = await resolver.resolve_connection_id(
        org_id="org-1",
        lookup_definition=_lookup_definition(),
        role_name="primary_sql",
    )

    assert resolved == "sql-2"
    connections_client.get_connection.assert_not_called()


@pytest.mark.asyncio
async def test_resolver_rejects_ambiguous_connection_type_matches():
    data_client = MagicMock()
    data_client.get_doc_properties = AsyncMock(
        return_value={
            "ehr_vendor_id": "nextgen",
            "connection_ids": ["sql-1", "sql-2"],
        }
    )
    connections_client = MagicMock()
    connections_client.get_connection = AsyncMock(
        side_effect=[
            {"id": "sql-1", "type": "sql"},
            {"id": "sql-2", "type": "sql"},
        ]
    )
    resolver = SourceConnectionResolver(
        data_client=data_client,
        connections_client=connections_client,
    )

    with pytest.raises(SourceConnectionResolutionError, match="multiple connections"):
        await resolver.resolve_connection_id(
            org_id="org-1",
            lookup_definition=_lookup_definition(),
            role_name="primary_sql",
        )


@pytest.mark.asyncio
async def test_resolver_gets_vendor_and_wraps_organization_errors():
    data_client = MagicMock()
    data_client.get_doc_properties = AsyncMock(
        return_value={"properties": {"ehr_vendor_id": "athenahealth"}}
    )
    resolver = SourceConnectionResolver(data_client=data_client)

    assert await resolver.get_ehr_vendor_id("org-1") == "athena"

    data_client.get_doc_properties = AsyncMock(return_value={})
    with pytest.raises(SourceConnectionResolutionError, match="missing ehr_vendor_id"):
        await resolver.get_ehr_vendor_id("org-1")

    data_client.get_doc_properties = AsyncMock(side_effect=RuntimeError("down"))
    with pytest.raises(SourceConnectionResolutionError, match="could not be loaded"):
        await resolver.get_organization("org-1")


@pytest.mark.asyncio
async def test_resolver_rejects_missing_role_and_missing_required_connection():
    data_client = MagicMock()
    data_client.get_doc_properties = AsyncMock(
        return_value={"ehr_vendor_id": "nextgen"}
    )
    resolver = SourceConnectionResolver(
        data_client=data_client,
        connections_client=MagicMock(),
    )

    with pytest.raises(
        SourceConnectionResolutionError,
        match="missing .*connection role",
    ):
        await resolver.resolve_connection_id(
            org_id="org-1",
            lookup_definition=_lookup_definition(),
            role_name="missing_role",
        )

    with pytest.raises(SourceConnectionResolutionError, match="no connection"):
        await resolver.resolve_connection_id(
            org_id="org-1",
            lookup_definition=_lookup_definition(),
            role_name="primary_sql",
        )


def test_resolver_static_helpers_handle_legacy_document_shapes():
    assert SourceConnectionResolver._unwrap_properties("not a dict") == {}
    assert SourceConnectionResolver._unwrap_properties(
        {"properties": {"id": "org-1"}}
    ) == {"id": "org-1"}
    assert SourceConnectionResolver._extract_connection_ids(
        {"properties": {"connections": ["api-1", None]}}
    ) == ["api-1"]
    assert (
        SourceConnectionResolver._extract_role_connection_id(
            {"properties": {"connection_roles": {"athena_rest": "api-1"}}},
            "athena_rest",
        )
        == "api-1"
    )
    assert (
        SourceConnectionResolver._connection_type(
            {"properties": {"config": {"type": "api"}}}
        )
        == "api"
    )
    assert (
        SourceConnectionResolver._connection_type({"config": {"type": "sql"}}) == "sql"
    )
    assert SourceConnectionResolver._connection_type("not a dict") is None
    assert SourceConnectionResolver._connection_type({}) is None
