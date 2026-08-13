"""Unit tests for RelationalDataManager."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError

from app.managers.relational_data_manager import RelationalDataManager
from app.models.requests import (
    BulkCreateRequest,
    BulkDeleteRequest,
    CreateRequest,
    FilterSpec,
    NodeOperation,
    TransactionRequest,
    UpdateRequest,
)
from app.models.responses import RowResponse
from app.utils.filtering import FilterOperator

# ─── Fixtures ────────────────────────────────────────────────────────────────


@pytest.fixture
def mock_db():
    """Return a mock AsyncSession with synchronous add/add_all/expire_all."""
    db = AsyncMock()
    db.add = MagicMock()
    db.add_all = MagicMock()
    db.delete = AsyncMock()
    db.expire_all = MagicMock()
    return db


@pytest.fixture
def manager(mock_db):
    """Return a RelationalDataManager wired to the mock DB session."""
    return RelationalDataManager(mock_db)


def _make_mock_row(table: str = "claim", **kwargs):
    """Build a minimal mock ORM instance suitable for _model_to_flat_dict."""
    row_id = kwargs.pop("id", uuid.uuid4())
    mock = MagicMock()
    mock.id = row_id
    mock.__tablename__ = table
    for k, v in kwargs.items():
        setattr(mock, k, v)
    return mock


# ─── TABLE_REGISTRY / resolve_model ──────────────────────────────────────────


def test_resolve_model_known_table():
    """resolve_model returns the correct ORM class for every registered table."""
    from app.core.table_registry import TABLE_REGISTRY, resolve_model

    for table_name in TABLE_REGISTRY:
        model = resolve_model(table_name)
        assert model is TABLE_REGISTRY[table_name]


def test_seed_models_with_string_ids_are_registered():
    """Seed tables inheriting the SQLAlchemy base are exposed by the API."""
    from app.core.table_registry import resolve_model

    model = resolve_model("connection_configuration")

    assert model.__tablename__ == "connection_configuration"


def test_resolve_model_unknown_table_raises_400():
    """resolve_model raises HTTP 400 for any name not in the registry."""
    from app.core.table_registry import resolve_model

    with pytest.raises(HTTPException) as exc_info:
        resolve_model("does_not_exist")
    assert exc_info.value.status_code == 400
    assert "does_not_exist" in exc_info.value.detail


# ─── _translate_error ─────────────────────────────────────────────────────────


def test_translate_error_passes_through_http_exception(manager):
    """HTTPException is returned unchanged by _translate_error."""
    original = HTTPException(status_code=422, detail="bad")
    result = manager._translate_error(original)
    assert result is original


def test_translate_error_integrity_error_becomes_409(manager):
    """IntegrityError is translated to HTTP 409 by _translate_error."""
    orig = MagicMock()
    exc = IntegrityError("stmt", "params", orig)
    result = manager._translate_error(exc)
    assert result.status_code == 409


def test_translate_error_generic_becomes_500(manager):
    """Any unrecognised exception becomes HTTP 500."""
    result = manager._translate_error(RuntimeError("boom"))
    assert result.status_code == 500


def test_coerce_invalid_uuid_becomes_422(manager):
    """Invalid UUID filter values are client errors rather than server errors."""
    from app.models.domain.platform import OrganizationConnection

    column = OrganizationConnection.__table__.c.organization_id

    with pytest.raises(HTTPException) as exc_info:
        manager._coerce_column_value(column, "not-a-uuid")

    assert exc_info.value.status_code == 422


def test_coerce_execution_primary_key_keeps_opaque_string(manager):
    """Execution primary keys are workflow-generated opaque strings, not UUIDs."""
    from app.models.domain.audit import Execution

    result = manager._coerce_primary_key(Execution, "LS_tBJ8Bk5ksxmNptmt0")

    assert result == "LS_tBJ8Bk5ksxmNptmt0"


# ─── _build_filters ───────────────────────────────────────────────────────────


@pytest.fixture
def claim_model():
    """Return the Claim ORM model class."""
    from app.models.domain.claims import Claim

    return Claim


def test_build_filters_eq(manager, claim_model):
    """EQ filter produces exactly one SQLAlchemy WHERE clause."""
    specs = [FilterSpec(field="status", operator=FilterOperator.EQ, value="denied")]
    clauses = manager._build_filters(claim_model, specs)
    assert len(clauses) == 1


def test_build_filters_unknown_field_raises_400(manager, claim_model):
    """Filter on a field that doesn't exist on the model raises HTTP 400."""
    specs = [
        FilterSpec(field="nonexistent_field", operator=FilterOperator.EQ, value="x")
    ]
    with pytest.raises(HTTPException) as exc_info:
        manager._build_filters(claim_model, specs)
    assert exc_info.value.status_code == 400


