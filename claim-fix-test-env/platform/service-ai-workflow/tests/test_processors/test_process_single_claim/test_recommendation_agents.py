"""Tests for the recommendation agents that call structured LLM outputs."""

from types import SimpleNamespace

import pytest

import app.components.processors.process_single_claim.recommendation_agents as mod
from app.models.recommendation import (
    ClaimFrontendRecommendation,
    FinalServiceLineRecommendations,
    Updated837,
)


@pytest.fixture
def service_line_data_list():
    """Return example service line analysis list."""
    return [
        {"claim_id": "C1", "svc_line_id": "01", "recommended_disposition": "appeal"},
        {"claim_id": "C1", "svc_line_id": "02", "recommended_disposition": "write_off"},
    ]


@pytest.fixture
def service_line_data_model_like(service_line_data_list):
    """Return a model-like object with model_dump_json()."""
    return SimpleNamespace(model_dump_json=lambda **kwargs: '[{"a": 1}]')


@pytest.fixture
def final_recs_dict():
    """Return a valid FinalServiceLineRecommendations dict payload."""
    return {
        "items": [
            {"service_line_id": "01", "instruction": "Correct dx linkage."},
            {"service_line_id": "02", "instruction": "Add modifier 59."},
        ]
    }


@pytest.fixture
def frontend_rec_dict():
    """Return a minimal valid ClaimFrontendRecommendation dict payload."""
    return {
        "analysis": {"instructions": "Do X.", "rationale": "Because Y."},
        "confidence_score": 0.9,
        "summary": "Overall summary.",
    }


def test_final_recs_run_raises_not_implemented(llm_mock, service_line_data_list):
    """Raise NotImplementedError for sync run in final recs agent."""
    node = mod.FinalServiceLineRecommendationsAgentNode(llm_generator=llm_mock)
    with pytest.raises(NotImplementedError):
        node.run(service_line_data=service_line_data_list)


@pytest.mark.asyncio
async def test_final_recs_run_async_calls_llm_and_builds_model(
    llm_mock, service_line_data_list, final_recs_dict
):
    """Call LLM and validate FinalServiceLineRecommendations output."""
    llm_mock.run_async.return_value = {"parsed_result": dict(final_recs_dict)}

    node = mod.FinalServiceLineRecommendationsAgentNode(llm_generator=llm_mock)
    out = await node.run_async(
        service_line_data=service_line_data_list, think_budget=7, temperature=0.2
    )

    assert isinstance(out["recommendations"], FinalServiceLineRecommendations)
    assert len(out["recommendations"].items) == 2
    llm_mock.run_async.assert_awaited_once()

    kwargs = llm_mock.run_async.call_args.kwargs
    assert kwargs["think_budget"] == 7
    assert kwargs["temperature"] == 0.2
    assert "messages" in kwargs
    assert "schema" in kwargs


@pytest.mark.asyncio
async def test_final_recs_run_async_accepts_non_list_input(llm_mock, final_recs_dict):
    """Serialize dict service_line_data and still call LLM."""
    llm_mock.run_async.return_value = {"parsed_result": dict(final_recs_dict)}

    node = mod.FinalServiceLineRecommendationsAgentNode(llm_generator=llm_mock)
    out = await node.run_async(service_line_data={"k": "v"})

    assert isinstance(out["recommendations"], FinalServiceLineRecommendations)


@pytest.mark.asyncio
async def test_final_recs_run_async_uses_model_dump_json_when_available(
    llm_mock, service_line_data_model_like, final_recs_dict
):
    """Prefer model_dump_json() serialization when provided."""
    llm_mock.run_async.return_value = {"parsed_result": dict(final_recs_dict)}

    node = mod.FinalServiceLineRecommendationsAgentNode(llm_generator=llm_mock)
    out = await node.run_async(service_line_data=service_line_data_model_like)

    assert isinstance(out["recommendations"], FinalServiceLineRecommendations)


@pytest.mark.asyncio
async def test_final_recs_run_async_raises_on_empty_parsed_result(
    llm_mock, service_line_data_list
):
    """Raise ValueError when LLM returns empty parsed_result."""
    llm_mock.run_async.return_value = {"parsed_result": None}

    node = mod.FinalServiceLineRecommendationsAgentNode(llm_generator=llm_mock)
    with pytest.raises(
        ValueError, match="Final recommendations agent returned empty response"
    ):
        await node.run_async(service_line_data=service_line_data_list)


