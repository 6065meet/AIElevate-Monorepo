"""Authentication endpoints for OpenID Connect."""

import base64
import hashlib
import secrets
from datetime import datetime, timezone
from typing import Annotated
from urllib.parse import quote
from uuid import UUID

import httpx
from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response, status
from jose import JWTError, jwt
from library_ai_logging import setup_logging
from pydantic import BaseModel

from app.auth.session import session_manager
from app.clients.virgo_data_client import VirgoDataClient, get_virgo_data_client
from app.core.config import settings

logger = setup_logging(settings.service_name)

router = APIRouter()


# Helper functions for redirect validation


def build_safe_redirect_url(path: str = "/", error: str | None = None) -> str:
    """Build a safe redirect URL to the configured frontend.

    This function ensures all redirects go to the trusted frontend URL
    configured in settings, preventing open redirect vulnerabilities.

    Args:
        path: Path on the frontend (default: /login)
        error: Optional error parameter to include

    Returns:
        Safe redirect URL to configured frontend

    """
    base_url = settings.client_webapp_redirect_url.rstrip("/")
    path = path.lstrip("/")

    if error:
        return f"{base_url}/{path}?error={quote(error)}"
    return f"{base_url}/{path}"


# Helper functions for token validation


def generate_pkce_pair() -> tuple[str, str]:
    """Generate PKCE code verifier and challenge.

    Returns:
        Tuple of (code_verifier, code_challenge)

    """
    # Generate code verifier (43-128 characters)
    code_verifier = (
        base64.urlsafe_b64encode(secrets.token_bytes(32)).decode("utf-8").rstrip("=")
    )

    # Generate code challenge (SHA256 hash of verifier)
    challenge_bytes = hashlib.sha256(code_verifier.encode("utf-8")).digest()
    code_challenge = (
        base64.urlsafe_b64encode(challenge_bytes).decode("utf-8").rstrip("=")
    )

    return code_verifier, code_challenge


async def exchange_code_for_tokens(code: str, code_verifier: str) -> dict:
    """Exchange authorization code for tokens with PKCE.

    Args:
        code: Authorization code from OAuth provider
        code_verifier: PKCE code verifier

    Returns:
        Token response from Entra ID

    Raises:
        HTTPException: If token exchange fails

    """
    token_url = f"https://login.microsoftonline.com/{settings.entra_tenant_id}/oauth2/v2.0/token"

    token_data = {
        "client_id": settings.entra_client_id,
        "client_secret": settings.entra_client_secret,
        "code": code,
        "redirect_uri": settings.entra_redirect_url,
        "grant_type": "authorization_code",
        "code_verifier": code_verifier,
    }

    async with httpx.AsyncClient() as client:
        response = await client.post(token_url, data=token_data)

        if response.status_code != 200:
            logger.error(
                f"Token exchange failed: {response.status_code} - " f"{response.text}"
            )
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Failed to exchange authorization code for tokens",
            )

        return response.json()


async def fetch_jwks(tenant_id: str) -> dict:
    """Fetch JWKS from Microsoft Entra ID.

    Args:
        tenant_id: Microsoft Entra tenant ID

    Returns:
        JWKS (JSON Web Key Set)

    Raises:
        HTTPException: If JWKS fetch fails

    """
    jwks_url = f"https://login.microsoftonline.com/{tenant_id}/discovery/v2.0/keys"

    async with httpx.AsyncClient() as client:
        response = await client.get(jwks_url)

        if response.status_code != 200:
            logger.error(f"Failed to fetch JWKS: {response.status_code}")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Failed to fetch signing keys from identity provider",
            )

        return response.json()


def find_signing_key(jwks: dict, kid: str) -> dict:
    """Find the signing key matching the given key ID.

    Args:
        jwks: JSON Web Key Set
        kid: Key ID from JWT header

    Returns:
        Matching signing key

    Raises:
        HTTPException: If no matching key is found

    """
    for key in jwks.get("keys", []):
        if key.get("kid") == kid:
            return key

    logger.error(f"No matching signing key found for kid: {kid}")
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Unable to verify token signature",
    )