def test_build_filters_all_operators(manager, claim_model):
    """All comparison operators (eq/ne/gt/gte/lt/lte) each produce one WHERE clause."""
    operators = [
        FilterOperator.EQ,
        FilterOperator.NE,
        FilterOperator.GT,
        FilterOperator.GTE,
        FilterOperator.LT,
        FilterOperator.LTE,
    ]
    for op in operators:
        specs = [FilterSpec(field="billed_amount", operator=op, value=100.0)]
        clauses = manager._build_filters(claim_model, specs)
        assert len(clauses) == 1


def test_build_filters_contains(manager, claim_model):
    """CONTAINS filter produces an ILIKE WHERE clause."""
    specs = [FilterSpec(field="status", operator=FilterOperator.CONTAINS, value="den")]
    clauses = manager._build_filters(claim_model, specs)
    assert len(clauses) == 1


def test_build_filters_in(manager, claim_model):
    """IN filter with a list of values produces one WHERE clause."""
    specs = [
        FilterSpec(
            field="status", operator=FilterOperator.IN, value=["denied", "approved"]
        )
    ]
    clauses = manager._build_filters(claim_model, specs)
    assert len(clauses) == 1


def test_build_filters_coerces_uuid_strings(manager):
    """UUID filter strings are coerced before SQLAlchemy bind construction."""
    from app.models.domain.platform import OrganizationConnection

    org_id = uuid.uuid4()
    specs = [
        FilterSpec(
            field="organization_id",
            operator=FilterOperator.EQ,
            value=str(org_id),
        )
    ]

    clauses = manager._build_filters(OrganizationConnection, specs)

    assert clauses[0].right.value == org_id


def test_build_filters_coerces_datetime_strings(manager):
    """Datetime filter strings are coerced before SQLAlchemy bind construction."""
    from app.models.domain.audit import Execution

    specs = [
        FilterSpec(
            field="start_time",
            operator=FilterOperator.GTE,
            value="2026-01-01T00:00:00Z",
        )
    ]

    clauses = manager._build_filters(Execution, specs)

    assert clauses[0].right.value == datetime(2026, 1, 1, tzinfo=timezone.utc)


# ─── _resolve_load_options ────────────────────────────────────────────────────


def test_resolve_load_options_valid_path(manager):
    """Single-segment join path resolves to one selectinload option."""
    from app.models.domain.claims import Claim

    options = manager._resolve_load_options(Claim, ["services"])
    assert len(options) == 1


def test_resolve_load_options_dot_path(manager):
    """Dot-notation join path resolves to a single chained selectinload option."""
    from app.models.domain.claims import Claim

    options = manager._resolve_load_options(Claim, ["services.adjustments"])
    assert len(options) == 1


def test_resolve_load_options_unknown_segment_raises_400(manager):
    """A join path segment with no matching relationship raises HTTP 400."""
    from app.models.domain.claims import Claim

    with pytest.raises(HTTPException) as exc_info:
        manager._resolve_load_options(Claim, ["nonexistent"])
    assert exc_info.value.status_code == 400


def test_resolve_load_options_empty(manager):
    """Empty join list returns an empty options list."""
    from app.models.domain.claims import Claim

    options = manager._resolve_load_options(Claim, [])
    assert options == []


# ─── _inject_fk ───────────────────────────────────────────────────────────────


