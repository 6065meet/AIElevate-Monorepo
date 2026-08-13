"""Authentication endpoints for OpenID Connect."""

import logging
from typing import Annotated

import httpx
from fastapi import APIRouter, Cookie, HTTPException, Request, Response, status
from jose import JWTError, jwt
from pydantic import BaseModel

from app.auth.session import session_manager
from app.core.config import settings

logger = logging.getLogger(__name__)

router = APIRouter()


# Helper functions for token validation


async def exchange_code_for_tokens(code: str) -> dict:
    """Exchange authorization code for tokens.
    
    Args:
        code: Authorization code from OAuth provider
        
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
    }

    async with httpx.AsyncClient() as client:
        token_response = await client.post(token_url, data=token_data)
        
        if token_response.status_code != 200:
            logger.error(f"Token exchange failed: {token_response.text}")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Failed to exchange authorization code for tokens",
            )
        
        return token_response.json()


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
        jwks_response = await client.get(jwks_url)
        
        if jwks_response.status_code != 200:
            logger.error(f"Failed to fetch JWKS: {jwks_response.text}")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Failed to fetch signing keys from identity provider",
            )
        
        return jwks_response.json()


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
    # Decode JWT header to get the key ID (kid)
    unverified_header = jwt.get_unverified_header(id_token)
    kid = unverified_header.get("kid")
    
    if not kid:
        logger.error("No key ID (kid) in token header")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token format",
        )
    
    # Find the matching public key from JWKS
    signing_key = find_signing_key(jwks, kid)
    
    # Verify signature and decode claims
    from jose import jwk
    
    # Convert JWK to PEM format for verification
    public_key = jwk.construct(signing_key)
    
    # Decode and verify the token
    claims = jwt.decode(
        id_token,
        public_key.to_pem().decode('utf-8'),
        algorithms=["RS256"],
        audience=settings.entra_client_id,
        issuer=f"https://login.microsoftonline.com/{settings.entra_tenant_id}/v2.0",
    )
    
    logger.info(f"JWT signature verified successfully for token kid: {kid}")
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
    
    claims = jwt.decode(
        id_token,
        options={"verify_signature": False},
    )
    
    # Manual validation in non-production
    expected_issuer = f"https://login.microsoftonline.com/{settings.entra_tenant_id}/v2.0"
    if claims.get("iss") != expected_issuer:
        logger.error(f"Invalid issuer: {claims.get('iss')}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token issuer",
        )
    
    if claims.get("aud") != settings.entra_client_id:
        logger.error(f"Invalid audience: {claims.get('aud')}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token audience",
        )
    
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
    is_production = settings.environment.lower() in ["production", "prod"]
    
    try:
        if is_production:
            jwks = await fetch_jwks(settings.entra_tenant_id)
            return verify_token_production(id_token, jwks)
        else:
            return verify_token_non_production(id_token)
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
    user_name = claims.get("name", "Unknown User")
    
    if not user_email:
        logger.error("No email found in ID token claims")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="No email found in token",
        )
    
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


@router.get("/login")
async def login():
    """Initiate OpenID Connect login flow.

    Returns:
        Redirect to Microsoft Entra ID login page

    """
    # TODO: Implement full OpenID Connect flow with EntraID
    # For now, return the redirect URL structure
    auth_url = (
        f"https://login.microsoftonline.com/{settings.entra_tenant_id}/oauth2/v2.0/authorize"
        f"?client_id={settings.entra_client_id}"
        f"&response_type=code"
        f"&redirect_uri={settings.entra_redirect_url}"
        f"&response_mode=query"
        f"&scope=openid%20email%20profile"
    )

    logger.info("OpenID login initiated")
    return {
        "message": "Redirect to OpenID provider",
        "auth_url": auth_url,
    }


@router.get("/callback")
async def auth_callback(
    request: Request,
    response: Response,
    code: str | None = None,
    error: str | None = None,
):
    """Handle OAuth callback from Entra ID.

    Args:
        request: FastAPI request
        response: FastAPI response
        code: Authorization code from OAuth provider
        error: Error message if auth failed

    Returns:
        Redirect to frontend with session cookie

    """
    if error:
        logger.error(f"OAuth callback error: {error}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Authentication failed: {error}",
        )

    if not code:
        logger.error("OAuth callback missing authorization code")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Missing authorization code",
        )

    logger.info(f"Processing OAuth callback with code: {code[:10]}...")

    try:
        # Exchange authorization code for tokens
        tokens = await exchange_code_for_tokens(code)
        id_token = tokens.get("id_token")

        if not id_token:
            logger.error("No ID token received from Entra ID")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="No ID token received",
            )

        # Validate ID token and extract claims
        claims = await validate_id_token(id_token)
        user_email, user_name = extract_user_info(claims)

        logger.info(f"Successfully validated ID token for user: {user_email}")

        # Create session with user information
        session_id = session_manager.create_session(
            user_email=user_email,
            user_data={
                "name": user_name,
                "claims": claims,
            },
        )

        # Set session cookie
        response.set_cookie(
            key="session_id",
            value=session_id,
            httponly=True,
            secure=not settings.entra_allow_http_redirect,
            samesite="lax",
            max_age=86400,  # 24 hours
        )

        logger.info(f"Session created for user: {user_email}")

        return {
            "message": "Authentication successful",
            "redirect_url": settings.client_webapp_redirect_url,
            "user_email": user_email,
        }

    except httpx.HTTPError as e:
        logger.error(f"HTTP error during token exchange: {e}")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to communicate with authentication provider",
        ) from e
    except Exception as e:
        logger.error(f"Unexpected error during authentication: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Authentication failed due to internal error",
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
    )
