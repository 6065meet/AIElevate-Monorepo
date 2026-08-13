"""FastAPI dependency factories."""

from collections.abc import AsyncGenerator

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.managers.relational_data_manager import RelationalDataManager


async def get_relational_manager(
    db: AsyncSession = Depends(get_db),
) -> AsyncGenerator[RelationalDataManager, None]:
    """Yield a RelationalDataManager bound to the current request DB session."""
    yield RelationalDataManager(db)
