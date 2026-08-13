"""Additional seed_data tests to cover the remaining branches."""

import json
import uuid
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.managers.seed_data import SeedManager


def _make_mock_db():
    db = AsyncMock()
    db.add = MagicMock()
    db.commit = AsyncMock()
    return db


# ---------------------------------------------------------------------------
# _load_json
# ---------------------------------------------------------------------------


def test_load_json_success(tmp_path):
    """Parses a valid JSON array file."""
    seed_file = tmp_path / "data.json"
    seed_file.write_text(json.dumps([{"name": "foo"}, {"name": "bar"}]))

    result = SeedManager._load_json(seed_file)

    assert result == [{"name": "foo"}, {"name": "bar"}]


def test_load_json_file_not_found(tmp_path):
    """Raises FileNotFoundError for a missing file."""
    with pytest.raises(FileNotFoundError):
        SeedManager._load_json(tmp_path / "missing.json")


def test_load_json_not_a_list(tmp_path):
    """Raises ValueError when the JSON root is not a list."""
    seed_file = tmp_path / "bad.json"
    seed_file.write_text(json.dumps({"key": "value"}))

    with pytest.raises(ValueError):
        SeedManager._load_json(seed_file)


# ---------------------------------------------------------------------------
# _seed_btg_services
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_seed_btg_services_inserts_rows():
    """Deletes old rows and inserts seeded BtgService rows."""
    db = _make_mock_db()
    db.execute = AsyncMock()

    rows = [
        {"name": "svc1", "description": "desc1"},
        {"name": "svc2"},
    ]

    with (
        patch("app.managers.seed_data._SEEDS_DIR", Path("/tmp")),
        patch(
            "app.managers.seed_data.SeedManager._load_json",
            return_value=rows,
        ),
        patch("app.managers.seed_data.delete", return_value=MagicMock()),
        patch.dict(
            "sys.modules",
            {"sqlalchemy_generated_models": MagicMock(BtgService=MagicMock())},
        ),
    ):
        await SeedManager._seed_btg_services(db)

    assert db.add.call_count == 2
    db.commit.assert_awaited_once()


# ---------------------------------------------------------------------------
# _seed_btg_kubectl_commands
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_seed_btg_kubectl_commands_inserts_rows():
    """Deletes old rows and inserts seeded BtgKubectlCommand rows."""
    db = _make_mock_db()
    db.execute = AsyncMock()

    rows = [
        {"command": "kubectl get pods", "description": "List pods"},
        {"command": "kubectl logs"},
    ]

    with (
        patch("app.managers.seed_data._SEEDS_DIR", Path("/tmp")),
        patch(
            "app.managers.seed_data.SeedManager._load_json",
            return_value=rows,
        ),
        patch("app.managers.seed_data.delete", return_value=MagicMock()),
        patch.dict(
            "sys.modules",
            {
                "sqlalchemy_generated_models": MagicMock(
                    BtgKubectlCommand=MagicMock()
                )
            },
        ),
    ):
        await SeedManager._seed_btg_kubectl_commands(db)

    assert db.add.call_count == 2
    db.commit.assert_awaited_once()


# ---------------------------------------------------------------------------
# _seed_administrators_team
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_seed_administrators_team_creates_when_missing():
    """Creates a new Administrators team when none exists."""
    db = _make_mock_db()
    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = None
    db.execute = AsyncMock(return_value=mock_result)

    with (
        patch("app.managers.seed_data.select", return_value=MagicMock()),
        patch.dict(
            "sys.modules",
            {"sqlalchemy_generated_models": MagicMock(Team=MagicMock())},
        ),
    ):
        team_id = await SeedManager._seed_administrators_team(db)

    assert isinstance(team_id, uuid.UUID)
    db.add.assert_called_once()
    db.commit.assert_awaited_once()


@pytest.mark.asyncio
async def test_seed_administrators_team_returns_existing_id():
    """Returns existing team id when Administrators team already exists."""
    existing_id = uuid.uuid4()
    existing_team = MagicMock()
    existing_team.id = existing_id

    db = _make_mock_db()
    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = existing_team
    db.execute = AsyncMock(return_value=mock_result)

    with (
        patch("app.managers.seed_data.select", return_value=MagicMock()),
        patch.dict(
            "sys.modules",
            {"sqlalchemy_generated_models": MagicMock(Team=MagicMock())},
        ),
    ):
        team_id = await SeedManager._seed_administrators_team(db)

    assert team_id == existing_id
    db.add.assert_not_called()
    db.commit.assert_not_awaited()


