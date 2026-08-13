#!/usr/bin/env python3
"""Script to generate Pydantic models from JSON schemas.

This script generates Pydantic models for the library itself, making them available
for import:

from library_ai_pydantic_model_generator.generated_models import (
    Claim,
    Encounter,
    # ... other models
)
"""

import sys
from pathlib import Path
from typing import NamedTuple

from library_ai_pydantic_model_generator import PydanticModelGenerator


class ModelConfig(NamedTuple):
    """Configuration for a model to be generated."""

    schema_file: str  # Path relative to library-schemas-common
    output_file: str  # Path relative to generated_models/
    class_name: str  # Desired class name for the main model


# List of models to be auto-generated for the library
MODELS_TO_GENERATE: list[ModelConfig] = [
    ModelConfig(
        schema_file="master_schema/master_schema.json",
        output_file="master_schema.py",
        class_name="MasterSchema",
    ),
    ModelConfig(
        schema_file="claims/claim.json", output_file="claims.py", class_name="Claim"
    ),
    ModelConfig(
        schema_file="claim_log_events/claim_log_event.json",
        output_file="claim_log_event.py",
        class_name="ClaimLogEvent",
    ),
    ModelConfig(
        schema_file="executions/execution.json",
        output_file="execution.py",
        class_name="Execution",
    ),
    ModelConfig(
        schema_file="execution_steps/execution_step.json",
        output_file="execution_step.py",
        class_name="ExecutionStep",
    ),
    ModelConfig(
        schema_file="connections/connection.json",
        output_file="connection.py",
        class_name="Connection",
    ),
    # Virgo models
    ModelConfig(
        schema_file="virgo/user.json", output_file="user.py", class_name="User"
    ),
    ModelConfig(
        schema_file="virgo/role.json", output_file="role.py", class_name="Role"
    ),
    ModelConfig(
        schema_file="virgo/team.json", output_file="team.py", class_name="Team"
    ),
    ModelConfig(
        schema_file="virgo/tenant.json", output_file="tenant.py", class_name="Tenant"
    ),
    ModelConfig(
        schema_file="virgo/architecture.json",
        output_file="architecture.py",
        class_name="Architecture",
    ),
    ModelConfig(
        schema_file="virgo/tenant_hosting_region.json",
        output_file="tenant_hosting_region.py",
        class_name="TenantHostingRegion",
    ),
    ModelConfig(
        schema_file="virgo/tenant_sku.json",
        output_file="tenant_sku.py",
        class_name="TenantSKU",
    ),
    ModelConfig(
        schema_file="virgo/tenant_deployment_wave.json",
        output_file="tenant_deployment_wave.py",
        class_name="TenantDeploymentWave",
    ),
    ModelConfig(
        schema_file="virgo/networking_rule.json",
        output_file="networking_rule.py",
        class_name="NetworkingRule",
    ),
    ModelConfig(
        schema_file="virgo/tenant_product.json",
        output_file="tenant_product.py",
        class_name="TenantProduct",
    ),
    ModelConfig(
        schema_file="virgo/tenant_product_license.json",
        output_file="tenant_product_license.py",
        class_name="TenantProductLicense",
    ),
    ModelConfig(
        schema_file="virgo/customer_contact.json",
        output_file="customer_contact.py",
        class_name="CustomerContact",
    ),
    ModelConfig(
        schema_file="virgo/customer_enterprise.json",
        output_file="customer_enterprise.py",
        class_name="CustomerEnterprise",
    ),
    ModelConfig(
        schema_file="virgo/team_has_role.json",
        output_file="team_has_role.py",
        class_name="TeamHasRole",
    ),
    ModelConfig(
        schema_file="virgo/team_has_user.json",
        output_file="team_has_user.py",
        class_name="TeamHasUser",
    ),
    ModelConfig(
        schema_file="virgo/tenant_has_team_assignment.json",
        output_file="tenant_has_team_assignment.py",
        class_name="TenantHasTeamAssignment",
    ),
    ModelConfig(
        schema_file="virgo/btg_requests.json",
        output_file="btg_request.py",
        class_name="BtgRequest",
    ),
    ModelConfig(
        schema_file="virgo/btg_audit_log.json",
        output_file="btg_audit_log.py",
        class_name="BtgAuditLog",
    ),
    ModelConfig(
        schema_file="virgo/btg_service.json",
        output_file="btg_service.py",
        class_name="BtgService",
    ),
    ModelConfig(
        schema_file="virgo/btg_kubectl_command.json",
        output_file="btg_kubectl_command.py",
        class_name="BtgKubectlCommand",
    ),
    ModelConfig(
        schema_file="virgo/deploy2dev_deployment_group.json",
        output_file="deploy2dev_deployment_group.py",
        class_name="Deploy2DevDeploymentGroup",
    ),
    ModelConfig(
        schema_file="virgo/deploy2dev_deployment.json",
        output_file="deploy2dev_deployment.py",
        class_name="Deploy2DevDeployment",
    ),
    ModelConfig(
        schema_file="truepay/contract_standard_charge.json",
        output_file="contract_standard_charge.py",
        class_name="ContractStandardCharge",
    ),
    ModelConfig(
        schema_file="truepay/truepay_contract.json",
        output_file="truepay_contract.py",
        class_name="TruepayContract",
    ),
    ModelConfig(
        schema_file="truepay/truepay_payer.json",
        output_file="truepay_payer.py",
        class_name="TruepayPayer",
    ),
]


