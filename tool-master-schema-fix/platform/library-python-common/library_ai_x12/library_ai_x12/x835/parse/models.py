"""Convert parsed 835 data into master_schema pydantic models.

Optional feature — requires the ``pydantic`` extra
(``pip install "library-ai-x12[pydantic]"``). The core :func:`parse_835` stays
dependency-free; this module maps its output onto the generated master_schema
models so callers can emit either the full :class:`MasterSchema` or the
individual entities (:class:`Claim`, :class:`ServiceLine`,
:class:`ServiceLineRemittance`, :class:`CARC`, :class:`RARC`).

Only what an 835 authoritatively provides is populated: claim identity/amounts,
the payer (N1*PR) on ``loop2000b.payer``, claim-level CAS on ``misc.adjustments``
(shaped to the platform's snake_case DB convention), line remittance (allowed/
paid, CARCs, RARCs), and the SVC-echoed line identifiers (procedure code,
reference id, service date). CARC descriptions are enriched from the X12
reference (:mod:`library_ai_x12.codes`) by reason code. Everything the 835 does
not carry (clinical data, full 837 submission, line-level denial classification)
is left unset for downstream layers. The top-level ``MasterSchema.status`` is
deliberately left unset: on a master_schema document it is a pipeline status
("completed"/"failed") the data service filters on, not a claim status.
"""

from library_ai_x12.codes import describe_carc, describe_rarc
from library_ai_x12.x835.parse.parser import parse_835

try:
    from pydantic_generated_models.master_schema import (
        CARC,
        RARC,
        Claim,
        MasterSchema,
        ServiceLine,
        ServiceLineRemittance,
    )
except ImportError as exc:  # pragma: no cover - exercised only without the extra
    raise ImportError(
        "Pydantic output requires the 'pydantic' extra: "
        "pip install 'library-ai-x12[pydantic]'"
    ) from exc

__all__ = [
    "CARC",
    "RARC",
    "Claim",
    "MasterSchema",
    "ServiceLine",
    "ServiceLineRemittance",
    "to_carc",
    "to_rarc",
    "to_service_line_remittance",
    "to_service_line",
    "to_claim",
    "to_master_schema",
    "parse_835_to_claims",
    "parse_835_to_master_schemas",
]


def _iso_date(value: str | None) -> str | None:
    """Convert an 835 ``CCYYMMDD`` date to ISO ``CCYY-MM-DD``, else None."""
    if value and len(value) == 8 and value.isdigit():
        return f"{value[0:4]}-{value[4:6]}-{value[6:8]}"
    return None


def _carc_data(adjustment: dict) -> dict:
    # Fill the human-readable description from the X12 CARC reference (keyed by
    # reason code) when the parser did not carry one -- this is the normalization
    # the parser deliberately leaves to a lookup (AI-14455).
    description = adjustment.get("description") or describe_carc(
        adjustment.get("reasonCode")
    )
    return {
        "code": adjustment.get("code"),
        "amount": adjustment.get("amount"),
        "description": description,
    }


def _rarc_data(remark: dict) -> dict:
    description = remark.get("description") or describe_rarc(remark.get("code"))
    return {"code": remark.get("code"), "description": description}


def _remittance_data(remittance: dict) -> dict:
    return {
        "allowedAmount": remittance.get("allowedAmount"),
        "paidAmount": remittance.get("paidAmount"),
        "createTimestamp": remittance.get("createTimestamp"),
        "carcs": [_carc_data(c) for c in remittance.get("carcs", [])],
        "rarcs": [_rarc_data(r) for r in remittance.get("rarcs", [])],
    }


def _submission_data(line: dict) -> dict:
    return {
        "procedureCode": line.get("procedureCode"),
        "referenceId": line.get("referenceId"),
        "serviceDate": _iso_date(line.get("serviceDate")),
    }


def _service_line_data(line: dict) -> dict:
    return {
        "submission": _submission_data(line),
        "remittance": _remittance_data(line.get("remittance", {})),
    }


def _misc_adjustment(adjustment: dict) -> dict:
    """Shape a claim-level CAS to the platform's misc.adjustments DB convention.

    The existing (MSSQL) producer of ``misc.adjustments`` emits raw
    ``claim_trans_adjustments`` columns, so we match those snake_case keys rather
    than the parser's camelCase, keeping the field consistent for any consumer.
    """
    return {
        "group_code": adjustment.get("groupCode"),
        "reason_code": adjustment.get("reasonCode"),
        "reason_code_amt": adjustment.get("amount"),
        "description": adjustment.get("description"),
    }


