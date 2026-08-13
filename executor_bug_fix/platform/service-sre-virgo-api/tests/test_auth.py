"""Tests for authentication endpoints."""

import base64
import hashlib
from unittest.mock import MagicMock, patch
from urllib.parse import urlparse

import pytest
from fastapi import HTTPException, status

from app.api.v1.endpoints.auth import (
    exchange_code_for_tokens,
    extract_user_info,
    fetch_jwks,
    find_signing_key,
    generate_pkce_pair,
    validate_id_token,
    verify_token_non_production,
)


def test_auth_login(client):
    """Test login endpoint redirects to Microsoft."""
    response = client.get("/auth/login", follow_redirects=False)
    assert response.status_code == status.HTTP_307_TEMPORARY_REDIRECT
    
    # Verify redirect URL points to Microsoft
    location = response.headers.get("location")
    assert location is not None
    parsed_url = urlparse(location)
    assert parsed_url.hostname == "login.microsoftonline.com"
    assert "code_challenge" in location
    assert "state" in location
    
    # Verify temp session cookie is set
    assert "temp_session_id" in response.cookies


def test_auth_callback_missing_code(client):
    """Test callback endpoint with missing code redirects with error."""
    response = client.get("/auth/callback", follow_redirects=False)
    assert response.status_code == status.HTTP_307_TEMPORARY_REDIRECT
    
    # Should redirect to login with error parameter
    location = response.headers.get("location")
    assert "error=missing_code" in location


def test_auth_callback_missing_code_verifier(client):
    """Test callback endpoint with missing temp session redirects with error."""
    response = client.get("/auth/callback?code=test_code", follow_redirects=False)
    assert response.status_code == status.HTTP_307_TEMPORARY_REDIRECT
    
    # Should redirect to login with error parameter
    location = response.headers.get("location")
    assert "error=missing_state" in location


def test_auth_callback_with_error(client):
    """Test callback endpoint with OAuth error redirects."""
    response = client.get(
        "/auth/callback?error=access_denied",
        follow_redirects=False
    )
    assert response.status_code == status.HTTP_307_TEMPORARY_REDIRECT
    
    # Should redirect to login with error parameter
    location = response.headers.get("location")
    assert "error=access_denied" in location


def test_auth_logout(client):
    """Test logout endpoint."""
    response = client.get("/auth/logout")
    assert response.status_code == status.HTTP_200_OK
    data = response.json()
    assert "message" in data


def test_get_current_user_no_session(client):
    """Test getting current user without session."""
    response = client.get("/auth/me")
    assert response.status_code == status.HTTP_401_UNAUTHORIZED


def test_get_current_user_invalid_session(client):
    """Test getting current user with invalid session."""
    response = client.get("/auth/me", cookies={"session_id": "invalid-session-id"})
    assert response.status_code == status.HTTP_401_UNAUTHORIZED


# PKCE Helper Function Tests


def test_generate_pkce_pair():
    """Test PKCE pair generation."""
    code_verifier, code_challenge = generate_pkce_pair()
    
    # Verify code_verifier format
    assert isinstance(code_verifier, str)
    assert len(code_verifier) >= 43
    assert len(code_verifier) <= 128
    
    # Verify code_challenge is SHA256 hash of verifier
    expected_challenge = base64.urlsafe_b64encode(
        hashlib.sha256(code_verifier.encode('utf-8')).digest()
    ).decode('utf-8').rstrip('=')
    
    assert code_challenge == expected_challenge


def test_generate_pkce_pair_uniqueness():
    """Test that PKCE pairs are unique."""
    pair1 = generate_pkce_pair()
    pair2 = generate_pkce_pair()
    
    assert pair1[0] != pair2[0]
    assert pair1[1] != pair2[1]


# Token Exchange Tests


@pytest.mark.asyncio
async def test_exchange_code_for_tokens_success():
    """Test successful token exchange."""
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = {
        "access_token": "test_access_token",
        "id_token": "test_id_token",
        "token_type": "Bearer",
    }
    
    with patch("httpx.AsyncClient.post", return_value=mock_response):
        result = await exchange_code_for_tokens("test_code", "test_verifier")
        
        assert "access_token" in result
        assert "id_token" in result
        assert result["access_token"] == "test_access_token"


@pytest.mark.asyncio
async def test_exchange_code_for_tokens_failure():
    """Test failed token exchange."""
    mock_response = MagicMock()
    mock_response.status_code = 400
    mock_response.text = "Invalid code"
    
    with patch("httpx.AsyncClient.post", return_value=mock_response):
        with pytest.raises(HTTPException) as exc_info:
            await exchange_code_for_tokens("invalid_code", "test_verifier")
        
        assert exc_info.value.status_code == status.HTTP_401_UNAUTHORIZED


# JWKS Tests


@pytest.mark.asyncio
async def test_fetch_jwks_success():
    """Test successful JWKS fetch."""
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = {
        "keys": [
            {"kid": "key1", "kty": "RSA"},
            {"kid": "key2", "kty": "RSA"},
        ]
    }
    
    with patch("httpx.AsyncClient.get", return_value=mock_response):
        result = await fetch_jwks("test-tenant-id")
        
        assert "keys" in result
        assert len(result["keys"]) == 2


@pytest.mark.asyncio
async def test_fetch_jwks_failure():
    """Test failed JWKS fetch."""
    mock_response = MagicMock()
    mock_response.status_code = 500
    
    with patch("httpx.AsyncClient.get", return_value=mock_response):
        with pytest.raises(HTTPException) as exc_info:
            await fetch_jwks("test-tenant-id")
        
        assert exc_info.value.status_code == status.HTTP_502_BAD_GATEWAY