def test_update_837_run_raises_not_implemented(llm_mock):
    """Raise NotImplementedError for sync run in update 837 agent."""
    node = mod.Update837AgentNode(llm_generator=llm_mock)
    with pytest.raises(NotImplementedError):
        node.run(final_recommendations={"items": []}, original_837="X12")


@pytest.mark.asyncio
async def test_update_837_run_async_calls_llm_and_builds_model(llm_mock):
    """Call LLM and validate Updated837 output."""
    llm_mock.run_async.return_value = {"parsed_result": {"updated_837": "same"}}

    node = mod.Update837AgentNode(llm_generator=llm_mock)
    out = await node.run_async(
        final_recommendations={"items": []},
        original_837="ORIG",
        think_budget=9,
        temperature=0.1,
    )

    assert isinstance(out["updated_837"], Updated837)
    assert out["updated_837"].updated_837 == "same"

    llm_mock.run_async.assert_awaited_once()
    kwargs = llm_mock.run_async.call_args.kwargs
    assert kwargs["think_budget"] == 9
    assert kwargs["temperature"] == 0.1


@pytest.mark.asyncio
async def test_update_837_run_async_accepts_model_dump_json(llm_mock):
    """Serialize recommendations via model_dump_json when available."""
    llm_mock.run_async.return_value = {"parsed_result": {"updated_837": "NEW"}}

    final_recs_model_like = SimpleNamespace(
        model_dump_json=lambda **kwargs: '{"items": []}'
    )
    node = mod.Update837AgentNode(llm_generator=llm_mock)
    out = await node.run_async(
        final_recommendations=final_recs_model_like, original_837="ORIG"
    )

    assert out["updated_837"].updated_837 == "NEW"


@pytest.mark.asyncio
async def test_update_837_run_async_raises_on_empty_parsed_result(llm_mock):
    """Raise ValueError when LLM returns empty parsed_result."""
    llm_mock.run_async.return_value = {"parsed_result": ""}

    node = mod.Update837AgentNode(llm_generator=llm_mock)
    with pytest.raises(ValueError, match="Update 837 agent returned empty response"):
        await node.run_async(final_recommendations={"items": []}, original_837="ORIG")


def test_rec_to_frontend_run_raises_not_implemented(llm_mock, service_line_data_list):
    """Raise NotImplementedError for sync run in rec-to-frontend agent."""
    node = mod.RecToFrontendAgentNode(llm_generator=llm_mock)
    with pytest.raises(NotImplementedError):
        node.run(service_line_data=service_line_data_list)


@pytest.mark.asyncio
async def test_rec_to_frontend_run_async_calls_llm_and_builds_model(
    llm_mock, service_line_data_list, frontend_rec_dict
):
    """Call LLM and validate ClaimFrontendRecommendation output."""
    llm_mock.run_async.return_value = {"parsed_result": dict(frontend_rec_dict)}

    node = mod.RecToFrontendAgentNode(llm_generator=llm_mock)
    out = await node.run_async(
        service_line_data=service_line_data_list, think_budget=11, temperature=0.0
    )

    assert isinstance(out["frontend_recommendation"], ClaimFrontendRecommendation)
    assert out["frontend_recommendation"].summary == "Overall summary."
    llm_mock.run_async.assert_awaited_once()

    kwargs = llm_mock.run_async.call_args.kwargs
    assert kwargs["think_budget"] == 11
    assert kwargs["temperature"] == 0.0


@pytest.mark.asyncio
async def test_rec_to_frontend_run_async_uses_model_dump_json_when_available(
    llm_mock, service_line_data_model_like, frontend_rec_dict
):
    """Prefer model_dump_json() serialization when provided."""
    llm_mock.run_async.return_value = {"parsed_result": dict(frontend_rec_dict)}

    node = mod.RecToFrontendAgentNode(llm_generator=llm_mock)
    out = await node.run_async(service_line_data=service_line_data_model_like)

    assert isinstance(out["frontend_recommendation"], ClaimFrontendRecommendation)


@pytest.mark.asyncio
async def test_rec_to_frontend_run_async_raises_on_empty_parsed_result(
    llm_mock, service_line_data_list
):
    """Raise ValueError when LLM returns empty parsed_result."""
    llm_mock.run_async.return_value = {"parsed_result": None}

    node = mod.RecToFrontendAgentNode(llm_generator=llm_mock)
    with pytest.raises(
        ValueError, match="Rec to frontend agent returned empty response"
    ):
        await node.run_async(service_line_data=service_line_data_list)
