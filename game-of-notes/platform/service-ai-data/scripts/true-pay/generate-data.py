"""Generate realistic TruePay test data for Elasticsearch indices.

This script generates test data for the following indices:
- truepay_payers
- truepay_contracts
- contract_standard_charges
- contract_modifiers
- contract_provisions

Prerequisites:
1. Install dependencies: poetry install
2. Generate mappings: poetry run generate-mappings
3. For ES connection, set up .env with:
   - AKV_VAULT_NAME (for option 3 - remote ES)
   - AKV_ES_URL (for options 2 and 3)
   - AKV_ES_USER (for option 2 - local ES)
   - AKV_ES_PASSWORD (for option 2 - local ES)

   For option 3 (remote ES via port forwarding):
   - The following secrets must exist in Azure Key Vault:
     - es-user (Elasticsearch username)
     - es-password (Elasticsearch password)

4. Generate data by running:
    poetry run python scripts/true-pay/generate-data.py
"""

import json
import os
import random
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any

from azure.identity import DefaultAzureCredential
from azure.keyvault.secrets import SecretClient
from dotenv import load_dotenv
from elasticsearch import Elasticsearch, helpers
from faker import Faker

# -------------------------
# Load .env at startup
# -------------------------

load_dotenv()

# Initialize Faker for realistic data generation
fake = Faker()

# -------------------------
# Configuration
# -------------------------

NUM_PAYERS = 5
NUM_CONTRACTS = 10
NUM_STANDARD_CHARGES_PER_CONTRACT = 50
NUM_MODIFIERS_PER_CONTRACT_MIN = 10
NUM_MODIFIERS_PER_CONTRACT_MAX = 20
NUM_PROVISIONS_PER_CONTRACT_MIN = 10
NUM_PROVISIONS_PER_CONTRACT_MAX = 20

OUTPUT_DIR = Path(__file__).parent / "generated_data"
LOG_FILE = Path(__file__).parent / "generation_log.txt"

# Path to JSON schemas in library-schemas-common
# From: /platform/service-ai-data/scripts/true-pay/generate-data.py
# To:   /platform/library-schemas-common/truepay
SCHEMAS_DIR = (
    Path(__file__).parent.parent.parent.parent / "library-schemas-common" / "truepay"
)

# Base index names (will have UUID suffix added for safety)
INDEX_ORGANIZATIONS = "organizations"
BASE_INDEX_TRUEPAY_PAYERS = "truepay_payers"
BASE_INDEX_TRUEPAY_CONTRACTS = "truepay_contracts"
BASE_INDEX_CONTRACT_STANDARD_CHARGES = "contract_standard_charges"
BASE_INDEX_CONTRACT_MODIFIERS = "contract_modifiers"
BASE_INDEX_CONTRACT_PROVISIONS = "contract_provisions"


# -------------------------
# Schema loading helpers
# -------------------------


def load_schema_enums() -> dict[str, dict[str, list[Any]]]:
    """Load JSON schemas and extract enum values.

    Returns a nested dictionary:
    {
        "contract_standard_charge": {
            "code_type": ["CPT", "HCPCS", ...],
            "setting": ["inpatient", "outpatient", "both"],
            ...
        },
        "contract_modifier": {...},
        ...
    }
    """
    schemas_enums = {}

    if not SCHEMAS_DIR.exists():
        print(f"⚠️  Schemas directory not found: {SCHEMAS_DIR}")
        print("    Falling back to hardcoded enum values.")
        return {}

    schema_files = {
        "contract_standard_charge": "contract_standard_charge.json",
        "contract_modifier": "contract_modifier.json",
        "contract_provision": "contract_provision.json",
        "truepay_contract": "truepay_contract.json",
        "truepay_payer": "truepay_payer.json",
    }

    for schema_name, file_name in schema_files.items():
        schema_path = SCHEMAS_DIR / file_name
        if not schema_path.exists():
            print(f"⚠️  Schema file not found: {schema_path}")
            continue

        try:
            with open(schema_path) as f:
                schema = json.load(f)

            enums = {}
            properties = schema.get("properties", {})

            for prop_name, prop_def in properties.items():
                # Check if the property has an enum
                if "enum" in prop_def:
                    # Filter out null values from enums
                    enum_values = [v for v in prop_def["enum"] if v is not None]
                    if enum_values:
                        enums[prop_name] = enum_values

            schemas_enums[schema_name] = enums
            print(f"✓ Loaded enums from {file_name}: {list(enums.keys())}")

        except Exception as e:
            print(f"⚠️  Error loading schema {file_name}: {e}")

    return schemas_enums


