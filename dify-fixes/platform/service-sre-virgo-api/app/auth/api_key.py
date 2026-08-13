"""API key authentication middleware."""

from fastapi import Header, HTTPException, Request, status
from fastapi.security import APIKeyHeader
from library_ai_logging import setup_logging

from app.core.config import settings

logger = setup_logging(settings.service_name)

api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)


async def verify_api_key(
    request: Request,
    x_api_key: str | None = Header(None, alias="X-API-Key"),
) -> str | None:
    """Verify API key from request header.

    Args:
        request: FastAPI request object
        x_api_key: API key from X-API-Key header

    Returns:
        API key if valid

    Raises:
        HTTPException: If API key is invalid or missing

    """
    # Allow public endpoints without auth
    public_paths = ["/health", "/", "/docs", "/openapi.json", "/metrics"]
    if request.url.path in public_paths:
        return None

    # Allow auth endpoints without API key (they use session auth)
    if request.url.path.startswith("/auth/"):
        return None

    # Skip auth if disabled (dev mode only)
    if settings.disable_auth:
        logger.warning("Authentication disabled - dev mode bypass active")
        return "dev-bypass"

    if not x_api_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="API key required. Provide X-API-Key header.",
            headers={"WWW-Authenticate": "ApiKey"},
        )

    # Validate against configured keys or check in database via data service
    is_valid_key = (
        x_api_key in settings.api_keys_list
        or x_api_key == settings.super_admin_api_key
    )
    if not is_valid_key:
        # TODO: Also check database for valid API keys via virgo_data_client
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid API key",
        )

    logger.debug(f"API key validated successfully for path: {request.url.path}")
    return x_api_key


async def verify_super_admin_key(
    x_api_key: str | None = Header(None, alias="X-API-Key"),
) -> str:
    """Verify super admin API key.

    Args:
        x_api_key: API key from X-API-Key header

    Returns:
        API key if valid

    Raises:
        HTTPException: If API key is not super admin key

    """
    if not x_api_key or x_api_key != settings.super_admin_api_key:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super admin privileges required",
        )

    logger.info("Super admin key validated successfully")
    return x_api_key
