"""ClaimRetrieval Haystack component for fetching claim data.

This component fetches claim data from Elasticsearch and builds a standardized
working memory structure for downstream components.
"""

import json
import logging
import os
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
from elasticsearch import Elasticsearch
from haystack import component

from .utils import (
    build_es_query,
    build_working_memory,
)

load_dotenv(override=True)

logger = logging.getLogger(__name__)


@component
class ClaimRetrieval:
    """Fetches claim data from Elasticsearch and builds working memory.
    
    This component performs two main tasks:
    1. Fetches claim document from Elasticsearch by business claim number
    2. Builds a standardized working memory structure for downstream components
    """

    def __init__(
        self,
        es_host: Optional[str] = None,
        es_user: Optional[str] = None,
        es_password: Optional[str] = None,
        baseline_index: Optional[str] = None,
    ):
        """Initialize ClaimRetrieval component.
        
        Args:
            es_host: Elasticsearch endpoint (default from ES_HOST env var)
            es_user: ES username (default from ES_USER env var)
            es_password: ES password (default from ES_PASSWORD env var)
            baseline_index: Index name for claims (default from BASELINE_INDEX env var)
        """
        self.es_host = es_host or os.getenv("ES_HOST", "https://localhost:9200")
        self.es_user = es_user or os.getenv("ES_USER")
        self.es_password = es_password or os.getenv("ES_PASSWORD")
        self.baseline_index = baseline_index or os.getenv("BASELINE_INDEX")

        # Initialize Elasticsearch client
        kwargs: Dict[str, Any] = {
            "hosts": [self.es_host],
            "verify_certs": False,
        }

        if self.es_user and self.es_password:
            kwargs["basic_auth"] = (self.es_user, self.es_password)

        self.es_client = Elasticsearch(**kwargs)
        logger.info(f"ClaimRetrieval initialized with index: {self.baseline_index}")

    @component.output_types(
        working_memory=Dict[str, Any],
        es_doc_id=str,
        error=Optional[str]
    )
    def run(self, claim_id_number: str) -> Dict[str, Any]:
        """Fetch claim data and build working memory.
        
        Args:
            claim_id_number: Business claim number (e.g., "2407217")
            
        Returns:
            Dict with:
                - working_memory: Structured claim data
                - es_doc_id: Elasticsearch document ID
                - error: None if successful, error message otherwise
        """
        try:
            # Step 1: Fetch claim from Elasticsearch
            logger.info(f"Fetching claim {claim_id_number} from {self.baseline_index}")
            
            query = build_es_query(claim_id_number)

            resp = self.es_client.search(index=self.baseline_index, body=query)
            hits = (resp.get("hits") or {}).get("hits") or []
            
            if not hits:
                error_msg = f"Claim {claim_id_number} not found in {self.baseline_index}"
                logger.error(error_msg)
                return {
                    "working_memory": {},
                    "es_doc_id": "",
                    "error": error_msg,
                }

            hit0 = hits[0]
            es_doc_id = hit0.get("_id", "")
            raw = hit0.get("_source") or {}
            raw_lower = {k.lower(): v for k, v in raw.items()}
            
            logger.info(f"Found claim document with ES ID: {es_doc_id}")

            # Step 2: Build working memory
            working_memory = build_working_memory(raw_lower)
            
            logger.info(f"Successfully built working memory for claim {claim_id_number}")
            
            return {
                "working_memory": working_memory,
                "es_doc_id": es_doc_id,
                "error": None,
            }

        except Exception as e:
            error_msg = f"ClaimRetrieval failed for {claim_id_number}: {str(e)}"
            logger.exception(error_msg)
            return {
                "working_memory": {},
                "es_doc_id": "",
                "error": error_msg,
            }
