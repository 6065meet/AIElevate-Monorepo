import os
import logging
import urllib3
from typing import Optional

from haystack import component
from elasticsearch import Elasticsearch
from ...models import MappingResult
from ...utils.cache_utils import normalize_plan_name

# Disable warnings for insecure requests
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

logger = logging.getLogger(__name__)


@component
class MappingCache:
    """
    Checks if a mapping already exists in the Elasticsearch plan_mappings index.
    """

    def __init__(
        self,
        es_host: Optional[str] = None,
        es_user: Optional[str] = None,
        es_password: Optional[str] = None,
        index_name: str = "plan_mappings",
    ):
        self.es_host = es_host or os.getenv("ES_HOST", "https://localhost:9200")
        self.es_user = es_user or os.getenv("ES_USER")
        self.es_password = es_password or os.getenv("ES_PASSWORD")
        self.index_name = index_name

        es_kwargs = {"hosts": [self.es_host], "verify_certs": False}
        if self.es_user and self.es_password:
            es_kwargs["basic_auth"] = (self.es_user, self.es_password)
        self.es = Elasticsearch(**es_kwargs)

    @component.output_types(hit=MappingResult, miss=str)
    def run(
        self,
        raw_plan_name: str,
        payer_number_id: Optional[str] = None,
        insurance_type_code: Optional[str] = None,
    ):
        """
        Looks up the plan in the cache.
        Returns 'hit' if found, 'miss' if not.
        """
        normalized_name = normalize_plan_name(raw_plan_name)

        query = {
            "bool": {"must": [{"term": {"normalized_plan_name": normalized_name}}]}
        }

        if payer_number_id:
            query["bool"]["must"].append({"term": {"payer_number_id": payer_number_id}})
        if insurance_type_code:
            query["bool"]["must"].append(
                {"term": {"insurance_type_code": insurance_type_code}}
            )

        try:
            resp = self.es.search(index=self.index_name, query=query, size=1)
            hits = resp.get("hits", {}).get("hits", [])

            if hits:
                source = hits[0]["_source"]
                logger.info(f"Cache hit for '{raw_plan_name}'")
                return {
                    "hit": MappingResult(
                        plan_id=source.get("plan_id"),
                        plan_name=source.get("plan_name"),
                        score=source.get("score", 1.0),
                        status=source.get("status", "SUCCESS"),
                        raw_plan_name=raw_plan_name,
                        payer_number_id=payer_number_id,
                        insurance_type_code=insurance_type_code,
                        cached=True,
                    )
                }
        except Exception as e:
            logger.error(f"Cache lookup failed: {e}")

        return {"miss": raw_plan_name}

    def save_mapping(self, result: MappingResult):
        """
        Saves a new mapping to the cache.
        """
        try:
            doc = {
                "raw_plan_name": result.raw_plan_name,
                "normalized_plan_name": normalize_plan_name(result.raw_plan_name),
                "payer_number_id": result.payer_number_id,
                "insurance_type_code": result.insurance_type_code,
                "plan_id": result.plan_id,
                "plan_name": result.plan_name,
                "score": result.score,
                "status": result.status,
                "timestamp": result.timestamp.isoformat(),
                "cached": False,
            }
            self.es.index(index=self.index_name, document=doc)
            logger.info(f"Saved mapping for '{result.raw_plan_name}' to cache.")
        except Exception as e:
            logger.error(f"Failed to save mapping to cache: {e}")
