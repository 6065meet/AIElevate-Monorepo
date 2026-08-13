"""Utility functions for UUID generation."""

from uuid import NAMESPACE_OID, uuid5


def hash_uuid(string: str) -> str:
    """Generate a UUIDv5 based on the provided string."""
    return str(uuid5(NAMESPACE_OID, string))
