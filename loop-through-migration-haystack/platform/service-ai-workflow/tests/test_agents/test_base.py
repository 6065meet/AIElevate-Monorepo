"""Tests for BaseAgent class."""

import pytest

from app.agents.base import BaseAgent


class TestBaseAgent:
    """Test the BaseAgent class."""

    def test_base_agent_has_name(self):
        """Test that BaseAgent has a name attribute."""
        agent = BaseAgent()
        assert hasattr(agent, "name")
        assert agent.name == "base-agent"

    @pytest.mark.asyncio
    async def test_base_agent_run_not_implemented(self):
        """Test that BaseAgent.run raises NotImplementedError."""
        agent = BaseAgent()
        with pytest.raises(NotImplementedError):
            await agent.run()

    @pytest.mark.asyncio
    async def test_base_agent_run_with_kwargs_not_implemented(self):
        """Test that BaseAgent.run with kwargs raises NotImplementedError."""
        agent = BaseAgent()
        with pytest.raises(NotImplementedError):
            await agent.run(param1="value1", param2="value2")


class TestBaseAgentSubclass:
    """Test that BaseAgent can be subclassed."""

    def test_base_agent_subclass(self):
        """Test creating a subclass of BaseAgent."""

        class CustomAgent(BaseAgent):
            """Custom agent implementation."""

            name = "custom-agent"

            async def run(self, **kwargs):
                """Run the custom agent."""
                return {"status": "success", "input": kwargs}

        agent = CustomAgent()
        assert agent.name == "custom-agent"

    @pytest.mark.asyncio
    async def test_base_agent_subclass_run(self):
        """Test that subclass can override run method."""

        class CustomAgent(BaseAgent):
            """Custom agent implementation."""

            async def run(self, **kwargs):
                """Run the custom agent."""
                return {"status": "success", "data": kwargs}

        agent = CustomAgent()
        result = await agent.run(test="value")
        assert result["status"] == "success"
        assert result["data"]["test"] == "value"
