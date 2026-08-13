"""Fill human-readable CARC/RARC descriptions on parsed 835 dicts (AI-14455).

A distinct normalization step, kept separate from :func:`parse_835` (which does
faithful extraction and leaves descriptions ``None``): this fills them in place
from the X12 reference (:mod:`library_ai_x12.codes`) for raw-dict consumers. The
pydantic converters do the same enrichment on their output.
"""

from library_ai_x12.codes import describe_carc, describe_rarc


def _fill_carc(adjustment: dict) -> None:
    if not adjustment.get("description"):
        adjustment["description"] = describe_carc(adjustment.get("reasonCode"))


def describe_transactions(transactions: list[dict]) -> list[dict]:
    """Fill CARC/RARC descriptions on parsed 835 transactions, in place.

    Args:
        transactions: The list returned by :func:`parse_835`.

    Returns:
        The same list, with each CARC (line-level and claim-level) and RARC whose
        ``description`` was empty filled from the X12 reference.

    """
    for transaction in transactions:
        for claim in transaction["claims"]:
            for adjustment in claim["adjustments"]:
                _fill_carc(adjustment)
            for line in claim["serviceLines"]:
                remittance = line["remittance"]
                for carc in remittance["carcs"]:
                    _fill_carc(carc)
                for rarc in remittance["rarcs"]:
                    if not rarc.get("description"):
                        rarc["description"] = describe_rarc(rarc.get("code"))
    return transactions
