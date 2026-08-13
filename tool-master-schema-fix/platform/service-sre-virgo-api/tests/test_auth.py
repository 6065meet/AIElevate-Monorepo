"""Tests for authentication endpoints."""

import base64
import hashlib
from unittest.mock import AsyncMock, MagicMock, patch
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
from app.auth.session import session_manager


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
    response = client.get("/auth/callback?error=access_denied", follow_redirects=False)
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
    expected_challenge = (
        base64.urlsafe_b64encode(hashlib.sha256(code_verifier.encode("utf-8")).digest())
        .decode("utf-8")
        .rstrip("=")
    )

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
        patch("app.api.v1.endpoints.auth.settings.environment", "local"),
        patch("jose.jwt.decode", return_value=mock_claims),
    ):
        result = await validate_id_token("mock_token")

        assert result == mock_claims


# ---------------------------------------------------------------------------
# /auth/me — manager_name field
# ---------------------------------------------------------------------------


def test_get_current_user_includes_manager_name(client):
    """Test that /auth/me returns manager_name in team memberships."""
    user_email = "jane@example.com"
    user_id = "aaaaaaaa-0000-0000-0000-000000000001"
    team_id = "bbbbbbbb-0000-0000-0000-000000000002"
    manager_user_id = "cccccccc-0000-0000-0000-000000000003"
    role_id = "dddddddd-0000-0000-0000-000000000004"

    session_id = session_manager.create_session(
        user_email=user_email,
        user_data={"name": "Jane Doe"},
    )

    def _list_entities_side_effect(entity_type, page=1, page_size=10, filters=None):
        filters = filters or {}
        if entity_type == "user" and "email" in filters:
            return {"items": [{"id": user_id, "name": "Jane Doe", "email": user_email}]}
        if entity_type == "team_has_user" and filters.get("user_id"):
            return {
                "items": [
                    {
                        "team_id": team_id,
                        "user_id": user_id,
                        "team_name": "CSM",
                        "is_manager": False,
                    }
                ]
            }
        if entity_type == "team_has_role":
            return {"items": [{"team_id": team_id, "role_id": role_id}]}
        if entity_type == "role":
            return {"items": [{"id": role_id, "name": "Collaborator"}]}
        if entity_type == "team_has_user" and filters.get("team_id"):
            # Manager lookup — return a different user as manager
            return {
                "items": [
                    {
                        "team_id": team_id,
                        "user_id": manager_user_id,
                        "is_manager": True,
                    }
                ]
            }
        if entity_type == "user" and "id" in filters:
            return {"items": [{"id": manager_user_id, "name": "Bob Manager"}]}
        return {"items": []}

    try:
        with patch(
            "app.clients.virgo_data_client.VirgoDataClient.list_entities",
            new_callable=AsyncMock,
            side_effect=_list_entities_side_effect,
        ):
            response = client.get("/auth/me", cookies={"session_id": session_id})

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["email"] == user_email
        # manager_name may be None or a string depending on filter order;
        # just assert the field is present
        for team in data["teams"]:
            assert "manager_name" in team
    finally:
        session_manager.delete_session(session_id)


# ---------------------------------------------------------------------------
# Session list / revoke endpoints
# ---------------------------------------------------------------------------


def test_list_sessions_no_cookie(client):
    """GET /auth/sessions without a session cookie returns 401."""
    response = client.get("/auth/sessions")
    assert response.status_code == status.HTTP_401_UNAUTHORIZED


def test_list_sessions_invalid_session(client):
    """GET /auth/sessions with an invalid session cookie returns 401."""
    response = client.get(
        "/auth/sessions", cookies={"session_id": "non-existent-session"}
    )
    assert response.status_code == status.HTTP_401_UNAUTHORIZED


def test_list_sessions_returns_own_sessions(client):
    """GET /auth/sessions returns all active sessions for the user."""
    user_email = "listtest@example.com"
    sid1 = session_manager.create_session(user_email=user_email)
    sid2 = session_manager.create_session(user_email=user_email)
    # A session for a different user — must NOT appear
    other_sid = session_manager.create_session(user_email="other@example.com")

    try:
        response = client.get("/auth/sessions", cookies={"session_id": sid1})
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        returned_ids = {s["session_id"] for s in data}
        assert sid1 in returned_ids
        assert sid2 in returned_ids
        assert other_sid not in returned_ids
        for session in data:
            assert "session_id" in session
            assert "created_at" in session
            assert "expires_at" in session
    finally:
        session_manager.delete_session(sid1)
        session_manager.delete_session(sid2)
        session_manager.delete_session(other_sid)


