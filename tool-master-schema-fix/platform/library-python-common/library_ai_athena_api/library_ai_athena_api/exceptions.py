"""Typed exceptions for athenahealth API client failures."""

from dataclasses import dataclass


class AthenaApiError(Exception):
    """Base class for athenahealth client errors."""


class AthenaNotFoundError(AthenaApiError):
    """Raised when a single-resource endpoint returns no resource."""


@dataclass
class AthenaEntitlementError(AthenaApiError):
    """Raised when Athena returns 402 for entitlement-gated endpoints."""

    endpoint: str
    practice_id: str
    status_code: int
    response_body: str
    claim_id: str | None = None

    def __str__(self) -> str:
        claim_suffix = f" claim_id={self.claim_id}" if self.claim_id else ""
        return (
            "Athena entitlement required for "
            f"endpoint={self.endpoint} practice_id={self.practice_id}"
            f"{claim_suffix} status_code={self.status_code} "
            f"response_body={self.response_body}"
        )
