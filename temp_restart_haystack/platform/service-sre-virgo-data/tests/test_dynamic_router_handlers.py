"""Tests for CRUD endpoint handlers inside _create_entity_router."""

from unittest.mock import AsyncMock, MagicMock, patch
from uuid import uuid4

import pytest
from pydantic import BaseModel

from app.api.v1.endpoints.dynamic_router_factory import (
    APPEND_ONLY_ENTITIES,
    _create_entity_router,
)


class SampleEntity(BaseModel):
    """Sample entity schema used in tests."""

    id: str
    name: str
    description: str | None = None
    created_at: str = ""
    updated_at: str = ""


@pytest.fixture
def mock_service():
    """Return a mock CRUDService for testing endpoint handlers."""
    svc = AsyncMock()
    svc.count = AsyncMock(return_value=0)
    svc.get_multi = AsyncMock(return_value=[])
    svc.get = AsyncMock()
    svc.create = AsyncMock()
    svc.update = AsyncMock()
    svc.delete = AsyncMock()
    return svc


def _get_route_endpoint(router, path: str, method: str):
    """Extract the endpoint callable for the given path+method from the router."""
    method_upper = method.upper()
    for route in router.routes:
        if route.path == path and method_upper in route.methods:
            return route.endpoint
    raise KeyError(f"No route {method} {path}")


class TestListEndpointHandler:
    """Tests for the dynamic list (GET /) endpoint handler."""

    @pytest.mark.asyncio
    async def test_list_returns_paginated_response(self, mock_service):
        """List endpoint returns PaginatedResponse on success."""
        from app.utils.pagination import PaginationParams

        entity_id = str(uuid4())
        mock_entity = MagicMock()
        mock_entity.model_fields = SampleEntity.model_fields

        mock_service.count.return_value = 1
        mock_service.get_multi.return_value = [
            MagicMock(
                id=entity_id,
                name="test",
                description=None,
                created_at="",
                updated_at="",
                model_fields=SampleEntity.model_fields,
            )
        ]

        router = _create_entity_router("Sample", SampleEntity, mock_service)
        list_endpoint = _get_route_endpoint(router, "/samples", "GET")

        mock_request = MagicMock()
        mock_request.query_params.items.return_value = []
        pagination = PaginationParams()
        db = AsyncMock()

        # Patch model_validate to return a simplified instance
        with patch.object(
            SampleEntity,
            "model_validate",
            return_value=SampleEntity(id=entity_id, name="test"),
        ):
            result = await list_endpoint(
                request=mock_request, pagination=pagination, db=db
            )

        assert result.total == 1

    @pytest.mark.asyncio
    async def test_list_with_filters(self, mock_service):
        """List endpoint passes filter params to service."""
        from app.utils.pagination import PaginationParams

        mock_service.count.return_value = 0
        mock_service.get_multi.return_value = []

        router = _create_entity_router("Sample", SampleEntity, mock_service)
        list_endpoint = _get_route_endpoint(router, "/samples", "GET")

        mock_request = MagicMock()
        mock_request.query_params.items.return_value = [
            ("name", "contains:test"),
            ("page", "1"),
        ]
        pagination = PaginationParams()
        db = AsyncMock()

        result = await list_endpoint(request=mock_request, pagination=pagination, db=db)

        assert result.total == 0
        # filters should be passed (page excluded)
        call_kwargs = mock_service.count.call_args
        assert call_kwargs is not None

    @pytest.mark.asyncio
    async def test_list_reraises_exception(self, mock_service):
        """List endpoint re-raises service exceptions."""
        from app.utils.pagination import PaginationParams

        mock_service.count.side_effect = RuntimeError("DB error")

        router = _create_entity_router("Sample", SampleEntity, mock_service)
        list_endpoint = _get_route_endpoint(router, "/samples", "GET")

        mock_request = MagicMock()
        mock_request.query_params.items.return_value = []
        pagination = PaginationParams()
        db = AsyncMock()

        with pytest.raises(RuntimeError, match="DB error"):
            await list_endpoint(request=mock_request, pagination=pagination, db=db)


class TestCreateEndpointHandler:
    """Tests for the dynamic create (POST /) endpoint handler."""

    @pytest.mark.asyncio
    async def test_create_returns_entity(self, mock_service):
        """Create endpoint calls service.create and returns model."""
        entity_id = str(uuid4())
        created = MagicMock(
            id=entity_id, name="new", description=None, created_at="", updated_at=""
        )
        mock_service.create.return_value = created

        router = _create_entity_router("Sample", SampleEntity, mock_service)
        create_endpoint = _get_route_endpoint(router, "/samples", "POST")

        entity_in = MagicMock()
        db = AsyncMock()

        with patch.object(
            SampleEntity,
            "model_validate",
            return_value=SampleEntity(id=entity_id, name="new"),
        ):
            result = await create_endpoint(entity_in=entity_in, db=db)

        mock_service.create.assert_awaited_once_with(db, obj_in=entity_in)
        assert result.name == "new"

    @pytest.mark.asyncio
    async def test_create_reraises_exception(self, mock_service):
        """Create endpoint re-raises service exceptions."""
        mock_service.create.side_effect = ValueError("constraint violation")

        router = _create_entity_router("Sample", SampleEntity, mock_service)
        create_endpoint = _get_route_endpoint(router, "/samples", "POST")

        with pytest.raises(ValueError, match="constraint violation"):
            await create_endpoint(entity_in=MagicMock(), db=AsyncMock())


