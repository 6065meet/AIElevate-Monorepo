"""Normalize Athena claim data into the existing DeniedClaim shape."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from library_ai_athena_api import AthenaClaim
from library_ai_logging.logging_config import setup_logging

from app.models.denied_claims import DeniedClaim

logger = setup_logging()


class AthenaDeniedClaimNormalizer:
    """Convert Athena claim detail into DeniedClaim records."""

    def normalize(
        self,
        *,
        org_id: str,
        claim: AthenaClaim,
    ) -> DeniedClaim | None:
        """Return a DeniedClaim candidate from the Athena claim payload."""
        claim_id = self._text(claim.claim_id)
        if not claim_id:
            self._skip(None, "missing claimid")
            return None

        claim_created_at = self._parse_datetime(claim.claim_created_date)
        if claim_created_at is None:
            self._skip(claim_id, "missing or invalid claimcreateddate")
            return None

        trans_id = self._transaction_id(claim)
        if not trans_id:
            self._skip(claim_id, "missing transactionid")
            return None

        denial_timestamp = self._parse_datetime(claim.last_modified) or claim_created_at
        if denial_timestamp is None:
            self._skip(claim_id, "missing or invalid denial timestamp")
            return None

        return DeniedClaim(
            claim_id=claim_id,
            claim_create_timestamp=claim_created_at,
            denial_timestamp=denial_timestamp,
            trans_id=trans_id,
            org_id=org_id,
        )

    def _transaction_id(self, claim: AthenaClaim) -> str | None:
        for procedure in claim.procedures or []:
            transaction_id = self._text(procedure.transaction_id)
            if transaction_id is not None:
                return transaction_id
        return self._text(claim.transaction_id)

    def _parse_datetime(self, value: Any) -> datetime | None:
        text = self._text(value)
        if not text:
            return None

        iso_candidate = text.replace("Z", "+00:00")
        try:
            return datetime.fromisoformat(iso_candidate)
        except ValueError:
            pass

        for fmt in (
            "%m/%d/%Y %H:%M:%S",
            "%m/%d/%Y",
            "%Y-%m-%d %H:%M:%S.%f",
            "%Y-%m-%d %H:%M:%S",
            "%Y-%m-%d",
        ):
            try:
                return datetime.strptime(text, fmt)
            except ValueError:
                continue

        return None

    def _text(self, value: Any) -> str | None:
        if value is None:
            return None
        text = str(value).strip()
        return text or None

    def _skip(self, claim_id: str | None, reason: str) -> None:
        logger.warning(
            "Skipping Athena denied-claim candidate: claim_id=%s reason=%s",
            claim_id,
            reason,
        )
