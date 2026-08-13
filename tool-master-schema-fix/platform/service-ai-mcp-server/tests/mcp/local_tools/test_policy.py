"""Tests for policy local tools."""

import json
from unittest.mock import AsyncMock, patch

import pytest

# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------


@pytest.fixture
def sample_patient_data():
    """Sample patient data from master_schema."""
    return {
        "hits": {
            "hits": [
                {
                    "_source": {
                        "claim": {
                            "patient": {
                                "id": "patient-1",
                                "firstName": "John",
                                "lastName": "Doe",
                                "dateOfBirth": "1980-01-01",
                                "sex": "M",
                            },
                            "serviceLines": [
                                {
                                    "submission": {
                                        "procedureCode": "99213",
                                        "procedureDescription": "Office visit",
                                        "serviceDate": "2024-01-15",
                                    }
                                }
                            ],
                        },
                        "clinical": {"diagnoses": ["I10"]},
                    }
                }
            ]
        }
    }


@pytest.fixture
def sample_policies():
    """Sample policies from PolicyBot."""
    return [
        {
            "policy_id": "policy-1",
            "policy_name": "Primary Coverage",
            "description": "Primary coverage policy",
            "coverage_type": "Preventive",
            "hcpcs_codes": ["99213", "99214"],
            "age_restrictions": "18-65",
            "gender_restrictions": None,
            "diagnosis_requirements": ["I10"],
            "prior_auth_required": False,
            "effective_date": "2023-01-01",
            "termination_date": "2025-12-31",
        },
        {
            "policy_id": "policy-2",
            "policy_name": "Secondary Coverage",
            "description": "Secondary coverage policy",
            "coverage_type": "Medical",
            "hcpcs_codes": [],
            "age_restrictions": None,
            "gender_restrictions": None,
            "diagnosis_requirements": [],
            "prior_auth_required": True,
            "effective_date": "2023-06-01",
            "termination_date": "2024-12-31",
        },
    ]


@pytest.fixture
def sample_plans():
    """Sample plans from PolicyBot."""
    return [
        {"plan_id": "plan-1", "plan_name": "Gold PPO"},
        {"plan_id": "plan-2", "plan_name": "Silver HMO"},
    ]


@pytest.fixture
def sample_llm_response():
    """Sample LLM response."""
    rationale = (
        "This policy explicitly covers CPT 99213 and patient meets " "all requirements."
    )
    return {
        "success": True,
        "content": json.dumps(
            {"best_policy_id": "policy-1", "rationale": rationale, "confidence": 0.9}
        ),
        "model": "gpt-4",
    }


# ---------------------------------------------------------------------------
# Helper function to unwrap results
# ---------------------------------------------------------------------------


def _unwrap_result(result):
    """Unwrap JsonToolMixin-style envelopes."""
    if not isinstance(result, dict):
        return result

    # Check if it's a success/failure envelope
    if "ok" in result:
        if result.get("ok") is True:
            # Try to get the actual data
            inner = result.get("result") or result.get("data")
            if isinstance(inner, dict):
                return inner
            # If inner is not a dict, return the whole result
            return result
        else:
            # For failure, return as-is
            return result

    # Check for "success" key
    if "success" in result:
        if result.get("success") is True:
            # The data might be in the result itself or in a nested key
            if "result" in result:
                return result["result"]
            if "data" in result:
                return result["data"]
            # Remove success key and return the rest
            return {k: v for k, v in result.items() if k != "success"}
        else:
            return result

    # Fallback: assume the dict *is* the payload.
    return result


# ---------------------------------------------------------------------------
# Tests for select_best_policy tool
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
@patch(
    "app.services.llm_service.llm_service_client.chat_completion",
    new_callable=AsyncMock,
)
@patch(
    "app.services.policy_service.policybot_client.query_policies",
    new_callable=AsyncMock,
)
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.search_docs",
    new_callable=AsyncMock,
)
async def test_select_best_policy_happy_path(
    mock_search_docs,
    mock_query_policies,
    mock_chat_completion,
    registered_tools,
    sample_patient_data,
    sample_policies,
    sample_llm_response,
):
    """select_best_policy returns a result when policies exist."""
    tools = await registered_tools()

    # Mock data service response
    mock_search_docs.return_value = sample_patient_data

    # Mock policybot response
    mock_query_policies.return_value = sample_policies

    # Mock LLM response - now succeeds because config variables are fixed
    mock_chat_completion.return_value = sample_llm_response

    result = await tools["select_best_policy"].fn(
        elastic_connection_id="es-1",
        plan_id="plan-1",
        plan_name="Gold PPO",
        cpt_code="99213",
        encounter_id="encounter-1",
        claim_id="claim-1",
    )

    assert result is not None

    # Verify key fields - LLM call now succeeds and returns 0.9 confidence
    assert result["plan_id"] == "plan-1"
    assert result["cpt_code"] == "99213"
    assert result["selected_policy"] == "policy-1"
    assert result["confidence"] == 0.9  # Now matches LLM response
    assert result["candidate_count"] == 2
    assert result["patient_id"] == "patient-1"
    assert result["llm_used"] is True
    assert result["llm_status"] == "success"

    # Verify service calls - LLM call should be awaited now
    mock_search_docs.assert_awaited_once()
    mock_query_policies.assert_awaited_once_with("plan-1", "99213")
    mock_chat_completion.assert_awaited_once()  # Now should be awaited


