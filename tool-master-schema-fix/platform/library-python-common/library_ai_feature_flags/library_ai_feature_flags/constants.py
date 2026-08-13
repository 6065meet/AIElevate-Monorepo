"""Shared feature flag key constants.

Import these instead of duplicating the string literal across services.
"""

from __future__ import annotations

RELATIONAL_DB_FLAG: str = "release-ai-9530-relational-db"
"""Feature flag that gates dual-write / read routing to the relational DB."""
