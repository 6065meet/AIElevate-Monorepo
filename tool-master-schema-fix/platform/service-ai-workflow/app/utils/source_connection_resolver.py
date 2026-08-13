"""Resolve source retrieval connection roles for an organization."""

from __future__ import annotations

from typing import Any

from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
)
from library_ai_data_client.data_service_client import DataServiceClient

from app.utils.ehr_vendor_ids import canonicalize_ehr_vendor_id
from app.utils.source_mapping_definitions import (
    EhrLookupDefinition,
    SourceConnectionRole,
)

PRIMARY_SQL_ROLE = "primary_sql"


class SourceConnectionResolutionError(RuntimeError):
    """Raised when a configured source connection role cannot be resolved."""


class SourceConnectionResolver:
    """Resolve vendor and connection-role context from ES organization documents."""

    def __init__(
        self,
        data_client: DataServiceClient | None = None,
        connections_client: ConnectionsServiceClient | None = None,
    ) -> None:
        """Initialize the resolver with data and connection clients."""
        self.data_client = data_client or DataServiceClient()
        self.connections_client = connections_client or ConnectionsServiceClient()

    async def get_organization(self, org_id: str) -> dict[str, Any]:
        """Fetch an organization document and unwrap legacy property envelopes."""
        try:
            org_doc = await self.data_client.get_doc_properties("organizations", org_id)
        except Exception as exc:
            raise SourceConnectionResolutionError(
                f"Organization '{org_id}' could not be loaded."
            ) from exc

        return self._unwrap_properties(org_doc)

    async def get_ehr_vendor_id(self, org_id: str) -> str:
        """Return the organization EHR vendor id."""
        organization = await self.get_organization(org_id)
        ehr_vendor_id = organization.get("ehr_vendor_id")
        if not isinstance(ehr_vendor_id, str) or not ehr_vendor_id.strip():
            raise SourceConnectionResolutionError(
                f"Organization '{org_id}' is missing ehr_vendor_id."
            )
        return canonicalize_ehr_vendor_id(ehr_vendor_id)

    async def resolve_connection_id(
        self,
        *,
        org_id: str,
        lookup_definition: EhrLookupDefinition,
        role_name: str,
        explicit_connection_id: str | None = None,
    ) -> str | None:
        """Resolve a concrete connection id for an EHR lookup connection role."""
        role = lookup_definition.connection_roles.get(role_name)
        if role is None:
            raise SourceConnectionResolutionError(
                f"EHR lookup definition for '{lookup_definition.ehr_vendor_id}' "
                "is missing "
                f"connection role '{role_name}'."
            )

        if (
            explicit_connection_id
            and role_name == PRIMARY_SQL_ROLE
            and role.connection_type == "sql"
        ):
            return explicit_connection_id

        organization = await self.get_organization(org_id)
        explicit_role_connection_id = self._extract_role_connection_id(
            organization,
            role_name,
        )
        if explicit_role_connection_id:
            return explicit_role_connection_id

        connection_ids = self._extract_connection_ids(organization)
        if not connection_ids:
            return self._handle_missing_role(role_name, role, org_id)

        matching_connection_ids: list[str] = []
        for connection_id in connection_ids:
            try:
                connection = await self.connections_client.get_connection(connection_id)
            except Exception:
                continue

            if self._connection_type(connection) == role.connection_type:
                matching_connection_ids.append(connection_id)

        if len(matching_connection_ids) == 1:
            return matching_connection_ids[0]

        if len(matching_connection_ids) > 1:
            raise SourceConnectionResolutionError(
                f"Organization '{org_id}' has multiple connections with type "
                f"'{role.connection_type}' for source role '{role_name}'. Configure "
                "source_connection_roles or connection_roles on the organization "
                "document to select one."
            )

        return self._handle_missing_role(role_name, role, org_id)

    @staticmethod
    def _unwrap_properties(doc: dict[str, Any]) -> dict[str, Any]:
        if not isinstance(doc, dict):
            return {}

        properties = doc.get("properties")
        if isinstance(properties, dict):
            return properties

        return doc

    @staticmethod
    def _extract_connection_ids(organization: dict[str, Any]) -> list[str]:
        raw_ids = organization.get("connection_ids") or organization.get("connections")
        if raw_ids is None and isinstance(organization.get("properties"), dict):
            props = organization["properties"]
            raw_ids = props.get("connection_ids") or props.get("connections")

        if not isinstance(raw_ids, list):
            return []

        return [str(connection_id) for connection_id in raw_ids if connection_id]

    @staticmethod
    def _extract_role_connection_id(
        organization: dict[str, Any],
        role_name: str,
    ) -> str | None:
        role_maps = [
            organization.get("source_connection_roles"),
            organization.get("connection_roles"),
        ]
        if isinstance(organization.get("properties"), dict):
            props = organization["properties"]
            role_maps.extend(
                [
                    props.get("source_connection_roles"),
                    props.get("connection_roles"),
                ]
            )

        for role_map in role_maps:
            if not isinstance(role_map, dict):
                continue
            raw_value = role_map.get(role_name)
            if isinstance(raw_value, str) and raw_value:
                return raw_value
            if isinstance(raw_value, dict):
                connection_id = raw_value.get("connection_id") or raw_value.get("id")
                if connection_id:
                    return str(connection_id)

        return None

    @classmethod
    def _connection_type(cls, connection: dict[str, Any]) -> str | None:
        if not isinstance(connection, dict):
            return None

        candidates = [
            connection,
            cls._unwrap_properties(connection),
        ]

        properties = connection.get("properties")
        if isinstance(properties, dict):
            candidates.extend([properties, properties.get("config")])

        config = connection.get("config")
        if isinstance(config, dict):
            candidates.append(config)

        for candidate in candidates:
            if isinstance(candidate, dict):
                value = candidate.get("type")
                if isinstance(value, str) and value:
                    return value

        return None

    @staticmethod
    def _handle_missing_role(
        role_name: str,
        role: SourceConnectionRole,
        org_id: str,
    ) -> str | None:
        if not role.required:
            return None
        raise SourceConnectionResolutionError(
            f"Organization '{org_id}' has no connection for required source role "
            f"'{role_name}' with type '{role.connection_type}'."
        )
