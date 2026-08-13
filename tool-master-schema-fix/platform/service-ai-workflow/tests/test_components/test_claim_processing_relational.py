"""Tests for relational claim_processing gateway paths."""

from datetime import datetime
from unittest.mock import AsyncMock

import pytest

from app.components.gateways.claim_processing import (
    ClaimProcessingElasticFilterNode,
    ClaimProcessingElasticPusherNode,
    ClaimProcessingElasticRetrieverNode,
    ClaimProcessingStatusElasticUpdateNode,
    _find_claim_processing_row,
    _stored_claim_payload,
    reset_stale_in_progress_claims,
)
from app.models.denied_claims import DeniedClaim, StoredClaim


@pytest.fixture(autouse=True)
def relational_flag(monkeypatch):
    """Enable relational mode for this module."""
    monkeypatch.setattr(
        "app.components.gateways.claim_processing.use_relational_db",
        AsyncMock(return_value=True),
    )


@pytest.fixture
def relational_client():
    """Return a mocked relational-data client."""
    return AsyncMock()


@pytest.fixture
def denied_claim():
    """Return a sample denied claim."""
    return DeniedClaim(
        claim_id="claim-1",
        trans_id="trans-1",
        claim_create_timestamp=datetime.now(),
        denial_timestamp=datetime.now(),
        org_id="org-1",
    )


@pytest.mark.asyncio
async def test_pusher_writes_claim_processing_rows(relational_client, denied_claim):
    """Relational mode bulk-creates claim_processing rows."""
    relational_client.bulk_create.return_value = {"rows_created": 1, "ids": ["row-1"]}
    node = ClaimProcessingElasticPusherNode(
        data_client=AsyncMock(), relational_client=relational_client
    )

    result = await node.run([denied_claim])

    relational_client.bulk_create.assert_called_once()
    table, rows = relational_client.bulk_create.call_args.args
    assert table == "claim_processing"
    assert rows[0]["claim_id"] == "claim-1"
    assert rows[0]["org_id"] == "org-1"
    assert rows[0]["status"] == "not_started"
    assert "payload" not in rows[0]
    assert result["stored_claims"][0].es_doc_id == "row-1"


@pytest.mark.asyncio
async def test_pusher_handles_count_only_bulk_response(relational_client, denied_claim):
    """Relational pusher tolerates older bulk responses without row IDs."""
    relational_client.bulk_create.return_value = {"rows_created": 1}
    node = ClaimProcessingElasticPusherNode(
        data_client=AsyncMock(), relational_client=relational_client
    )

    result = await node.run([denied_claim])

    assert len(result["stored_claims"]) == 1
    assert not hasattr(result["stored_claims"][0], "es_doc_id")


@pytest.mark.asyncio
async def test_pusher_relational_bulk_fallback(relational_client, denied_claim):
    """Relational pusher falls back to individual row creates."""
    relational_client.bulk_create.side_effect = RuntimeError("bulk down")
    relational_client.create_row.return_value = {"id": "row-1"}
    node = ClaimProcessingElasticPusherNode(
        data_client=AsyncMock(), relational_client=relational_client
    )

    result = await node.run([denied_claim])

    relational_client.create_row.assert_awaited_once()
    assert result["stored_claims"][0].es_doc_id == "row-1"


@pytest.mark.asyncio
async def test_pusher_relational_individual_failure_drops_claim(
    relational_client, denied_claim
):
    """Relational individual fallback drops rows that fail to create."""
    relational_client.bulk_create.side_effect = RuntimeError("bulk down")
    relational_client.create_row.side_effect = RuntimeError("row down")
    node = ClaimProcessingElasticPusherNode(
        data_client=AsyncMock(), relational_client=relational_client
    )

    result = await node.run([denied_claim])

    assert result == {"stored_claims": []}


