"""Utilities for ICD-10 analysis, including ES retrieval and FY resolution."""

import os
import logging
from datetime import datetime
from typing import List, Dict, Any, Optional

from elasticsearch import Elasticsearch

logger = logging.getLogger(__name__)


def get_es_client() -> Elasticsearch:
    """Helper to get ES client from environment variables."""
    host = os.getenv("ES_HOST", "https://localhost:9200")
    user = os.getenv("ES_USER")
    password = os.getenv("ES_PASSWORD")

    es_kwargs = {"hosts": [host], "verify_certs": False}
    if user and password:
        es_kwargs["basic_auth"] = (user, password)
    return Elasticsearch(**es_kwargs)


def resolve_fiscal_year(date_of_service: str) -> str:
    """
    Resolve the ICD-10 Fiscal Year (FY) based on the date of service.
    The fiscal year starts on October 1st of the previous calendar year.
    Example: 2026-01-14 -> FY2026, 2025-10-01 -> FY2026.
    """
    try:
        # Expected format: YYYY-MM-DD
        dt = datetime.fromisoformat(date_of_service)
        if dt.month >= 10:
            return str(dt.year + 1)
        return str(dt.year)
    except (ValueError, TypeError):
        # Fallback to current year if invalid
        logger.warning(
            f"Invalid date_of_service: {date_of_service}, defaulting to current year."
        )
        now = datetime.now()
        if now.month >= 10:
            return str(now.year + 1)
        return str(now.year)


class ICD10ESClient:
    """Specialized client for retrieving ICD-10 metadata from Elasticsearch."""

    def __init__(self, es: Optional[Elasticsearch] = None):
        self.es = es or get_es_client()

    def fetch_codes(self, codes: List[str], fy: str) -> List[Dict[str, Any]]:
        """Retrieve code records from icd10_codes_fy{fy} index."""
        index_name = f"icd10_codes_fy{fy}"
        try:
            # Clean codes for lookup
            clean_codes = [c.replace(".", "").upper() for c in codes]
            query = {"query": {"terms": {"code.keyword": clean_codes}}}
            res = self.es.search(index=index_name, body=query, size=len(codes) * 2)
            return [hit["_source"] for hit in res["hits"]["hits"]]
        except Exception as e:
            logger.error(f"Error fetching codes from {index_name}: {e}")
            return []

    def fetch_rules(self, categories: List[str], fy: str) -> List[Dict[str, Any]]:
        """Retrieve rules from icd10_rules_fy{fy} for given category prefixes.

        requires_7th_char rules are keyed by category3.
        Exclusion/sequencing rules are keyed by from_scope (the anchor_code).
        Both fields must be queried to retrieve all applicable rules.
        """
        index_name = f"icd10_rules_fy{fy}"
        if not categories:
            return []
        try:
            upper_cats = [c.upper() for c in categories]
            query = {
                "query": {
                    "bool": {
                        "should": [
                            {"terms": {"category3.keyword": upper_cats}},
                            {"terms": {"from_scope.keyword": upper_cats}},
                        ],
                        "minimum_should_match": 1,
                    }
                }
            }
            res = self.es.search(index=index_name, body=query, size=500)
            return [hit["_source"] for hit in res["hits"]["hits"]]
        except Exception as e:
            logger.error(f"Error fetching rules from {index_name}: {e}")
            return []

    def fetch_notes(self, note_ids: List[str], fy: str) -> List[Dict[str, Any]]:
        """Retrieve note text from icd10_notes_fy{fy} index."""
        index_name = f"icd10_notes_fy{fy}"
        if not note_ids:
            return []
        try:
            query = {"query": {"terms": {"note_id.keyword": note_ids}}}
            res = self.es.search(index=index_name, body=query, size=len(note_ids))
            return [hit["_source"] for hit in res["hits"]["hits"]]
        except Exception as e:
            logger.error(f"Error fetching notes from {index_name}: {e}")
            return []
