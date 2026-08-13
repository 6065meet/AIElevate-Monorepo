import os
import json
import logging
import urllib3
from elasticsearch import Elasticsearch, helpers
from dotenv import load_dotenv

# Disable warnings for insecure requests (verify_certs=False)
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

load_dotenv()

# ES Configuration
ES_HOST = os.getenv("ES_HOST", "https://localhost:9200")
ES_USER = os.getenv("ES_USER", "elastic")
ES_PASSWORD = os.getenv("ES_PASSWORD")
INDEX_NAME = "policybot_plan_augmented_corpus"


def get_es_client():
    es_kwargs = {"hosts": [ES_HOST], "verify_certs": False}
    if ES_USER and ES_PASSWORD:
        es_kwargs["basic_auth"] = (ES_USER, ES_PASSWORD)
    return Elasticsearch(**es_kwargs)


def create_index(es):
    if es.indices.exists(index=INDEX_NAME):
        logging.info(f"Index {INDEX_NAME} already exists. Deleting and recreating...")
        es.indices.delete(index=INDEX_NAME)

    mapping = {
        "mappings": {
            "properties": {
                "original_name": {"type": "keyword"},
                "original_id": {"type": "keyword"},
                "doc_text": {
                    "type": "text",
                    "analyzer": "standard",
                    "fields": {"keyword": {"type": "keyword", "ignore_above": 256}},
                },
                "category": {"type": "keyword"},
                "augmented": {
                    "properties": {
                        "description": {"type": "text"},
                        "keywords": {"type": "text"},
                        "category": {"type": "keyword"},
                    }
                },
                "original": {"type": "object", "enabled": True},
            }
        }
    }
    es.indices.create(index=INDEX_NAME, body=mapping)
    logging.info(f"Created index {INDEX_NAME}.")


def index_data(es, corpus_path):
    if not os.path.exists(corpus_path):
        logging.error(f"Corpus file not found at {corpus_path}")
        return

    with open(corpus_path, "r") as f:
        corpus = json.load(f)

    actions = []
    for item in corpus:
        doc = {
            "_index": INDEX_NAME,
            "_id": item["original"]["id"],
            "original_name": item["original"]["name"],
            "original_id": item["original"]["id"],
            "doc_text": item["doc_text"],
            "category": item["augmented"].get("category", "OTHER"),
            "augmented": item["augmented"],
            "original": item["original"],
        }
        actions.append(doc)

    helpers.bulk(es, actions)
    logging.info(f"Indexed {len(actions)} documents into {INDEX_NAME}.")


if __name__ == "__main__":
    logging.basicConfig(
        level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s"
    )
    es = get_es_client()
    create_index(es)
    index_data(es, "scratch/car_engine_plan_mapping/corpus_augmented.json")