def verify_token_production(id_token: str, jwks: dict) -> dict:
    """Verify JWT signature in production environment.

    Args:
        id_token: ID token from Entra ID
        jwks: JSON Web Key Set

    Returns:
        Validated JWT claims

    Raises:
        HTTPException: If token verification fails

    """
    from jose import jwk

    # Get key ID from JWT header
    unverified_header = jwt.get_unverified_header(id_token)
    kid = unverified_header.get("kid")

    if not kid:
        logger.error("No key ID (kid) in token header")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token format",
        )

    # Find matching signing key and convert to PEM format
    signing_key = find_signing_key(jwks, kid)
    public_key = jwk.construct(signing_key, algorithm="RS256")

    # Verify signature and decode claims
    claims = jwt.decode(
        id_token,
        public_key.to_pem().decode("utf-8"),
        algorithms=["RS256"],
        audience=settings.entra_client_id,
        issuer=f"https://login.microsoftonline.com/{settings.entra_tenant_id}/v2.0",
    )

    logger.info(f"Token signature verified for user: {claims.get('sub')}")
    return claims


def verify_token_non_production(id_token: str) -> dict:
    """Verify JWT in non-production environment (skip signature verification).

    Args:
        id_token: ID token from Entra ID

    Returns:
        JWT claims (without signature verification)

    Raises:
        HTTPException: If token validation fails

    """
    logger.warning(
        f"Environment '{settings.environment}': Skipping JWT signature verification. "
        "This is ONLY acceptable in development/testing environments."
    )

    # Decode without verification - disable all automatic validations
    claims = jwt.decode(
        id_token,
        key="",
        options={
            "verify_signature": False,
            "verify_aud": False,
            "verify_iss": False,
            "verify_exp": False,
        },
    )

    # Manual issuer validation
    expected_issuer = (
        f"https://login.microsoftonline.com/{settings.entra_tenant_id}/v2.0"
    )
    if claims.get("iss") != expected_issuer:
        logger.error(f"Invalid issuer: {claims.get('iss')}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token issuer",
        )

    # Manual audience validation - handle both string and list formats
    aud = claims.get("aud")
    audience_valid = (
        aud == settings.entra_client_id
        if isinstance(aud, str)
        else settings.entra_client_id in aud if isinstance(aud, list) else False
    )

    if not audience_valid:
        logger.error(f"Invalid audience: {aud} (expected: {settings.entra_client_id})")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token audience",
        )

    logger.info(f"Token validation successful for user: {claims.get('sub')}")
    return claims


async def validate_id_token(id_token: str) -> dict:
    """Validate ID token based on environment.

    Args:
        id_token: ID token from Entra ID

    Returns:
        Validated JWT claims

    Raises:
        HTTPException: If token validation fails

    """
    try:
        is_local = settings.environment.lower() == "local"

        if is_local:
            return verify_token_non_production(id_token)
        else:
            jwks = await fetch_jwks(settings.entra_tenant_id)
            return verify_token_production(id_token, jwks)

    except HTTPException:
        raise
    except JWTError as e:
        logger.error(f"JWT validation error: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid ID token",
        ) from e


def extract_user_info(claims: dict) -> tuple[str, str]:
    """Extract user information from JWT claims.

    Args:
        claims: JWT claims

    Returns:
        Tuple of (user_email, user_name)

    Raises:
        HTTPException: If no email is found in claims

    """
    user_email = claims.get("email") or claims.get("preferred_username")

    if not user_email:
        logger.error("No email found in ID token claims")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="No email found in token",
        )

    user_name = claims.get("name", "Unknown User")
    return user_email, user_name


class LoginRequest(BaseModel):
    """Login request model."""

    email: str
    password: str | None = None  # For future password-based auth


class LoginResponse(BaseModel):
    """Login response model."""

    message: str
    redirect_url: str