def test_inject_fk_known_relationship(manager):
    """_inject_fk resolves Claim.services to {claim_id: parent_id}."""
    from app.models.domain.claims import Claim

    parent_id = uuid.uuid4()
    fk = manager._inject_fk(Claim, parent_id, "services")
    assert "claim_id" in fk
    assert fk["claim_id"] == parent_id


def test_inject_fk_unknown_relationship_raises_400(manager):
    """_inject_fk raises HTTP 400 when the relationship name not on the model."""
    from app.models.domain.claims import Claim

    with pytest.raises(HTTPException) as exc_info:
        manager._inject_fk(Claim, uuid.uuid4(), "no_such_rel")
    assert exc_info.value.status_code == 400


# ─── CRUD — create_row ────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_create_row_calls_add_and_commit(manager, mock_db):
    """create_row adds the instance, flushes, and commits within the session."""
    row_id = uuid.uuid4()
    mock_instance = MagicMock()
    mock_instance.id = row_id
    mock_instance.__tablename__ = "claim"

    sentinel = RowResponse(id=row_id, table="claim", data={})

    with patch("app.managers.relational_data_manager.resolve_model") as mock_resolve:
        mock_model = MagicMock(return_value=mock_instance)
        mock_model.__tablename__ = "claim"
        mock_resolve.return_value = mock_model

        with patch.object(manager, "_to_row_response", return_value=sentinel):
            req = CreateRequest(data={"status": "denied"})
            result = await manager.create_row("claim", req)

    mock_db.add.assert_called_once()
    mock_db.flush.assert_called_once()
    mock_db.commit.assert_called_once()
    assert result is sentinel


@pytest.mark.asyncio
async def test_create_row_rolls_back_on_integrity_error(manager, mock_db):
    """create_row rolls back and raises HTTP 409 on an IntegrityError."""
    mock_db.flush.side_effect = IntegrityError("stmt", "params", MagicMock())

    with patch("app.managers.relational_data_manager.resolve_model") as mock_resolve:
        mock_model = MagicMock(return_value=MagicMock())
        mock_model.__tablename__ = "claim"
        mock_resolve.return_value = mock_model

        req = CreateRequest(data={"status": "denied"})
        with pytest.raises(HTTPException) as exc_info:
            await manager.create_row("claim", req)

    assert exc_info.value.status_code == 409
    mock_db.rollback.assert_called_once()


# ─── CRUD — update_row ────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_update_row_missing_row_raises_404(manager, mock_db):
    """update_row raises HTTP 404 when the target row does not exist."""
    mock_db.get.return_value = None

    with patch("app.managers.relational_data_manager.resolve_model") as mock_resolve:
        mock_resolve.return_value = MagicMock(__tablename__="claim")
        req = UpdateRequest(data={"status": "approved"})
        with pytest.raises(HTTPException) as exc_info:
            await manager.update_row("claim", uuid.uuid4(), req)

    assert exc_info.value.status_code == 404


# ─── CRUD — delete_row ────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_delete_row_missing_row_raises_404(manager, mock_db):
    """delete_row raises HTTP 404 when the target row does not exist."""
    mock_db.get.return_value = None

    with patch("app.managers.relational_data_manager.resolve_model") as mock_resolve:
        mock_resolve.return_value = MagicMock(__tablename__="claim")
        with pytest.raises(HTTPException) as exc_info:
            await manager.delete_row("claim", uuid.uuid4())

    assert exc_info.value.status_code == 404


@pytest.mark.asyncio
async def test_delete_row_calls_delete_and_commit(manager, mock_db):
    """delete_row calls session.delete() on the row and then commits."""
    row_id = uuid.uuid4()
    mock_row = MagicMock()
    mock_db.get.return_value = mock_row

    with patch("app.managers.relational_data_manager.resolve_model") as mock_resolve:
        mock_resolve.return_value = MagicMock(__tablename__="claim")
        await manager.delete_row("claim", row_id)

    mock_db.delete.assert_called_once_with(mock_row)
    mock_db.commit.assert_called_once()


