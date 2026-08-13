"""Shared FastAPI setup and lifecycle utilities."""

from .app import configure_app
from .lifecycle import LifecycleManager, RedisLifecycleAdapter

__all__ = ["configure_app", "LifecycleManager", "RedisLifecycleAdapter"]