class TeamMembership(BaseModel):
    """Team membership with role information."""

    team_id: str
    team_name: str
    is_manager: bool
    roles: list[str]
    manager_name: str | None = None


class UserInfo(BaseModel):
    """User information model."""

    email: str
    authenticated: bool
    name: str | None = None
    user_id: str | None = None
    teams: list[TeamMembership] = []


@router.get("/login")
async def login(response: Response):
    """Initiate OpenID Connect login flow with PKCE.

    Redirects to Microsoft login page.

    """
    from fastapi.responses import RedirectResponse

    # Generate PKCE pair
    code_verifier, code_challenge = generate_pkce_pair()

    # Store code_verifier in a temporary session
    temp_session_id = session_manager.create_session(
        user_email="pending",
        user_data={"code_verifier": code_verifier, "pending_auth": True},
    )

    # Build auth URL with PKCE and state parameter
    auth_url = (
        f"https://login.microsoftonline.com/{settings.entra_tenant_id}/oauth2/v2.0/authorize"
        f"?client_id={settings.entra_client_id}"
        f"&response_type=code"
        f"&redirect_uri={settings.entra_redirect_url}"
        f"&response_mode=query"
        f"&scope=openid%20email%20profile"
        f"&code_challenge={code_challenge}"
        f"&code_challenge_method=S256"
        f"&state={temp_session_id}"
    )

    # Set temporary session cookie to track PKCE verifier
    response = RedirectResponse(url=auth_url)
    response.set_cookie(
        key="temp_session_id",
        value=temp_session_id,
        httponly=True,
        secure=not settings.entra_allow_http_redirect,
        samesite="lax",
        max_age=600,  # 10 minutes
    )

    logger.info("OpenID login initiated with PKCE - redirecting to Microsoft")
    return response