# ─── CRUD — bulk_delete ───────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_bulk_create_returns_created_row_ids(manager, mock_db):
    """bulk_create returns generated IDs for callers that need row handles."""
    row_ids = [uuid.uuid4(), uuid.uuid4()]
    rows = [MagicMock(id=row_id) for row_id in row_ids]
    model = MagicMock(side_effect=rows)

    with (
        patch(
            "app.managers.relational_data_manager.resolve_model",
            return_value=model,
        ),
        patch.object(
            RelationalDataManager,
            "_validate_data",
            side_effect=[{"status": "denied"}, {"status": "approved"}],
        ),
    ):
        req = BulkCreateRequest(
            rows=[{"status": "denied"}, {"status": "approved"}]
        )
        result = await manager.bulk_create("claim", req)

    mock_db.add_all.assert_called_once_with(rows)
    mock_db.flush.assert_awaited_once()
    mock_db.commit.assert_awaited_once()
    assert result.rows_created == 2
    assert result.ids == row_ids


@pytest.mark.asyncio
async def test_bulk_delete_uses_direct_sql(manager, mock_db):
    """bulk_delete must use direct SQL execute, not ORM session.delete()."""
    ids = [uuid.uuid4(), uuid.uuid4()]
    execute_result = MagicMock()
    execute_result.rowcount = 2
    mock_db.execute.return_value = execute_result

    # Use real model so SQLAlchemy's delete() receives a proper mapped class
    from app.models.domain.claims import ServiceAdjustment

    with patch(
        "app.managers.relational_data_manager.resolve_model",
        return_value=ServiceAdjustment,
    ):
        req = BulkDeleteRequest(ids=ids)
        result = await manager.bulk_delete("service_adjustment", req)

    # ORM session.delete() must NOT be called for bulk delete
    mock_db.delete.assert_not_called()
    assert result.rows_deleted == 2


# ─── Transaction engine ───────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_execute_transaction_commits_on_success(manager, mock_db):
    """A successful transaction must commit exactly once."""
    row_id = uuid.uuid4()
    mock_row = MagicMock()
    mock_row.id = row_id
    sentinel = RowResponse(id=row_id, table="claim", data={})

    with patch("app.managers.relational_data_manager.resolve_model") as mock_resolve:
        mock_model = MagicMock(return_value=mock_row)
        mock_model.__tablename__ = "claim"
        mock_resolve.return_value = mock_model

        with patch.object(manager, "_to_row_response", return_value=sentinel):
            req = TransactionRequest(
                operations=[
                    NodeOperation(
                        operation="create", table="claim", data={"status": "denied"}
                    )
                ]
            )
            result = await manager.execute_transaction(req)

    mock_db.commit.assert_called_once()
    mock_db.rollback.assert_not_called()
    assert result.operations_applied >= 1


@pytest.mark.asyncio
async def test_execute_transaction_rolls_back_on_failure(manager, mock_db):
    """Any failure in _process_node must trigger full rollback."""
    mock_db.flush.side_effect = RuntimeError("db error")

    with patch("app.managers.relational_data_manager.resolve_model") as mock_resolve:
        mock_model = MagicMock(return_value=MagicMock())
        mock_model.__tablename__ = "claim"
        mock_resolve.return_value = mock_model

        req = TransactionRequest(
            operations=[
                NodeOperation(
                    operation="create", table="claim", data={"status": "denied"}
                )
            ]
        )
        with pytest.raises(HTTPException) as exc_info:
            await manager.execute_transaction(req)

    mock_db.rollback.assert_called_once()
    assert exc_info.value.status_code == 500


def test_transaction_root_ordering():
    """Root operations must be sorted create→upsert→update→delete."""
    from app.managers.relational_data_manager import _ROOT_ORDER

    assert _ROOT_ORDER["create"] < _ROOT_ORDER["upsert"]
    assert _ROOT_ORDER["upsert"] < _ROOT_ORDER["update"]
    assert _ROOT_ORDER["update"] < _ROOT_ORDER["delete"]
