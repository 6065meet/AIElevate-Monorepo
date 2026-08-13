"""X12 835 (ERA) remittance parser.

Parses a raw X12 835 (Health Care Claim Payment / Remittance Advice, TR3
005010X221A1) into structured remittance dicts, so real CARC/RARC denial signal
can reach downstream consumers. This is a focused, dependency-free parser (see
spike AI-14735 for the build-vs-buy decision).

Code systems (see https://x12.org/codes): CARC = external code source 139,
RARC = 411, claim status category = 507. CARC/RARC live only in the 835 (``CAS``
adjustments carry CARCs; ``LQ`` remarks carry RARCs; ``CLP`` carries claim
status and amounts).

Output per transaction set::

    {
        "payerName": str | None,          # N1*PR name
        "payerId": str | None,            # N1*PR id (N104)
        "payeeName": str | None,          # N1*PE name
        "payeeId": str | None,            # N1*PE id (N104)
        "productionDate": str | None,     # DTM*405
        "totalPaid": float,               # BPR02
        "claims": [
            {
                "claimId": str,                    # CLP01
                "claimStatusCode": str,            # CLP02 (raw)
                "status": "denial" | "paid-or-adjusted",   # denial iff CLP02 == "4"
                "chargeAmount": float,             # CLP03
                "paidAmount": float,               # CLP04
                "patientResponsibility": float,    # CLP05
                "payerControlNumber": str | None,  # CLP07
                "adjustments": [Adjustment, ...],  # claim-level CAS
                "serviceLines": [
                    {
                        "procedureQualifier": str | None,  # SVC01 (e.g. "HC")
                        "procedureCode": str | None,       # SVC01 procedure
                        "chargeAmount": float,             # SVC02
                        "referenceId": str | None,         # REF*6R
                        "serviceDate": str | None,         # DTM*472
                        "remittance": {
                            "allowedAmount": float,        # AMT*B6
                            "paidAmount": float,           # SVC03
                            "zeroPaid": bool,              # paidAmount == 0 (fact)
                            "carcs": [Adjustment, ...],    # line-level CAS
                            "rarcs": [{"code", "description"}, ...],  # LQ
                            "createTimestamp": str | None, # productionDate
                        },
                    },
                ],
            },
        ],
    }

where ``Adjustment`` is::

    {"code": "CO45", "groupCode": "CO", "reasonCode": "45",
     "amount": float, "quantity": float | None, "description": None}

The CARC ``code`` is ``groupCode + reasonCode`` (e.g. ``"CO45"``). Human-readable
descriptions are left ``None`` here; classifying a line as a denial and resolving
code descriptions belong to the CARC/RARC normalization layer (AI-14455), not to
this parser, whose job is faithful extraction.
"""

from library_ai_x12.common import safe_float

# Fallbacks when the ISA envelope is absent or non-standard.
_DEFAULT_ELEMENT_SEP = "*"
_DEFAULT_SUBELEMENT_SEP = ">"
_DEFAULT_SEGMENT_TERM = "~"

# CLP02 claim status code 4 = "Denied" (X12 code source 507).
_DENIED_CLAIM_STATUS = "4"


def _element(segment: list[str], index: int) -> str:
    """Return a stripped element, or an empty string if it is absent."""
    if index < len(segment):
        return segment[index].strip()
    return ""


def _separators(clean: str) -> tuple[str, str, str]:
    """Derive (element, sub-element, segment) separators from the ISA envelope.

    The ISA segment is fixed-width: element separator at index 3, sub-element
    separator at index 104, segment terminator at index 105.
    """
    if clean.startswith("ISA") and len(clean) >= 106:
        return clean[3], clean[104], clean[105]
    return _DEFAULT_ELEMENT_SEP, _DEFAULT_SUBELEMENT_SEP, _DEFAULT_SEGMENT_TERM


def _tokenize(text: str) -> tuple[list[list[str]], str]:
    """Split raw 835 text into element-tokenized segments and the sub-element sep."""
    clean = text.replace("\r", "").replace("\n", "")
    if not clean.strip():
        return [], _DEFAULT_SUBELEMENT_SEP

    element_sep, subelement_sep, segment_term = _separators(clean)
    segments = [
        raw.split(element_sep) for raw in clean.split(segment_term) if raw.strip()
    ]
    return segments, subelement_sep


def _parse_cas(segment: list[str]) -> list[dict]:
    """Parse a CAS segment into one adjustment per (reason, amount, quantity) triplet.

    A single CAS carries one group code (CAS01) and up to six adjustment
    triplets. Naive parsers keep only the first triplet; we keep them all.
    """
    group_code = _element(segment, 1)
    adjustments = []
    index = 2
    while index < len(segment):
        reason_code = _element(segment, index)
        if reason_code:
            quantity = _element(segment, index + 2)
            adjustments.append(
                {
                    "code": f"{group_code}{reason_code}",
                    "groupCode": group_code,
                    "reasonCode": reason_code,
                    "amount": safe_float(_element(segment, index + 1)),
                    "quantity": safe_float(quantity) if quantity else None,
                    "description": None,
                }
            )
        index += 3
    return adjustments


