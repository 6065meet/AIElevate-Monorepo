"""X12 code-system reference lookups (CARC / RARC / group codes).

Data lives in ``codes/data/*.json``, extracted verbatim from X12
(https://x12.org/codes) and including deactivated codes, since real 835s cite
retired codes. See each file's ``_meta`` for source URL and retrieval date; CARC/
RARC lists update ~3x/year.

CARC descriptions are keyed by the *reason* code (``"45"``); the claim-adjustment
*group* code (``CO``/``PR``/``OA``/``PI``) is a separate table. The 835 parser
keeps these split, so pass ``reasonCode`` here, not the concatenated ``"CO45"``.
"""

import json
from functools import cache
from importlib.resources import files

_DATA = files("library_ai_x12.codes") / "data"


@cache
def _codes(name: str) -> dict[str, dict]:
    with (_DATA / f"{name}.json").open(encoding="utf-8") as handle:
        return json.load(handle)["codes"]


def describe_carc(reason_code: str | None) -> str | None:
    """Return the description for a CARC reason code (e.g. ``"45"``), or None."""
    if not reason_code:
        return None
    entry = _codes("carc").get(str(reason_code))
    return entry["description"] if entry else None


def describe_rarc(code: str | None) -> str | None:
    """Return the description for a RARC code (e.g. ``"N130"``), or None."""
    if not code:
        return None
    entry = _codes("rarc").get(str(code))
    return entry["description"] if entry else None


def describe_group(group_code: str | None) -> str | None:
    """Return the description for a claim-adjustment group code (e.g. ``"CO"``)."""
    if not group_code:
        return None
    entry = _codes("group_codes").get(str(group_code).upper())
    return entry["description"] if entry else None


def is_carc_deactivated(reason_code: str | None) -> bool:
    """Return True if the CARC reason code is a known, deactivated code."""
    entry = _codes("carc").get(str(reason_code)) if reason_code else None
    return bool(entry and entry["deactivated"])


def is_rarc_deactivated(code: str | None) -> bool:
    """Return True if the RARC code is a known, deactivated code."""
    entry = _codes("rarc").get(str(code)) if code else None
    return bool(entry and entry["deactivated"])


def split_carc(code: str | None) -> tuple[str | None, str]:
    """Split a concatenated CARC like ``"CO45"`` into ``(group, reason)``.

    Group codes are two letters (``CO``/``PR``/``OA``/``PI``); if ``code`` does
    not start with a known group code the group is ``None`` and the whole string
    is treated as the reason code.
    """
    if code and code[:2] in _codes("group_codes"):
        return code[:2], code[2:]
    return None, code or ""