@pytest.mark.asyncio
async def test_status_updater_updates_relational_row(relational_client):
    """Relational mode updates typed status columns."""
    claim = StoredClaim(
        claim_id="claim-1",
        trans_id="trans-1",
        claim_create_timestamp=datetime.now(),
        denial_timestamp=datetime.now(),
        org_id="org-1",
        status="not_started",
    )
    claim.es_doc_id = "row-1"
    relational_client.get_row.return_value = {
        "id": "row-1",
        "data": claim.model_dump_jsonable(),
    }
    updater = ClaimProcessingStatusElasticUpdateNode(
        data_client=AsyncMock(), relational_client=relational_client
    )

    result = await updater.run_async(
        claim=claim, status="completed", result={"ok": True}
    )

    assert result == {"success": True}
    relational_client.update_row.assert_called_once()
    table, row_id, update = relational_client.update_row.call_args.args
    assert table == "claim_processing"
    assert row_id == "row-1"
    assert update["status"] == "completed"
    assert update["processing_result"] == {"ok": True}
    assert "payload" not in update


@pytest.mark.asyncio
async def test_status_updater_relational_finds_row_by_claim_id(relational_client):
    """Relational status update can find a row when no es_doc_id is present."""
    claim = StoredClaim(
        claim_id="claim-1",
        trans_id="trans-1",
        claim_create_timestamp=datetime.now(),
        denial_timestamp=datetime.now(),
        org_id="org-1",
        status="not_started",
    )
    relational_client.query_table.return_value = {
        "items": [
            {
                "id": "row-1",
                "claim_id": "claim-1",
                "org_id": "org-1",
                "status": "not_started",
            }
        ]
    }
    updater = ClaimProcessingStatusElasticUpdateNode(
        data_client=AsyncMock(), relational_client=relational_client
    )

    result = await updater.run_async(claim=claim, status="failed", error="boom")

    assert result == {"success": True}
    relational_client.update_row.assert_awaited_once()
    update = relational_client.update_row.await_args.args[2]
    assert update["error"] == "boom"
    assert "payload" not in update


@pytest.mark.asyncio
async def test_status_updater_relational_not_found(relational_client):
    """Relational status update returns False when no row matches."""
    claim = StoredClaim(
        claim_id="claim-1",
        trans_id="trans-1",
        claim_create_timestamp=datetime.now(),
        denial_timestamp=datetime.now(),
        org_id="org-1",
        status="not_started",
    )
    relational_client.query_table.return_value = {"items": []}
    updater = ClaimProcessingStatusElasticUpdateNode(
        data_client=AsyncMock(), relational_client=relational_client
    )

    result = await updater.run_async(claim=claim, status="completed")

    assert result == {"success": False}
    relational_client.update_row.assert_not_called()


@pytest.mark.asyncio
async def test_status_updater_relational_exception(relational_client):
    """Relational status update returns False on client errors."""
    claim = StoredClaim(
        claim_id="claim-1",
        trans_id="trans-1",
        claim_create_timestamp=datetime.now(),
        denial_timestamp=datetime.now(),
        org_id="org-1",
        status="not_started",
    )
    claim.es_doc_id = "row-1"
    relational_client.get_row.side_effect = RuntimeError("down")
    updater = ClaimProcessingStatusElasticUpdateNode(
        data_client=AsyncMock(), relational_client=relational_client
    )

    result = await updater.run_async(claim=claim, status="completed")

    assert result == {"success": False}


@pytest.mark.asyncio
async def test_filter_reads_existing_relational_claim_ids(
    relational_client, denied_claim
):
    """Relational mode filters duplicates by org-scoped claim IDs."""
    relational_client.query_table.return_value = {
        "items": [{"id": "row-1", "claim_id": "claim-1"}],
        "total": 1,
    }
    node = ClaimProcessingElasticFilterNode(
        data_client=AsyncMock(), relational_client=relational_client
    )

    result = await node.run([denied_claim], org_id="org-1")

    assert result == {"filtered_claims": []}
    relational_client.query_table.assert_called_once()


