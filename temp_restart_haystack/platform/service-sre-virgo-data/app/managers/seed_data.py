"""Seed manager — loads reference data from JSON files into the database.

Runs unconditionally on every service startup (after migrations complete).
Each seeded table is fully wiped and re-populated from the corresponding
JSON file so the DB always reflects the files exactly.
"""

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path

from library_ai_logging import setup_logging
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings

logger = setup_logging(settings.service_name)

# Resolve the seeds directory relative to this file's location:
# app/managers/seed_data.py  →  seeds/
_SEEDS_DIR = Path(__file__).parent.parent.parent / "seeds"


class SeedManager:
    """Manages startup seeding of reference catalogue tables."""

    @staticmethod
    async def run_seeds(db: AsyncSession) -> None:
        """Wipe and re-populate all seeded tables from JSON files.

        Called on every service startup so the DB always matches the
        seed files. Both btg_service and btg_kubectl_command are fully
        replaced each time.

        Args:
            db: An open async database session (will commit internally).

        """
        logger.info("Running seed data load...")
        try:
            await SeedManager._seed_btg_services(db)
            await SeedManager._seed_btg_kubectl_commands(db)
            admin_team_id = await SeedManager._seed_administrators_team(db)
            admin_role_id = await SeedManager._seed_administrator_role(db)
            await SeedManager._seed_administrators_team_role(
                db, admin_team_id, admin_role_id
            )
            await SeedManager._seed_first_user_admin(db, admin_team_id)
            await SeedManager._seed_btg_requester_role(db)
            logger.info("Seed data load completed successfully")
        except Exception as e:
            logger.error(
                "Seed data load failed",
                exc_info=True,
                metadata={"error": str(e)},
            )
            raise

    # ------------------------------------------------------------------
    # Private helpers
    # ------------------------------------------------------------------

    @staticmethod
    async def _seed_btg_services(db: AsyncSession) -> None:
        """Wipe and re-seed the btg_service table."""
        # Import here to avoid circular imports at module load time
        from sqlalchemy_generated_models import BtgService  # type: ignore[import]

        seed_file = _SEEDS_DIR / "btg_services.json"
        rows = SeedManager._load_json(seed_file)

        now = datetime.now(timezone.utc)

        await db.execute(delete(BtgService))

        for row in rows:
            db.add(
                BtgService(
                    id=uuid.uuid4(),
                    name=row["name"],
                    description=row.get("description"),
                    created_at=now,
                    updated_at=now,
                )
            )

        await db.commit()
        logger.info("Seeded btg_service table", metadata={"count": len(rows)})

    @staticmethod
    async def _seed_btg_kubectl_commands(db: AsyncSession) -> None:
        """Wipe and re-seed the btg_kubectl_command table."""
        from sqlalchemy_generated_models import (
            BtgKubectlCommand,  # type: ignore[import]
        )

        seed_file = _SEEDS_DIR / "btg_kubectl_commands.json"
        rows = SeedManager._load_json(seed_file)

        now = datetime.now(timezone.utc)

        await db.execute(delete(BtgKubectlCommand))

        for row in rows:
            db.add(
                BtgKubectlCommand(
                    id=uuid.uuid4(),
                    command=row["command"],
                    description=row.get("description"),
                    created_at=now,
                    updated_at=now,
                )
            )

        await db.commit()
        logger.info(
            "Seeded btg_kubectl_command table",
            metadata={"count": len(rows)},
        )

    @staticmethod
    async def _seed_administrators_team(db: AsyncSession) -> uuid.UUID:
        """Ensure the protected 'Administrators' team exists.

        Uses get-or-create semantics — the team is never wiped or replaced.
        If the team already exists it is left untouched so that any
        associations (users, roles) configured at runtime are preserved.

        Returns:
            The UUID of the Administrators team.

        """
        from sqlalchemy_generated_models import Team  # type: ignore[import]

        ADMINISTRATORS_TEAM_NAME = "Administrators"

        result = await db.execute(
            select(Team).where(Team.name == ADMINISTRATORS_TEAM_NAME)
        )
        existing = result.scalar_one_or_none()

        if existing is None:
            now = datetime.now(timezone.utc)
            team_id = uuid.uuid4()
            db.add(
                Team(
                    id=team_id,
                    name=ADMINISTRATORS_TEAM_NAME,
                    description=(
                        "Protected system team. Cannot be deleted and must "
                        "always have at least one member."
                    ),
                    created_at=now,
                    updated_at=now,
                )
            )
            await db.commit()
            logger.info(
                "Created protected 'Administrators' team",
                metadata={"team_name": ADMINISTRATORS_TEAM_NAME},
            )
            return team_id
        else:
            logger.info(
                "'Administrators' team already exists — skipping creation",
                metadata={"team_id": str(existing.id)},
            )
            return existing.id

    @staticmethod
    async def _seed_administrator_role(db: AsyncSession) -> uuid.UUID:
        """Ensure the 'Administrator' role exists.

        Uses get-or-create semantics so existing role assignments are preserved.

        Returns:
            The UUID of the Administrator role.

        """
        from sqlalchemy_generated_models import Role  # type: ignore[import]

        ADMINISTRATOR_ROLE_NAME = "Administrator"

        result = await db.execute(
            select(Role).where(Role.name == ADMINISTRATOR_ROLE_NAME)
        )
        existing = result.scalar_one_or_none()

        if existing is None:
            now = datetime.now(timezone.utc)
            role_id = uuid.uuid4()
            db.add(
                Role(
                    id=role_id,
                    name=ADMINISTRATOR_ROLE_NAME,
                    description="Full system access with all permissions",
                    created_at=now,
                    updated_at=now,
                )
            )
            await db.commit()
            logger.info(
                "Created 'Administrator' role",
                metadata={"role_name": ADMINISTRATOR_ROLE_NAME},
            )
            return role_id
        else:
            logger.info(
                "'Administrator' role already exists — skipping creation",
                metadata={"role_id": str(existing.id)},
            )
            return existing.id

    @staticmethod
    async def _seed_administrators_team_role(
        db: AsyncSession, team_id: uuid.UUID, role_id: uuid.UUID
    ) -> None:
        """Ensure the Administrators team has the Administrator role assigned.

        Uses get-or-create semantics so duplicate assignments are never created.

        Args:
            db: An open async database session.
            team_id: UUID of the Administrators team.
            role_id: UUID of the Administrator role.

        """
        from sqlalchemy_generated_models import TeamHasRole  # type: ignore[import]

        result = await db.execute(
            select(TeamHasRole).where(
                TeamHasRole.team_id == team_id,
                TeamHasRole.role_id == role_id,
            )
        )
        existing = result.scalar_one_or_none()

        if existing is None:
            now = datetime.now(timezone.utc)
            db.add(
                TeamHasRole(
                    team_id=team_id,
                    role_id=role_id,
                    created_at=now,
                    updated_at=now,
                )
            )
            await db.commit()
            logger.info(
                "Assigned 'Administrator' role to 'Administrators' team",
                metadata={"team_id": str(team_id), "role_id": str(role_id)},
            )
        else:
            logger.info(
                "'Administrator' role already assigned to "
                "'Administrators' team — skipping",
                metadata={"team_id": str(team_id), "role_id": str(role_id)},
            )

    @staticmethod
    async def _seed_first_user_admin(
        db: AsyncSession, admin_team_id: uuid.UUID
    ) -> None:
        """If the Administrators team has no members, add the earliest-created user.

        Handles the case where users already exist in the database before this
        bootstrap logic was introduced. Safe to run repeatedly — skips if the
        team already has at least one member.

        Args:
            db: An open async database session.
            admin_team_id: UUID of the Administrators team.

        """
        from sqlalchemy_generated_models import (  # type: ignore[import]
            TeamHasUser,
            User,
        )

        # Check if the team already has a manager assigned
        manager_result = await db.execute(
            select(TeamHasUser)
            .where(
                TeamHasUser.team_id == admin_team_id,
                TeamHasUser.is_manager.is_(True),
            )
            .limit(1)
        )
        if manager_result.scalar_one_or_none() is not None:
            logger.info(
                "Administrators team already has a manager "
                "— skipping first-user bootstrap",
                metadata={"team_id": str(admin_team_id)},
            )
            return

        # Find the earliest-created active user
        user_result = await db.execute(
            select(User)
            .where(User.status == "Active")
            .order_by(User.created_at.asc())
            .limit(1)
        )
        first_user = user_result.scalar_one_or_none()

        if first_user is None:
            logger.info("No active users found — skipping first-user admin bootstrap")
            return

        now = datetime.now(timezone.utc)

        # If the first user is already a member, promote them to manager;
        # otherwise insert a new membership with is_manager=True.
        existing_membership_result = await db.execute(
            select(TeamHasUser).where(
                TeamHasUser.team_id == admin_team_id,
                TeamHasUser.user_id == first_user.id,
            )
        )
        existing_membership = existing_membership_result.scalar_one_or_none()

        if existing_membership is not None:
            existing_membership.is_manager = True
            existing_membership.updated_at = now
            await db.commit()
            logger.info(
                "Promoted first user to manager of Administrators team",
                metadata={"user_id": str(first_user.id), "team_id": str(admin_team_id)},
            )
        else:
            db.add(
                TeamHasUser(
                    team_id=admin_team_id,
                    user_id=first_user.id,
                    is_manager=True,
                    created_at=now,
                    updated_at=now,
                )
            )
            await db.commit()
            logger.info(
                "Bootstrapped first user as Administrators team manager",
                metadata={"user_id": str(first_user.id), "team_id": str(admin_team_id)},
            )

    @staticmethod
    async def _seed_btg_requester_role(db: AsyncSession) -> None:
        """Ensure the 'BTG Requester' role exists.

        Uses get-or-create semantics so existing role assignments are preserved.
        """
        from sqlalchemy_generated_models import Role  # type: ignore[import]

        BTG_ROLE_NAME = "BTG Requester"

        result = await db.execute(select(Role).where(Role.name == BTG_ROLE_NAME))
        existing = result.scalar_one_or_none()

        if existing is None:
            now = datetime.now(timezone.utc)
            db.add(
                Role(
                    id=uuid.uuid4(),
                    name=BTG_ROLE_NAME,
                    description=(
                        "Grants access to the Break the Glass tool for requesting "
                        "temporary elevated access to production Kubernetes resources."
                    ),
                    created_at=now,
                    updated_at=now,
                )
            )
            await db.commit()
            logger.info(
                "Created 'BTG Requester' role",
                metadata={"role_name": BTG_ROLE_NAME},
            )
        else:
            logger.info(
                "'BTG Requester' role already exists — skipping creation",
                metadata={"role_id": str(existing.id)},
            )

    @staticmethod
    def _load_json(path: Path) -> list[dict]:
        """Load and parse a JSON seed file.

        Args:
            path: Absolute path to the JSON file.

        Returns:
            Parsed list of dicts from the file.

        Raises:
            FileNotFoundError: If the seed file does not exist.
            ValueError: If the JSON is not a list.

        """
        if not path.exists():
            raise FileNotFoundError(f"Seed file not found: {path}")
        data = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(data, list):
            raise ValueError(f"Seed file must be a JSON array: {path}")
        return data
