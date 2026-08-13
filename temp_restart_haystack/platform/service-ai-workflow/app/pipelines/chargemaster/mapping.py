"""Chargemaster CSV row mapping helpers.

These helpers isolate the deterministic row-to-document transformation used by
the pipeline factory. Keeping them separate from the Haystack graph and file
lifecycle logic makes the batch runner easier to read and test.
"""

import json
from collections.abc import Iterable

from haystack import Document

from app.utils.uuid import hash_uuid


def row_to_document(
    contract_id: str,
    payer_id: str,
    payer_name: str,
    header: list[str],
    row: list[str],
) -> Document:
    """Convert a CSV row to a Haystack document."""
    row_dict = dict(zip(header, row, strict=False))
    row_id = hash_uuid(",".join(row) + contract_id + payer_id)
    row_dict["id"] = row_id
    row_dict["payer_id"] = payer_id
    row_dict["payer_name"] = payer_name
    row_dict["contract_id"] = contract_id
    return Document(id=row_id, content=json.dumps(row_dict))


def map_rows_to_documents(
    contract_id: str,
    payer_id: str,
    payer_name: str,
    header: list[str],
    csv_iter: Iterable[list[str]],
) -> Iterable[Document]:
    """Map CSV rows to Haystack documents lazily."""
    return map(
        lambda row: row_to_document(contract_id, payer_id, payer_name, header, row),
        csv_iter,
    )
