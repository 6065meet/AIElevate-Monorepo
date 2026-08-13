"""Tests for authentication endpoints."""

from urllib.parse import urlparse

from fastapi import status


def test_auth_login(client):
    """Test login endpoint returns auth URL."""
    response = client.get("/auth/login")
    assert response.status_code == status.HTTP_200_OK
    data = response.json()
    assert "auth_url" in data
    parsed_url = urlparse(data["auth_url"])
    assert parsed_url.hostname == "login.microsoftonline.com"


def test_auth_callback_missing_code(client):
    """Test callback endpoint with missing code."""
    response = client.get("/auth/callback")
    assert response.status_code == status.HTTP_400_BAD_REQUEST


def test_auth_callback_with_error(client):
    """Test callback endpoint with OAuth error."""
    response = client.get("/auth/callback?error=access_denied")
    assert response.status_code == status.HTTP_401_UNAUTHORIZED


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
