"""Athena connection compatibility imports for denied-claims phase 1."""

from __future__ import annotations

from library_ai_athena_api import AthenaApiClient
from library_ai_auth import OAuthClientCredentialsAuth

from app.utils.athena_client_factory import (
    AthenaClientBundle,
    AthenaClientFactory,
    AthenaConnectionConfigurationError,
    AthenaConnectionResolver,
    AthenaConnectionSettings,
)

__all__ = [
    "AthenaApiClient",
    "AthenaClientBundle",
    "AthenaClientFactory",
    "AthenaConnectionConfigurationError",
    "AthenaConnectionResolver",
    "AthenaConnectionSettings",
    "OAuthClientCredentialsAuth",
]