def main() -> None:
    """Generate all configured Pydantic models for the library."""
    # Setup paths
    script_dir = Path(__file__).parent
    library_root = script_dir.parent
    platform_root = library_root.parent.parent
    schemas_root = platform_root / "library-schemas-common"
    # Put pydantic_generated_models at the library root level
    models_dir = library_root / "pydantic_generated_models"

    # Create models directory if it doesn't exist
    models_dir.mkdir(exist_ok=True)

    # Initialize generator
    generator = PydanticModelGenerator()

    print(f"🔄 Generating {len(MODELS_TO_GENERATE)} model(s) for library...")
    print(f"📁 Schemas source: {schemas_root}")
    print(f"📁 Output directory: {models_dir}")

    # Generate each configured model
    generated_models = []
    for config in MODELS_TO_GENERATE:
        schema_path = schemas_root / config.schema_file
        output_path = models_dir / config.output_file

        if not schema_path.exists():
            print(f"❌ Error: Schema file not found: {schema_path}", file=sys.stderr)
            continue

        try:
            print(f"  🔧 Generating {config.output_file} from {config.schema_file}")
            generator.generate_from_schema(
                schema_path=schema_path,
                output_path=output_path,
                class_name=config.class_name,
            )
            print(f"  ✅ Successfully generated {config.output_file}")
            generated_models.append(config)

        except Exception as e:
            print(f"❌ Error generating {config.output_file}: {e}", file=sys.stderr)
            continue

    # Generate __init__.py for easy imports
    if generated_models:
        init_content = '"""Auto-generated Pydantic models from JSON schemas."""\n\n'

        # Add imports
        for config in generated_models:
            module_name = config.output_file.replace(".py", "")
            init_content += f"from .{module_name} import {config.class_name}\n"

        # Add __all__
        init_content += "\n__all__ = [\n"
        for config in generated_models:
            init_content += f'    "{config.class_name}",\n'
        init_content += "]\n"

        # Write __init__.py
        init_path = models_dir / "__init__.py"
        init_path.write_text(init_content)
        print(f"  ✅ Generated __init__.py with {len(generated_models)} exports")

    if generated_models:
        print(f"🎉 Successfully generated {len(generated_models)} model(s)!")
    else:
        print("⚠️ No models were generated successfully.")
        sys.exit(1)


if __name__ == "__main__":
    main()
