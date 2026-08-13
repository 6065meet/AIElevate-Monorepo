"""Find organizations that have no connection to a data source.

Use for debugging and cleanup.
"""

import os

from azure.identity import DefaultAzureCredential
from azure.keyvault.secrets import SecretClient
from dotenv import load_dotenv
from elasticsearch import Elasticsearch, helpers

# -------------------------
# Load .env at startup
# -------------------------

load_dotenv()  # Loads .env into environment variables


# -------------------------
# 1. Key Vault helpers
# -------------------------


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
    """Load ES connection info (URI/user/pass) from Azure Key Vault."""
    kv = get_kv_client()

    host = os.environ.get("AKV_ES_URL", "")

    if not host:
        raise RuntimeError(
            "AKV_ES_URL is missing. Set it in .env or environment variables."
        )

    es_user = kv.get_secret("es-user").value
    es_password = kv.get_secret("es-password").value

    if not es_user or not es_password:
        raise RuntimeError("Missing required ES credentials in Key Vault")

    return Elasticsearch(
        hosts=[host],
        basic_auth=(es_user, es_password),
        # Legit to skip cert verification in that script and mainly because
        # it can be used with a portforwarded ES instance on a different domain.
        verify_certs=False,
    )


# -------------------------
# 2. Business logic
# -------------------------


def load_existing_connection_ids(es: Elasticsearch, connections_index: str) -> set[str]:
    """Load all connection IDs from the connections index."""
    connection_ids: set[str] = set()

    query = {
        "query": {"match_all": {}},
        "_source": ["id"],
    }

    for doc in helpers.scan(es, index=connections_index, query=query):
        conn_id = doc.get("_source", {}).get("id")
        if conn_id:
            connection_ids.add(conn_id)

    print(f"Loaded {len(connection_ids)} connection ids from '{connections_index}'")
    return connection_ids


def find_orphan_organizations(
    es: Elasticsearch,
    organizations_index: str,
    existing_connection_ids: set[str],
) -> list[dict]:
    """Find orgs that have a connection_id but the connection does not exist."""
    orphans: list[dict] = []

    query = {
        "query": {
            "bool": {
                "must": [
                    {"exists": {"field": "connection_id"}},
                    {"term": {"status": "error"}},
                ]
            }
        }
    }

    for doc in helpers.scan(es, index=organizations_index, query=query):
        src = doc.get("_source", {})
        conn_id = src.get("connection_id")

        if conn_id and conn_id not in existing_connection_ids:
            orphans.append(doc)

    print(f"Found {len(orphans)} orphan organizations in '{organizations_index}'")
    return orphans


def main():
    """Start program."""
    organizations_index = "organizations"
    connections_index = "connections"

    es = get_es_client_from_akv()
    existing_connection_ids = load_existing_connection_ids(es, connections_index)
    orphan_orgs = find_orphan_organizations(
        es, organizations_index, existing_connection_ids
    )

    for doc in orphan_orgs:
        src = doc["_source"]
        print(
            f"- org_id={doc['_id']} | name={src.get('name')} "
            f"| connection_id={src.get('connection_id')} (orphan)"
        )


if __name__ == "__main__":
    main()