@pytest.mark.asyncio
@patch(
    "app.services.policy_service.policybot_client.query_policies",
    new_callable=AsyncMock,
)
async def test_query_policies_tool_happy_path(
    mock_query_policies, registered_tools, sample_policies
):
    """query_policies returns PolicyBot results."""
    tools = await registered_tools()

    mock_query_policies.return_value = sample_policies

    result = await tools["query_policies"].fn(
        plan_id="plan-1", cpt_code="99213", limit=123
    )

    assert result == sample_policies
    mock_query_policies.assert_awaited_once_with("plan-1", "99213", limit=123)


@pytest.mark.asyncio
@patch(
    "app.services.policy_service.policybot_client.query_plans",
    new_callable=AsyncMock,
)
async def test_query_plans_tool_happy_path(
    mock_query_plans, registered_tools, sample_plans
):
    """query_plans returns PolicyBot plans."""
    tools = await registered_tools()

    mock_query_plans.return_value = sample_plans

    result = await tools["query_plans"].fn(limit=25, plan_name="Gold PPO")

    assert result == sample_plans
    mock_query_plans.assert_awaited_once_with(limit=25, plan_name="Gold PPO")


@pytest.mark.asyncio
@patch(
    "app.services.policy_service.policybot_client.query_policy_text",
    new_callable=AsyncMock,
)
async def test_query_policy_text_tool_happy_path(
    mock_query_policy_text, registered_tools
):
    """query_policy_text returns full policy text payload."""
    tools = await registered_tools()

    mock_query_policy_text.return_value = {
        "policy_id": "policy-1",
        "text": "Full policy text",
    }

    result = await tools["query_policy_text"].fn(policy_id="policy-1")

    assert result["policy_id"] == "policy-1"
    assert result["text"] == "Full policy text"
    mock_query_policy_text.assert_awaited_once_with(policy_id="policy-1")


@pytest.mark.asyncio
@patch(
    "app.services.llm_service.llm_service_client.chat_completion",
    new_callable=AsyncMock,
)
@patch(
    "app.services.policy_service.policybot_client.query_policies",
    new_callable=AsyncMock,
)
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.search_docs",
    new_callable=AsyncMock,
)
async def test_select_best_policy_no_patient_found(
    mock_search_docs, mock_query_policies, mock_chat_completion, registered_tools
):
    """select_best_policy raises exception when no patient found."""
    tools = await registered_tools()

    # Mock empty response
    mock_search_docs.return_value = {"hits": {"hits": []}}

    # Should raise ValueError
    with pytest.raises(ValueError, match="No patient/encounter found"):
        await tools["select_best_policy"].fn(
            elastic_connection_id="es-1",
            plan_id="plan-1",
            plan_name="Gold PPO",
            cpt_code="99213",
            encounter_id="encounter-1",
            claim_id="claim-1",
        )


@pytest.mark.asyncio
@patch(
    "app.services.llm_service.llm_service_client.chat_completion",
    new_callable=AsyncMock,
)
@patch(
    "app.services.policy_service.policybot_client.query_policies",
    new_callable=AsyncMock,
)
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.search_docs",
    new_callable=AsyncMock,
)
async def test_select_best_policy_no_policies(
    mock_search_docs,
    mock_query_policies,
    mock_chat_completion,
    registered_tools,
    sample_patient_data,
):
    """select_best_policy returns success when no policies available."""
    tools = await registered_tools()

    mock_search_docs.return_value = sample_patient_data
    mock_query_policies.return_value = []  # No policies

    result = await tools["select_best_policy"].fn(
        elastic_connection_id="es-1",
        plan_id="plan-1",
        plan_name="Gold PPO",
        cpt_code="99213",
        encounter_id="encounter-1",
        claim_id="claim-1",
    )

    # Should return success with no selected policy
    assert result["selected_policy"] is None
    assert result["candidate_count"] == 0
    assert result["confidence"] == 0.0
    assert result["llm_used"] is False
    assert result["llm_status"] == "not_applicable"


@pytest.mark.asyncio
@patch(
    "app.services.llm_service.llm_service_client.chat_completion",
    new_callable=AsyncMock,
)
@patch(
    "app.services.policy_service.policybot_client.query_policies",
    new_callable=AsyncMock,
)
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.search_docs",
    new_callable=AsyncMock,
)
async def test_select_best_policy_llm_failure(
    mock_search_docs,
    mock_query_policies,
    mock_chat_completion,
    registered_tools,
    sample_patient_data,
    sample_policies,
):
    """select_best_policy raises exception when LLM fails."""
    tools = await registered_tools()

    mock_search_docs.return_value = sample_patient_data
    mock_query_policies.return_value = sample_policies
    mock_chat_completion.return_value = {
        "success": False,
        "error": "LLM service error",  # Generic error message
    }

    # Should raise ValueError when LLM fails
    with pytest.raises(ValueError, match="LLM service error"):
        await tools["select_best_policy"].fn(
            elastic_connection_id="es-1",
            plan_id="plan-1",
            plan_name="Gold PPO",
            cpt_code="99213",
            encounter_id="encounter-1",
            claim_id="claim-1",
        )