# -------------------------
# Key Vault & Elasticsearch helpers
# -------------------------


def generate_unique_index_names() -> tuple[dict[str, str], str]:
    """Generate unique index names with UUID suffix for safety.

    Returns a mapping of base index names to unique index names, and the run ID.
    """
    run_id = str(uuid.uuid4())[:8]
    return {
        "truepay_payers": f"{BASE_INDEX_TRUEPAY_PAYERS}_{run_id}",
        "truepay_contracts": f"{BASE_INDEX_TRUEPAY_CONTRACTS}_{run_id}",
        "contract_standard_charges": f"{BASE_INDEX_CONTRACT_STANDARD_CHARGES}_{run_id}",
        "contract_modifiers": f"{BASE_INDEX_CONTRACT_MODIFIERS}_{run_id}",
        "contract_provisions": f"{BASE_INDEX_CONTRACT_PROVISIONS}_{run_id}",
    }, run_id


def log_generation_run(
    run_id: str, output_mode: str, index_names: dict[str, str]
) -> None:
    """Log the generation run details to a log file."""
    timestamp = datetime.now().isoformat()
    log_entry = {
        "timestamp": timestamp,
        "run_id": run_id,
        "output_mode": output_mode,
        "index_names": index_names,
    }

    # Append to log file
    with open(LOG_FILE, "a") as f:
        f.write(json.dumps(log_entry) + "\n")

    print(f"\n📝 Logged run details to {LOG_FILE}")


def get_kv_client() -> SecretClient:
    """Create a SecretClient using DefaultAzureCredential.

    AKV_VAULT_NAME is loaded from environment or .env.
    """
    akv_name = os.getenv("AKV_VAULT_NAME")
    if not akv_name:
        raise RuntimeError(
            "AKV_VAULT_NAME is missing. Set it in .env or environment variables."
        )

    vault_url = f"https://{akv_name}.vault.azure.net"
    credential = DefaultAzureCredential()
    return SecretClient(vault_url=vault_url, credential=credential)


def get_es_client_from_akv() -> Elasticsearch:
    """Load ES connection info from .env (URL) and Azure Key Vault (credentials).

    This is typically used when port forwarding to a remote ES instance.
    """
    kv = get_kv_client()

    # Get ES URL from .env (for port forwarding scenarios)
    host = os.getenv("AKV_ES_URL")
    if not host:
        raise RuntimeError(
            "AKV_ES_URL is missing. Set it in .env "
            "(e.g., http://localhost:9200 for port forwarding)."
        )

    # Get ES credentials from Key Vault
    username = kv.get_secret("es-user").value
    password = kv.get_secret("es-password").value

    if not username or not password:
        raise RuntimeError("Failed to retrieve ES credentials from Key Vault.")

    # Suppress SSL warnings for port forwarding scenarios
    import urllib3

    urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

    return Elasticsearch(
        hosts=[host],
        basic_auth=(username, password),
        verify_certs=False,
        ssl_show_warn=False,
        request_timeout=30,
    )


def get_es_client_from_env() -> Elasticsearch:
    """Load ES connection info from .env file for local ES instance."""
    host = os.getenv("AKV_ES_URL")
    username = os.getenv("AKV_ES_USER")
    password = os.getenv("AKV_ES_PASSWORD")

    if not host:
        raise RuntimeError(
            "AKV_ES_URL is missing. Set it in .env for local ES connection."
        )

    if not username or not password:
        raise RuntimeError(
            "AKV_ES_USER and AKV_ES_PASSWORD are missing. "
            "Set them in .env for local ES connection."
        )

    # Suppress SSL warnings for local dev
    import urllib3

    urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

    return Elasticsearch(
        hosts=[host],
        basic_auth=(username, password),
        verify_certs=False,
        ssl_show_warn=False,
        request_timeout=30,
    )