def test_find_signing_key_success():
    """Test finding signing key by kid."""
    jwks = {
        "keys": [
            {"kid": "key1", "kty": "RSA", "n": "test1"},
            {"kid": "key2", "kty": "RSA", "n": "test2"},
        ]
    }
    
    result = find_signing_key(jwks, "key2")
    assert result["kid"] == "key2"
    assert result["n"] == "test2"


def test_find_signing_key_not_found():
    """Test signing key not found."""
    jwks = {
        "keys": [
            {"kid": "key1", "kty": "RSA"},
        ]
    }
    
    with pytest.raises(HTTPException) as exc_info:
        find_signing_key(jwks, "nonexistent_key")
    
    assert exc_info.value.status_code == status.HTTP_401_UNAUTHORIZED


# JWT Validation Tests


def test_verify_token_non_production_valid():
    """Test JWT verification in non-production environment."""
    from app.core.config import settings
    
    # Mock token with valid structure
    mock_claims = {
        "iss": f"https://login.microsoftonline.com/{settings.entra_tenant_id}/v2.0",
        "aud": settings.entra_client_id,
        "sub": "test-subject",
        "email": "test@example.com",
    }
    
    with patch("jose.jwt.decode", return_value=mock_claims):
        result = verify_token_non_production("mock_token")
        
        assert result == mock_claims
        assert result["email"] == "test@example.com"


def test_verify_token_non_production_invalid_issuer():
    """Test JWT verification with invalid issuer."""
    mock_claims = {
        "iss": "https://wrong-issuer.com",
        "aud": "test-audience",
        "sub": "test-subject",
    }
    
    with patch("jose.jwt.decode", return_value=mock_claims):
        with pytest.raises(HTTPException) as exc_info:
            verify_token_non_production("mock_token")
        
        assert exc_info.value.status_code == status.HTTP_401_UNAUTHORIZED
        assert "issuer" in exc_info.value.detail.lower()


def test_verify_token_non_production_invalid_audience_string():
    """Test JWT verification with invalid audience (string format)."""
    from app.core.config import settings
    
    mock_claims = {
        "iss": f"https://login.microsoftonline.com/{settings.entra_tenant_id}/v2.0",
        "aud": "wrong-audience",
        "sub": "test-subject",
    }
    
    with patch("jose.jwt.decode", return_value=mock_claims):
        with pytest.raises(HTTPException) as exc_info:
            verify_token_non_production("mock_token")
        
        assert exc_info.value.status_code == status.HTTP_401_UNAUTHORIZED
        assert "audience" in exc_info.value.detail.lower()


def test_verify_token_non_production_invalid_audience_list():
    """Test JWT verification with invalid audience (list format)."""
    from app.core.config import settings
    
    mock_claims = {
        "iss": f"https://login.microsoftonline.com/{settings.entra_tenant_id}/v2.0",
        "aud": ["wrong-audience-1", "wrong-audience-2"],
        "sub": "test-subject",
    }
    
    with patch("jose.jwt.decode", return_value=mock_claims):
        with pytest.raises(HTTPException) as exc_info:
            verify_token_non_production("mock_token")
        
        assert exc_info.value.status_code == status.HTTP_401_UNAUTHORIZED


def test_verify_token_non_production_valid_audience_list():
    """Test JWT verification with valid audience in list format."""
    from app.core.config import settings
    
    mock_claims = {
        "iss": f"https://login.microsoftonline.com/{settings.entra_tenant_id}/v2.0",
        "aud": ["other-audience", settings.entra_client_id, "another-audience"],
        "sub": "test-subject",
    }
    
    with patch("jose.jwt.decode", return_value=mock_claims):
        result = verify_token_non_production("mock_token")
        assert result == mock_claims


# User Info Extraction Tests


def test_extract_user_info_with_email():
    """Test extracting user info with email claim."""
    claims = {
        "email": "test@example.com",
        "name": "Test User",
        "sub": "test-subject",
    }
    
    email, name = extract_user_info(claims)
    assert email == "test@example.com"
    assert name == "Test User"


def test_extract_user_info_with_preferred_username():
    """Test extracting user info with preferred_username instead of email."""
    claims = {
        "preferred_username": "test@example.com",
        "name": "Test User",
        "sub": "test-subject",
    }
    
    email, name = extract_user_info(claims)
    assert email == "test@example.com"
    assert name == "Test User"


def test_extract_user_info_without_name():
    """Test extracting user info without name claim."""
    claims = {
        "email": "test@example.com",
        "sub": "test-subject",
    }
    
    email, name = extract_user_info(claims)
    assert email == "test@example.com"
    assert name == "Unknown User"


def test_extract_user_info_missing_email():
    """Test extracting user info without email claim."""
    claims = {
        "name": "Test User",
        "sub": "test-subject",
    }
    
    with pytest.raises(HTTPException) as exc_info:
        extract_user_info(claims)
    
    assert exc_info.value.status_code == status.HTTP_401_UNAUTHORIZED
    assert "email" in exc_info.value.detail.lower()


# Integration Tests


@pytest.mark.asyncio
async def test_validate_id_token_non_production():
    """Test validate_id_token in non-production environment."""
    from app.core.config import settings
    
    mock_claims = {
        "iss": f"https://login.microsoftonline.com/{settings.entra_tenant_id}/v2.0",
        "aud": settings.entra_client_id,
        "sub": "test-subject",
        "email": "test@example.com",
    }
    
    with (
        patch("app.api.v1.endpoints.auth.settings.environment", "development"),
        patch("jose.jwt.decode", return_value=mock_claims),
    ):
        result = await validate_id_token("mock_token")
        
        assert result == mock_claims