@pytest.mark.asyncio
@patch(
    "app.services.llm_service.llm_service_client.chat_completion",
    new_callable=AsyncMock,
)
@patch(
    "app.services.policy_service.policybot_client.query_policies",
    new_callable=AsyncMock,
)
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.search_docs",
    new_callable=AsyncMock,
)
async def test_select_best_policy_policybot_exception(
    mock_search_docs,
    mock_query_policies,
    mock_chat_completion,
    registered_tools,
    sample_patient_data,
):
    """select_best_policy raises exception when PolicyBot fails."""
    tools = await registered_tools()

    mock_search_docs.return_value = sample_patient_data
    mock_query_policies.side_effect = Exception("PolicyBot API error")

    # Should raise exception from PolicyBot
    with pytest.raises(Exception, match="PolicyBot API error"):
        await tools["select_best_policy"].fn(
            elastic_connection_id="es-1",
            plan_id="plan-1",
            plan_name="Gold PPO",
            cpt_code="99213",
            encounter_id="encounter-1",
            claim_id="claim-1",
        )


@pytest.mark.asyncio
@patch(
    "app.services.llm_service.llm_service_client.chat_completion",
    new_callable=AsyncMock,
)
@patch(
    "app.services.policy_service.policybot_client.query_policies",
    new_callable=AsyncMock,
)
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.search_docs",
    new_callable=AsyncMock,
)
async def test_select_best_policy_data_service_exception(
    mock_search_docs, mock_query_policies, mock_chat_completion, registered_tools
):
    """select_best_policy raises exception when DataService fails."""
    tools = await registered_tools()

    mock_search_docs.side_effect = Exception("Data service error")

    # Should raise exception from DataService
    with pytest.raises(Exception, match="Data service error"):
        await tools["select_best_policy"].fn(
            elastic_connection_id="es-1",
            plan_id="plan-1",
            plan_name="Gold PPO",
            cpt_code="99213",
            encounter_id="encounter-1",
            claim_id="claim-1",
        )


@pytest.mark.asyncio
@patch(
    "app.services.llm_service.llm_service_client.chat_completion",
    new_callable=AsyncMock,
)
@patch(
    "app.services.policy_service.policybot_client.query_policies",
    new_callable=AsyncMock,
)
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.search_docs",
    new_callable=AsyncMock,
)
async def test_select_best_policy_with_different_cpt_code(
    mock_search_docs,
    mock_query_policies,
    mock_chat_completion,
    registered_tools,
    sample_patient_data,
    sample_policies,
    sample_llm_response,
):
    """select_best_policy works with different CPT codes."""
    tools = await registered_tools()

    # Modify patient data to have different procedure
    patient_data = sample_patient_data.copy()
    source = patient_data["hits"]["hits"][0]["_source"]
    source["claim"]["serviceLines"][0]["submission"]["procedureCode"] = "99214"

    mock_search_docs.return_value = patient_data
    mock_query_policies.return_value = sample_policies
    mock_chat_completion.return_value = sample_llm_response

    result = await tools["select_best_policy"].fn(
        elastic_connection_id="es-1",
        plan_id="plan-1",
        plan_name="Gold PPO",
        cpt_code="99214",  # Different CPT code
        encounter_id="encounter-1",
        claim_id="claim-1",
    )

    assert result["cpt_code"] == "99214"
    mock_query_policies.assert_awaited_once_with("plan-1", "99214")


@pytest.mark.asyncio
@patch(
    "app.services.llm_service.llm_service_client.chat_completion",
    new_callable=AsyncMock,
)
@patch(
    "app.services.policy_service.policybot_client.query_policies",
    new_callable=AsyncMock,
)
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.search_docs",
    new_callable=AsyncMock,
)
async def test_select_best_policy_without_procedure_info(
    mock_search_docs,
    mock_query_policies,
    mock_chat_completion,
    registered_tools,
    sample_patient_data,
    sample_policies,
    sample_llm_response,
):
    """select_best_policy works without procedure info in patient data."""
    tools = await registered_tools()

    # Remove serviceLines from patient data
    import copy

    patient_data = copy.deepcopy(sample_patient_data)
    del patient_data["hits"]["hits"][0]["_source"]["claim"]["serviceLines"]

    mock_search_docs.return_value = patient_data
    mock_query_policies.return_value = sample_policies
    mock_chat_completion.return_value = sample_llm_response

    result = await tools["select_best_policy"].fn(
        elastic_connection_id="es-1",
        plan_id="plan-1",
        plan_name="Gold PPO",
        cpt_code="99213",
        encounter_id="encounter-1",
        claim_id="claim-1",
    )

    # Should still work without procedure info
    assert result is not None


