# !/usr/bin/python3
"""
Test-cases for the LLM Service endpoints.
"""
import io

from behave import then


@then('The response body of "GET" "/metrics" should contain "llm_throttle_adaptive_cap" parameter')
def validate_llm_throttle_adaptive_cap_matric(context):
    response_text = context.response.text
    lines = io.StringIO(response_text)
    found_line = False
    for line in lines:
        if not line.strip().startswith("#") and "llm_throttle_adaptive_cap" in line:
            found_line = True
            break
    assert found_line, "'llm_throttle_adaptive_cap' is not found in the response of GET /metrics endpoint."


@then('The response body of "GET" "/throttle/status" should contain "{parameter}" parameter')
def validate_throttle_parameters(context, parameter):
    response_json = context.response_json
    assert parameter in response_json, \
        "'{}' parameter is not found in the response of GET /throttle/status endpoint.".format(parameter)
