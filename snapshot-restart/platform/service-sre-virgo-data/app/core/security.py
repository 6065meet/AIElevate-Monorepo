"""API key authentication middleware."""

from fastapi import Header, HTTPException, Request, status
from fastapi.security import APIKeyHeader

from app.core.config import settings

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
    # Allow health check endpoint without auth
    if request.url.path in ["/health", "/", "/docs", "/openapi.json"]:
        return None

    # Skip auth if disabled (dev mode only)
    if settings.disable_auth:
        return "dev-bypass"

    # Check if request is from internal cluster (future enhancement)
    # This would check headers like X-Forwarded-For or custom internal headers

    if not x_api_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="API key required. Provide X-API-Key header.",
            headers={"WWW-Authenticate": "ApiKey"},
        )

    if x_api_key not in settings.api_keys_list:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid API key",
        )

    return x_api_key