@pytest.mark.asyncio
@patch(
    "app.services.llm_service.llm_service_client.chat_completion",
    new_callable=AsyncMock,
)
@patch(
    "app.services.policy_service.policybot_client.query_policies",
    new_callable=AsyncMock,
)
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.search_docs",
    new_callable=AsyncMock,
)
async def test_select_best_policy_llm_json_parse_error(
    mock_search_docs,
    mock_query_policies,
    mock_chat_completion,
    registered_tools,
    sample_patient_data,
    sample_policies,
):
    """select_best_policy raises exception when LLM JSON parsing fails."""
    tools = await registered_tools()

    mock_search_docs.return_value = sample_patient_data
    mock_query_policies.return_value = sample_policies
    mock_chat_completion.return_value = {
        "success": True,
        "content": "Not valid JSON response",
    }

    # Should raise ValueError for JSON parsing error
    with pytest.raises(ValueError, match="Invalid JSON response"):
        await tools["select_best_policy"].fn(
            elastic_connection_id="es-1",
            plan_id="plan-1",
            plan_name="Gold PPO",
            cpt_code="99213",
            encounter_id="encounter-1",
            claim_id="claim-1",
        )


@pytest.mark.asyncio
@patch(
    "app.services.llm_service.llm_service_client.chat_completion",
    new_callable=AsyncMock,
)
@patch(
    "app.services.policy_service.policybot_client.query_policies",
    new_callable=AsyncMock,
)
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.search_docs",
    new_callable=AsyncMock,
)
async def test_select_best_policy_with_markdown_json_response(
    mock_search_docs,
    mock_query_policies,
    mock_chat_completion,
    registered_tools,
    sample_patient_data,
    sample_policies,
):
    """select_best_policy handles LLM response with markdown JSON."""
    tools = await registered_tools()

    mock_search_docs.return_value = sample_patient_data
    mock_query_policies.return_value = sample_policies
    mock_chat_completion.return_value = {
        "success": True,
        "content": """```json
{
    "best_policy_id": "policy-1",
    "rationale": "Selected from markdown",
    "confidence": 0.85
}
```""",
        "model": "gpt-4",
    }

    result = await tools["select_best_policy"].fn(
        elastic_connection_id="es-1",
        plan_id="plan-1",
        plan_name="Gold PPO",
        cpt_code="99213",
        encounter_id="encounter-1",
        claim_id="claim-1",
    )

    assert result["selected_policy"] == "policy-1"
    assert result["confidence"] == 0.85
    assert result["llm_used"] is True


# ---------------------------------------------------------------------------
# Tests for internal methods (using direct instance)
# ---------------------------------------------------------------------------


@pytest.fixture
def policy_tools_instance(mocker):
    """Create a PolicySelectionTools instance for testing internal methods."""
    from app.mcp.local_tools.policy import PolicySelectionTools

    mock_mcp = mocker.Mock()
    tools = PolicySelectionTools(mock_mcp)

    # Mock the service clients
    tools.data_service = mocker.AsyncMock()
    tools.connection_service = mocker.AsyncMock()

    return tools


@pytest.mark.asyncio
async def test_fetch_patient_by_encounter_success(
    policy_tools_instance, sample_patient_data
):
    """Test _fetch_patient_by_encounter returns patient data."""
    policy_tools_instance.data_service.search_docs.return_value = sample_patient_data

    result = await policy_tools_instance._fetch_patient_by_encounter(
        connection_id="conn-1", encounter_id="encounter-1"
    )

    assert result["id"] == "patient-1"
    assert result["encounter_id"] == "encounter-1"
    assert "procedure_info" in result
    assert result["procedure_info"]["code"] == "99213"


@pytest.mark.asyncio
async def test_fetch_patient_by_encounter_no_hits(policy_tools_instance):
    """Test _fetch_patient_by_encounter raises exception with no results."""
    policy_tools_instance.data_service.search_docs.return_value = {"hits": {"hits": []}}

    # Should raise ValueError when no hits found
    with pytest.raises(ValueError, match="No patient/encounter found"):
        await policy_tools_instance._fetch_patient_by_encounter(
            connection_id="conn-1", encounter_id="encounter-1"
        )


@pytest.mark.asyncio
async def test_fetch_patient_by_encounter_exception(policy_tools_instance):
    """Test _fetch_patient_by_encounter raises exception on error."""
    policy_tools_instance.data_service.search_docs.side_effect = Exception(
        "Search error"
    )

    # Should raise the exception from data service
    with pytest.raises(Exception, match="Search error"):
        await policy_tools_instance._fetch_patient_by_encounter(
            connection_id="conn-1", encounter_id="encounter-1"
        )


def test_preprocess_policies_for_llm(policy_tools_instance, sample_policies):
    """Test _preprocess_policies_for_llm generates correct summaries."""
    summary_text, detailed_policies = (
        policy_tools_instance._preprocess_policies_for_llm(sample_policies, "99213")
    )

    assert "Found 2 total policies" in summary_text
    assert len(detailed_policies) <= 5
    assert detailed_policies[0]["covers_requested_cpt"] is True
    assert "relevance_score" in detailed_policies[0]