@pytest.mark.asyncio
async def test_filter_relational_paginates(relational_client, denied_claim):
    """Relational filter keeps reading until a short page is returned."""
    first_page = [{"id": f"row-{i}", "claim_id": f"existing-{i}"} for i in range(1000)]
    relational_client.query_table.side_effect = [
        {"items": first_page, "total": 1001},
        {"items": [{"id": "row-final", "claim_id": "claim-1"}], "total": 1001},
    ]
    node = ClaimProcessingElasticFilterNode(
        data_client=AsyncMock(), relational_client=relational_client
    )

    result = await node.run([denied_claim], org_id="org-1")

    assert result == {"filtered_claims": []}
    assert relational_client.query_table.await_count == 2


@pytest.mark.asyncio
async def test_retriever_reads_relational_unprocessed_claims(relational_client):
    """Relational mode hydrates StoredClaim objects from query rows."""
    relational_client.query_table.return_value = {
        "items": [
            {
                "id": "row-1",
                "claim_id": "claim-1",
                "trans_id": "trans-1",
                "claim_create_timestamp": datetime.now().isoformat(),
                "denial_timestamp": datetime.now().isoformat(),
                "org_id": "org-1",
                "status": "not_started",
            }
        ],
        "total": 1,
    }
    node = ClaimProcessingElasticRetrieverNode(
        data_client=AsyncMock(), relational_client=relational_client
    )

    result = await node.run(org_id="org-1", batch_size=10, offset=0)

    assert result["total_count"] == 1
    assert result["has_more"] is False
    assert result["claims"][0].claim_id == "claim-1"
    assert result["claims"][0].es_doc_id == "row-1"


@pytest.mark.asyncio
async def test_retriever_relational_skips_malformed_rows(relational_client):
    """Relational retriever skips rows that cannot hydrate StoredClaim."""
    relational_client.query_table.return_value = {
        "items": [{"id": "bad-row", "claim_id": "claim-1"}],
        "total": 1,
    }
    node = ClaimProcessingElasticRetrieverNode(
        data_client=AsyncMock(), relational_client=relational_client
    )

    result = await node.run(org_id="org-1")

    assert result["claims"] == []
    assert result["total_count"] == 1


@pytest.mark.asyncio
async def test_startup_reset_updates_relational_rows(relational_client):
    """Relational mode resets stale in_progress rows at startup."""
    relational_client.query_table.side_effect = [
        {
            "items": [
                {
                    "id": "row-1",
                    "claim_id": "claim-1",
                    "status": "in_progress",
                }
            ],
            "total": 1,
        },
        {"items": [], "total": 0},
    ]

    result = await reset_stale_in_progress_claims(relational_client=relational_client)

    assert result == 1
    relational_client.update_row.assert_called_once()
    table, row_id, update = relational_client.update_row.call_args.args
    assert table == "claim_processing"
    assert row_id == "row-1"
    assert update["status"] == "not_started"
    assert "payload" not in update


@pytest.mark.asyncio
async def test_startup_reset_relational_exception_returns_zero(relational_client):
    """Relational startup reset swallows client failures."""
    relational_client.query_table.side_effect = RuntimeError("down")

    result = await reset_stale_in_progress_claims(relational_client=relational_client)

    assert result == 0


@pytest.mark.asyncio
async def test_find_claim_processing_row_returns_none(relational_client):
    """Helper returns None when no claim_processing rows match."""
    relational_client.query_table.return_value = {"items": []}

    result = await _find_claim_processing_row(
        relational_client, claim_id="missing", org_id="org-1"
    )

    assert result is None


def test_stored_claim_payload_without_payload_field():
    """Rows without payload are normalized from query columns."""
    result = _stored_claim_payload(
        {"id": "row-1", "claim_id": "claim-1", "org_id": "org-1"}
    )

    assert result == {
        "id": "row-1",
        "claim_id": "claim-1",
        "org_id": "org-1",
        "es_doc_id": "row-1",
    }