def create_indices(es_client: Elasticsearch, index_names: dict[str, str]) -> None:
    """Create Elasticsearch indices with proper mappings before inserting data."""
    mappings_dir = (
        Path(__file__).parent.parent.parent
        / "app"
        / "resources"
        / "mappings"
        / "dynamic"
    )

    for base_name, unique_name in index_names.items():
        mapping_file = mappings_dir / f"{base_name}.json"

        if not mapping_file.exists():
            print(f"⚠️  Mapping file not found: {mapping_file}")
            continue

        with open(mapping_file) as f:
            mapping = json.load(f)

        try:
            es_client.indices.create(index=unique_name, body=mapping)
            print(f"✓ Created index: {unique_name}")
        except Exception as e:
            print(f"⚠️  Error creating index {unique_name}: {e}")


# -------------------------
# Fetch organization IDs
# -------------------------


def fetch_organization_ids(es_client: Elasticsearch) -> list[str]:
    """Fetch organization IDs from the organizations index.

    Returns empty list if index doesn't exist or no documents found.
    """
    try:
        if not es_client.indices.exists(index=INDEX_ORGANIZATIONS):
            print(
                f"⚠️  Index '{INDEX_ORGANIZATIONS}' not found. "
                "Using empty organization_ids."
            )
            return []

        response = es_client.search(
            index=INDEX_ORGANIZATIONS,
            body={"query": {"match_all": {}}, "size": 1000, "_source": ["id"]},
        )

        org_ids = [hit["_source"]["id"] for hit in response["hits"]["hits"]]
        print(f"✓ Found {len(org_ids)} organizations in the index.")
        return org_ids

    except Exception as e:
        print(f"⚠️  Error fetching organizations: {e}. Using empty organization_ids.")
        return []


# -------------------------
# Data generators
# -------------------------


def generate_payers(num: int) -> list[dict[str, Any]]:
    """Generate truepay_payers documents."""
    payers = []
    payer_names = [
        "Blue Cross Blue Shield",
        "UnitedHealthcare",
        "Aetna",
        "Cigna",
        "Humana",
        "Medicare",
        "Medicaid",
        "Kaiser Permanente",
        "Anthem",
        "Centene",
    ]

    for i in range(num):
        payer_id = f"PAYER-{str(uuid.uuid4())[:8].upper()}"
        payers.append(
            {
                "id": payer_id,
                "external_payer_id": payer_id,
                "payer_name": payer_names[i % len(payer_names)],
            }
        )

    print(f"✓ Generated {len(payers)} payers")
    return payers


def generate_contracts(
    num: int, payer_ids: list[str], org_ids: list[str]
) -> list[dict[str, Any]]:
    """Generate truepay_contracts documents."""
    contracts = []
    statuses = ["active", "draft", "expired", "inactive"]
    states = ["CA", "NY", "TX", "FL", "IL", "PA", "OH", "GA", "NC", "MI"]

    for _ in range(num):
        contract_id = f"CONTRACT-{str(uuid.uuid4())[:8].upper()}"
        effective_start = fake.date_between(start_date="-2y", end_date="today")
        effective_end = fake.date_between(start_date="today", end_date="+2y")

        # Randomly assign 0-3 organizations to each contract
        num_orgs = random.randint(0, min(3, len(org_ids))) if org_ids else 0
        assigned_orgs = random.sample(org_ids, num_orgs) if num_orgs > 0 else []

        contracts.append(
            {
                "id": contract_id,
                "contract_name": f"Contract {fake.company()} - {fake.bs().title()}",
                "organization_ids": assigned_orgs,
                "effective_date_start": effective_start.isoformat() + "T00:00:00Z",
                "effective_date_end": effective_end.isoformat() + "T23:59:59Z",
                "payer_id": random.choice(payer_ids),
                "status": random.choice(statuses),
                "cms": {
                    "hospital_name": fake.company() + " Medical Center",
                    "hospital_address": fake.street_address(),
                    "hospital_location": f"{fake.city()}, {random.choice(states)}",
                    "last_updated_on": datetime.now().isoformat() + "Z",
                    "version": (
                        f"{random.randint(1, 5)}."
                        f"{random.randint(0, 9)}."
                        f"{random.randint(0, 99)}"
                    ),
                    "license_information": {
                        "license_number": f"LIC-{random.randint(100000, 999999)}",
                        "state": random.choice(states),
                    },
                },
            }
        )

    print(f"✓ Generated {len(contracts)} contracts")
    return contracts


