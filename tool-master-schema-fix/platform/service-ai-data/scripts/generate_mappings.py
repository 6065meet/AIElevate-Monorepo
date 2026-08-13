"""Script to generate Elasticsearch mappings from JSON schemas."""

import json
import sys
import tempfile
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import Any, NamedTuple

from library_ai_es_mapping_generator import (
    generate_mapping,
    get_default_base_document_mapping,
)


class MappingConfig(NamedTuple):
    """Configuration for a mapping to be generated."""

    schema_file: str  # Path relative to library-schemas-common
    output_file: str  # Path relative to app/resources/mappings/dynamic/
    mapping_name: str  # Descriptive name for the mapping


def _get_mapping_node(
    properties: dict[str, Any], path: str, *, create_missing: bool = False
) -> dict[str, Any] | None:
    """Return the mapping node for a dotted path."""
    current = properties
    parts = path.split(".")
    node: dict[str, Any] | None = None

    for part in parts:
        if create_missing:
            node = current.setdefault(part, {})
        else:
            node = current.get(part)
            if node is None:
                return None

        current = (
            node.setdefault("properties", {})
            if create_missing
            else node.get("properties", {})
        )

    return node


def _apply_master_schema_compatibility_overrides(
    mapping: dict[str, Any],
) -> dict[str, Any]:
    """Restore legacy master_schema mapping details not represented in schema."""
    properties = mapping.setdefault("mappings", {}).setdefault("properties", {})

    # These fields existed in the prior static mapping but are not currently
    # represented in the source schema. Keep them present to avoid field loss.
    for path in (
        "claim.loop2000b.subscriber.claimType",
        "claim.loop2000b.subscriber.insuranceType",
    ):
        node = _get_mapping_node(properties, path, create_missing=True)
        assert node is not None
        node.clear()
        node.update(
            {
                "type": "keyword",
            }
        )

    # Preserve date semantics that were present in the legacy mapping even
    # though the current source schema does not declare them as date fields.
    for path in (
        "claim.serviceLines.submission.serviceDate",
        "clinical.historical.dap.EncounterDate",
    ):
        node = _get_mapping_node(properties, path, create_missing=False)
        if node is not None:
            node.clear()
            node.update(
                {
                    "type": "date",
                    "format": "strict_date_optional_time||epoch_millis",
                }
            )

    return mapping


# Claim-family indexes whose `denial_code_items` should map as a plain object.
DENIAL_CODE_ITEMS_OBJECT_OUTPUTS = frozenset(
    {"claims.json", "claim_encounters.json", "claim_services.json"}
)


def _apply_denial_code_items_object_override(
    mapping: dict[str, Any],
) -> dict[str, Any]:
    """Map ``denial_code_items`` as a plain ES ``object``, not the default ``nested``.

    The generator maps every array-of-objects as ``nested``; override that here.
    denial_code_items is display-and-query, not relational: filtering, search, and
    faceting run against the flat ``denial_code_items.code`` keyword subfield, and the
    correlated ``{code, count, description}`` is read from ``_source`` for display. A
    plain object flattens ``.code`` into a directly-queryable keyword array (no nested
    queries), and we never need per-item correlation inside a query. Dropping the
    generator-added ``type: nested`` leaves the ``properties`` object, which ES treats
    as a plain object.

    Applied at every depth, not just the document root: the claim's per-service
    ``services[].denial_code_items`` would otherwise be nested inside the already
    nested ``services``, and nested-within-nested buys nothing here for real
    indexing cost.
    """
    properties = mapping.setdefault("mappings", {}).setdefault("properties", {})
    _strip_nested_from_denial_code_items(properties)
    return mapping


def _strip_nested_from_denial_code_items(properties: dict[str, Any]) -> None:
    """Recursively drop ``type: nested`` from every ``denial_code_items`` node."""
    for field, node in properties.items():
        if not isinstance(node, dict):
            continue
        if field == "denial_code_items" and node.get("type") == "nested":
            del node["type"]
        child_properties = node.get("properties")
        if isinstance(child_properties, dict):
            _strip_nested_from_denial_code_items(child_properties)


@contextmanager
def _mapping_schema_path(config: MappingConfig, schema_path: Path) -> Iterator[Path]:
    """Return a schema path suitable for ES mapping generation.

    Connection config is intentionally a strict validation union in the shared
    schema. The current mapping generator cannot resolve that external union, so
    give it a temporary object schema for the connections index; a later mapping
    override restores the stable typed ``config.*`` fields.
    """
    if config.output_file != "connections.json":
        yield schema_path
        return

    with open(schema_path, encoding="utf-8") as schema_file:
        schema = json.load(schema_file)

    schema["properties"]["config"] = {
        "type": "object",
        "description": "Connection-specific configuration parameters",
        "additionalProperties": True,
    }

    temp_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w", suffix=".json", encoding="utf-8", delete=False
        ) as temp_schema_file:
            json.dump(schema, temp_schema_file)
            temp_path = Path(temp_schema_file.name)

        yield temp_path
    finally:
        if temp_path is not None:
            temp_path.unlink(missing_ok=True)


