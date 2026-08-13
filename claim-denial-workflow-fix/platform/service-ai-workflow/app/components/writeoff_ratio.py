"""Nodes to compute write-off ratios for claims using the Data Service API."""

from typing import Any

from haystack import component
from library_ai_data_client.data_service_client import DataServiceClient


@component
class WriteoffRetrieverNode:
    """Node to retrieve claims for write-off ratio computation.

    Retrieves claims from the Data Service (backed by ES) that:
      - Have any service with billed_amount > 0 or denied_amount > 0
      - Do NOT yet have a write_off_ratio field
    """

    def __init__(
        self,
        data_client: DataServiceClient | None,
        index: str,
        size: int = 100,
        writeoff_field: str = "write_off_ratio",
        source_fields: list[str] | None = None,
        track_total_hits: bool = False,
    ) -> None:
        """Initialize the retriever node."""
        # Allow DI of a shared client, or create one if not provided
        self.data_client = data_client or DataServiceClient()
        self.index = index
        self.size = size
        self.writeoff_field = writeoff_field
        # By default we only need the services for compute
        self.source_fields = source_fields or ["services"]
        self.track_total_hits = track_total_hits

    @component.output_types(es_response=dict[str, Any])
    async def run(self) -> dict[str, Any]:
        """Run the search query to retrieve relevant claims via the Data Service."""
        body: dict[str, Any] = {
            "size": self.size,
            "track_total_hits": self.track_total_hits,
            "_source": self.source_fields,
            "query": {
                "bool": {
                    "filter": [
                        {
                            "nested": {
                                "path": "services",
                                "query": {
                                    "bool": {
                                        "should": [
                                            {
                                                "range": {
                                                    "services.payment.billed_amount": {
                                                        "gt": 0
                                                    }
                                                }
                                            },
                                            {
                                                "range": {
                                                    "services.payment.denied_amount": {
                                                        "gt": 0
                                                    }
                                                }
                                            },
                                        ]
                                    }
                                },
                            }
                        }
                    ],
                    "must_not": [
                        {"exists": {"field": self.writeoff_field}},
                    ],
                }
            },
        }

        # DataServiceClient.search_docs returns an ES-like JSON body, so we can
        # keep the downstream computation logic unchanged.
        resp = await self.data_client.search_docs(index=self.index, query_body=body)
        return {"es_response": resp}


@component
class WriteoffComputeNode:
    """Takes raw search results and computes write_off_ratio per document.

    Output:
      {
        "writeoff_ratios": {
          "<doc_id>": <write_off_ratio_float>,
          ...
        }
      }
    """

    @component.output_types(writeoff_ratios=dict[str, float])
    def run(self, es_response: dict[str, Any]) -> dict[str, Any]:
        """Compute write-off ratios from search response."""
        hits = es_response.get("hits", {}).get("hits", []) or []
        writeoff_ratios: dict[str, float] = {}

        for hit in hits:
            doc_id = hit.get("_id")
            if not doc_id:
                # Skip malformed hits without an ID
                continue

            source = hit.get("_source", {}) or {}
            services = source.get("services") or []
            if not services:
                writeoff_ratios[doc_id] = 0.0
                continue

            total_billed = 0.0
            total_paid = 0.0
            total_allowed = 0.0
            total_adjustments = 0.0

            for service in services:
                payment = service.get("payment") or {}
                billed = float(payment.get("billed_amount") or 0.0)
                paid = float(payment.get("paid_amount") or 0.0)
                allowed = float(payment.get("allowed_amount") or 0.0)

                total_billed += billed
                total_paid += paid
                total_allowed += allowed

                adjustments = service.get("adjustments") or []
                if adjustments:
                    # Sum only write-off / contractual adjustments
                    total_adjustments += sum(
                        float(adj.get("amount") or 0.0)
                        for adj in adjustments
                        if (adj.get("nature") or "") in ("write-off", "contractual")
                        or (adj.get("type") or "") in ("write-off", "contractual")
                    )

            if total_billed <= 0:
                writeoff_ratio = 0.0
            else:
                if total_allowed > 0:
                    base_write_offs = total_billed - total_allowed
                else:
                    base_write_offs = total_billed - total_paid

                total_write_offs = base_write_offs + total_adjustments
                writeoff_ratio = round((total_write_offs / total_billed) * 100, 4)

            writeoff_ratios[doc_id] = writeoff_ratio

        return {"writeoff_ratios": writeoff_ratios}


@component
class WriteoffWriterNode:
    """Node to write computed write-off ratios back via the Data Service.

    Takes computed write-off ratios and updates them as a new field in the
    underlying documents using partial updates (not replacing the entire doc).

    Output:
      {
        "write_results": {
          "documents_written": <int>,
          "doc_ids": [<doc_id>, ...]
        }
      }
    """

    def __init__(
        self,
        data_client: DataServiceClient | None,
        index: str,
        writeoff_field: str = "write_off_ratio",
    ) -> None:
        """Initialize the writer node."""
        self.data_client = data_client or DataServiceClient()
        self.index = index
        self.writeoff_field = writeoff_field

    @component.output_types(write_results=dict[str, Any])
    async def run(
        self, writeoff_ratios: dict[str, float], es_response: dict[str, Any]
    ) -> dict[str, Any]:
        """Write computed ratios back via the Data Service.

        Args:
            writeoff_ratios: Mapping of doc_id to computed write-off ratio
            es_response: Original search response (for context; currently unused)

        Returns:
            Dictionary with write operation results

        """
        if not writeoff_ratios:
            return {"write_results": {"documents_written": 0, "doc_ids": []}}

        successful_updates = 0
        doc_ids = list(writeoff_ratios.keys())

        try:
            # Use DataServiceClient.update_document for partial updates.
            # Assumes the Data Service forwards `{"doc": {...}}` semantics
            # to the underlying ES _update API.
            for doc_id, ratio in writeoff_ratios.items():
                update_body = {
                    "doc": {
                        self.writeoff_field: ratio,
                    }
                }

                response = await self.data_client.update_document(
                    index=self.index,
                    doc_id=doc_id,
                    document_body=update_body,
                )

                # Mirror ES-style result contract if the Data Service preserves it
                if response.get("result") in ("updated", "created"):
                    successful_updates += 1

            return {
                "write_results": {
                    "documents_written": successful_updates,
                    "doc_ids": doc_ids,
                }
            }
        except Exception as e:  # pragma: no cover - defensive
            error_msg = f"Failed to update {len(writeoff_ratios)} documents via Data Service: {e}"  # noqa: E501
            raise RuntimeError(error_msg) from e
