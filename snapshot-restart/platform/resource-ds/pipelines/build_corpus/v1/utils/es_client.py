import os
import logging
from elasticsearch import Elasticsearch
from typing import Optional

logger = logging.getLogger(__name__)


def get_es_client(
    host: Optional[str] = None,
    user: Optional[str] = None,
    password: Optional[str] = None,
    verify_certs: bool = False,
) -> Elasticsearch:
    """
    Creates and returns an Elasticsearch client.

    Args:
        host: The Elasticsearch host URL. Defaults to ES_HOST environment variable.
        user: The Elasticsearch username. Defaults to ES_USER environment variable.
        password: The Elasticsearch password. Defaults to ES_PASSWORD environment variable.
        verify_certs: Whether to verify SSL certificates. Defaults to False.

    Returns:
        An Elasticsearch client instance.
    """
    es_host = host or os.getenv("ES_HOST", "https://localhost:9200")
    es_user = user or os.getenv("ES_USER")
    es_password = password or os.getenv("ES_PASSWORD")

    es_kwargs = {"hosts": [es_host], "verify_certs": verify_certs}
    if es_user and es_password:
        es_kwargs["basic_auth"] = (es_user, es_password)

    logger.info(f"Connecting to Elasticsearch at {es_host}")
    return Elasticsearch(**es_kwargs)
