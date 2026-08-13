"""Tests for team_membership and team_role_assignment custom endpoints."""

from unittest.mock import AsyncMock, MagicMock, patch
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app


@pytest.fixture
async def client():
    """Async test client bound to the app."""
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as c:
        yield c


# ---------------------------------------------------------------------------
# team_membership
# ---------------------------------------------------------------------------


class TestDeleteTeamMembership:
    """Tests for DELETE /team_has_users/membership."""

    @pytest.mark.asyncio
    async def test_delete_success(self, client):
        """Returns 204 when membership is deleted."""
        team_id = uuid4()
        user_id = uuid4()

        mock_result = MagicMock()
        mock_result.rowcount = 1

        mock_db = AsyncMock()
        mock_db.execute = AsyncMock(return_value=mock_result)
        mock_db.commit = AsyncMock()

        mock_team_has_user = MagicMock()
        mock_team_has_user.team_id = MagicMock()
        mock_team_has_user.user_id = MagicMock()

        with (
            patch("app.api.v1.endpoints.team_membership.get_db", return_value=mock_db),
            patch(
                "app.api.v1.endpoints.team_membership.TeamHasUser",
                mock_team_has_user,
                create=True,
            ),
        ):
            from app.api.v1.endpoints.team_membership import delete_team_membership

            await delete_team_membership(
                team_id=team_id, user_id=user_id, db=mock_db
            )

        mock_db.execute.assert_awaited_once()
        mock_db.commit.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_delete_not_found(self, client):
        """Raises 404 when membership does not exist."""
        from fastapi import HTTPException

        team_id = uuid4()
        user_id = uuid4()

        mock_result = MagicMock()
        mock_result.rowcount = 0

        mock_db = AsyncMock()
        mock_db.execute = AsyncMock(return_value=mock_result)
        mock_db.commit = AsyncMock()

        mock_team_has_user = MagicMock()

        with patch(
            "app.api.v1.endpoints.team_membership.TeamHasUser",
            mock_team_has_user,
            create=True,
        ):
            from app.api.v1.endpoints.team_membership import delete_team_membership

            with pytest.raises(HTTPException) as exc_info:
                await delete_team_membership(
                    team_id=team_id, user_id=user_id, db=mock_db
                )

        assert exc_info.value.status_code == 404

    @pytest.mark.asyncio
    async def test_delete_import_error(self):
        """Returns 503 when TeamHasUser model cannot be imported."""
        import sys

        from fastapi import HTTPException

        team_id = uuid4()
        user_id = uuid4()
        mock_db = AsyncMock()

        # Remove cached import so the lazy import inside delete_team_membership runs
        with patch.dict(sys.modules, {"app.models.models": None}):
            import importlib

            from app.api.v1.endpoints import team_membership
            importlib.reload(team_membership)

            with pytest.raises(HTTPException) as exc_info:
                await team_membership.delete_team_membership(
                    team_id=team_id, user_id=user_id, db=mock_db
                )

        assert exc_info.value.status_code == 503


# ---------------------------------------------------------------------------
# team_role_assignment
# ---------------------------------------------------------------------------


class TestDeleteTeamRoleAssignment:
    """Tests for DELETE /team_has_roles/assignment."""

    @pytest.mark.asyncio
    async def test_delete_success(self):
        """Returns 204 when assignment is deleted."""
        team_id = uuid4()
        role_id = uuid4()

        mock_result = MagicMock()
        mock_result.rowcount = 1

        mock_db = AsyncMock()
        mock_db.execute = AsyncMock(return_value=mock_result)
        mock_db.commit = AsyncMock()

        mock_team_has_role = MagicMock()

        with patch(
            "app.api.v1.endpoints.team_role_assignment.TeamHasRole",
            mock_team_has_role,
            create=True,
        ):
            from app.api.v1.endpoints.team_role_assignment import (
                delete_team_role_assignment,
            )

            await delete_team_role_assignment(
                team_id=team_id, role_id=role_id, db=mock_db
            )

        mock_db.execute.assert_awaited_once()
        mock_db.commit.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_delete_not_found(self):
        """Raises 404 when assignment does not exist."""
        from fastapi import HTTPException

        team_id = uuid4()
        role_id = uuid4()

        mock_result = MagicMock()
        mock_result.rowcount = 0

        mock_db = AsyncMock()
        mock_db.execute = AsyncMock(return_value=mock_result)
        mock_db.commit = AsyncMock()

        mock_team_has_role = MagicMock()

        with patch(
            "app.api.v1.endpoints.team_role_assignment.TeamHasRole",
            mock_team_has_role,
            create=True,
        ):
            from app.api.v1.endpoints.team_role_assignment import (
                delete_team_role_assignment,
            )

            with pytest.raises(HTTPException) as exc_info:
                await delete_team_role_assignment(
                    team_id=team_id, role_id=role_id, db=mock_db
                )

        assert exc_info.value.status_code == 404

    @pytest.mark.asyncio
    async def test_delete_import_error(self):
        """Returns 503 when TeamHasRole model cannot be imported."""
        import sys

        from fastapi import HTTPException

        team_id = uuid4()
        role_id = uuid4()
        mock_db = AsyncMock()

        with patch.dict(sys.modules, {"app.models.models": None}):
            import importlib

            from app.api.v1.endpoints import team_role_assignment
            importlib.reload(team_role_assignment)

            with pytest.raises(HTTPException) as exc_info:
                await team_role_assignment.delete_team_role_assignment(
                    team_id=team_id, role_id=role_id, db=mock_db
                )

        assert exc_info.value.status_code == 503
