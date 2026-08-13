"""Dependencies for FastAPI routes."""

from fastapi import Depends, HTTPException

from app.managers.data_manager import DataManager
from app.managers.elastic_connection_manager import ecm
from app.services.akv_service import AKVService
from app.services.elastic_service import ElasticService


async def get_elastic_service() -> ElasticService:
    """Dependency to get the ElasticService; raises 503 if not ready."""
    if not ecm.is_ready():
        raise HTTPException(status_code=503, detail="Elasticsearch not configured")
    return ElasticService(ecm.client)


def get_data_manager(
    es: ElasticService = Depends(get_elastic_service),  # noqa: B008
) -> DataManager:
    """Dependency to get the DataManager."""
    return DataManager(es)


def get_akv_service() -> AKVService:
    """Dependency to get the AKVService (easy to override in tests)."""
    return AKVService()
