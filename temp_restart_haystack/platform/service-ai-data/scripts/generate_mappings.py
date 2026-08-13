"""Script to generate Elasticsearch mappings from JSON schemas."""

import sys
from pathlib import Path
from typing import NamedTuple

from library_ai_es_mapping_generator import (
    generate_mapping,
    get_default_base_document_mapping,
)


class MappingConfig(NamedTuple):
    """Configuration for a mapping to be generated."""

    schema_file: str  # Path relative to library-schemas-common
    output_file: str  # Path relative to app/resources/mappings/dynamic/
    mapping_name: str  # Descriptive name for the mapping


# List of mappings to be auto-generated
MAPPINGS_TO_GENERATE: list[MappingConfig] = [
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
            mapping = generate_mapping(
                schema_path=schema_path,
                base_document_mapping=get_default_base_document_mapping(),
            )

            # Write mapping to output file
            import json

            with open(output_path, "w", encoding="utf-8") as f:
                json.dump(mapping, f, indent=2)

            print(f"  ✅ Successfully generated {config.output_file}")

        except Exception as e:
            print(f"❌ Error generating {config.output_file}: {e}", file=sys.stderr)
            sys.exit(1)

    print("🎉 All mappings generated successfully!")


if __name__ == "__main__":
    main()