def _new_transaction() -> dict:
    return {
        "payerName": None,
        "payerId": None,
        "payeeName": None,
        "payeeId": None,
        "productionDate": None,
        "totalPaid": 0.0,
        "claims": [],
    }


def _new_claim(segment: list[str]) -> dict:
    status_code = _element(segment, 2)
    return {
        "claimId": _element(segment, 1),
        "claimStatusCode": status_code,
        "status": "denial"
        if status_code == _DENIED_CLAIM_STATUS
        else "paid-or-adjusted",
        "chargeAmount": safe_float(_element(segment, 3)),
        "paidAmount": safe_float(_element(segment, 4)),
        "patientResponsibility": safe_float(_element(segment, 5)),
        "payerControlNumber": _element(segment, 7) or None,
        "adjustments": [],
        "serviceLines": [],
    }


def _new_service_line(
    segment: list[str], subelement_sep: str, production_date: str | None
) -> dict:
    composite = _element(segment, 1)
    parts = composite.split(subelement_sep) if composite else []
    qualifier = parts[0] if parts else None
    procedure = parts[1] if len(parts) > 1 else qualifier
    paid_amount = abs(safe_float(_element(segment, 3)))
    return {
        "procedureQualifier": qualifier,
        "procedureCode": procedure,
        "chargeAmount": safe_float(_element(segment, 2)),
        "referenceId": None,
        "serviceDate": None,
        "remittance": {
            "allowedAmount": 0.0,
            "paidAmount": paid_amount,
            # Neutral fact only: a $0-paid line may be a denial OR a fully
            # adjudicated deductible/coinsurance line. Classifying it needs the
            # CARC reason-code taxonomy and is left to downstream (AI-14455).
            "zeroPaid": paid_amount == 0.0,
            "carcs": [],
            "rarcs": [],
            "createTimestamp": production_date,
        },
    }


def parse_835(text: str) -> list[dict]:
    """Parse a raw X12 835 into a list of transaction-set dicts.

    Args:
        text: Raw 835 content. Segment newlines are tolerated.

    Returns:
        One dict per ST/835 transaction set (see module docstring). Non-835 or
        empty input yields an empty list.

    """
    segments, subelement_sep = _tokenize(text)

    transactions: list[dict] = []
    transaction: dict | None = None
    claim: dict | None = None
    line: dict | None = None
    # CAS before the first SVC is claim-level; after an SVC it is line-level.
    cas_scope: str | None = None

    for segment in segments:
        tag = segment[0].strip()

        if tag == "ST" and _element(segment, 1) == "835":
            transaction = _new_transaction()
            transactions.append(transaction)
            claim = line = None
            cas_scope = None

        elif transaction is None:
            continue

        elif tag == "BPR":
            transaction["totalPaid"] = safe_float(_element(segment, 2))

        elif tag == "N1":
            # N1*<PR|PE>*<name>*<id qualifier>*<id>
            entity = _element(segment, 1)
            if entity == "PR":
                transaction["payerName"] = _element(segment, 2)
                transaction["payerId"] = _element(segment, 4) or None
            elif entity == "PE":
                transaction["payeeName"] = _element(segment, 2)
                transaction["payeeId"] = _element(segment, 4) or None

        elif tag == "DTM":
            qualifier = _element(segment, 1)
            if qualifier == "405" and transaction["productionDate"] is None:
                transaction["productionDate"] = _element(segment, 2)
            elif qualifier == "472" and line is not None:
                line["serviceDate"] = _element(segment, 2)

        elif tag == "CLP":
            claim = _new_claim(segment)
            transaction["claims"].append(claim)
            line = None
            cas_scope = "claim"

        elif tag == "SVC" and claim is not None:
            line = _new_service_line(
                segment, subelement_sep, transaction["productionDate"]
            )
            claim["serviceLines"].append(line)
            cas_scope = "line"

        elif tag == "CAS":
            adjustments = _parse_cas(segment)
            if cas_scope == "line" and line is not None:
                line["remittance"]["carcs"].extend(adjustments)
            elif claim is not None:
                claim["adjustments"].extend(adjustments)

        elif tag == "AMT" and line is not None:
            if _element(segment, 1) == "B6":
                line["remittance"]["allowedAmount"] = abs(
                    safe_float(_element(segment, 2))
                )

        elif tag == "REF" and line is not None:
            if _element(segment, 1) == "6R":
                line["referenceId"] = _element(segment, 2) or None

        elif tag == "LQ" and line is not None:
            remark_code = _element(segment, 2)
            if remark_code:
                line["remittance"]["rarcs"].append(
                    {"code": remark_code, "description": None}
                )

    return transactions