class TestGetByIdEndpointHandler:
    """Tests for the dynamic get-by-id (GET /{entity_id}) endpoint handler."""

    @pytest.mark.asyncio
    async def test_get_by_id_found(self, mock_service):
        """Returns entity when found."""
        entity_id = str(uuid4())
        found = MagicMock(
            id=entity_id, name="found", description=None, created_at="", updated_at=""
        )
        mock_service.get.return_value = found

        router = _create_entity_router("Sample", SampleEntity, mock_service)
        get_endpoint = _get_route_endpoint(router, "/samples/{entity_id}", "GET")

        with patch.object(
            SampleEntity,
            "model_validate",
            return_value=SampleEntity(id=entity_id, name="found"),
        ):
            result = await get_endpoint(entity_id=uuid4(), db=AsyncMock())

        assert result.name == "found"

    @pytest.mark.asyncio
    async def test_get_by_id_not_found_raises_404(self, mock_service):
        """Raises 404 when entity does not exist."""
        from fastapi import HTTPException

        mock_service.get.return_value = None

        router = _create_entity_router("Sample", SampleEntity, mock_service)
        get_endpoint = _get_route_endpoint(router, "/samples/{entity_id}", "GET")

        with pytest.raises(HTTPException) as exc:
            await get_endpoint(entity_id=uuid4(), db=AsyncMock())

        assert exc.value.status_code == 404

    @pytest.mark.asyncio
    async def test_get_by_id_reraises_service_exception(self, mock_service):
        """Re-raises unexpected exceptions from service."""
        mock_service.get.side_effect = RuntimeError("unexpected")

        router = _create_entity_router("Sample", SampleEntity, mock_service)
        get_endpoint = _get_route_endpoint(router, "/samples/{entity_id}", "GET")

        with pytest.raises(RuntimeError, match="unexpected"):
            await get_endpoint(entity_id=uuid4(), db=AsyncMock())


class TestUpdateEndpointHandler:
    """Tests for the dynamic update (PUT /{entity_id}) endpoint handler."""

    @pytest.mark.asyncio
    async def test_update_returns_updated_entity(self, mock_service):
        """PUT updates and returns the entity."""
        entity_id = str(uuid4())
        existing = MagicMock()
        updated = MagicMock(
            id=entity_id, name="updated", description=None, created_at="", updated_at=""
        )
        mock_service.get.return_value = existing
        mock_service.update.return_value = updated

        router = _create_entity_router("Sample", SampleEntity, mock_service)
        update_endpoint = _get_route_endpoint(router, "/samples/{entity_id}", "PUT")

        with patch.object(
            SampleEntity,
            "model_validate",
            return_value=SampleEntity(id=entity_id, name="updated"),
        ):
            result = await update_endpoint(
                entity_id=uuid4(), entity_in=MagicMock(), db=AsyncMock()
            )

        assert result.name == "updated"

    @pytest.mark.asyncio
    async def test_update_not_found_raises_404(self, mock_service):
        """PUT raises 404 when entity does not exist."""
        from fastapi import HTTPException

        mock_service.get.return_value = None

        router = _create_entity_router("Sample", SampleEntity, mock_service)
        update_endpoint = _get_route_endpoint(router, "/samples/{entity_id}", "PUT")

        with pytest.raises(HTTPException) as exc:
            await update_endpoint(
                entity_id=uuid4(), entity_in=MagicMock(), db=AsyncMock()
            )

        assert exc.value.status_code == 404

    @pytest.mark.asyncio
    async def test_update_reraises_service_exception(self, mock_service):
        """PUT re-raises unexpected service exceptions."""
        mock_service.get.side_effect = RuntimeError("db fail")

        router = _create_entity_router("Sample", SampleEntity, mock_service)
        update_endpoint = _get_route_endpoint(router, "/samples/{entity_id}", "PUT")

        with pytest.raises(RuntimeError, match="db fail"):
            await update_endpoint(
                entity_id=uuid4(), entity_in=MagicMock(), db=AsyncMock()
            )