def test_preprocess_policies_for_llm_empty(policy_tools_instance):
    """Test _preprocess_policies_for_llm with empty list."""
    summary_text, detailed_policies = (
        policy_tools_instance._preprocess_policies_for_llm([], "99213")
    )

    assert summary_text == "No policies available."
    assert detailed_policies == []


def test_get_restrictions_summary(policy_tools_instance):
    """Test _get_restrictions_summary generates correct summaries."""
    policy = {
        "age_restrictions": "18-65",
        "gender_restrictions": "M",
        "diagnosis_requirements": ["I10"],
        "prior_auth_required": True,
    }

    result = policy_tools_instance._get_restrictions_summary(policy)

    assert "Age: 18-65" in result
    assert "Gender: M" in result
    assert "Diagnosis required" in result
    assert "Prior Auth" in result


def test_get_restrictions_summary_none(policy_tools_instance):
    """Test _get_restrictions_summary with no restrictions."""
    policy = {}

    result = policy_tools_instance._get_restrictions_summary(policy)

    assert result == "None"


def test_calculate_age_invalid():
    """Test _calculate_age with invalid date."""
    from unittest.mock import Mock

    from app.mcp.local_tools.policy import PolicySelectionTools

    # Create instance
    mock_mcp = Mock()
    tools = PolicySelectionTools(mock_mcp)

    age = tools._calculate_age("invalid-date")

    assert age == "Unknown"


def test_parse_llm_response_valid():
    """Test _parse_llm_response with valid JSON."""
    from unittest.mock import Mock

    from app.mcp.local_tools.policy import PolicySelectionTools

    # Create instance
    mock_mcp = Mock()
    tools = PolicySelectionTools(mock_mcp)

    response = '{"best_policy_id": "pol-1", "rationale": "test", ' '"confidence": 0.9}'

    result = tools._parse_llm_response(response)

    assert result["best_policy_id"] == "pol-1"
    assert result["confidence"] == 0.9


def test_parse_llm_response_markdown():
    """Test _parse_llm_response with markdown JSON."""
    from unittest.mock import Mock

    from app.mcp.local_tools.policy import PolicySelectionTools

    # Create instance
    mock_mcp = Mock()
    tools = PolicySelectionTools(mock_mcp)

    response = (
        '```json\n{"best_policy_id": "pol-1", "rationale": "test", '
        '"confidence": 0.8}\n```'
    )

    result = tools._parse_llm_response(response)

    assert result["best_policy_id"] == "pol-1"


def test_parse_llm_response_invalid():
    """Test _parse_llm_response with invalid JSON."""
    from unittest.mock import Mock

    from app.mcp.local_tools.policy import PolicySelectionTools

    # Create instance
    mock_mcp = Mock()
    tools = PolicySelectionTools(mock_mcp)

    response = "Not JSON"

    result = tools._parse_llm_response(response)

    assert result == {}


def test_parse_llm_response_with_invalid_confidence():
    """Test _parse_llm_response with invalid confidence value (string)."""
    from unittest.mock import Mock

    from app.mcp.local_tools.policy import PolicySelectionTools

    # Create instance
    mock_mcp = Mock()
    tools = PolicySelectionTools(mock_mcp)

    response = (
        '{"best_policy_id": "pol-1", "rationale": "test", ' '"confidence": "invalid"}'
    )

    result = tools._parse_llm_response(response)

    # Should still parse the response, validation happens later
    assert result["best_policy_id"] == "pol-1"
    assert result["rationale"] == "test"
    assert result["confidence"] == "invalid"


# ---------------------------------------------------------------------------
# Registration tests
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_policy_tools_registers_select_best_policy(registered_tools):
    """Policy tools register select_best_policy MCP tool."""
    tools = await registered_tools()

    assert "select_best_policy" in tools
    assert callable(tools["select_best_policy"].fn)

    # Check the function signature
    import inspect

    sig = inspect.signature(tools["select_best_policy"].fn)
    params = list(sig.parameters.keys())

    # Should have all required parameters
    expected_params = [
        "elastic_connection_id",
        "plan_id",
        "plan_name",
        "cpt_code",
        "encounter_id",
        "claim_id",
    ]
    for param in expected_params:
        assert param in params


@pytest.mark.asyncio
async def test_policy_tools_registers_query_policies(registered_tools):
    """Policy tools register query_policies MCP tool."""
    tools = await registered_tools()

    assert "query_policies" in tools
    assert callable(tools["query_policies"].fn)

    import inspect

    sig = inspect.signature(tools["query_policies"].fn)
    params = list(sig.parameters.keys())

    expected_params = ["plan_id", "cpt_code", "limit"]
    for param in expected_params:
        assert param in params


@pytest.mark.asyncio
async def test_policy_tools_registers_query_plans(registered_tools):
    """Policy tools register query_plans MCP tool."""
    tools = await registered_tools()

    assert "query_plans" in tools
    assert callable(tools["query_plans"].fn)

    import inspect

    sig = inspect.signature(tools["query_plans"].fn)
    params = list(sig.parameters.keys())

    expected_params = ["limit", "plan_name"]
    for param in expected_params:
        assert param in params


