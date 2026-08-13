"""API endpoints for AI agents."""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.agents.registry import get_agent

router = APIRouter(tags=["agents"])


class AgentRequest(BaseModel):
    """Request body for running an agent."""

    input: dict


class AgentResponse(BaseModel):
    """Response model for agent results."""

    agent: str
    output: dict


@router.post("/agents/{agent_name}", response_model=AgentResponse)
async def run_agent(agent_name: str, body: AgentRequest):
    """Run a specified agent with the given input."""
    try:
        agent = get_agent(agent_name)
    except KeyError:
        raise HTTPException(status_code=404, detail="Unknown agent") from KeyError

    output = await agent.run(**body.input)
    return AgentResponse(agent=agent_name, output=output)