@router.get("/callback")
async def auth_callback(
    request: Request,
    response: Response,
    code: str | None = None,
    error: str | None = None,
    state: str | None = None,
):
    """Handle OAuth callback from Entra ID with PKCE verification.

    Args:
        request: FastAPI request
        response: FastAPI response
        code: Authorization code from OAuth provider
        error: Error message if auth failed
        state: Temporary session ID containing PKCE verifier

    Returns:
        Redirect to frontend with session cookie

    """
    from fastapi.responses import RedirectResponse

    if error:
        logger.error(f"OAuth callback error: {error}")
        # Redirect to frontend with error
        return RedirectResponse(url=build_safe_redirect_url(error=error))

    if not code:
        logger.error("OAuth callback missing authorization code")
        return RedirectResponse(url=build_safe_redirect_url(error="missing_code"))

    # Retrieve code_verifier from temporary session
    # Prefer temp_session_id from cookie, but fall back to 'state' parameter
    # if cookie is missing. This fallback is necessary because some OAuth
    # providers may not support setting cookies on redirect, or the client
    # may block cookies. Both sources are expected to contain the same value
    # generated during the initial authorization request. If both are present,
    # ensure they match to prevent session fixation or CSRF.
    cookie_temp_session_id = request.cookies.get("temp_session_id")
    temp_session_id = cookie_temp_session_id or state
    if cookie_temp_session_id and state and cookie_temp_session_id != state:
        logger.error("Mismatch between temp_session_id cookie and state parameter")
        return RedirectResponse(
            url=build_safe_redirect_url(error="state_cookie_mismatch")
        )
    if not temp_session_id:
        logger.error("OAuth callback missing state/temp_session_id")
        return RedirectResponse(url=build_safe_redirect_url(error="missing_state"))

    temp_session = session_manager.get_session(temp_session_id)
    if not temp_session:
        logger.error(f"Invalid temp session: {temp_session_id}")
        return RedirectResponse(url=build_safe_redirect_url(error="invalid_session"))

    # Get code_verifier from user_data in session
    user_data = temp_session.get("user_data", {})
    code_verifier = user_data.get("code_verifier")
    if not code_verifier:
        logger.error(
            "PKCE code_verifier not found in temp session. "
            f"Session data: {temp_session}"
        )
        return RedirectResponse(url=build_safe_redirect_url(error="missing_verifier"))

    # Delete temporary session
    session_manager.delete_session(temp_session_id)

    logger.info(f"Processing OAuth callback with code: {code[:10]}...")

    try:
        # Exchange authorization code for tokens with PKCE
        tokens = await exchange_code_for_tokens(code, code_verifier)
        id_token = tokens.get("id_token")

        if not id_token:
            logger.error("No ID token received from Entra ID")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="No ID token received",
            )

        # Validate ID token and extract user information
        claims = await validate_id_token(id_token)
        user_email, user_name = extract_user_info(claims)

        # Check if user exists and handle auto-creation / inactive blocking
        client = VirgoDataClient()
        try:
            user_lookup = await client.list_entities(
                "user", page=1, page_size=1, filters={"email": f"eq:{user_email}"}
            )
        except httpx.HTTPError as e:
            logger.error(f"HTTP error communicating with data service: {e}")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Failed to communicate with data service",
            ) from e

        if user_lookup.get("items"):
            # User exists - check if inactive
            user_record = user_lookup["items"][0]
            if user_record.get("status") == "Inactive":
                logger.warning(f"Inactive user attempted login: {user_email}")
                return RedirectResponse(
                    url=build_safe_redirect_url(
                        path="/auth-callback", error="account_inactive"
                    )
                )

            # Update last sign-in time
            try:
                await client.patch_entity(
                    "user",
                    UUID(user_record["id"]),
                    {"last_sign_in_at": datetime.now(timezone.utc).isoformat()},
                )
            except Exception as e:
                logger.error(f"Failed to update last_sign_in_at: {e}")
                # Non-critical, don't block login
        else:
            # User doesn't exist - auto-create
            try:
                new_user = await client.create_entity(
                    "user", {"name": user_name, "email": user_email, "status": "Active"}
                )
                logger.info(f"Auto-created user account for: {user_email}")
            except Exception as e:
                logger.error(f"Failed to auto-create user: {e}")
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="Failed to create user account",
                ) from e

            # If this is the first user ever, add them to the Administrators team
            # so they immediately have admin access.
            try:
                all_users = await client.list_entities("user", page=1, page_size=1)
                if all_users.get("total", 0) == 1:
                    admin_teams = await client.list_entities(
                        "team",
                        page=1,
                        page_size=1,
                        filters={"name": "eq:Administrators"},
                    )
                    if admin_teams.get("items"):
                        await client.create_entity(
                            "team_has_user",
                            {
                                "team_id": admin_teams["items"][0]["id"],
                                "user_id": new_user["id"],
                                "is_manager": True,
                            },
                        )
                        logger.info(
                            "Added first user to Administrators team",
                            metadata={"user_email": user_email},
                        )
            except Exception as e:
                # Non-critical — user can still log in, admin can assign team manually
                logger.error(f"Failed to add first user to Administrators team: {e}")

        # Create session
        session_id = session_manager.create_session(
            user_email=user_email,
            user_data={
                "name": user_name,
                "claims": claims,
            },
        )

        logger.info(f"Authentication successful for user: {user_email}")

        # Redirect to frontend auth callback page to verify session before entering app
        redirect_url = build_safe_redirect_url(path="/auth-callback")
        redirect_response = RedirectResponse(url=redirect_url)

        # Set session cookie on the redirect response
        redirect_response.set_cookie(
            key="session_id",
            value=session_id,
            httponly=True,
            secure=not settings.entra_allow_http_redirect,
            samesite="lax",
            max_age=86400,
        )

        # Delete temp session cookie
        redirect_response.delete_cookie(key="temp_session_id")

        return redirect_response

    except HTTPException:
        raise
    except httpx.HTTPError as e:
        logger.error(f"HTTP error communicating with authentication provider: {e}")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to communicate with authentication provider",
        ) from e
    except Exception as e:
        logger.error(f"Unexpected error during authentication: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Authentication failed",
        ) from e