@pytest.mark.asyncio
async def test_policy_tools_registers_query_policy_text(registered_tools):
    """Policy tools register query_policy_text MCP tool."""
    tools = await registered_tools()

    assert "query_policy_text" in tools
    assert callable(tools["query_policy_text"].fn)

    import inspect

    sig = inspect.signature(tools["query_policy_text"].fn)
    params = list(sig.parameters.keys())
    assert "policy_id" in params


# ---------------------------------------------------------------------------
# Edge case tests
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
@patch(
    "app.services.llm_service.llm_service_client.chat_completion",
    new_callable=AsyncMock,
)
@patch(
    "app.services.policy_service.policybot_client.query_policies",
    new_callable=AsyncMock,
)
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.search_docs",
    new_callable=AsyncMock,
)
async def test_select_best_policy_with_high_confidence(
    mock_search_docs,
    mock_query_policies,
    mock_chat_completion,
    registered_tools,
    sample_patient_data,
    sample_policies,
):
    """select_best_policy handles confidence score > 1.0."""
    tools = await registered_tools()

    mock_search_docs.return_value = sample_patient_data
    mock_query_policies.return_value = sample_policies
    mock_chat_completion.return_value = {
        "success": True,
        "content": (
            '{"best_policy_id": "policy-1", "rationale": "test", ' '"confidence": 1.5}'
        ),
        "model": "gpt-4",
    }

    result = await tools["select_best_policy"].fn(
        elastic_connection_id="es-1",
        plan_id="plan-1",
        plan_name="Gold PPO",
        cpt_code="99213",
        encounter_id="encounter-1",
        claim_id="claim-1",
    )

    # LLM call succeeds, returns 1.5 but gets clamped to 1.0
    assert result["confidence"] == 1.0


@pytest.mark.asyncio
@patch(
    "app.services.llm_service.llm_service_client.chat_completion",
    new_callable=AsyncMock,
)
@patch(
    "app.services.policy_service.policybot_client.query_policies",
    new_callable=AsyncMock,
)
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.search_docs",
    new_callable=AsyncMock,
)
async def test_select_best_policy_with_low_confidence(
    mock_search_docs,
    mock_query_policies,
    mock_chat_completion,
    registered_tools,
    sample_patient_data,
    sample_policies,
):
    """select_best_policy handles confidence score < 0.0."""
    tools = await registered_tools()

    mock_search_docs.return_value = sample_patient_data
    mock_query_policies.return_value = sample_policies
    mock_chat_completion.return_value = {
        "success": True,
        "content": (
            '{"best_policy_id": "policy-1", "rationale": "test", ' '"confidence": -0.5}'
        ),
        "model": "gpt-4",
    }

    result = await tools["select_best_policy"].fn(
        elastic_connection_id="es-1",
        plan_id="plan-1",
        plan_name="Gold PPO",
        cpt_code="99213",
        encounter_id="encounter-1",
        claim_id="claim-1",
    )

    # LLM call succeeds, returns -0.5 but gets clamped to 0.0
    assert result["confidence"] == 0.0


# ---------------------------------------------------------------------------
# Additional tests for improved coverage
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
@patch(
    "app.services.llm_service.llm_service_client.chat_completion",
    new_callable=AsyncMock,
)
@patch(
    "app.services.policy_service.policybot_client.query_policies",
    new_callable=AsyncMock,
)
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.search_docs",
    new_callable=AsyncMock,
)
async def test_select_best_policy_with_clinical_data_missing(
    mock_search_docs,
    mock_query_policies,
    mock_chat_completion,
    registered_tools,
    sample_patient_data,
    sample_policies,
    sample_llm_response,
):
    """Test select_best_policy when clinical data is missing in patient info."""
    tools = await registered_tools()

    # Modify patient data to remove clinical data
    patient_data = sample_patient_data.copy()
    source = patient_data["hits"]["hits"][0]["_source"]
    del source["clinical"]

    mock_search_docs.return_value = patient_data
    mock_query_policies.return_value = sample_policies
    mock_chat_completion.return_value = sample_llm_response

    result = await tools["select_best_policy"].fn(
        elastic_connection_id="es-1",
        plan_id="plan-1",
        plan_name="Gold PPO",
        cpt_code="99213",
        encounter_id="encounter-1",
        claim_id="claim-1",
    )

    assert result["selected_policy"] == "policy-1"


