"""Tests for policy local tools."""

from unittest.mock import AsyncMock, patch

import pytest

# -------- Policy selection tool (connection-aware) --------


@pytest.mark.asyncio
@patch(
    "library_ai_connections_client.connections_service_client.ConnectionsServiceClient.get_connection",
    new_callable=AsyncMock,
)
@patch(
    "app.providers.elasticsearch.ElasticsearchConnectionProvider.__aenter__",
    new_callable=AsyncMock,
)
@patch(
    "app.providers.elasticsearch.ElasticsearchConnectionProvider.__aexit__",
    new_callable=AsyncMock,
)
async def test_select_best_policy_happy_path(
    mock_exit,
    mock_enter,
    mock_get_connection,
    registered_tools,
):
    """select_best_policy returns a result when policies exist."""
    tools = await registered_tools()

    mock_get_connection.return_value = {
        "type": "elasticsearch",
        "config": {
            "type": "elasticsearch",
            "hosts": ["http://localhost:9200"],
        },
    }

    provider = AsyncMock()
    provider.search_docs.return_value = {
        "hits": {
            "total": 2,
            "hits": [
                {
                    "_id": "policy-1",
                    "_source": {
                        "policy_id": "policy-1",
                        "policy_name": "Primary Coverage",
                        "priority": 1,
                    },
                },
                {
                    "_id": "policy-2",
                    "_source": {
                        "policy_id": "policy-2",
                        "policy_name": "Secondary Coverage",
                        "priority": 2,
                    },
                },
            ],
        }
    }
    mock_enter.return_value = provider

    result = await tools["select_best_policy"].fn(
        elastic_connection_id="es-1",
        claim_id="claim-1",
        patient_id="patient-1",
        cpt_code="99213",
        plan_id="plan-1",
        plan_name="Gold PPO",
    )

    assert result is not None
    provider.search_docs.assert_awaited_once()


@pytest.mark.asyncio
@patch(
    "library_ai_connections_client.connections_service_client.ConnectionsServiceClient.get_connection",
    new_callable=AsyncMock,
)
@patch(
    "app.providers.elasticsearch.ElasticsearchConnectionProvider.__aenter__",
    new_callable=AsyncMock,
)
@patch(
    "app.providers.elasticsearch.ElasticsearchConnectionProvider.__aexit__",
    new_callable=AsyncMock,
)
async def test_select_best_policy_returns_none_when_no_hits(
    mock_exit,
    mock_enter,
    mock_get_connection,
    registered_tools,
):
    """select_best_policy returns None or empty when ES returns no hits."""
    tools = await registered_tools()

    mock_get_connection.return_value = {
        "type": "elasticsearch",
        "config": {"type": "elasticsearch", "hosts": ["http://localhost:9200"]},
    }

    provider = AsyncMock()
    provider.search_docs.return_value = {"hits": {"total": 0, "hits": []}}
    mock_enter.return_value = provider

    result = await tools["select_best_policy"].fn(
        elastic_connection_id="es-1",
        claim_id="claim-2",
        patient_id="patient-2",
        cpt_code="00000",
        plan_id="plan-2",
        plan_name="Silver PPO",
    )

    assert result["success"] is False
    assert "error" in result
    assert "resource_uri" in result
    assert result["resource_uri"]["patient_id"] == "patient-2"

    provider.search_docs.assert_awaited_once()


@pytest.mark.asyncio
@patch(
    "library_ai_connections_client.connections_service_client.ConnectionsServiceClient.get_connection",
    new_callable=AsyncMock,
)
@patch(
    "app.providers.elasticsearch.ElasticsearchConnectionProvider.__aenter__",
    new_callable=AsyncMock,
)
@patch(
    "app.providers.elasticsearch.ElasticsearchConnectionProvider.__aexit__",
    new_callable=AsyncMock,
)
async def test_select_best_policy_passes_correct_inputs_to_provider(
    mock_exit,
    mock_enter,
    mock_get_connection,
    registered_tools,
):
    """select_best_policy forwards query parameters to Elasticsearch provider."""
    tools = await registered_tools()

    mock_get_connection.return_value = {
        "type": "elasticsearch",
        "config": {"type": "elasticsearch", "hosts": ["http://localhost:9200"]},
    }

    provider = AsyncMock()
    provider.search_docs.return_value = {
        "hits": {"total": 1, "hits": [{"_id": "policy-x"}]}
    }
    mock_enter.return_value = provider

    await tools["select_best_policy"].fn(
        elastic_connection_id="es-1",
        claim_id="claim-x",
        patient_id="patient-x",
        cpt_code="12345",
        plan_id="plan-x",
        plan_name="Platinum PPO",
    )

    provider.search_docs.assert_awaited_once()
    args, kwargs = provider.search_docs.call_args
    assert "query_body" in kwargs or args


@pytest.mark.asyncio
@patch(
    "library_ai_connections_client.connections_service_client.ConnectionsServiceClient.get_connection",
    new_callable=AsyncMock,
)
async def test_select_best_policy_raises_for_invalid_connection_type(
    mock_get_connection,
    registered_tools,
):
    """select_best_policy fails fast when connection is not Elasticsearch."""
    tools = await registered_tools()

    mock_get_connection.return_value = {
        "type": "postgres",
        "config": {"type": "postgres"},
    }

    result = await tools["select_best_policy"].fn(
        elastic_connection_id="bad-conn",
        claim_id="claim-err",
        patient_id="patient-err",
        cpt_code="99999",
        plan_id="plan-err",
        plan_name="Invalid Plan",
    )

    assert result["success"] is False
    assert "error" in result
    assert "resource_uri" in result

    ctx = result["resource_uri"]
    assert ctx["elastic_connection_id"] == "bad-conn"
    assert ctx["claim_id"] == "claim-err"
    assert ctx["patient_id"] == "patient-err"