def generate_standard_charges(
    contracts: list[dict[str, Any]],
    num_per_contract: int,
    schemas_enums: dict[str, dict[str, list[Any]]],
    claims_data: list[dict[str, Any]] | None = None,
) -> list[dict[str, Any]]:
    """Generate contract_standard_charges documents.

    If claims_data is provided, uses real payer_ids and procedure codes from claims
    to ensure charges match existing claims.
    """
    charges = []

    # Get enum values from schema, or fall back to defaults
    schema_enums = schemas_enums.get("contract_standard_charge", {})
    code_types = schema_enums.get("code_type", ["CPT", "HCPCS", "DRG", "ICD", "NDC"])
    settings = schema_enums.get("setting", ["inpatient", "outpatient", "both"])
    drug_type_values = schema_enums.get(
        "drug_type_of_measurement", ["ML", "MG", "UNIT", "EA", "GM"]
    )
    plan_types = schema_enums.get("plan_type", ["PPO", "HMO", "EPO", "POS"])
    methodologies = schema_enums.get(
        "methodology",
        ["fee schedule", "percent of billed charges", "per diem", "case rate"],
    )

    # Drug units are not enum in schema, keep flexible values
    drug_units = ["ML", "MG", "UNIT", "EA", "GM"]

    # Use claims data if available
    if claims_data:
        print(
            f"📋 Using {len(claims_data)} real payer/procedure combinations from claims"
        )

    for contract in contracts:
        contract_id = contract["id"]
        payer_id = contract["payer_id"]

        for i in range(num_per_contract):
            charge_id = f"CHARGE-{str(uuid.uuid4())[:8].upper()}"

            # If we have claims data, use real codes cycling through available data
            if claims_data:
                claim_info = claims_data[i % len(claims_data)]
                code = claim_info["code"]
                code_type = claim_info["code_type"]
                # Use the claim's payer_id to ensure matching
                charge_payer_id = claim_info["payer_id"]
            else:
                code = f"{random.randint(10000, 99999)}"
                code_type = random.choice(code_types)
                charge_payer_id = payer_id

            min_charge = round(random.uniform(50, 500), 2)
            max_charge = round(min_charge * random.uniform(1.5, 3.0), 2)
            gross = round(random.uniform(min_charge, max_charge), 2)
            discounted = round(gross * random.uniform(0.7, 0.9), 2)
            standard = round(gross * random.uniform(0.6, 0.85), 2)

            charges.append(
                {
                    "id": charge_id,
                    "contract_id": contract_id,
                    "description": fake.catch_phrase() + " Procedure",
                    "code_type": code_type,
                    "code": code,
                    "setting": random.choice(settings),
                    "drug_unit_of_measurement": (
                        random.choice(drug_units) if random.random() > 0.5 else None
                    ),
                    "drug_type_of_measurement": (
                        random.choice(drug_type_values)
                        if random.random() > 0.5
                        else None
                    ),
                    "minimum_charge": min_charge,
                    "maximum_charge": max_charge,
                    "gross_charge": gross,
                    "discounted_cash": discounted,
                    "additional_generic_notes": (
                        fake.sentence() if random.random() > 0.7 else None
                    ),
                    "payer_id": charge_payer_id,
                    "plan_type": random.choice(plan_types),
                    "methodology": random.choice(methodologies),
                    "standard_charge_dollar": standard,
                    "standard_charge_algorithm": (
                        f"Algorithm-{random.randint(1, 10)}"
                        if random.random() > 0.6
                        else None
                    ),
                    "standard_charge_percentage": (
                        round(random.uniform(60, 95), 2)
                        if random.random() > 0.5
                        else None
                    ),
                    "estimated_amount": round(
                        random.uniform(min_charge, max_charge), 2
                    ),
                    "additional_payer_notes": (
                        fake.sentence() if random.random() > 0.8 else None
                    ),
                    "modifiers": (
                        f"{random.randint(10, 99)}" if random.random() > 0.5 else None
                    ),
                }
            )

    print(f"✓ Generated {len(charges)} standard charges")
    return charges


