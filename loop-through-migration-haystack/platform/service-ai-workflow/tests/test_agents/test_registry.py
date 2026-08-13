"""Tests for agent registry."""

import pytest

from app.agents.registry import get_agent


class TestAgentRegistry:
    """Test the agent registry module."""

    def test_get_unknown_agent_raises_error(self):
        """Test that requesting an unknown agent raises KeyError."""
        with pytest.raises(KeyError, match="Unknown agent"):
            get_agent("unknown_agent")

    def test_agent_factories_dict_exists(self):
        """Test that the factories dictionary exists."""
        from app.agents import registry

        assert hasattr(registry, "_factories")
        assert isinstance(registry._factories, dict)

    def test_agent_cache_dict_exists(self):
        """Test that the agent cache dictionary exists."""
        from app.agents import registry

        assert hasattr(registry, "_cache")
        assert isinstance(registry._cache, dict)

    def test_caching_behavior(self):
        """Test that agents are cached after first retrieval."""
        from app.agents import registry

        # Register a test agent factory
        def test_agent_factory():
            """Factory for test agent."""
            from app.agents.base import BaseAgent

            agent = BaseAgent()
            agent.name = "test_agent"
            return agent

        registry._factories["test_agent"] = test_agent_factory
        registry._cache.clear()

        # First call should create the agent
        agent1 = get_agent("test_agent")
        assert agent1.name == "test_agent"

        # Second call should return the same cached instance
        agent2 = get_agent("test_agent")
        assert agent1 is agent2

        # Cleanup
        del registry._factories["test_agent"]
        registry._cache.clear()
