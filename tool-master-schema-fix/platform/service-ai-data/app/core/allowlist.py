"""Shared route allowlist rules for setup/bootstrap gates."""

ALLOWLIST_PATHS = {"/health", "/metrics", "/docs", "/redoc", "/openapi.json"}

SETUP_ALLOWLIST_PREFIXES = (
    "/api/v1/product-setup",
    "/api/v1/akv",
)


def is_allowlisted(path: str) -> bool:
    """Return True when a path bypasses setup/bootstrap gate checks."""
    if path in ALLOWLIST_PATHS:
        return True
    return any(path == p or path.startswith(p + "/") for p in SETUP_ALLOWLIST_PREFIXES)
