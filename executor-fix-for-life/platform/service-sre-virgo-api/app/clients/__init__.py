"""Init file for clients module."""

from app.clients.azure_apim_client import AzureAPIMClient, get_apim_client
from app.clients.virgo_data_client import VirgoDataClient, get_virgo_data_client

__all__ = [
    "AzureAPIMClient",
    "get_apim_client",
    "VirgoDataClient",
    "get_virgo_data_client",
]
