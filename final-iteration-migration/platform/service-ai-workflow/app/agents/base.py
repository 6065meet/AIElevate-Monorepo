"""Base class for AI agents."""

from typing import Any


class BaseAgent:
    """Skeleton; evolve into real Haystack Agents with tools & memory later."""

    name: str = "base-agent"

    async def run(self, **kwargs) -> dict[str, Any]:
        """Run the agent with the given parameters."""
        raise NotImplementedError
