import os
import logging
import urllib3
from typing import List, Optional

from haystack import component
from haystack.dataclasses import Document
from elasticsearch import Elasticsearch
from ...models import AugmentedQuery

# Disable warnings for insecure requests
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

logger = logging.getLogger(__name__)


@component
class CARRetriever:
    """
    A Haystack component that performs hybrid search (BM25 + Regex) against
    the augmented plan corpus in Elasticsearch.
    """

    def __init__(
        self,
        es_host: Optional[str] = None,
        es_user: Optional[str] = None,
        es_password: Optional[str] = None,
        index_name: str = "policybot_plan_augmented_corpus",
        top_k: int = 5,
    ):
        self.es_host = es_host or os.getenv("ES_HOST", "https://localhost:9200")
        self.es_user = es_user or os.getenv("ES_USER")
        self.es_password = es_password or os.getenv("ES_PASSWORD")
        self.index_name = index_name
        self.top_k = top_k

        es_kwargs = {"hosts": [self.es_host], "verify_certs": False}
        if self.es_user and self.es_password:
            es_kwargs["basic_auth"] = (self.es_user, self.es_password)
        self.es = Elasticsearch(**es_kwargs)

    @component.output_types(documents=List[Document])
    def run(
        self,
        augmented_query: Optional[AugmentedQuery] = None,
        raw_plan_name: Optional[str] = None,
        payer_number_id: Optional[str] = None,
        insurance_type_code: Optional[str] = None,
    ):
        """
        Performs hybrid search in Elasticsearch.
        """
        if not raw_plan_name or not augmented_query:
            return {"documents": []}

        try:
            # Construct the query text
            query_text = f"{raw_plan_name} {payer_number_id or ''} {insurance_type_code or ''} {augmented_query.definition} {' '.join(augmented_query.keywords)}"

            # Build the Elasticsearch query
            # 70% Semantic (Match), 30% Regex (Should clauses)

            must_clauses = [
                {"match": {"doc_text": {"query": query_text, "boost": 0.7}}}
            ]

            # Add filters for specific fields if they exist in the master corpus (optional)
            # For now, we'll just include them in the query_text for semantic matching.

            should_clauses = []
            if augmented_query.regex_positive:
                should_clauses.append(
                    {
                        "regexp": {
                            "doc_text": {
                                "value": augmented_query.regex_positive.lower(),
                                "boost": 0.3,
                                "case_insensitive": True,
                            }
                        }
                    }
                )

            query_body = {
                "size": self.top_k,
                "query": {"bool": {"must": must_clauses, "should": should_clauses}},
            }

            try:
                resp = self.es.search(index=self.index_name, body=query_body)
            except Exception as e:
                logger.warning(
                    f"Elasticsearch regexp search failed, retrying with semantic only: {e}"
                )
                # Fallback: Remove the should_clauses (which contain the regex) and retry
                query_body["query"]["bool"].pop("should", None)
                resp = self.es.search(index=self.index_name, body=query_body)

            hits = resp.get("hits", {}).get("hits", [])

            documents = []
            for hit in hits:
                source = hit["_source"]
                # Map ES hit to Haystack Document
                doc = Document(
                    id=hit["_id"],
                    content=source["doc_text"],
                    meta={
                        "plan_name": source["original_name"],
                        "plan_id": source["original_id"],
                        "score": hit["_score"],
                        "original": source["original"],
                        "augmented": source["augmented"],
                    },
                    score=hit["_score"],
                )
                documents.append(doc)

            return {"documents": documents}
        except Exception as e:
            logger.error(f"CARRetriever.run failed: {e}")
            return {"documents": []}