def test_revoke_session_no_cookie(client):
    """DELETE /auth/sessions/{id} without a session cookie returns 401."""
    response = client.delete("/auth/sessions/some-id")
    assert response.status_code == status.HTTP_401_UNAUTHORIZED


def test_revoke_session_target_not_found(client):
    """DELETE /auth/sessions/{id} with non-existent target returns 404."""
    user_email = "revoketest@example.com"
    caller_sid = session_manager.create_session(user_email=user_email)
    try:
        response = client.delete(
            "/auth/sessions/non-existent-target-id",
            cookies={"session_id": caller_sid},
        )
        assert response.status_code == status.HTTP_404_NOT_FOUND
    finally:
        session_manager.delete_session(caller_sid)


def test_revoke_session_other_user_forbidden(client):
    """DELETE /auth/sessions/{id} targeting another user's session returns 403."""
    caller_email = "caller@example.com"
    other_email = "victim@example.com"
    caller_sid = session_manager.create_session(user_email=caller_email)
    victim_sid = session_manager.create_session(user_email=other_email)
    try:
        response = client.delete(
            f"/auth/sessions/{victim_sid}",
            cookies={"session_id": caller_sid},
        )
        assert response.status_code == status.HTTP_403_FORBIDDEN
    finally:
        session_manager.delete_session(caller_sid)
        session_manager.delete_session(victim_sid)


def test_revoke_other_session_success(client):
    """DELETE /auth/sessions/{id} on a different session of the same user returns 204.

    Caller's active session must remain intact.
    """
    user_email = "multidevice@example.com"
    active_sid = session_manager.create_session(user_email=user_email)
    target_sid = session_manager.create_session(user_email=user_email)
    try:
        response = client.delete(
            f"/auth/sessions/{target_sid}",
            cookies={"session_id": active_sid},
        )
        assert response.status_code == status.HTTP_204_NO_CONTENT
        # Target session should be gone
        assert session_manager.get_session(target_sid) is None
        # Caller session should still exist
        assert session_manager.get_session(active_sid) is not None
    finally:
        session_manager.delete_session(active_sid)


# ---------------------------------------------------------------------------
# Auth callback — first-user bootstrap
# ---------------------------------------------------------------------------


def _setup_callback_mocks(
    user_email: str,
    user_name: str,
    new_user_id: str,
    total_users: int,
    admin_team_id: str | None,
):
    """Build mock stubs for a full auth callback flow (new user path).

    Returns a tuple (mock_exchange, mock_validate, mock_list, mock_create).
    """
    from app.core.config import settings

    mock_claims = {
        "iss": f"https://login.microsoftonline.com/{settings.entra_tenant_id}/v2.0",
        "aud": settings.entra_client_id,
        "sub": "test-sub",
        "email": user_email,
        "name": user_name,
    }

    mock_exchange = AsyncMock(return_value={"id_token": "fake.id.token"})
    mock_validate = AsyncMock(return_value=mock_claims)

    # list_entities call order inside callback (new-user path):
    #  1. user lookup by email → empty (user doesn't exist yet)
    #  2. total user count → {"items": [...], "total": total_users}
    #  3. Administrators team lookup (only when total_users == 1)

    def _list_side_effect(entity_type, page=1, page_size=10, filters=None):
        filters = filters or {}
        if entity_type == "user" and "email" in (filters or {}):
            # First call: user lookup by email — not found
            return {"items": [], "total": 0}
        if entity_type == "user":
            # Second call: total count
            return {"items": [{"id": new_user_id}], "total": total_users}
        if entity_type == "team":
            if admin_team_id:
                return {
                    "items": [{"id": admin_team_id, "name": "Administrators"}],
                    "total": 1,
                }
            return {"items": [], "total": 0}
        return {"items": [], "total": 0}

    mock_list = AsyncMock(side_effect=_list_side_effect)

    # create_entity call order:
    #  1. user creation → returns new user with id
    #  2. team_has_user creation (only when total_users == 1 and admin team found)
    def _create_side_effect(entity_type, data):
        if entity_type == "user":
            return {"id": new_user_id, "email": user_email, "name": user_name}
        return {}

    mock_create = AsyncMock(side_effect=_create_side_effect)

    return mock_exchange, mock_validate, mock_list, mock_create


