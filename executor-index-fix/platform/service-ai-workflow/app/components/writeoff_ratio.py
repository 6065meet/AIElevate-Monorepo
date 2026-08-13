"""Nodes to compute write-off ratios for claims."""

from typing import Any

from haystack import component
from haystack_integrations.document_stores.elasticsearch import (
    ElasticsearchDocumentStore,
)


@component
class WriteoffRetrieverNode:
    """Node to retrieve claims for write-off ratio computation.

    Retrieves claims from Elasticsearch that:
      - Have any service with billed_amount > 0 or denied_amount > 0
      - Do NOT yet have a write_off_ratio field
    """

    def __init__(
        self,
        document_store: ElasticsearchDocumentStore,
        index: str,
        size: int = 100,
        writeoff_field: str = "write_off_ratio",
        source_fields: list[str] | None = None,
        track_total_hits: bool = False,
    ) -> None:
        """Initialize the retriever node."""
        self.document_store = document_store
        self.index = index
        self.size = size
        self.writeoff_field = writeoff_field
        # By default we only need the services for compute
        self.source_fields = source_fields or ["services"]
        self.track_total_hits = track_total_hits

    @component.output_types(es_response=dict[str, Any])
    def run(self) -> dict[str, Any]:
        """Run the ES query to retrieve relevant claims."""
        es = self.document_store.client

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

        resp = es.search(index=self.index, body=body)
        return {"es_response": resp}


@component
class WriteoffComputeNode:
    """Takes raw ES search results and computes write_off_ratio per document.

    Output:
      {
        "writeoff_results": {
          "<doc_id>": <write_off_ratio_float>,
          ...
        }
        }
    """

    @component.output_types(writeoff_ratios=dict[str, float])
    def run(self, es_response: dict[str, Any]) -> dict[str, Any]:
        """Compute write-off ratios from ES response."""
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
    """Node to write computed write-off ratios back to Elasticsearch.

    Takes computed write-off ratios and updates them as a new field in the
    Elasticsearch documents using partial updates (not replacing the entire doc).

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
        document_store: ElasticsearchDocumentStore,
        index: str,
        writeoff_field: str = "write_off_ratio",
    ) -> None:
        """Initialize the writer node."""
        self.document_store = document_store
        self.index = index
        self.writeoff_field = writeoff_field

    @component.output_types(write_results=dict[str, Any])
    def run(
        self, writeoff_ratios: dict[str, float], es_response: dict[str, Any]
    ) -> dict[str, Any]:
        """Write computed ratios back to Elasticsearch.

        Args:
            writeoff_ratios: Mapping of doc_id to computed write-off ratio
            es_response: Original ES response to maintain document context

        Returns:
            Dictionary with write operation results

        """
        if not writeoff_ratios:
            return {"write_results": {"documents_written": 0, "doc_ids": []}}

        es = self.document_store.client
        successful_updates = 0
        doc_ids = list(writeoff_ratios.keys())

        try:
            # Use Elasticsearch's _update API for partial updates
            # This preserves all existing fields and only adds/updates the
            # write_off_ratio field
            for doc_id, ratio in writeoff_ratios.items():
                update_body = {
                    "doc": {
                        self.writeoff_field: ratio,
                    }
                }

                response = es.update(
                    index=self.index,
                    id=doc_id,
                    body=update_body,
                )

                # Check if update was successful
                if response.get("result") in ("updated", "created"):
                    successful_updates += 1

            return {
                "write_results": {
                    "documents_written": successful_updates,
                    "doc_ids": doc_ids,
                }
            }
        except Exception as e:
            # Log and re-raise the error for pipeline visibility
            error_msg = (
                f"Failed to update {len(writeoff_ratios)} documents in "
                f"Elasticsearch: {e}"
            )
            raise RuntimeError(error_msg) from e
