"""Registry for AI agents."""

from collections.abc import Callable

from .base import BaseAgent

AgentFactory = Callable[[], BaseAgent]

_factories: dict[str, AgentFactory] = {
    # "claims_assistant": build_claims_agent,
}

_cache: dict[str, BaseAgent] = {}


def get_agent(name: str) -> BaseAgent:
    """Get an AI agent by name, creating it if necessary."""
    if name not in _factories:
        raise KeyError(f"Unknown agent: {name}")
    if name not in _cache:
        _cache[name] = _factories[name]()
    return _cache[name]