@router.get("/logout")
async def logout(
    response: Response,
    session_id: Annotated[str | None, Cookie()] = None,
):
    """Logout and destroy session.

    Args:
        response: FastAPI response
        session_id: Session ID from cookie

    Returns:
        Logout confirmation

    """
    if session_id:
        session_manager.delete_session(session_id)
        logger.info(f"Session {session_id} destroyed")

    # Clear session cookie
    response.delete_cookie(key="session_id")

    return {"message": "Logged out successfully"}


@router.get("/me", response_model=UserInfo)
async def get_current_user(
    session_id: Annotated[str | None, Cookie()] = None,
    data_client: VirgoDataClient = Depends(get_virgo_data_client),
):
    """Get current authenticated user information including team memberships.

    Args:
        session_id: Session ID from cookie
        data_client: Injected VirgoDataClient

    Returns:
        User information with teams, is_manager flags, and team roles

    Raises:
        HTTPException: If not authenticated

    """
    if not session_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
        )

    session_data = session_manager.get_session(session_id)
    if not session_data:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session",
        )

    user_email = session_data["user_email"]
    user_name = session_data.get("user_data", {}).get("name")

    # Resolve user record by email to get user_id
    user_id: str | None = None
    teams: list[TeamMembership] = []

    try:
        user_lookup = await data_client.list_entities(
            "user",
            page=1,
            page_size=1,
            filters={"email": f"eq:{user_email}"},
        )
        if user_lookup.get("items"):
            user_record = user_lookup["items"][0]
            user_id = user_record["id"]

            # Batch-fetch team memberships for this user
            memberships_result = await data_client.list_entities(
                "team_has_user",
                page=1,
                page_size=100,
                filters={"user_id": f"eq:{user_id}"},
            )
            memberships = memberships_result.get("items", [])

            if memberships:
                # Batch-fetch team_has_role for all team IDs
                team_ids = [m["team_id"] for m in memberships]
                team_ids_csv = ",".join(team_ids)

                # Batch-fetch team names
                team_name_map: dict[str, str] = {}
                teams_lookup = await data_client.list_entities(
                    "team",
                    page=1,
                    page_size=200,
                    filters={"id": f"in:{team_ids_csv}"},
                )
                for t in teams_lookup.get("items", []):
                    team_name_map[t["id"]] = t.get("name", "")

                roles_result = await data_client.list_entities(
                    "team_has_role",
                    page=1,
                    page_size=200,
                    filters={"team_id": f"in:{team_ids_csv}"},
                )
                team_role_rows = roles_result.get("items", [])

                # Batch-fetch role names
                all_role_ids = list({r["role_id"] for r in team_role_rows})
                role_name_map: dict[str, str] = {}
                if all_role_ids:
                    role_ids_csv = ",".join(all_role_ids)
                    roles_lookup = await data_client.list_entities(
                        "role",
                        page=1,
                        page_size=200,
                        filters={"id": f"in:{role_ids_csv}"},
                    )
                    for role in roles_lookup.get("items", []):
                        role_name_map[role["id"]] = role["name"]

                # Build team_id -> [role_name] map
                team_roles_map: dict[str, list[str]] = {}
                for row in team_role_rows:
                    tid = row["team_id"]
                    rname = role_name_map.get(row["role_id"], "")
                    if rname:
                        team_roles_map.setdefault(tid, []).append(rname)

                # Resolve manager names for all teams the current user belongs to
                manager_name_map: dict[str, str] = {}
                try:
                    all_members_result = await data_client.list_entities(
                        "team_has_user",
                        page=1,
                        page_size=500,
                        filters={"team_id": f"in:{team_ids_csv}"},
                    )
                    all_members = all_members_result.get("items", [])

                    # Find manager user_id per team
                    team_manager_user_id: dict[str, str] = {}
                    for member in all_members:
                        if member.get("is_manager"):
                            team_manager_user_id[member["team_id"]] = member["user_id"]

                    # Batch-fetch manager names
                    unique_manager_ids = list(set(team_manager_user_id.values()))
                    if unique_manager_ids:
                        manager_ids_csv = ",".join(unique_manager_ids)
                        managers_lookup = await data_client.list_entities(
                            "user",
                            page=1,
                            page_size=200,
                            filters={"id": f"in:{manager_ids_csv}"},
                        )
                        mgr_user_name_map = {
                            u["id"]: u["name"] for u in managers_lookup.get("items", [])
                        }
                        for tid, mgr_uid in team_manager_user_id.items():
                            manager_name_map[tid] = mgr_user_name_map.get(mgr_uid, "")
                except Exception as mgr_exc:
                    logger.warning(
                        "Failed to resolve manager names (non-fatal)",
                        error_message=str(mgr_exc),
                    )

                # Assemble TeamMembership objects
                for m in memberships:
                    team_id = m["team_id"]
                    teams.append(
                        TeamMembership(
                            team_id=team_id,
                            team_name=team_name_map.get(team_id, ""),
                            is_manager=bool(m.get("is_manager", False)),
                            roles=team_roles_map.get(team_id, []),
                            manager_name=manager_name_map.get(team_id) or None,
                        )
                    )
    except Exception as e:
        logger.error(
            "Failed to resolve team memberships for /auth/me",
            user_email=user_email,
            error_type=type(e).__name__,
            error_message=str(e),
            exc_info=True,
        )
        # Non-fatal: return user info without teams on failure

    return UserInfo(
        email=user_email,
        authenticated=True,
        name=user_name,
        user_id=user_id,
        teams=teams,
    )