def generate_modifiers(
    contracts: list[dict[str, Any]],
    num_per_contract_min: int,
    num_per_contract_max: int,
    schemas_enums: dict[str, dict[str, list[Any]]],
) -> list[dict[str, Any]]:
    """Generate contract_modifiers documents with random count per contract."""
    modifiers = []

    # Get enum values from schema, or fall back to defaults
    schema_enums = schemas_enums.get("contract_modifier", {})
    plan_types = schema_enums.get("plan_type", ["PPO", "HMO", "EPO", "POS"])

    modifier_descriptions = [
        "Increased Procedural Services",
        "Reduced Services",
        "Multiple Procedures",
        "Bilateral Procedure",
        "Assistant Surgeon",
        "Anesthesia by Surgeon",
        "Distinct Procedural Service",
        "Staged Procedure",
        "Unrelated Procedure",
        "Professional Component",
    ]

    for contract in contracts:
        contract_id = contract["id"]
        payer_id = contract["payer_id"]
        num_modifiers = random.randint(num_per_contract_min, num_per_contract_max)

        for _ in range(num_modifiers):
            modifier_id = f"MODIFIER-{str(uuid.uuid4())[:8].upper()}"

            modifiers.append(
                {
                    "id": modifier_id,
                    "contract_id": contract_id,
                    "modifier_code": f"{random.randint(10, 99)}",
                    "modifier_description": random.choice(modifier_descriptions),
                    "license_number": f"LIC-{random.randint(100000, 999999)}",
                    "payer_id": payer_id,
                    "plan_type": random.choice(plan_types),
                    "payer_modifier_description": fake.sentence(),
                }
            )

    print(f"✓ Generated {len(modifiers)} modifiers")
    return modifiers


def generate_provisions(
    contracts: list[dict[str, Any]],
    num_per_contract_min: int,
    num_per_contract_max: int,
    schemas_enums: dict[str, dict[str, list[Any]]],
) -> list[dict[str, Any]]:
    """Generate contract_provisions documents with random count per contract."""
    provisions = []

    # Get enum values from schema, or fall back to defaults
    schema_enums = schemas_enums.get("contract_provision", {})
    plan_types = schema_enums.get("plan_type", ["PPO", "HMO", "EPO", "POS"])

    provision_descriptions = [
        "Annual deductible requirement",
        "Co-payment structure",
        "Out-of-pocket maximum",
        "Pre-authorization required",
        "Network restrictions apply",
        "Emergency services coverage",
        "Preventive care coverage",
        "Specialty care access",
        "Prescription drug coverage",
        "Mental health parity",
    ]

    for contract in contracts:
        contract_id = contract["id"]
        payer_id = contract["payer_id"]
        num_provisions = random.randint(num_per_contract_min, num_per_contract_max)

        for _ in range(num_provisions):
            provision_id = f"PROVISION-{str(uuid.uuid4())[:8].upper()}"

            provisions.append(
                {
                    "id": provision_id,
                    "contract_id": contract_id,
                    "payer_id": payer_id,
                    "plan_type": random.choice(plan_types),
                    "description": random.choice(provision_descriptions),
                }
            )

    print(f"✓ Generated {len(provisions)} provisions")
    return provisions


