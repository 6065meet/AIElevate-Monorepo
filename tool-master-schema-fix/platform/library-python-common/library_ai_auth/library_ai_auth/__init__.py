"""Package containing OAuth2 client credentials authentication handler."""

from library_ai_auth.oauth_client_credentials import (
    OAuthClientCredentialsAuth,
    check_scopes,
)

__all__ = ["OAuthClientCredentialsAuth", "check_scopes"]