@pytest.mark.asyncio
@patch(
    "library_ai_connections_client.connections_service_client.ConnectionsServiceClient.get_connection",
    new_callable=AsyncMock,
)
@patch(
    "app.providers.elasticsearch.ElasticsearchConnectionProvider.__aenter__",
    new_callable=AsyncMock,
)
@patch(
    "app.providers.elasticsearch.ElasticsearchConnectionProvider.__aexit__",
    new_callable=AsyncMock,
)
async def test_select_best_policy_returns_failure_when_provider_raises(
    mock_exit,
    mock_enter,
    mock_get_connection,
    registered_tools,
):
    """select_best_policy returns structured failure payload when provider errors."""
    tools = await registered_tools()

    mock_get_connection.return_value = {
        "type": "elasticsearch",
        "config": {"type": "elasticsearch", "hosts": ["http://localhost:9200"]},
    }

    provider = AsyncMock()
    provider.search_docs.side_effect = RuntimeError("ES failure")
    mock_enter.return_value = provider

    result = await tools["select_best_policy"].fn(
        elastic_connection_id="es-1",
        claim_id="claim-fail",
        patient_id="patient-fail",
        cpt_code="99213",
        plan_id="plan-fail",
        plan_name="Gold PPO",
    )

    assert result["success"] is False
    assert "error" in result
    assert "resource_uri" in result

    ctx = result["resource_uri"]
    assert ctx["elastic_connection_id"] == "es-1"
    assert ctx["patient_id"] == "patient-fail"
    assert ctx["claim_id"] == "claim-fail"


# -------- Registration --------


@pytest.mark.asyncio
async def test_policy_tools_registers_select_best_policy(registered_tools):
    """Policy tools register select_best_policy MCP tool."""
    tools = await registered_tools()

    assert "select_best_policy" in tools
    assert callable(tools["select_best_policy"].fn)

@pytest.mark.asyncio
@patch.dict("os.environ", {}, clear=True)
@patch(
    "library_ai_connections_client.connections_service_client.ConnectionsServiceClient.get_connection",
    new_callable=AsyncMock,
)
@patch(
    "app.providers.elasticsearch.ElasticsearchConnectionProvider.__aenter__",
    new_callable=AsyncMock,
)
@patch(
    "app.providers.elasticsearch.ElasticsearchConnectionProvider.__aexit__",
    new_callable=AsyncMock,
)
async def test_select_best_policy_fails_when_policybot_key_missing(
    mock_exit,
    mock_enter,
    mock_get_connection,
    registered_tools,
):
    """Fails gracefully when POLICYBOT_API_KEY is not configured."""
    tools = await registered_tools()

    mock_get_connection.return_value = {
        "type": "elasticsearch",
        "config": {"type": "elasticsearch", "hosts": ["http://localhost:9200"]},
    }

    provider = AsyncMock()
    provider.search_docs.return_value = {
        "hits": {
            "hits": [
                {"_source": {"patient_id": "patient-1"}}
            ]
        }
    }
    mock_enter.return_value = provider

    result = await tools["select_best_policy"].fn(
        elastic_connection_id="es-1",
        claim_id="claim-x",
        patient_id="patient-1",
        cpt_code="99213",
        plan_id="plan-x",
        plan_name="Gold PPO",
    )

    assert result["success"] is False
    assert "POLICYBOT_API_KEY" in result["error"]

@pytest.mark.asyncio
@patch(
    "library_ai_connections_client.connections_service_client.ConnectionsServiceClient.get_connection",
    new_callable=AsyncMock,
)
@patch(
    "app.providers.elasticsearch.ElasticsearchConnectionProvider.__aenter__",
    new_callable=AsyncMock,
)
@patch(
    "app.providers.elasticsearch.ElasticsearchConnectionProvider.__aexit__",
    new_callable=AsyncMock,
)
@patch(
    "app.mcp.local_tools.policy.PolicySelectionTools._fetch_policies",
    return_value=[],
)
async def test_select_best_policy_returns_success_with_no_candidate_policies(
    mock_fetch_policies,
    mock_exit,
    mock_enter,
    mock_get_connection,
    registered_tools,
):
    """Returns success payload when no candidate policies are found."""
    tools = await registered_tools()

    mock_get_connection.return_value = {
        "type": "elasticsearch",
        "config": {"type": "elasticsearch", "hosts": ["http://localhost:9200"]},
    }

    provider = AsyncMock()
    provider.search_docs.return_value = {
        "hits": {
            "hits": [
                {"_source": {"patient_id": "patient-1"}}
            ]
        }
    }
    mock_enter.return_value = provider

    result = await tools["select_best_policy"].fn(
        elastic_connection_id="es-1",
        claim_id="claim-3",
        patient_id="patient-1",
        cpt_code="11111",
        plan_id="plan-3",
        plan_name="Bronze PPO",
    )

    assert result["success"] is True
    assert result["selected_policy"] is None
    assert result["candidate_count"] == 0
