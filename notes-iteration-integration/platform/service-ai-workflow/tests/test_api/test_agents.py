"""Tests for agents API endpoint."""

from unittest.mock import AsyncMock, patch

import pytest
from fastapi import HTTPException

from app.api.v1.endpoints.agents import AgentRequest, AgentResponse


class TestAgentEndpoint:
    """Test the agents API endpoint."""

    def test_agent_request_model(self):
        """Test creating an AgentRequest."""
        req = AgentRequest(input={"query": "test"})
        assert req.input == {"query": "test"}

    def test_agent_response_model(self):
        """Test creating an AgentResponse."""
        resp = AgentResponse(agent="test_agent", output={"result": "test"})
        assert resp.agent == "test_agent"
        assert resp.output == {"result": "test"}

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.agents.get_agent")
    async def test_run_agent_success(self, mock_get_agent):
        """Test running an agent successfully."""
        mock_agent = AsyncMock()
        mock_agent.run.return_value = {"result": "success"}
        mock_get_agent.return_value = mock_agent

        from app.api.v1.endpoints.agents import run_agent

        result = await run_agent("test_agent", AgentRequest(input={"key": "value"}))

        assert result.agent == "test_agent"
        assert result.output == {"result": "success"}
        mock_agent.run.assert_called_once_with(key="value")

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.agents.get_agent")
    async def test_run_agent_unknown(self, mock_get_agent):
        """Test running an unknown agent raises error."""
        mock_get_agent.side_effect = KeyError("Unknown agent: test_agent")

        from app.api.v1.endpoints.agents import run_agent

        with pytest.raises(HTTPException) as exc_info:
            await run_agent("test_agent", AgentRequest(input={}))

        assert exc_info.value.status_code == 404

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.agents.get_agent")
    async def test_run_agent_with_empty_input(self, mock_get_agent):
        """Test running agent with empty input."""
        mock_agent = AsyncMock()
        mock_agent.run.return_value = {"result": "empty"}
        mock_get_agent.return_value = mock_agent

        from app.api.v1.endpoints.agents import run_agent

        result = await run_agent("test_agent", AgentRequest(input={}))

        assert result.agent == "test_agent"
        mock_agent.run.assert_called_once_with()
