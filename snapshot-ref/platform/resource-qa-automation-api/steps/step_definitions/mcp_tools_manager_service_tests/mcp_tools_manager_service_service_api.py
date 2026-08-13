# !/usr/bin/python3
"""
Test-cases for the MCP Tools Manager Service endpoints.
"""

from behave import then


@then('The response body of "POST" "/api/v1/tools" should contain tool ID')
def verify_tool_id_in_response(context):
    response_json = context.response.json()
    assert "id" in response_json and response_json["id"] is not None, \
        "Expected 'id' in response body, but it was not found."
