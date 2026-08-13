"""Tests for SeedManager seed methods."""

import uuid
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.managers.seed_data import SeedManager


def _make_mock_db():
    """Return a mock AsyncSession with add/commit stubs."""
    db = AsyncMock()
    db.add = MagicMock()
    db.commit = AsyncMock()
    return db


# ---------------------------------------------------------------------------
# _seed_administrator_role
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_seed_administrator_role_creates_when_missing():
    """Creates and returns a new UUID when no role exists."""
    db = _make_mock_db()
    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = None
    db.execute = AsyncMock(return_value=mock_result)

    role_id = await SeedManager._seed_administrator_role(db)

    assert isinstance(role_id, uuid.UUID)
    db.add.assert_called_once()
    db.commit.assert_awaited_once()


@pytest.mark.asyncio
async def test_seed_administrator_role_returns_existing_id():
    """Returns the existing UUID when the role already exists."""
    existing_id = uuid.uuid4()
    existing_role = MagicMock()
    existing_role.id = existing_id

    db = _make_mock_db()
    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = existing_role
    db.execute = AsyncMock(return_value=mock_result)

    role_id = await SeedManager._seed_administrator_role(db)

    assert role_id == existing_id
    db.add.assert_not_called()
    db.commit.assert_not_awaited()


# ---------------------------------------------------------------------------
# _seed_administrators_team_role
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_seed_administrators_team_role_creates_when_missing():
    """Creates a TeamHasRole row when none exists."""
    team_id = uuid.uuid4()
    role_id = uuid.uuid4()

    db = _make_mock_db()
    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = None
    db.execute = AsyncMock(return_value=mock_result)

    await SeedManager._seed_administrators_team_role(db, team_id, role_id)

    db.add.assert_called_once()
    db.commit.assert_awaited_once()


@pytest.mark.asyncio
async def test_seed_administrators_team_role_skips_when_existing():
    """Skips creation when the assignment already exists."""
    team_id = uuid.uuid4()
    role_id = uuid.uuid4()

    existing = MagicMock()
    db = _make_mock_db()
    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = existing
    db.execute = AsyncMock(return_value=mock_result)

    await SeedManager._seed_administrators_team_role(db, team_id, role_id)

    db.add.assert_not_called()
    db.commit.assert_not_awaited()


# ---------------------------------------------------------------------------
# _seed_first_user_admin
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_seed_first_user_admin_adds_user_when_team_empty():
    """Adds the earliest user to the Administrators team when it has no members."""
    team_id = uuid.uuid4()
    user_id = uuid.uuid4()

    first_user = MagicMock()
    first_user.id = user_id

    # First execute: team membership check → None (empty)
    # Second execute: earliest active user → first_user
    # Third execute: existing membership check → None (new membership)
    empty_result = MagicMock()
    empty_result.scalar_one_or_none.return_value = None
    user_result = MagicMock()
    user_result.scalar_one_or_none.return_value = first_user
    no_membership_result = MagicMock()
    no_membership_result.scalar_one_or_none.return_value = None

    db = _make_mock_db()
    db.execute = AsyncMock(
        side_effect=[empty_result, user_result, no_membership_result]
    )

    await SeedManager._seed_first_user_admin(db, team_id)

    db.add.assert_called_once()
    db.commit.assert_awaited_once()


@pytest.mark.asyncio
async def test_seed_first_user_admin_skips_when_team_has_members():
    """Skips when the Administrators team already has at least one member."""
    team_id = uuid.uuid4()

    existing_member = MagicMock()
    member_result = MagicMock()
    member_result.scalar_one_or_none.return_value = existing_member

    db = _make_mock_db()
    db.execute = AsyncMock(return_value=member_result)

    await SeedManager._seed_first_user_admin(db, team_id)

    db.add.assert_not_called()
    db.commit.assert_not_awaited()


@pytest.mark.asyncio
async def test_seed_first_user_admin_skips_when_no_users_exist():
    """Skips gracefully when there are no active users at all."""
    team_id = uuid.uuid4()

    empty_result = MagicMock()
    empty_result.scalar_one_or_none.return_value = None

    db = _make_mock_db()
    db.execute = AsyncMock(side_effect=[empty_result, empty_result])

    await SeedManager._seed_first_user_admin(db, team_id)

    db.add.assert_not_called()
    db.commit.assert_not_awaited()