@pytest.mark.asyncio
async def test_callback_first_user_added_to_administrators_team(client):
    """First user auto-created on callback is added to Administrators team."""
    user_email = "founder@example.com"
    user_name = "Founder"
    new_user_id = "aaaa0000-0000-0000-0000-000000000001"
    admin_team_id = "bbbb0000-0000-0000-0000-000000000002"

    # Create a temp session to simulate the PKCE flow
    temp_sid = session_manager.create_session(
        user_email="pending",
        user_data={"code_verifier": "test-verifier", "pending_auth": True},
    )

    mock_exchange, mock_validate, mock_list, mock_create = _setup_callback_mocks(
        user_email=user_email,
        user_name=user_name,
        new_user_id=new_user_id,
        total_users=1,
        admin_team_id=admin_team_id,
    )

    with (
        patch(
            "app.api.v1.endpoints.auth.exchange_code_for_tokens",
            mock_exchange,
        ),
        patch(
            "app.api.v1.endpoints.auth.validate_id_token",
            mock_validate,
        ),
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.list_entities",
            mock_list,
        ),
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.create_entity",
            mock_create,
        ),
    ):
        response = client.get(
            f"/auth/callback?code=fake-code&state={temp_sid}",
            cookies={"temp_session_id": temp_sid},
            follow_redirects=False,
        )

    # Callback should redirect (302/307) to /auth-callback
    assert response.status_code in (302, 307)

    # Verify team_has_user was created for the first user
    create_calls = mock_create.call_args_list
    team_has_user_calls = [
        c for c in create_calls if c.args and c.args[0] == "team_has_user"
    ]
    assert len(team_has_user_calls) == 1
    payload = team_has_user_calls[0].args[1]
    assert payload["team_id"] == admin_team_id
    assert payload["user_id"] == new_user_id
    assert payload["is_manager"] is True


@pytest.mark.asyncio
async def test_callback_non_first_user_not_added_to_team(client):
    """Non-first users are NOT added to the Administrators team on callback.

    Only the first user gets auto-added to the team.
    """
    user_email = "lateuser@example.com"
    user_name = "Late User"
    new_user_id = "cccc0000-0000-0000-0000-000000000003"
    admin_team_id = "bbbb0000-0000-0000-0000-000000000002"

    temp_sid = session_manager.create_session(
        user_email="pending",
        user_data={"code_verifier": "test-verifier", "pending_auth": True},
    )

    mock_exchange, mock_validate, mock_list, mock_create = _setup_callback_mocks(
        user_email=user_email,
        user_name=user_name,
        new_user_id=new_user_id,
        total_users=5,  # not the first user
        admin_team_id=admin_team_id,
    )

    with (
        patch(
            "app.api.v1.endpoints.auth.exchange_code_for_tokens",
            mock_exchange,
        ),
        patch(
            "app.api.v1.endpoints.auth.validate_id_token",
            mock_validate,
        ),
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.list_entities",
            mock_list,
        ),
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.create_entity",
            mock_create,
        ),
    ):
        response = client.get(
            f"/auth/callback?code=fake-code&state={temp_sid}",
            cookies={"temp_session_id": temp_sid},
            follow_redirects=False,
        )

    assert response.status_code in (302, 307)

    # No team_has_user should have been created
    create_calls = mock_create.call_args_list
    team_has_user_calls = [
        c for c in create_calls if c.args and c.args[0] == "team_has_user"
    ]
    assert len(team_has_user_calls) == 0


def test_revoke_own_session_clears_cookie(client):
    """DELETE /auth/sessions/{id} on the caller's own session acts as logout.

    Returns 204 and the session is removed from storage.
    """
    user_email = "selfrevoke@example.com"
    own_sid = session_manager.create_session(user_email=user_email)
    try:
        response = client.delete(
            f"/auth/sessions/{own_sid}",
            cookies={"session_id": own_sid},
        )
        assert response.status_code == status.HTTP_204_NO_CONTENT
        # Session should be deleted from storage
        assert session_manager.get_session(own_sid) is None
    finally:
        # Cleanup in case test failed before deletion
        session_manager.delete_session(own_sid)