def extract_claims_data(es_client: Elasticsearch | None = None) -> list[dict[str, Any]]:
    """Extract procedure codes and payer IDs from claims.

    If es_client is provided, queries Elasticsearch directly.
    Otherwise, reads from claims.json file as fallback.

    Returns a list of dicts with: {payer_id, code_type, code}
    """
    claims_data = []

    # Try to query ES directly if client is available
    if es_client:
        try:
            print("📡 Querying claims from Elasticsearch...")
            response = es_client.search(
                index="claims",
                body={"from": 0, "size": 1000, "query": {"match_all": {}}},
            )

            hits = response.get("hits", {}).get("hits", [])
            print(f"📊 Found {len(hits)} claims in Elasticsearch")

            for hit in hits:
                source = hit.get("_source", {})
                payer_id = source.get("payer", {}).get("id")

                # Extract procedure info from services
                services = source.get("services", [])
                for service in services:
                    procedure = service.get("procedure", {})
                    code_type = procedure.get("type")
                    code = procedure.get("value")

                    if payer_id and code_type and code:
                        claims_data.append(
                            {
                                "payer_id": payer_id,
                                "code_type": code_type,
                                "code": code,
                            }
                        )

            # Remove duplicates
            unique_data = []
            seen = set()
            for item in claims_data:
                key = (item["payer_id"], item["code_type"], item["code"])
                if key not in seen:
                    seen.add(key)
                    unique_data.append(item)

            print(
                f"✓ Extracted {len(unique_data)} unique "
                f"payer/procedure combinations from ES"
            )
            return unique_data

        except Exception as e:
            print(f"⚠️  Error querying Elasticsearch for claims: {e}")
            print("⚠️  Falling back to claims.json file...")

    # Fallback to reading from file
    claims_file = Path(__file__).parent / "claims.json"
    if not claims_file.exists():
        print(f"⚠️  Claims file not found: {claims_file}")
        return []

    try:
        with open(claims_file) as f:
            data = json.load(f)

        hits = data.get("hits", {}).get("hits", [])
        print(f"📊 Found {len(hits)} claims in claims.json")

        for hit in hits:
            source = hit.get("_source", {})
            payer_id = source.get("payer", {}).get("id")

            # Extract procedure info from services
            services = source.get("services", [])
            for service in services:
                procedure = service.get("procedure", {})
                code_type = procedure.get("type")
                code = procedure.get("value")

                if payer_id and code_type and code:
                    claims_data.append(
                        {
                            "payer_id": payer_id,
                            "code_type": code_type,
                            "code": code,
                        }
                    )

        # Remove duplicates
        unique_data = []
        seen = set()
        for item in claims_data:
            key = (item["payer_id"], item["code_type"], item["code"])
            if key not in seen:
                seen.add(key)
                unique_data.append(item)

        print(f"✓ Extracted {len(unique_data)} unique payer/procedure combinations")
        return unique_data

    except Exception as e:
        print(f"⚠️  Error reading claims.json: {e}")
        return []


# -------------------------
# Save or insert data
# -------------------------


def save_to_json_files(
    data_map: dict[str, list[dict[str, Any]]], index_names: dict[str, str]
) -> None:
    """Save generated data to JSON files with unique index names."""
    OUTPUT_DIR.mkdir(exist_ok=True)

    for base_name, documents in data_map.items():
        unique_index_name = index_names[base_name]
        file_path = OUTPUT_DIR / f"{unique_index_name}.json"
        with open(file_path, "w") as f:
            json.dump(documents, f, indent=2)
        print(f"✓ Saved {len(documents)} documents to {file_path}")


def insert_to_elasticsearch(
    es_client: Elasticsearch,
    data_map: dict[str, list[dict[str, Any]]],
    index_names: dict[str, str],
) -> None:
    """Insert generated data directly to Elasticsearch."""
    for base_name, documents in data_map.items():
        unique_index_name = index_names[base_name]
        actions = [
            {"_index": unique_index_name, "_id": doc["id"], "_source": doc}
            for doc in documents
        ]

        success, failed = helpers.bulk(
            es_client, actions, stats_only=True, raise_on_error=False
        )

        print(
            f"✓ Inserted {success} documents into '{unique_index_name}' "
            f"({failed} failed)"
        )


# -------------------------
# User prompts
# -------------------------