def _claim_data(claim: dict, production_date: str | None, payer: dict | None) -> dict:
    data = {
        "claimIdNumber": claim.get("claimId"),
        "claimPaymentAmount": claim.get("paidAmount"),
        "patientResponsibilityAmount": claim.get("patientResponsibility"),
        "payerClaimControlNumber": claim.get("payerControlNumber"),
        "totalClaimChargeAmount": claim.get("chargeAmount"),
        "createTimestamp": production_date,
        "serviceLines": [
            _service_line_data(line) for line in claim.get("serviceLines", [])
        ],
    }
    if payer and (payer.get("name") or payer.get("id")):
        data["loop2000b"] = {
            "payer": {"name": payer.get("name"), "id": payer.get("id")}
        }
    return data


def _master_schema_data(
    claim: dict, production_date: str | None, payer: dict | None
) -> dict:
    # Note: the top-level `status` is deliberately left unset. On a master_schema
    # document it is a pipeline status ("completed"/"failed") the data service
    # filters on -- NOT a claim status. Denial lives in CLP02 (raw parse) and,
    # downstream, in serviceLines[].remittance.status.
    return {
        "claim_id": claim.get("claimId"),
        "claim": _claim_data(claim, production_date, payer),
        "misc": {
            "adjustments": [_misc_adjustment(a) for a in claim.get("adjustments", [])]
        },
    }


def to_carc(adjustment: dict) -> CARC:
    """Build a :class:`CARC` from a parsed CAS adjustment dict."""
    return CARC.model_validate(_carc_data(adjustment))


def to_rarc(remark: dict) -> RARC:
    """Build a :class:`RARC` from a parsed LQ remark dict."""
    return RARC.model_validate(_rarc_data(remark))


def to_service_line_remittance(remittance: dict) -> ServiceLineRemittance:
    """Build a :class:`ServiceLineRemittance` from a line's ``remittance`` dict."""
    return ServiceLineRemittance.model_validate(_remittance_data(remittance))


def to_service_line(line: dict) -> ServiceLine:
    """Build a :class:`ServiceLine` (remittance + SVC-echoed submission) from a line."""
    return ServiceLine.model_validate(_service_line_data(line))


def to_claim(
    claim: dict, *, production_date: str | None = None, payer: dict | None = None
) -> Claim:
    """Build a :class:`Claim` from a parsed claim dict.

    Args:
        claim: A claim dict from :func:`parse_835`.
        production_date: The 835 production date (DTM*405) for createTimestamp.
        payer: The transaction payer ``{"name", "id"}`` (from N1*PR) to place on
            ``loop2000b.payer``.

    Returns:
        The populated :class:`Claim`.

    """
    return Claim.model_validate(_claim_data(claim, production_date, payer))


def to_master_schema(
    claim: dict, *, production_date: str | None = None, payer: dict | None = None
) -> MasterSchema:
    """Build a :class:`MasterSchema` for a single claim from a parsed claim dict.

    Args:
        claim: A claim dict from :func:`parse_835`.
        production_date: The 835 production date (DTM*405) for createTimestamp.
        payer: The transaction payer ``{"name", "id"}`` (from N1*PR).

    Returns:
        A :class:`MasterSchema` with the claim, its service-line remittance, the
        payer, and claim-level CAS under ``misc.adjustments``. The top-level
        ``status`` is left unset (it is a pipeline status, not a claim status).

    """
    return MasterSchema.model_validate(
        _master_schema_data(claim, production_date, payer)
    )


def _txn_payer(transaction: dict) -> dict:
    return {"name": transaction.get("payerName"), "id": transaction.get("payerId")}


def parse_835_to_claims(text: str) -> list[Claim]:
    """Parse a raw 835 and return one :class:`Claim` per claim across all sets."""
    return [
        to_claim(
            claim,
            production_date=txn.get("productionDate"),
            payer=_txn_payer(txn),
        )
        for txn in parse_835(text)
        for claim in txn["claims"]
    ]


def parse_835_to_master_schemas(text: str) -> list[MasterSchema]:
    """Parse a raw 835 and return one :class:`MasterSchema` per claim."""
    return [
        to_master_schema(
            claim,
            production_date=txn.get("productionDate"),
            payer=_txn_payer(txn),
        )
        for txn in parse_835(text)
        for claim in txn["claims"]
    ]
