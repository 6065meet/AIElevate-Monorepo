"""Cursor helpers for Athena claims discovery."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime


class AthenaCursorError(ValueError):
    """Raised when an Athena cursor timestamp cannot be parsed."""


@dataclass(frozen=True)
class AthenaClaimsDateRange:
    """Created-date range for Athena claims search."""

    start_date: date
    end_date: date


class AthenaClaimsCursor:
    """Convert an optional workflow timestamp into an Athena claims date filter."""

    def created_date_range(
        self,
        *,
        run_by_timestamp: str | None,
        today: date | None = None,
    ) -> AthenaClaimsDateRange | None:
        """Return the claim-created range, or None for an unbounded search."""
        if run_by_timestamp is None or not run_by_timestamp.strip():
            return None
        return AthenaClaimsDateRange(
            start_date=self._parse(run_by_timestamp).date(),
            end_date=today or date.today(),
        )

    def _parse(self, value: str) -> datetime:
        raw_value = value.strip()
        if not raw_value:
            raise AthenaCursorError("Athena cursor timestamp is empty.")

        iso_candidate = raw_value.replace("Z", "+00:00")
        try:
            return self._to_naive(datetime.fromisoformat(iso_candidate))
        except ValueError:
            pass

        for fmt in (
            "%Y-%m-%d %H:%M:%S.%f",
            "%Y-%m-%d %H:%M:%S",
            "%m/%d/%Y %H:%M:%S",
            "%m/%d/%Y",
        ):
            try:
                return datetime.strptime(raw_value, fmt)
            except ValueError:
                continue

        raise AthenaCursorError(f"Could not parse Athena cursor timestamp '{value}'.")

    @staticmethod
    def _to_naive(value: datetime) -> datetime:
        return value.replace(tzinfo=None)
