import os
import logging
import urllib3
import re
from elasticsearch import Elasticsearch
from dotenv import load_dotenv

# Disable warnings for insecure requests
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

load_dotenv()

# ES Configuration
ES_HOST = os.getenv("ES_HOST", "https://localhost:9200")
ES_USER = os.getenv("ES_USER", "elastic")
ES_PASSWORD = os.getenv("ES_PASSWORD")
CACHE_INDEX_NAME = "plan_mappings"


def normalize_plan_name(name: str) -> str:
    """
    Normalizes a plan name by lowercasing, removing special characters, and collapsing whitespace.
    """
    if not name:
        return ""
    name = name.lower()
    # Remove all non-alphanumeric characters except spaces
    name = re.sub(r"[^a-z0-9 ]", "", name)
    # Collapse multiple spaces and strip
    name = " ".join(name.split())
    return name


def get_es_client():
    es_kwargs = {"hosts": [ES_HOST], "verify_certs": False}
    if ES_USER and ES_PASSWORD:
        es_kwargs["basic_auth"] = (ES_USER, ES_PASSWORD)
    return Elasticsearch(**es_kwargs)


def create_cache_index(es):
    if es.indices.exists(index=CACHE_INDEX_NAME):
        return

    mapping = {
        "mappings": {
            "properties": {
                "raw_plan_name": {"type": "keyword"},
                "normalized_plan_name": {"type": "keyword"},
                "payer_number_id": {"type": "keyword"},
                "insurance_type_code": {"type": "keyword"},
                "plan_id": {"type": "keyword"},
                "plan_name": {"type": "keyword"},
                "score": {"type": "float"},
                "status": {"type": "keyword"},
                "timestamp": {"type": "date"},
                "metadata": {"type": "object", "enabled": True},
            }
        }
    }
    es.indices.create(index=CACHE_INDEX_NAME, body=mapping)
    logging.info(f"Created cache index {CACHE_INDEX_NAME}.")


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    es = get_es_client()
    create_cache_index(es)