# ---------------------------------------------------------------------------
# _seed_btg_requester_role
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_seed_btg_requester_role_creates_when_missing():
    """Creates BTG Requester role when it doesn't exist."""
    db = _make_mock_db()
    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = None
    db.execute = AsyncMock(return_value=mock_result)

    with (
        patch("app.managers.seed_data.select", return_value=MagicMock()),
        patch.dict(
            "sys.modules",
            {"sqlalchemy_generated_models": MagicMock(Role=MagicMock())},
        ),
    ):
        await SeedManager._seed_btg_requester_role(db)

    db.add.assert_called_once()
    db.commit.assert_awaited_once()


@pytest.mark.asyncio
async def test_seed_btg_requester_role_skips_when_existing():
    """Skips creation when BTG Requester role already exists."""
    existing_role = MagicMock()
    existing_role.id = uuid.uuid4()

    db = _make_mock_db()
    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = existing_role
    db.execute = AsyncMock(return_value=mock_result)

    with (
        patch("app.managers.seed_data.select", return_value=MagicMock()),
        patch.dict(
            "sys.modules",
            {"sqlalchemy_generated_models": MagicMock(Role=MagicMock())},
        ),
    ):
        await SeedManager._seed_btg_requester_role(db)

    db.add.assert_not_called()
    db.commit.assert_not_awaited()


# ---------------------------------------------------------------------------
# _seed_first_user_admin — promote existing member branch
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_seed_first_user_admin_promotes_existing_member():
    """Promotes an existing team member to manager instead of inserting a new row."""
    team_id = uuid.uuid4()
    user_id = uuid.uuid4()

    first_user = MagicMock()
    first_user.id = user_id

    existing_membership = MagicMock()
    existing_membership.is_manager = False

    # execute calls: manager check -> None, earliest user -> first_user,
    # membership -> existing
    no_manager = MagicMock()
    no_manager.scalar_one_or_none.return_value = None
    user_result = MagicMock()
    user_result.scalar_one_or_none.return_value = first_user
    membership_result = MagicMock()
    membership_result.scalar_one_or_none.return_value = existing_membership

    db = _make_mock_db()
    db.execute = AsyncMock(side_effect=[no_manager, user_result, membership_result])

    with (
        patch("app.managers.seed_data.select", return_value=MagicMock()),
        patch.dict(
            "sys.modules",
            {
                "sqlalchemy_generated_models": MagicMock(
                    TeamHasUser=MagicMock(), User=MagicMock()
                )
            },
        ),
    ):
        await SeedManager._seed_first_user_admin(db, team_id)

    # Should update the existing membership, not add a new row
    db.add.assert_not_called()
    db.commit.assert_awaited_once()
    assert existing_membership.is_manager is True


# ---------------------------------------------------------------------------
# run_seeds
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_run_seeds_calls_all_helpers():
    """run_seeds calls each seed helper and raises on failure."""
    db = _make_mock_db()

    with (
        patch.object(SeedManager, "_seed_btg_services", new=AsyncMock()) as m_svc,
        patch.object(
            SeedManager, "_seed_btg_kubectl_commands", new=AsyncMock()
        ) as m_cmd,
        patch.object(
            SeedManager,
            "_seed_administrators_team",
            new=AsyncMock(return_value=uuid.uuid4()),
        ) as m_team,
        patch.object(
            SeedManager,
            "_seed_administrator_role",
            new=AsyncMock(return_value=uuid.uuid4()),
        ) as m_role,
        patch.object(
            SeedManager, "_seed_administrators_team_role", new=AsyncMock()
        ) as m_tr,
        patch.object(
            SeedManager, "_seed_first_user_admin", new=AsyncMock()
        ) as m_fa,
        patch.object(
            SeedManager, "_seed_btg_requester_role", new=AsyncMock()
        ) as m_req,
    ):
        await SeedManager.run_seeds(db)

    m_svc.assert_awaited_once()
    m_cmd.assert_awaited_once()
    m_team.assert_awaited_once()
    m_role.assert_awaited_once()
    m_tr.assert_awaited_once()
    m_fa.assert_awaited_once()
    m_req.assert_awaited_once()


@pytest.mark.asyncio
async def test_run_seeds_propagates_exception():
    """run_seeds re-raises exceptions from helpers."""
    db = _make_mock_db()

    with (
        patch.object(
            SeedManager, "_seed_btg_services", side_effect=RuntimeError("seed fail")
        ),
        pytest.raises(RuntimeError, match="seed fail"),
    ):
        await SeedManager.run_seeds(db)