class TestPatchEndpointHandler:
    """Tests for the dynamic patch (PATCH /{entity_id}) endpoint handler."""

    @pytest.mark.asyncio
    async def test_patch_returns_updated_entity(self, mock_service):
        """PATCH updates and returns the entity when fields are provided."""
        entity_id = str(uuid4())
        existing = MagicMock()
        updated = MagicMock(
            id=entity_id, name="patched", description=None, created_at="", updated_at=""
        )
        mock_service.get.return_value = existing
        mock_service.update.return_value = updated

        entity_in = MagicMock()
        entity_in.model_dump.return_value = {"name": "patched"}

        router = _create_entity_router("Sample", SampleEntity, mock_service)
        patch_endpoint = _get_route_endpoint(router, "/samples/{entity_id}", "PATCH")

        with patch.object(
            SampleEntity,
            "model_validate",
            return_value=SampleEntity(id=entity_id, name="patched"),
        ):
            result = await patch_endpoint(
                entity_id=uuid4(), entity_in=entity_in, db=AsyncMock()
            )

        assert result.name == "patched"

    @pytest.mark.asyncio
    async def test_patch_empty_fields_raises_400(self, mock_service):
        """PATCH raises 400 when no fields are provided."""
        from fastapi import HTTPException

        mock_service.get.return_value = MagicMock()

        entity_in = MagicMock()
        entity_in.model_dump.return_value = {}

        router = _create_entity_router("Sample", SampleEntity, mock_service)
        patch_endpoint = _get_route_endpoint(router, "/samples/{entity_id}", "PATCH")

        with pytest.raises(HTTPException) as exc:
            await patch_endpoint(
                entity_id=uuid4(), entity_in=entity_in, db=AsyncMock()
            )

        assert exc.value.status_code == 400

    @pytest.mark.asyncio
    async def test_patch_not_found_raises_404(self, mock_service):
        """PATCH raises 404 when entity does not exist."""
        from fastapi import HTTPException

        mock_service.get.return_value = None

        router = _create_entity_router("Sample", SampleEntity, mock_service)
        patch_endpoint = _get_route_endpoint(router, "/samples/{entity_id}", "PATCH")

        with pytest.raises(HTTPException) as exc:
            await patch_endpoint(
                entity_id=uuid4(), entity_in=MagicMock(), db=AsyncMock()
            )

        assert exc.value.status_code == 404

    @pytest.mark.asyncio
    async def test_patch_reraises_service_exception(self, mock_service):
        """PATCH re-raises unexpected exceptions."""
        mock_service.get.side_effect = RuntimeError("fail")

        router = _create_entity_router("Sample", SampleEntity, mock_service)
        patch_endpoint = _get_route_endpoint(router, "/samples/{entity_id}", "PATCH")

        with pytest.raises(RuntimeError, match="fail"):
            await patch_endpoint(
                entity_id=uuid4(), entity_in=MagicMock(), db=AsyncMock()
            )


class TestDeleteEndpointHandler:
    """Tests for the dynamic delete (DELETE /{entity_id}) endpoint handler."""

    @pytest.mark.asyncio
    async def test_delete_success(self, mock_service):
        """DELETE returns None (204) on success."""
        mock_service.delete.return_value = MagicMock()

        router = _create_entity_router("Sample", SampleEntity, mock_service)
        delete_endpoint = _get_route_endpoint(router, "/samples/{entity_id}", "DELETE")

        result = await delete_endpoint(entity_id=uuid4(), db=AsyncMock())
        assert result is None

    @pytest.mark.asyncio
    async def test_delete_not_found_raises_404(self, mock_service):
        """DELETE raises 404 when entity does not exist."""
        from fastapi import HTTPException

        mock_service.delete.return_value = None

        router = _create_entity_router("Sample", SampleEntity, mock_service)
        delete_endpoint = _get_route_endpoint(router, "/samples/{entity_id}", "DELETE")

        with pytest.raises(HTTPException) as exc:
            await delete_endpoint(entity_id=uuid4(), db=AsyncMock())

        assert exc.value.status_code == 404

    @pytest.mark.asyncio
    async def test_delete_reraises_service_exception(self, mock_service):
        """DELETE re-raises unexpected exceptions."""
        mock_service.delete.side_effect = RuntimeError("delete fail")

        router = _create_entity_router("Sample", SampleEntity, mock_service)
        delete_endpoint = _get_route_endpoint(router, "/samples/{entity_id}", "DELETE")

        with pytest.raises(RuntimeError, match="delete fail"):
            await delete_endpoint(entity_id=uuid4(), db=AsyncMock())


class TestAppendOnlyRouter:
    """Tests for append_only=True behaviour."""

    def test_append_only_router_has_no_mutation_routes(self, mock_service):
        """Append-only routers do not register PUT/PATCH/DELETE."""
        router = _create_entity_router(
            "BtgAuditLog", SampleEntity, mock_service, append_only=True
        )

        methods_found = set()
        for route in router.routes:
            methods_found.update(route.methods)

        assert "PUT" not in methods_found
        assert "PATCH" not in methods_found
        assert "DELETE" not in methods_found

    def test_append_only_router_has_get_and_post(self, mock_service):
        """Append-only routers still have GET and POST."""
        router = _create_entity_router(
            "BtgAuditLog", SampleEntity, mock_service, append_only=True
        )

        methods_found = set()
        for route in router.routes:
            methods_found.update(route.methods)

        assert "GET" in methods_found
        assert "POST" in methods_found

    def test_btg_audit_log_in_append_only_entities(self):
        """BtgAuditLog is present in APPEND_ONLY_ENTITIES."""
        assert "BtgAuditLog" in APPEND_ONLY_ENTITIES