def _apply_connections_config_compatibility_override(
    mapping: dict[str, Any],
) -> dict[str, Any]:
    """Preserve stable connection ``config.*`` mappings while schema stays strict.

    The shared validation schema now models config as a strict typed union, but
    the existing Elasticsearch index has concrete ``config.*`` subfields. Keep
    those field types stable so regenerating mappings does not imply an in-place
    field type change or break exact-match queries over existing config fields.
    """
    properties = mapping.setdefault("mappings", {}).setdefault("properties", {})
    properties["config"] = {
        "properties": {
            # The fields below already exist in the live connections index and
            # must keep their current ES types (and meta) so regenerating this
            # mapping stays purely additive and never implies an in-place field
            # type change: e.g. config.port is `long`, not `integer`, and the
            # SQL/SMB string fields carry a `meta.default`.
            "type": {"type": "keyword"},
            "host": {"type": "keyword", "meta": {"default": ""}},
            "hosts": {"type": "keyword"},
            "port": {"type": "long"},
            "user": {"type": "keyword", "meta": {"default": ""}},
            "password": {"type": "keyword", "meta": {"default": ""}},
            "database": {"type": "keyword", "meta": {"default": ""}},
            "share": {"type": "keyword", "meta": {"default": ""}},
            "domain": {"type": "keyword"},
            "url": {"type": "keyword"},
            "headers": {"type": "object", "dynamic": True},
            "auth": {
                "properties": {
                    "type": {"type": "keyword"},
                    "token": {"type": "keyword"},
                    "username": {"type": "keyword"},
                    "password": {"type": "keyword"},
                    "placement": {"type": "keyword"},
                    "name": {"type": "keyword"},
                    "key": {"type": "keyword"},
                    "token_url": {"type": "keyword"},
                    "client_id": {"type": "keyword"},
                    "client_secret": {"type": "keyword"},
                    "token_endpoint_auth_method": {"type": "keyword"},
                    "scopes": {"type": "keyword"},
                    "audience": {"type": "keyword"},
                    "token_request_headers": {
                        "type": "object",
                        "dynamic": True,
                    },
                    "token_request_fields": {
                        "type": "object",
                        "dynamic": True,
                    },
                },
                "dynamic": True,
            },
            "test": {
                "properties": {
                    "method": {"type": "keyword"},
                    "path": {"type": "keyword"},
                    "query": {"type": "object", "dynamic": True},
                    "headers": {"type": "object", "dynamic": True},
                    "body": {"type": "object", "dynamic": True},
                    "timeout_seconds": {"type": "float"},
                    "expected_statuses": {"type": "long"},
                    "assertions": {
                        "properties": {
                            "path": {"type": "keyword"},
                            "operator": {"type": "keyword"},
                            "value": {"type": "keyword"},
                        },
                        "dynamic": True,
                    },
                },
                "dynamic": True,
            },
            "cloud_id": {"type": "keyword"},
            "api_key": {"type": "keyword"},
            "api_key_pair": {
                "properties": {
                    "id": {"type": "keyword"},
                    "api_key": {"type": "keyword"},
                },
            },
            "verify_certs": {"type": "boolean"},
            "ca_certs": {"type": "keyword"},
            "request_timeout": {"type": "long"},
            "default_index": {"type": "keyword"},
            "uri": {"type": "keyword"},
            "replica_set": {"type": "keyword"},
            "tls": {"type": "boolean"},
            "auth_source": {"type": "keyword"},
            "read_preference": {"type": "keyword"},
            "directConnection": {"type": "boolean"},
        },
        "dynamic": True,
    }
    return mapping