def confirm_generation() -> bool:
    """Ask user to confirm data generation."""
    print("\n" + "=" * 70)
    print("TruePay Test Data Generator")
    print("=" * 70)
    print("\nThis script will generate:")
    print(f"  • {NUM_PAYERS} payers")
    print(f"  • {NUM_CONTRACTS} contracts")
    total_charges = NUM_CONTRACTS * NUM_STANDARD_CHARGES_PER_CONTRACT
    print(
        f"  • {total_charges} standard charges "
        f"({NUM_STANDARD_CHARGES_PER_CONTRACT} per contract)"
    )
    min_modifiers = NUM_CONTRACTS * NUM_MODIFIERS_PER_CONTRACT_MIN
    max_modifiers = NUM_CONTRACTS * NUM_MODIFIERS_PER_CONTRACT_MAX
    print(
        f"  • {min_modifiers}-{max_modifiers} modifiers "
        f"({NUM_MODIFIERS_PER_CONTRACT_MIN}-"
        f"{NUM_MODIFIERS_PER_CONTRACT_MAX} per contract)"
    )
    min_provisions = NUM_CONTRACTS * NUM_PROVISIONS_PER_CONTRACT_MIN
    max_provisions = NUM_CONTRACTS * NUM_PROVISIONS_PER_CONTRACT_MAX
    print(
        f"  • {min_provisions}-{max_provisions} provisions "
        f"({NUM_PROVISIONS_PER_CONTRACT_MIN}-"
        f"{NUM_PROVISIONS_PER_CONTRACT_MAX} per contract)"
    )
    print("\n⚠️  This will create test data for development/testing purposes.")
    print("ℹ️  Indices will be created with unique UUID suffix for safety.")

    response = input("\nDo you want to continue? (yes/no): ").strip().lower()
    return response in ["yes", "y"]


def choose_output_mode() -> str:
    """Ask user how to output the data."""
    print("\n" + "-" * 70)
    print("Choose output mode:")
    print("  1. Save to local JSON files (in './generated_data' directory)")
    print("  2. Insert to local Elasticsearch instance")
    print("  3. Insert to remote Elasticsearch (via Azure Key Vault + port forward)")
    print("\n⚠️  Option 2 requires .env file with:")
    print("     - AKV_ES_URL (e.g., http://localhost:9200)")
    print("     - AKV_ES_USER")
    print("     - AKV_ES_PASSWORD")
    print("\n⚠️  Option 3 requires port forwarding and .env file with:")
    print("     - AKV_VAULT_NAME")
    print("     - AKV_ES_URL (e.g., https://localhost:9201)")
    print("\n     Port forward command:")
    print("     kubectl port-forward --context ailevate-dev-elastic \\")
    print("       -n elastic svc/platform-es-http 9201:9200")
    print("\n     And these secrets in Azure Key Vault:")
    print("     - es-user")
    print("     - es-password")

    while True:
        response = input("\nEnter your choice (1, 2, or 3): ").strip()
        if response in ["1", "2", "3"]:
            if response == "1":
                return "file"
            elif response == "2":
                return "local_es"
            else:
                return "remote_es"
        print("Invalid choice. Please enter 1, 2, or 3.")


# -------------------------
# Main execution
# -------------------------


