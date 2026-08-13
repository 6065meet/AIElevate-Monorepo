"""Shared API Client for connection reuse across the gateway using common library."""

from library_ai_api_client.api_client import APIClient

from app.core.config import settings


# Create configured API client instances for different services
def get_claims_analytics_service_client():
    """Get API client for claims analytics service."""
    return APIClient(base_url=settings.CLAIMS_ANALYTICS_SERVICE_URL)


def get_data_service_client():
    """Get API client for data service."""
    return APIClient(base_url=settings.DATA_SERVICE_URL)


def get_llm_service_client():
    """Get API client for LLM service."""
    return APIClient(base_url=settings.LLM_SERVICE_URL)


def get_connection_manager_service_client():
    """Get API client for connection manager service."""
    return APIClient(base_url=settings.CONNECTION_MANAGER_SERVICE_URL)


def get_claim_service_client():
    """Get API client for claim service."""
    return APIClient(base_url=settings.CLAIM_SERVICE_URL)


def get_dify_manager_service_client():
    """Get API client for Dify manager service."""
    return APIClient(base_url=settings.DIFY_MANAGER_SERVICE_URL)

def get_workflow_service_client():
    """Get API client for workflow service."""
    return APIClient(base_url=settings.WORKFLOW_SERVICE_URL)


# Generic client for services without predefined URLs
def create_service_client(base_url: str):
    """Create API client for a service with the given base URL.

    Args:
        base_url (str): The base URL for the service

    Returns:
        APIClient: Configured API client instance

    """
    return APIClient(base_url=base_url)