# List of mappings to be auto-generated
MAPPINGS_TO_GENERATE: list[MappingConfig] = [
    MappingConfig(
        schema_file="master_schema/master_schema.json",
        output_file="master_schema.json",
        mapping_name="Master Schema Mapping",
    ),
    MappingConfig(
        schema_file="claims/claim.json",
        output_file="claims.json",  # Pluralized filename
        mapping_name="Claim Mapping",
    ),
    MappingConfig(
        schema_file="claims/claim_encounters.json",
        output_file="claim_encounters.json",
        mapping_name="Claim Encounters Mapping",
    ),
    MappingConfig(
        schema_file="claims/claim_services.json",
        output_file="claim_services.json",
        mapping_name="Claim Services Mapping",
    ),
    MappingConfig(
        schema_file="authentications/authentication_configuration.json",
        output_file="authentication_configurations.json",
        mapping_name="Authentication Configuration Mapping",
    ),
    MappingConfig(
        schema_file="authentications/saml_identity_provider.json",
        output_file="saml_identity_providers.json",
        mapping_name="SAML Identity Providers Mapping",
    ),
    MappingConfig(
        schema_file="organizations/organization.json",
        output_file="organizations.json",
        mapping_name="Organization Mapping",
    ),
    MappingConfig(
        schema_file="truepay/contract_modifier.json",
        output_file="contract_modifiers.json",
        mapping_name="Contract Modifiers Mapping",
    ),
    MappingConfig(
        schema_file="truepay/contract_provision.json",
        output_file="contract_provisions.json",
        mapping_name="Contract Provisions Mapping",
    ),
    MappingConfig(
        schema_file="truepay/contract_standard_charge.json",
        output_file="contract_standard_charges.json",
        mapping_name="Contract Standard Charges Mapping",
    ),
    MappingConfig(
        schema_file="truepay/truepay_contract.json",
        output_file="truepay_contracts.json",
        mapping_name="Contracts Mapping",
    ),
    MappingConfig(
        schema_file="truepay/truepay_payer.json",
        output_file="truepay_payers.json",
        mapping_name="Payers Mapping",
    ),
    MappingConfig(
        schema_file="connections/connection.json",
        output_file="connections.json",
        mapping_name="Connections Mapping",
    ),
    MappingConfig(
        schema_file="user_preferences/user_preference.json",
        output_file="user_preferences.json",
        mapping_name="User Preferences Mapping",
    ),
    MappingConfig(
        schema_file="ux_api_cron/ux_api_cron_leader_lease.json",
        output_file="ux_api_cron_leader_lease.json",
        mapping_name="Cron Leader Lease Mapping",
    ),
    MappingConfig(
        schema_file="ux_api_cron/ux_api_cron_job_schedules.json",
        output_file="ux_api_cron_job_schedules.json",
        mapping_name="Cron Job Schedules Mapping",
    ),
    MappingConfig(
        schema_file="ux_api_cron/ux_api_cron_job_executions.json",
        output_file="ux_api_cron_job_executions.json",
        mapping_name="Cron Job Executions Mapping",
    ),
    MappingConfig(
        schema_file="execution_snapshots/execution_snapshot.json",
        output_file="execution_snapshots.json",
        mapping_name="Execution Snapshots Mapping",
    ),
    MappingConfig(
        schema_file="email_digest/email_digest_schedulers.json",
        output_file="email_digest_schedulers.json",
        mapping_name="Email Digest Schedulers Mapping",
    ),
    MappingConfig(
        schema_file="email_digest/email_digest_reports.json",
        output_file="email_digest_reports.json",
        mapping_name="Email Digest Reports Mapping",
    ),
    MappingConfig(
        schema_file="user_activity/user_activity.json",
        output_file="user_activity.json",
        mapping_name="User Activity Mapping",
    ),
    # Add more mappings here as needed:
    # MappingConfig(
    #     schema_file="claims/entities/patient.json",
    #     output_file="patients.json",  # Pluralized filename
    #     mapping_name="Patient Mapping"
    # ),
]


def main() -> None:
    """Generate all configured Elasticsearch mappings."""
    # Setup paths
    project_root = Path(__file__).parent.parent
    platform_root = project_root.parent
    schemas_root = platform_root / "library-schemas-common"
    # Generated mappings go into the 'dynamic' folder (auto-generated from schemas)
    mappings_dir = project_root / "app" / "resources" / "mappings" / "dynamic"

    # Ensure mappings directory exists
    mappings_dir.mkdir(parents=True, exist_ok=True)

    print(f"🔄 Generating {len(MAPPINGS_TO_GENERATE)} mapping(s)...")

    # Generate each configured mapping
    for config in MAPPINGS_TO_GENERATE:
        schema_path = schemas_root / config.schema_file
        output_path = mappings_dir / config.output_file

        if not schema_path.exists():
            print(f"❌ Error: Schema file not found: {schema_path}", file=sys.stderr)
            sys.exit(1)

        try:
            print(f"  🗂️ Generating {config.output_file} from {config.schema_file}")

            # Generate mapping using the library
            with _mapping_schema_path(config, schema_path) as mapping_schema_path:
                mapping = generate_mapping(
                    schema_path=mapping_schema_path,
                    base_document_mapping=get_default_base_document_mapping(),
                )

            if config.output_file == "master_schema.json":
                mapping = _apply_master_schema_compatibility_overrides(mapping)
            elif config.output_file == "connections.json":
                mapping = _apply_connections_config_compatibility_override(mapping)
            elif config.output_file in DENIAL_CODE_ITEMS_OBJECT_OUTPUTS:
                mapping = _apply_denial_code_items_object_override(mapping)

            # Write mapping to output file
            with open(output_path, "w", encoding="utf-8") as f:
                json.dump(mapping, f, indent=2)

            print(f"  ✅ Successfully generated {config.output_file}")

        except Exception as e:
            print(f"❌ Error generating {config.output_file}: {e}", file=sys.stderr)
            sys.exit(1)

    print("🎉 All mappings generated successfully!")


if __name__ == "__main__":
    main()
