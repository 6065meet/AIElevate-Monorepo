"""Main entry point for the Policy Ingestion Pipeline.

This script scans documents from Elasticsearch, processes them using the
PolicyIngestionComponent, and writes the results back to the index.
"""

import logging
import os
import json
import sys
from typing import Any, Dict, List

from elasticsearch import Elasticsearch
from elasticsearch.helpers import scan
from dotenv import load_dotenv

# Ensure the 'components' package is importable
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from components.policy_ingestion.component import PolicyIngestionComponent
from components.policy_ingestion.models import PolicyEnrichmentResult

load_dotenv()

# Configure Logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")


class PipelineRunner:
    def __init__(self):
        self.es_host = os.getenv("ES_HOST", "https://localhost:9200")
        self.es_user = os.getenv("ES_USER")
        self.es_password = os.getenv("ES_PASSWORD")
        self.es_index = os.getenv("BASELINE_INDEX", "dm_master_schema")
        
        # Connect to ES
        es_kwargs = {"hosts": [self.es_host], "verify_certs": False}
        if self.es_user and self.es_password:
            es_kwargs["basic_auth"] = (self.es_user, self.es_password)
        self.es = Elasticsearch(**es_kwargs)

        self.component = PolicyIngestionComponent()
        self.updated_doc_ids = []

    def update_document(self, doc_id: str, result: PolicyEnrichmentResult):
        """Writes the policy references back to ES."""
        try:
            # Structure: source['policy_bot_enrichment'] = [...]
            # Convert Pydantic models to dicts
            updates_dict = [u.model_dump() for u in result.updates]
            
            body = {
                "doc": {
                    "policy_bot_enrichment": updates_dict,
                    "policy_bot_enrichment_timestamp": "now"
                }
            }
            self.es.update(index=self.es_index, id=doc_id, body=body)
            self.updated_doc_ids.append(doc_id)
        except Exception as e:
            logging.error(f"Doc {doc_id}: Update failed: {e}")

    def run(self):
        logging.info("Warming up component...")
        self.component.warm_up()
        
        logging.info(f"Starting full scan of index '{self.es_index}'...")
        processed_count = 0
        
        try:
            # Use helpers.scan for efficient iteration over all documents
            doc_stream = scan(
                self.es,
                index=self.es_index,
                query={"query": {"match_all": {}}},
                scroll='5m',
                size=100
            )
            
            for hit in doc_stream:
                doc_id = hit["_id"]
                source = hit["_source"]
                
                # Run component
                output = self.component.run(doc_id=doc_id, source=source)
                result = output["result"]

                if result.updates:
                    self.update_document(doc_id, result)
                    logging.info(f"Doc {doc_id}: {result.message}")
                else:
                    # Optional: Log if needed, but keeping it quiet for no-op
                    pass

                processed_count += 1
                if processed_count % 100 == 0:
                    logging.info(f"Processed {processed_count} documents...")
                
        except Exception as e:
            logging.critical(f"Pipeline failed: {e}")
        finally:
            # Save progress
            try:
                with open("updated_docs.json", "w") as f:
                    json.dump(self.updated_doc_ids, f, indent=2)
                logging.info(f"Pipeline Stopped. Processed {processed_count} total documents. Updated {len(self.updated_doc_ids)} documents. IDs saved to updated_docs.json")
            except Exception as e:
                logging.error(f"Failed to save updated_docs.json: {e}")


if __name__ == "__main__":
    runner = PipelineRunner()
    runner.run()