def main() -> None:
    """Execute the data generation workflow."""
    # Step 1: Confirm with user
    if not confirm_generation():
        print("\n❌ Operation cancelled by user.")
        return

    # Step 2: Choose output mode
    output_mode = choose_output_mode()

    # Step 3: Generate unique index names
    index_names, run_id = generate_unique_index_names()
    print("\n" + "=" * 70)
    print(f"Run ID: {run_id}")
    print(f"Timestamp: {datetime.now().isoformat()}")
    print("Generated unique index names:")
    for base, unique in index_names.items():
        print(f"  • {base} → {unique}")
    print("=" * 70 + "\n")

    # Log the generation run
    log_generation_run(run_id, output_mode, index_names)

    print("Generating data...")
    print("=" * 70 + "\n")

    # Step 4: Connect to ES if needed (to fetch org IDs or insert data)
    es_client = None
    org_ids = []

    if output_mode in ["local_es", "remote_es"]:
        try:
            if output_mode == "local_es":
                print("Connecting to local Elasticsearch instance...")
                es_client = get_es_client_from_env()
                print("✓ Connected to local Elasticsearch\n")
            else:  # remote_es
                print("Connecting to remote Elasticsearch via Azure Key Vault...")
                es_client = get_es_client_from_akv()
                print("✓ Connected to remote Elasticsearch\n")

            print("Creating indices with mappings...")
            create_indices(es_client, index_names)
            print()

            org_ids = fetch_organization_ids(es_client)
        except Exception as e:
            print(f"\n❌ Failed to connect to Elasticsearch: {e}")
            if output_mode == "local_es":
                print(
                    "Please check your .env file "
                    "(AKV_ES_URL, AKV_ES_USER, AKV_ES_PASSWORD)."
                )
            else:
                print("Please check your .env configuration and Azure credentials.")
            return
    else:
        print("⚠️  Running in file-only mode. Organization IDs will be empty.\n")

    # Step 5: Extract claims data for matching
    print("=" * 70)
    print("Extracting claims data for matching charges...")
    print("=" * 70 + "\n")
    # Pass ES client if available to query directly, otherwise fallback to file
    claims_data = extract_claims_data(es_client if es_client else None)
    print()

    # Step 6: Load schemas and extract enum values
    print("Loading schemas and extracting enum values...")
    print("=" * 70 + "\n")
    schemas_enums = load_schema_enums()
    print()

    # Step 7: Generate all data
    payers = generate_payers(NUM_PAYERS)
    payer_ids = [p["id"] for p in payers]

    contracts = generate_contracts(NUM_CONTRACTS, payer_ids, org_ids)

    standard_charges = generate_standard_charges(
        contracts, NUM_STANDARD_CHARGES_PER_CONTRACT, schemas_enums, claims_data
    )
    modifiers = generate_modifiers(
        contracts,
        NUM_MODIFIERS_PER_CONTRACT_MIN,
        NUM_MODIFIERS_PER_CONTRACT_MAX,
        schemas_enums,
    )
    provisions = generate_provisions(
        contracts,
        NUM_PROVISIONS_PER_CONTRACT_MIN,
        NUM_PROVISIONS_PER_CONTRACT_MAX,
        schemas_enums,
    )

    data_map = {
        "truepay_payers": payers,
        "truepay_contracts": contracts,
        "contract_standard_charges": standard_charges,
        "contract_modifiers": modifiers,
        "contract_provisions": provisions,
    }

    # Step 6: Save or insert data
    print("\n" + "=" * 70)
    if output_mode == "file":
        print("Saving data to JSON files...")
        print("=" * 70 + "\n")
        save_to_json_files(data_map, index_names)
        print(f"\n✅ All data saved to './{OUTPUT_DIR}' directory")
    else:  # local_es or remote_es
        es_type = "local" if output_mode == "local_es" else "remote"
        print(f"Inserting data to {es_type} Elasticsearch...")
        print("=" * 70 + "\n")
        if es_client is not None:
            insert_to_elasticsearch(es_client, data_map, index_names)
            print(f"\n✅ All data inserted to {es_type} Elasticsearch")
        else:
            print("\n❌ ES client is None, cannot insert data")

    print("\n" + "=" * 70)
    print("Generation complete!")
    print("=" * 70)

    # Show index names to add to service-ux-api-client's .env
    print("\n" + "=" * 70)
    print("📋 Add these variables to service-ux-api-client's .env file:")
    print("=" * 70)
    print(f"TRUEPAY_CONTRACTS_INDEX='{index_names['truepay_contracts']}'")
    print(f"TRUEPAY_PAYERS_INDEX='{index_names['truepay_payers']}'")
    print(f"CONTRACT_PROVISIONS_INDEX='{index_names['contract_provisions']}'")
    print(f"CONTRACT_MODIFIERS_INDEX='{index_names['contract_modifiers']}'")
    print(
        f"CONTRACT_STANDARD_CHARGES_INDEX='{index_names['contract_standard_charges']}'"
    )
    print("=" * 70)


if __name__ == "__main__":
    main()