# ---------------------------------------------------------------------------
# Session management endpoints
# ---------------------------------------------------------------------------


class SessionInfo(BaseModel):
    """Information about a single active session."""

    session_id: str
    created_at: str
    expires_at: str
    is_current: bool = False


@router.get("/sessions", response_model=list[SessionInfo])
async def list_sessions(
    session_id: Annotated[str | None, Cookie()] = None,
):
    """List all active sessions for the currently authenticated user.

    Args:
        session_id: Session ID from cookie

    Returns:
        List of active sessions ordered newest-first

    Raises:
        HTTPException: If not authenticated

    """
    if not session_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
        )

    session_data = session_manager.get_session(session_id)
    if not session_data:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session",
        )

    user_email = session_data["user_email"]
    raw_sessions = session_manager.list_user_sessions(user_email)
    logger.info(
        "Listed sessions for user",
        metadata={"user_email": user_email, "count": len(raw_sessions)},
    )
    return [
        SessionInfo(**s, is_current=(s["session_id"] == session_id))
        for s in raw_sessions
    ]


@router.delete("/sessions/{target_session_id}", status_code=status.HTTP_204_NO_CONTENT)
async def revoke_session(
    target_session_id: str,
    response: Response,
    session_id: Annotated[str | None, Cookie()] = None,
):
    """Revoke an active session by ID.

    The caller must be authenticated. They can only revoke sessions that belong
    to their own account. If the revoked session is the caller's current session
    the session cookie is cleared (equivalent to logout).

    Args:
        target_session_id: ID of the session to revoke
        response: FastAPI response (used to clear cookie on self-revoke)
        session_id: Caller's current session ID from cookie

    Raises:
        HTTPException: If not authenticated or session not found / not owned

    """
    if not session_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
        )

    caller_session = session_manager.get_session(session_id)
    if not caller_session:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session",
        )

    user_email = caller_session["user_email"]

    # Verify the target session exists and belongs to this user
    target_session = session_manager.get_session(target_session_id)
    if not target_session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Session not found or already expired",
        )
    if target_session.get("user_email") != user_email:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorised to revoke this session",
        )

    session_manager.delete_session(target_session_id)
    logger.info(
        "Revoked session",
        metadata={"user_email": user_email, "revoked_session_id": target_session_id},
    )

    # If the caller revoked their own session, clear the cookie
    if target_session_id == session_id:
        response.delete_cookie(key="session_id")