@pytest.mark.asyncio
@patch(
    "app.services.llm_service.llm_service_client.chat_completion",
    new_callable=AsyncMock,
)
@patch(
    "app.services.policy_service.policybot_client.query_policies",
    new_callable=AsyncMock,
)
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.search_docs",
    new_callable=AsyncMock,
)
async def test_select_best_policy_with_service_lines_empty(
    mock_search_docs,
    mock_query_policies,
    mock_chat_completion,
    registered_tools,
    sample_patient_data,
    sample_policies,
    sample_llm_response,
):
    """Test select_best_policy when serviceLines array is empty."""
    tools = await registered_tools()

    # Modify patient data to have empty serviceLines
    patient_data = sample_patient_data.copy()
    source = patient_data["hits"]["hits"][0]["_source"]
    source["claim"]["serviceLines"] = []

    mock_search_docs.return_value = patient_data
    mock_query_policies.return_value = sample_policies
    mock_chat_completion.return_value = sample_llm_response

    result = await tools["select_best_policy"].fn(
        elastic_connection_id="es-1",
        plan_id="plan-1",
        plan_name="Gold PPO",
        cpt_code="99213",
        encounter_id="encounter-1",
        claim_id="claim-1",
    )

    assert result is not None


def test_preprocess_policies_for_llm_with_single_policy(policy_tools_instance):
    """Test _preprocess_policies_for_llm with only one policy."""
    single_policy = [
        {
            "policy_id": "policy-1",
            "policy_name": "Test Policy",
            "description": "Test",
            "coverage_type": "Test",
            "hcpcs_codes": ["99213"],
            "age_restrictions": None,
            "gender_restrictions": None,
            "diagnosis_requirements": [],
            "prior_auth_required": False,
            "effective_date": "2023-01-01",
            "termination_date": "2024-01-01",
        }
    ]

    summary_text, detailed_policies = (
        policy_tools_instance._preprocess_policies_for_llm(single_policy, "99213")
    )

    assert "Found 1 total policies" in summary_text
    assert len(detailed_policies) == 1
    assert detailed_policies[0]["policy_id"] == "policy-1"


def test_preprocess_policies_for_llm_with_many_policies(policy_tools_instance):
    """Test _preprocess_policies_for_llm with more than 15 policies."""
    many_policies = []
    for i in range(20):
        many_policies.append(
            {
                "policy_id": f"policy-{i}",
                "policy_name": f"Policy {i}",
                "description": f"Description {i}",
                "coverage_type": "Test",
                "hcpcs_codes": ["99213"] if i % 2 == 0 else ["99999"],
                "age_restrictions": None,
                "gender_restrictions": None,
                "diagnosis_requirements": [],
                "prior_auth_required": i % 3 == 0,
                "effective_date": "2023-01-01",
                "termination_date": "2024-01-01",
            }
        )

    summary_text, detailed_policies = (
        policy_tools_instance._preprocess_policies_for_llm(many_policies, "99213")
    )

    assert "Found 20 total policies" in summary_text
    assert len(detailed_policies) == 5  # Should be limited to top 5


def test_preprocess_policies_for_llm_policy_missing_fields(policy_tools_instance):
    """Test _preprocess_policies_for_llm with policies missing some fields."""
    incomplete_policies = [
        {
            "policy_id": "policy-1",
            "policy_name": "Test Policy",
            # Missing description, coverage_type, etc.
            "hcpcs_codes": ["99213"],
        }
    ]

    summary_text, detailed_policies = (
        policy_tools_instance._preprocess_policies_for_llm(incomplete_policies, "99213")
    )

    assert "Found 1 total policies" in summary_text
    assert len(detailed_policies) == 1


def test_parse_llm_response_empty_string():
    """Test _parse_llm_response with empty string."""
    from unittest.mock import Mock

    from app.mcp.local_tools.policy import PolicySelectionTools

    mock_mcp = Mock()
    tools = PolicySelectionTools(mock_mcp)

    result = tools._parse_llm_response("")

    assert result == {}


def test_parse_llm_response_missing_best_policy_id():
    """Test _parse_llm_response with JSON missing best_policy_id."""
    from unittest.mock import Mock

    from app.mcp.local_tools.policy import PolicySelectionTools

    mock_mcp = Mock()
    tools = PolicySelectionTools(mock_mcp)

    response = '{"rationale": "test", "confidence": 0.9}'
    result = tools._parse_llm_response(response)

    assert result == {}


def test_parse_llm_response_missing_rationale():
    """Test _parse_llm_response with JSON missing rationale."""
    from unittest.mock import Mock

    from app.mcp.local_tools.policy import PolicySelectionTools

    mock_mcp = Mock()
    tools = PolicySelectionTools(mock_mcp)

    response = '{"best_policy_id": "pol-1", "confidence": 0.9}'
    result = tools._parse_llm_response(response)

    assert result == {}


def test_parse_llm_response_missing_confidence():
    """Test _parse_llm_response with JSON missing confidence."""
    from unittest.mock import Mock

    from app.mcp.local_tools.policy import PolicySelectionTools

    mock_mcp = Mock()
    tools = PolicySelectionTools(mock_mcp)

    response = '{"best_policy_id": "pol-1", "rationale": "test"}'
    result = tools._parse_llm_response(response)

    assert result == {}


def test_get_restrictions_summary_all_restrictions():
    """Test _get_restrictions_summary with all restriction types."""
    from unittest.mock import Mock

    from app.mcp.local_tools.policy import PolicySelectionTools

    mock_mcp = Mock()
    tools = PolicySelectionTools(mock_mcp)

    policy = {
        "age_restrictions": "18-65",
        "gender_restrictions": "F",
        "diagnosis_requirements": ["I10", "E11"],
        "prior_auth_required": True,
    }

    result = tools._get_restrictions_summary(policy)

    assert "Age: 18-65" in result
    assert "Gender: F" in result
    assert "Diagnosis required" in result
    assert "Prior Auth" in result


