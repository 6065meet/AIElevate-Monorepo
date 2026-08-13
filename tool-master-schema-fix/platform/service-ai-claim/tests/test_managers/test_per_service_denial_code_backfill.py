"""Tests for the one-time per-service denial_code_items backfill (AI-14933)."""

from unittest.mock import AsyncMock

import pytest

from app.managers.per_service_denial_code_backfill import (
    PerServiceDenialCodeBackfillManager,
)


def _denied_service(**overrides):
    service = {
        "id": "svc-denied",
        "payment": {"denied_amount": 100, "paid_amount": 0},
        "adjustments": [{"carc_code": "CO45", "description": "x"}],
    }
    service.update(overrides)
    return service


def _paid_service(**overrides):
    service = {
        "id": "svc-paid",
        "payment": {"denied_amount": 0, "paid_amount": 100},
        "adjustments": [{"carc_code": "CO45"}],
    }
    service.update(overrides)
    return service


def _hit(services, doc_id="es-1", sort_value="claim-1"):
    return {"_id": doc_id, "sort": [sort_value], "_source": {"services": services}}


@pytest.mark.asyncio
async def test_backfill_attaches_per_service_items():
    """Each denied line gains the items the ingest builder would produce."""
    data = AsyncMock()
    # One short page (< page size) → the sweep ends after a single round.
    data.search_docs.return_value = {"hits": {"hits": [_hit([_denied_service()])]}}
    mgr = PerServiceDenialCodeBackfillManager(data_client=data)

    processed = await mgr.run()

    assert processed == 1
    data.bulk_update_documents.assert_awaited_once()
    index_arg, updates = data.bulk_update_documents.await_args.args
    assert index_arg == "claims"
    assert updates == [
        {
            "_id": "es-1",
            "body": {
                "services": [
                    {
                        "id": "svc-denied",
                        "payment": {"denied_amount": 100, "paid_amount": 0},
                        "adjustments": [{"carc_code": "CO45", "description": "x"}],
                        "denial_code_items": [
                            {"code": "CO45", "count": 1, "description": "x"}
                        ],
                    }
                ]
            },
        }
    ]


@pytest.mark.asyncio
async def test_backfill_leaves_paid_lines_without_items():
    """Paid lines carry none, and a stale value is cleared rather than kept."""
    data = AsyncMock()
    data.search_docs.return_value = {
        "hits": {
            "hits": [
                _hit([_paid_service(denial_code_items=[{"code": "CO45", "count": 1}])])
            ]
        }
    }
    mgr = PerServiceDenialCodeBackfillManager(data_client=data)

    await mgr.run()

    _, updates = data.bulk_update_documents.await_args.args
    assert "denial_code_items" not in updates[0]["body"]["services"][0]


@pytest.mark.asyncio
async def test_backfill_is_a_no_op_when_nothing_pending():
    """An empty pending set writes nothing — this is the converged steady state."""
    data = AsyncMock()
    data.search_docs.return_value = {"hits": {"hits": []}}
    mgr = PerServiceDenialCodeBackfillManager(data_client=data)

    assert await mgr.run() == 0
    data.bulk_update_documents.assert_not_awaited()


def test_pending_query_selects_only_claims_still_missing_the_field():
    """The sweep is gated so it converges instead of rematching forever."""
    mgr = PerServiceDenialCodeBackfillManager(data_client=AsyncMock())

    query = mgr._pending_query()["bool"]

    # Claim-level codes present: the union is non-empty, so some line must get items.
    assert {"exists": {"field": "denial_code_items"}} in query["filter"]
    # ...and no service line carries the per-service breakdown yet. `services` is
    # mapped as nested, so this has to be a nested query to match at all.
    assert query["must_not"] == [
        {
            "nested": {
                "path": "services",
                "query": {"exists": {"field": "services.denial_code_items.code"}},
            }
        }
    ]


@pytest.mark.asyncio
async def test_waits_for_the_mapping_before_sweeping():
    """Writing before the alias swap risks the reindex dropping the updates."""
    data = AsyncMock()

    # Gateway-enveloped shape ({"mapping": {...}}), which is what DataServiceClient
    # returns — the unwrap here is what a previous backfill got wrong.
    data.get_index_mapping.return_value = {
        "mapping": {
            "mappings": {
                "properties": {"services": {"properties": {"denial_code_items": {}}}}
            }
        }
    }
    mgr = PerServiceDenialCodeBackfillManager(data_client=data)
    assert await mgr._is_per_service_field_mapped() is True

    # Field absent → not ready.
    data.get_index_mapping.return_value = {
        "mapping": {"mappings": {"properties": {"services": {"properties": {}}}}}
    }
    assert await mgr._is_per_service_field_mapped() is False

    # Unwrapped shape (service-ai-data's own data_manager) works too.
    data.get_index_mapping.return_value = {
        "mappings": {
            "properties": {"services": {"properties": {"denial_code_items": {}}}}
        }
    }
    assert await mgr._is_per_service_field_mapped() is True

    # A gateway error must read as "not ready", never crash startup.
    data.get_index_mapping.side_effect = RuntimeError("gateway down")
    assert await mgr._is_per_service_field_mapped() is False
