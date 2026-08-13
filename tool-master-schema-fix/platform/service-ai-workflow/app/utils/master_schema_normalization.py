"""Normalization helpers for legacy or loosely-shaped master schema payloads."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

_PATIENT_ENCOUNTER_FIELDS = {
    # Keep aligned with:
    # library-schemas-common/master_schema/entities/patient_encounter.json.
    "checkin_datetime",
    "checkout_datetime",
    "enc_nbr",
    "person_id",
    "practice_id",
}
_PATIENT_ENCOUNTER_STRING_FIELDS = {
    "person_id",
    "practice_id",
}


def _normalize_blank_provider_id(provider: Any) -> None:
    """Convert blank providerId values to None without masking invalid NPIs."""
    if not isinstance(provider, dict):
        return

    provider_id = provider.get("providerId")
    if isinstance(provider_id, str) and not provider_id.strip():
        provider["providerId"] = None


def _normalize_clinical_note_timestamp(note: Any) -> None:
    """Promote naive clinical-note timestamps to UTC-aware ISO strings."""
    if not isinstance(note, dict):
        return

    timestamp = note.get("create_timestamp")
    if timestamp is None:
        return
    if isinstance(timestamp, str) and not timestamp.strip():
        note["create_timestamp"] = None
        return

    if isinstance(timestamp, datetime):
        parsed = timestamp
    elif isinstance(timestamp, str):
        try:
            parsed = datetime.fromisoformat(timestamp)
        except ValueError:
            return
    else:
        return

    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=UTC)
    note["create_timestamp"] = parsed.isoformat()


def _copy_aliases(target: Any, aliases: dict[str, tuple[str, ...]]) -> None:
    """Copy legacy/source key aliases to generated-model aliases before validation."""
    if not isinstance(target, dict):
        return

    for canonical, source_keys in aliases.items():
        if target.get(canonical) is not None:
            continue
        for source_key in source_keys:
            if target.get(source_key) is not None:
                target[canonical] = target[source_key]
                break


def _normalize_patient_encounter(encounter: Any) -> Any:
    """Remove unmapped encounter fields and coerce schema string identifiers."""
    if not isinstance(encounter, dict):
        return encounter

    normalized = {
        key: value
        for key, value in encounter.items()
        if key in _PATIENT_ENCOUNTER_FIELDS
    }
    for key in _PATIENT_ENCOUNTER_STRING_FIELDS:
        value = normalized.get(key)
        if value is not None and not isinstance(value, str):
            normalized[key] = str(value)
    return normalized


def normalize_master_schema_payload(payload: dict[str, Any]) -> dict[str, Any]:
    """Normalize legacy master schema shapes before validation or persistence."""
    misc = payload.get("misc")
    if isinstance(misc, dict):
        patient_encounter = misc.get("patient_encounter")
        if isinstance(patient_encounter, dict):
            misc["patient_encounter"] = [patient_encounter]
            patient_encounter = misc["patient_encounter"]
        if isinstance(patient_encounter, list):
            misc["patient_encounter"] = [
                _normalize_patient_encounter(encounter)
                for encounter in patient_encounter
            ]

    claim = payload.get("claim")
    if isinstance(claim, dict):
        loop2300 = claim.get("loop2300")
        if isinstance(loop2300, dict):
            claim_note = loop2300.get("claimNote")
            if isinstance(claim_note, str):
                loop2300["claimNote"] = [claim_note] if claim_note else []

            diagnosis_codes = loop2300.get("diagnosisCodes")
            if isinstance(diagnosis_codes, str):
                codes: list[str] = [diagnosis_codes] if diagnosis_codes else []
                loop2300["diagnosisCodes"] = codes

            _normalize_blank_provider_id(loop2300.get("referringProvider"))
            _normalize_blank_provider_id(loop2300.get("renderingProvider"))

        service_lines = claim.get("serviceLines")
        if isinstance(service_lines, list):
            for service_line in service_lines:
                if not isinstance(service_line, dict):
                    continue
                submission = service_line.get("submission")
                if not isinstance(submission, dict):
                    continue

                modifiers = submission.get("modifiers")
                if isinstance(modifiers, str):
                    submission["modifiers"] = [modifiers] if modifiers else []

                remittance = service_line.get("remittance")
                _copy_aliases(
                    remittance,
                    {"allowedAmount": ("allowed_amount",)},
                )

    clinical = payload.get("clinical")
    if not isinstance(clinical, dict):
        return payload

    historical = clinical.get("historical")
    if not isinstance(historical, dict):
        return payload

    clinical_notes = historical.get("clinical_notes")
    if not isinstance(clinical_notes, list):
        return payload

    for note in clinical_notes:
        _normalize_clinical_note_timestamp(note)

    return payload