def test_calculate_age_valid():
    """Test _calculate_age with valid date."""
    from datetime import datetime
    from unittest.mock import Mock

    from app.mcp.local_tools.policy import PolicySelectionTools

    mock_mcp = Mock()
    tools = PolicySelectionTools(mock_mcp)

    # Test with a date that will give a predictable age
    test_date = datetime.now().replace(year=2000, month=1, day=1).strftime("%Y-%m-%d")
    age = tools._calculate_age(test_date)

    # Age should be current year - 2000 (or 2000-1 if birthday hasn't occurred yet)
    expected_age = datetime.now().year - 2000
    if (datetime.now().month, datetime.now().day) < (1, 1):
        expected_age -= 1

    assert age == str(expected_age)


@pytest.mark.asyncio
@patch(
    "app.services.llm_service.llm_service_client.chat_completion",
    new_callable=AsyncMock,
)
@patch(
    "app.services.policy_service.policybot_client.query_policies",
    new_callable=AsyncMock,
)
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.search_docs",
    new_callable=AsyncMock,
)
async def test_select_best_policy_llm_returns_no_content(
    mock_search_docs,
    mock_query_policies,
    mock_chat_completion,
    registered_tools,
    sample_patient_data,
    sample_policies,
):
    """Test select_best_policy when LLM returns success but no content."""
    tools = await registered_tools()

    mock_search_docs.return_value = sample_patient_data
    mock_query_policies.return_value = sample_policies
    mock_chat_completion.return_value = {
        "success": True,
        "content": "",  # Empty content
    }

    with pytest.raises(ValueError, match="Invalid JSON response"):
        await tools["select_best_policy"].fn(
            elastic_connection_id="es-1",
            plan_id="plan-1",
            plan_name="Gold PPO",
            cpt_code="99213",
            encounter_id="encounter-1",
            claim_id="claim-1",
        )


@pytest.mark.asyncio
@patch(
    "app.services.llm_service.llm_service_client.chat_completion",
    new_callable=AsyncMock,
)
@patch(
    "app.services.policy_service.policybot_client.query_policies",
    new_callable=AsyncMock,
)
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.search_docs",
    new_callable=AsyncMock,
)
async def test_select_best_policy_llm_confidence_out_of_bounds(
    mock_search_docs,
    mock_query_policies,
    mock_chat_completion,
    registered_tools,
    sample_patient_data,
    sample_policies,
):
    """Test select_best_policy when LLM returns confidence out of bounds."""
    tools = await registered_tools()

    mock_search_docs.return_value = sample_patient_data
    mock_query_policies.return_value = sample_policies

    # Test with confidence > 1.0
    mock_chat_completion.return_value = {
        "success": True,
        "content": (
            '{"best_policy_id": "policy-1", '
            '"rationale": "test", '
            '"confidence": 2.0}'
        ),
        "model": "gpt-4",
    }

    result = await tools["select_best_policy"].fn(
        elastic_connection_id="es-1",
        plan_id="plan-1",
        plan_name="Gold PPO",
        cpt_code="99213",
        encounter_id="encounter-1",
        claim_id="claim-1",
    )

    assert result["confidence"] == 1.0  # Should be clamped to 1.0

    # Test with confidence < 0.0
    mock_chat_completion.return_value = {
        "success": True,
        "content": (
            '{"best_policy_id": "policy-1", '
            '"rationale": "test", '
            '"confidence": -0.5}'
        ),
        "model": "gpt-4",
    }

    result = await tools["select_best_policy"].fn(
        elastic_connection_id="es-1",
        plan_id="plan-1",
        plan_name="Gold PPO",
        cpt_code="99213",
        encounter_id="encounter-1",
        claim_id="claim-1",
    )

    assert result["confidence"] == 0.0  # Should be clamped to 0.0


def test_policy_tools_initialization():
    """Test PolicySelectionTools initialization."""
    from unittest.mock import Mock

    from app.mcp.local_tools.policy import PolicySelectionTools

    mock_mcp = Mock()
    tools = PolicySelectionTools(mock_mcp)

    assert tools.connection_service is not None
    assert tools.data_service is not None
    assert tools.mcp == mock_mcp


@pytest.mark.asyncio
async def test_policy_tools_registration():
    """Test that PolicySelectionTools registers its tools."""
    from unittest.mock import Mock

    from app.mcp.local_tools.policy import PolicySelectionTools

    mock_mcp = Mock()
    tools = PolicySelectionTools(mock_mcp)

    # Mock the _register_select_policy method
    tools._register_select_policy = Mock()
    tools._register_query_policies = Mock()
    tools._register_query_plans = Mock()

    tools.register()

    tools._register_select_policy.assert_called_once()
    tools._register_query_policies.assert_called_once()
    tools._register_query_plans.assert_called_once()
