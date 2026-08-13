"""Authentication endpoints for OpenID Connect."""

import base64
import hashlib
import secrets
from datetime import datetime, timezone
from typing import Annotated
from urllib.parse import quote
from uuid import UUID

import httpx
from fastapi import APIRouter, Cookie, HTTPException, Request, Response, status
from jose import JWTError, jwt
from library_ai_logging import setup_logging
from pydantic import BaseModel

from app.auth.session import session_manager
from app.clients.virgo_data_client import VirgoDataClient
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
    code_verifier = base64.urlsafe_b64encode(
        secrets.token_bytes(32)
    ).decode('utf-8').rstrip('=')
    
    # Generate code challenge (SHA256 hash of verifier)
    challenge_bytes = hashlib.sha256(code_verifier.encode('utf-8')).digest()
    code_challenge = base64.urlsafe_b64encode(
        challenge_bytes
    ).decode('utf-8').rstrip('=')
    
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
                f"Token exchange failed: {response.status_code} - "
                f"{response.text}"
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
    expected_issuer = f"https://login.microsoftonline.com/{settings.entra_tenant_id}/v2.0"
    if claims.get("iss") != expected_issuer:
        logger.error(f"Invalid issuer: {claims.get('iss')}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token issuer",
        )
    
    # Manual audience validation - handle both string and list formats
    aud = claims.get("aud")
    audience_valid = (
        aud == settings.entra_client_id if isinstance(aud, str)
        else settings.entra_client_id in aud if isinstance(aud, list)
        else False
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


class UserInfo(BaseModel):
    """User information model."""

    email: str
    authenticated: bool
    name: str | None = None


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
        user_data={"code_verifier": code_verifier, "pending_auth": True}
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
        return RedirectResponse(
            url=build_safe_redirect_url(error="invalid_session")
        )
    
    # Get code_verifier from user_data in session
    user_data = temp_session.get("user_data", {})
    code_verifier = user_data.get("code_verifier")
    if not code_verifier:
        logger.error(
            "PKCE code_verifier not found in temp session. "
            f"Session data: {temp_session}"
        )
        return RedirectResponse(
            url=build_safe_redirect_url(error="missing_verifier")
        )
    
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
        user_lookup = await client.list_entities(
            "user",
            page=1,
            page_size=1,
            filters={"email": f"eq:{user_email}"}
        )

        if user_lookup.get("items"):
            # User exists - check if inactive
            user_record = user_lookup["items"][0]
            if user_record.get("status") == "Inactive":
                logger.warning(f"Inactive user attempted login: {user_email}")
                return RedirectResponse(
                    url=build_safe_redirect_url(
                        path="/auth-callback",
                        error="account_inactive"
                    )
                )

            # Update last sign-in time
            try:
                await client.patch_entity(
                    "user",
                    UUID(user_record["id"]),
                    {"last_sign_in_at": datetime.now(timezone.utc).isoformat()}
                )
            except Exception as e:
                logger.error(f"Failed to update last_sign_in_at: {e}")
                # Non-critical, don't block login
        else:
            # User doesn't exist - auto-create
            try:
                await client.create_entity(
                    "user",
                    {
                        "name": user_name,
                        "email": user_email,
                        "status": "Active"
                    }
                )
                logger.info(f"Auto-created user account for: {user_email}")
            except Exception as e:
                logger.error(f"Failed to auto-create user: {e}")
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="Failed to create user account",
                ) from e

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
        logger.error(f"HTTP error during authentication: {e}")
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
):
    """Get current authenticated user information.

    Args:
        session_id: Session ID from cookie

    Returns:
        User information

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

    return UserInfo(
        email=session_data["user_email"],
        authenticated=True,
        name=session_data.get("user_data", {}).get("name"),
    )
