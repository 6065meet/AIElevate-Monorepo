# !/usr/bin/python3
"""
Test-cases for the MCP Tools Manager Service endpoints.
"""
from behave import given, then, when

from helpers.api_requests import send_request
from helpers.json_utility import load_test_data
from helpers.random_string import generate_random_string
from steps.common_api_steps import set_unique_string

non_existent_tool_id = "tool_automation_{}".format(generate_random_string(6))
non_existent_static_tool_id = "12345abcdef"


@then('The response body of "POST" "/api/v1/tools" should contain tool ID')
def verify_tool_id_in_response(context):
    response_json = context.response_json
    assert "id" in response_json and response_json["id"] is not None, \
        "Expected 'id' in response body, but it was not found."


@when('I send a "POST" request to the endpoint "/api/v1/tools" with "{scenario_type}" in the payload with api tool type')
def send_request_post_api_tools_invalid_payload(context, scenario_type):
    if scenario_type == "missing name property":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_missing_name_field.json"))
    elif scenario_type == "empty name property":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_empty_name_field.json"))
    elif scenario_type == "missing description property":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_missing_description_field.json"))
    elif scenario_type == "empty description property":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_empty_description_field.json"))
    elif scenario_type == "missing tool type":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_missing_tool_type_field.json"))
    elif scenario_type == "empty tool type":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_empty_tool_type_field.json"))
    elif scenario_type == "invalid tool type":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_invalid_tool_type.json"))
    elif scenario_type == "missing param property":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_missing_param_field.json"))
    elif scenario_type == "empty param property":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_api_empty_param_field.json"))
    elif scenario_type == "missing method object":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_api_missing_method_object.json"))
    elif scenario_type == "missing uri object":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_api_missing_uri_object.json"))
    elif scenario_type == "missing method and uri objects":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_api_missing_method_uri_objects.json"))
    elif scenario_type == "empty method object":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_api_empty_method_object.json"))
    elif scenario_type == "empty uri object":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_api_empty_uri_object.json"))
    elif scenario_type == "empty method and uri objects":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_api_empty_method_uri_objects.json"))
    elif scenario_type == "invalid method object":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_api_invalid_method_object.json"))
    elif scenario_type == "invalid uri object":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_api_invalid_uri_object.json"))
    elif scenario_type == "invalid method and uri objects":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_api_invalid_method_uri_objects.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/api/v1/tools" should contain validation message for "{scenario_type}" in the payload with api tool type')
def validate_response_post_api_tools_invalid_payload(context, scenario_type):
    response_json = context.response_json
    assert response_json.get("detail"), \
        ('Response of "POST" "/api/v1/tools" does not contain '
         '"detail" field with proper value in case of invalid payload supplied.')
    validation_message_appears = 0
    if scenario_type == "missing name property":
        for detail in response_json["detail"]:
            if detail["type"] == "missing" and "name" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "empty name property":
        for detail in response_json["detail"]:
            if detail["type"] == "string_too_short" and "name" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "String should have at least 1 character", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "missing description property":
        for detail in response_json["detail"]:
            if detail["type"] == "missing" and "description" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "empty description property":
        for detail in response_json["detail"]:
            if detail["type"] == "string_too_short" and "description" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "String should have at least 1 character", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "missing tool type":
        for detail in response_json["detail"]:
            if detail["type"] == "value_error" and "msg" in detail:
                assert detail["msg"] == "Value error, Missing required 'type' or 'params' field.", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "empty tool type":
        for detail in response_json["detail"]:
            if detail["type"] == "literal_error" and "type" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be 'api' or 'database'", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
        for detail in response_json["detail"]:
            if detail["type"] == "union_tag_invalid" and "msg" in detail:
                assert "'type' does not match any of the expected tags: 'api', 'database'" in detail["msg"], \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "invalid tool type":
        for detail in response_json["detail"]:
            if detail["type"] == "literal_error" and "type" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be 'api' or 'database'", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "missing param property":
        for detail in response_json["detail"]:
            if detail["type"] == "value_error" and "msg" in detail:
                assert detail["msg"] == "Value error, Missing required 'type' or 'params' field.", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "empty param property":
        for detail in response_json["detail"]:
            if (detail["type"] == "missing" and "api" in detail["loc"] and
                    "method" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "api" in detail["loc"] and
                    "uri" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "missing method object":
        for detail in response_json["detail"]:
            if (detail["type"] == "missing" and "api" in detail["loc"] and
                    "method" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "missing uri object":
        for detail in response_json["detail"]:
            if (detail["type"] == "missing" and "api" in detail["loc"] and
                    "uri" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "missing method and uri objects":
        for detail in response_json["detail"]:
            if (detail["type"] == "missing" and "api" in detail["loc"] and
                    "method" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "api" in detail["loc"] and
                    "uri" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "empty method object":
        for detail in response_json["detail"]:
            if (detail["type"] == "missing" and "api" in detail["loc"] and
                    "method" in detail["loc"] and "name" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "api" in detail["loc"] and
                    "method" in detail["loc"] and "type" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "empty uri object":
        for detail in response_json["detail"]:
            if (detail["type"] == "missing" and "api" in detail["loc"] and
                    "uri" in detail["loc"] and "name" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "api" in detail["loc"] and
                    "uri" in detail["loc"] and "type" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "empty method and uri objects":
        for detail in response_json["detail"]:
            if (detail["type"] == "missing" and "api" in detail["loc"] and
                    "method" in detail["loc"] and "name" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "api" in detail["loc"] and
                    "method" in detail["loc"] and "type" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "api" in detail["loc"] and
                    "uri" in detail["loc"] and "name" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "api" in detail["loc"] and
                    "uri" in detail["loc"] and "type" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "invalid method object":
        for detail in response_json["detail"]:
            if (detail["type"] == "model_attributes_type" and "api" in detail["loc"] and
                    "method" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Input should be a valid dictionary or object to extract fields from", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "invalid uri object":
        for detail in response_json["detail"]:
            if (detail["type"] == "model_attributes_type" and "api" in detail["loc"] and
                    "uri" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Input should be a valid dictionary or object to extract fields from", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "invalid method and uri objects":
        for detail in response_json["detail"]:
            if (detail["type"] == "model_attributes_type" and "api" in detail["loc"] and
                    "method" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Input should be a valid dictionary or object to extract fields from", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "model_attributes_type" and "api" in detail["loc"] and
                    "uri" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Input should be a valid dictionary or object to extract fields from", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))
    assert validation_message_appears, "Validation message did not appear for scenario - {}".format(scenario_type)
    if scenario_type in ["empty tool type", "empty param property", "missing method and uri objects",
                         "empty method object", "empty uri object", "invalid method and uri objects"]:
        assert validation_message_appears == 2, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)
    elif scenario_type in ["empty method and uri objects"]:
        assert validation_message_appears == 4, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)


@when('I send a "GET" request to the endpoint "/api/v1/tools/<doc_id>" with valid tool ID')
def send_request_get_tools_valid_tool_id(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/api/v1/tools/{}"'
                          .format(context.tool_id))


@then('The response body of "GET" "/api/v1/tools/<doc_id>" should contain tool name and parameters')
def verify_tool_name_and_params_in_response(context):
    response_json = context.response_json
    assert response_json.get("name"), \
        "Expected 'name' in response body, but it was not found or empty."
    assert response_json["name"] == context.tool_name, \
        "Tool name in response does not match with the expected tool name."
    assert "params" in response_json and response_json["params"] is not None, \
        "Expected 'params' in response body, but it was not found."


@when('I send a "GET" request to the endpoint "/api/v1/tools/<doc_id>" with non-existent tool ID')
def send_request_get_tools_non_existent_tool_id(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/api/v1/tools/{}"'
                          .format("123456789abcdef"))


@then('The response body of "GET" "/api/v1/tools/<doc_id>" should contain error message for non-existent tool ID')
def validate_response_get_tools_non_existent_tool_id(context):
    context.execute_steps('then The response body of "GET" "/api/v1/tools/<doc_id>"'
                          ' should contain data specified in "{}" json file in the "mcp_tools_manager_service" '
                          'directory'.format("get_tool_response_non_existent_tool_id.json"))


@when('I send a "POST" request to the endpoint "/api/v1/tools" with "{scenario_type}" in the payload with database tool type')
def send_request_post_database_tools_invalid_payload(context, scenario_type):
    if scenario_type == "empty param property":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_database_empty_params_field.json"))
    elif scenario_type == "missing from object":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_database_missing_from_object.json"))
    elif scenario_type == "missing select object":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_database_missing_select_object.json"))
    elif scenario_type == "missing from and select objects":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_database_missing_from_select_objects.json"))
    elif scenario_type == "empty from object":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_database_empty_from_object.json"))
    elif scenario_type == "empty select object":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_database_empty_select_object.json"))
    elif scenario_type == "empty from and select objects":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_database_empty_from_select_objects.json"))
    elif scenario_type == "invalid from object":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_database_invalid_from_object.json"))
    elif scenario_type == "invalid select object":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_database_invalid_select_object.json"))
    elif scenario_type == "invalid from and select objects":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_database_invalid_from_select_objects.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/api/v1/tools" should contain validation message for "{scenario_type}" in the payload with database tool type')
def validate_response_post_database_tools_invalid_payload(context, scenario_type):
    response_json = context.response_json
    assert response_json.get("detail"), \
        ('Response of "POST" "/api/v1/tools" does not contain '
         '"detail" field with proper value in case of invalid payload supplied.')
    validation_message_appears = 0
    if scenario_type == "empty param property":
        for detail in response_json["detail"]:
            if (detail["type"] == "missing" and "database" in detail["loc"] and
                    "from" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "database" in detail["loc"] and
                    "select" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "missing from object":
        for detail in response_json["detail"]:
            if (detail["type"] == "missing" and "database" in detail["loc"] and
                    "from" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "missing select object":
        for detail in response_json["detail"]:
            if (detail["type"] == "missing" and "database" in detail["loc"] and
                    "select" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "missing from and select objects":
        for detail in response_json["detail"]:
            if (detail["type"] == "missing" and "database" in detail["loc"] and
                    "from" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "database" in detail["loc"] and
                    "select" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "empty from object":
        for detail in response_json["detail"]:
            if (detail["type"] == "missing" and "database" in detail["loc"] and
                    "from" in detail["loc"] and "name" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "database" in detail["loc"] and
                    "from" in detail["loc"] and "type" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "empty select object":
        for detail in response_json["detail"]:
            if (detail["type"] == "missing" and "database" in detail["loc"] and
                    "select" in detail["loc"] and "name" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "database" in detail["loc"] and
                    "select" in detail["loc"] and "type" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "empty from and select objects":
        for detail in response_json["detail"]:
            if (detail["type"] == "missing" and "database" in detail["loc"] and
                    "from" in detail["loc"] and "name" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "database" in detail["loc"] and
                    "from" in detail["loc"] and "type" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "database" in detail["loc"] and
                    "select" in detail["loc"] and "name" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "database" in detail["loc"] and
                    "select" in detail["loc"] and "type" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "invalid from object":
        for detail in response_json["detail"]:
            if (detail["type"] == "model_attributes_type" and "database" in detail["loc"] and
                    "from" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Input should be a valid dictionary or object to extract fields from", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "invalid select object":
        for detail in response_json["detail"]:
            if (detail["type"] == "model_attributes_type" and "database" in detail["loc"] and
                    "select" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Input should be a valid dictionary or object to extract fields from", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "invalid from and select objects":
        for detail in response_json["detail"]:
            if (detail["type"] == "model_attributes_type" and "database" in detail["loc"] and
                    "from" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Input should be a valid dictionary or object to extract fields from", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "model_attributes_type" and "database" in detail["loc"] and
                    "select" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Input should be a valid dictionary or object to extract fields from", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))
    assert validation_message_appears, "Validation message did not appear for scenario - {}".format(scenario_type)
    if scenario_type in ["empty param property", "missing from and select objects", "empty from object",
                         "empty select object", "invalid from and select objects"]:
        assert validation_message_appears == 2, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)
    elif scenario_type in ["empty from and select objects"]:
        assert validation_message_appears == 4, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)


@when('I send a "PUT" request to the endpoint "/api/v1/tools/<doc_id>" with valid payload for api tool type')
def send_request_put_api_tools_valid_payload(context):
    json_data = load_test_data(test_data_dir="mcp_tools_manager_service",
                               json_file_name="put_tools_request_valid_payload_api_tool.json")
    json_data["connection_id"] = context.connection_id
    json_data = set_unique_string(context, json_data)
    send_request(context=context, end_point_name="/api/v1/tools/{}".format(context.tool_id),
                 json_payload=json_data, http_method="PUT")
    context.global_variables["api_tool_details"] = context.payload


@then('The response body of "PUT" "/api/v1/tools/<doc_id>" should contain tool ID and updated details of api tool')
def verify_api_tool_id_and_updated_details_in_response(context):
    response_json = context.response_json
    api_tool_details = context.global_variables["api_tool_details"]
    assert "id" in response_json and response_json["id"] == context.tool_id, \
        ("Expected 'id' in response body of PUT /api/v1/tools/<doc_id> with value same as tool ID supplied in request, "
         "but it was not found or did not match.")
    assert "name" in response_json and response_json["name"] == api_tool_details["name"], \
        ("Expected 'name' in response body of PUT /api/v1/tools/<doc_id> with updated tool name, "
         "but it was not found or did not match.")
    assert "description" in response_json and response_json["description"] == api_tool_details["description"], \
        ("Expected 'description' in response body of PUT /api/v1/tools/<doc_id> with updated tool description, "
         "but it was not found or did not match.")
    assert "params" in response_json and response_json["params"] is not None, \
        "Expected 'params' in response body of PUT /api/v1/tools/<doc_id>, but it was not found."
    assert ("method" in response_json["params"] and
            response_json["params"]["method"] is not None), \
        "Expected 'method' in response body of PUT /api/v1/tools/<doc_id>, but it was not found."
    for field in response_json["params"]["method"]:
        assert (field in response_json["params"]["method"] and
                response_json["params"]["method"][field] == api_tool_details["params"]["method"][field]), \
            ("Expected '{}' in response body of PUT /api/v1/tools/<doc_id>, "
             "but it was not found or did not match.").format(field)
    assert ("uri" in response_json["params"] and
            response_json["params"]["uri"] is not None), \
        "Expected 'uri' in response body of PUT /api/v1/tools/<doc_id>, but it was not found."
    for field in response_json["params"]["uri"]:
        assert (field in response_json["params"]["uri"] and
                response_json["params"]["uri"][field] == api_tool_details["params"]["uri"][field]), \
            ("Expected '{}' in response body of PUT /api/v1/tools/<doc_id>, "
             "but it was not found or did not match.").format(field)
    assert ("body" in response_json["params"] and
            response_json["params"]["body"] is not None), \
        "Expected 'body' in response body of PUT /api/v1/tools/<doc_id>, but it was not found."
    assert ("additionalProp1" in response_json["params"]["body"] and
            response_json["params"]["body"]["additionalProp1"] is not None), \
        "Expected 'additionalProp1' in response body of PUT /api/v1/tools/<doc_id>, but it was not found."
    for field in response_json["params"]["body"]["additionalProp1"]:
        assert (field in response_json["params"]["body"]["additionalProp1"] and
                response_json["params"]["body"]["additionalProp1"][field] ==
                api_tool_details["params"]["body"]["additionalProp1"][field]), \
            ("Expected '{}' in response body of PUT /api/v1/tools/<doc_id>, "
             "but it was not found or did not match.").format(field)
    assert "type" in response_json and response_json["type"] == "api", \
        ("Expected 'type' in response body of PUT /api/v1/tools/<doc_id> with value 'api', "
         "but it was not found or did not match.")
    assert "metadata" in response_json and response_json["metadata"] is not None, \
        "Expected 'metadata' in response body of PUT /api/v1/tools/<doc_id>, but it was not found."
    assert ("version" in api_tool_details["metadata"] and
            response_json["metadata"]["version"] == api_tool_details["metadata"]["version"]), \
        ("Expected 'version' in response body of PUT /api/v1/tools/<doc_id> with updated body value, "
         "but it was not found or did not match.")
    assert ("enabled" in api_tool_details["metadata"] and
            response_json["metadata"]["enabled"] == api_tool_details["metadata"]["enabled"]), \
        ("Expected 'enabled' in response body of PUT /api/v1/tools/<doc_id> with updated body value, "
         "but it was not found or did not match.")


@then('The response body of "GET" "/api/v1/tools/<doc_id>" should contain updated details of api tool')
def verify_api_tool_updated_details_in_response(context):
    response_json = context.response_json
    api_tool_details = context.global_variables["api_tool_details"]
    assert "name" in response_json and response_json["name"] == api_tool_details["name"], \
        ("Expected 'name' in response body of GET /api/v1/tools/<doc_id> with updated tool name, "
         "but it was not found or did not match.")
    assert "description" in response_json and response_json["description"] == api_tool_details["description"], \
        ("Expected 'description' in response body of GET /api/v1/tools/<doc_id> with updated tool description, "
         "but it was not found or did not match.")
    assert "params" in response_json and response_json["params"] is not None, \
        "Expected 'params' in response body of GET /api/v1/tools/<doc_id>, but it was not found."
    assert ("method" in response_json["params"] and
            response_json["params"]["method"] is not None), \
        "Expected 'method' in response body of GET /api/v1/tools/<doc_id>, but it was not found."
    for field in response_json["params"]["method"]:
        assert (field in response_json["params"]["method"] and
                response_json["params"]["method"][field] == api_tool_details["params"]["method"][field]), \
            ("Expected '{}' in response body of GET /api/v1/tools/<doc_id>, "
             "but it was not found or did not match.").format(field)
    assert ("uri" in response_json["params"] and
            response_json["params"]["uri"] is not None), \
        "Expected 'uri' in response body of GET /api/v1/tools/<doc_id>, but it was not found."
    for field in response_json["params"]["uri"]:
        assert (field in response_json["params"]["uri"] and
                response_json["params"]["uri"][field] == api_tool_details["params"]["uri"][field]), \
            ("Expected '{}' in response body of GET /api/v1/tools/<doc_id>, "
             "but it was not found or did not match.").format(field)
    assert ("body" in response_json["params"] and
            response_json["params"]["body"] is not None), \
        "Expected 'body' in response body of GET /api/v1/tools/<doc_id>, but it was not found."
    assert ("additionalProp1" in response_json["params"]["body"] and
            response_json["params"]["body"]["additionalProp1"] is not None), \
        "Expected 'additionalProp1' in response body of GET /api/v1/tools/<doc_id>, but it was not found."
    for field in response_json["params"]["body"]["additionalProp1"]:
        assert (field in response_json["params"]["body"]["additionalProp1"] and
                response_json["params"]["body"]["additionalProp1"][field] ==
                api_tool_details["params"]["body"]["additionalProp1"][field]), \
            ("Expected '{}' in response body of GET /api/v1/tools/<doc_id>, "
             "but it was not found or did not match.").format(field)
    assert "type" in response_json and response_json["type"] == "api", \
        ("Expected 'type' in response body of GET /api/v1/tools/<doc_id> with value 'api', "
         "but it was not found or did not match.")
    assert "metadata" in response_json and response_json["metadata"] is not None, \
        "Expected 'metadata' in response body of GET /api/v1/tools/<doc_id>, but it was not found."
    assert ("version" in api_tool_details["metadata"] and
            response_json["metadata"]["version"] == api_tool_details["metadata"]["version"]), \
        ("Expected 'version' in response body of GET /api/v1/tools/<doc_id> with updated body value, "
         "but it was not found or did not match.")
    assert ("enabled" in api_tool_details["metadata"] and
            response_json["metadata"]["enabled"] == api_tool_details["metadata"]["enabled"]), \
        ("Expected 'enabled' in response body of GET /api/v1/tools/<doc_id> with updated body value, "
         "but it was not found or did not match.")


@when('I send a "PUT" request to the endpoint "/api/v1/tools/<doc_id>" with valid payload for database tool type')
def send_request_put_database_tools_valid_payload(context):
    json_data = load_test_data(test_data_dir="mcp_tools_manager_service",
                               json_file_name="put_tools_request_valid_payload_database_tool.json")
    json_data["connection_id"] = context.connection_id
    json_data = set_unique_string(context, json_data)
    send_request(context=context, end_point_name="/api/v1/tools/{}".format(context.tool_id),
                 json_payload=json_data, http_method="PUT")
    context.global_variables["database_tool_details"] = context.payload


@then('The response body of "PUT" "/api/v1/tools/<doc_id>" should contain tool ID and updated details of database tool')
def verify_database_tool_id_and_updated_details_in_response(context):
    response_json = context.response_json
    database_tool_details = context.global_variables["database_tool_details"]
    assert "id" in response_json and response_json["id"] == context.tool_id, \
        ("Expected 'id' in response body of PUT /api/v1/tools/<doc_id with value same as tool ID supplied in request, "
         "but it was not found or did not match.")
    assert "name" in response_json and response_json["name"] == database_tool_details["name"], \
        ("Expected 'name' in response body of PUT /api/v1/tools/<doc_id with updated tool name, "
         "but it was not found or did not match.")
    assert "description" in response_json and response_json["description"] == database_tool_details["description"], \
        ("Expected 'description' in response body of PUT /api/v1/tools/<doc_id with updated tool description, "
         "but it was not found or did not match.")
    assert "params" in response_json and response_json["params"] is not None, \
        "Expected 'params' in response body of PUT /api/v1/tools/<doc_id, but it was not found."
    assert ("from" in response_json["params"] and
            response_json["params"]["from"] is not None), \
        "Expected 'from' in response body of PUT /api/v1/tools/<doc_id>, but it was not found."
    for field in response_json["params"]["from"]:
        assert (field in response_json["params"]["from"] and
                response_json["params"]["from"][field] == database_tool_details["params"]["from"][field]), \
            ("Expected '{}' in response body of PUT /api/v1/tools/<doc_id>, "
             "but it was not found or did not match.").format(field)
    assert ("select" in response_json["params"] and
            response_json["params"]["select"] is not None), \
        "Expected 'select' in response body of PUT /api/v1/tools/<doc_id>, but it was not found."
    for field in response_json["params"]["select"]:
        assert (field in response_json["params"]["select"] and
                response_json["params"]["select"][field] == database_tool_details["params"]["select"][field]), \
            ("Expected '{}' in response body of PUT /api/v1/tools/<doc_id>, "
             "but it was not found or did not match.").format(field)
    assert ("where" in response_json["params"] and
            response_json["params"]["where"] is not None), \
        "Expected 'where' in response body of PUT /api/v1/tools/<doc_id>, but it was not found."
    for field in response_json["params"]["where"]:
        assert (field in response_json["params"]["where"] and
                response_json["params"]["where"][field] == database_tool_details["params"]["where"][field]), \
            ("Expected '{}' in response body of PUT /api/v1/tools/<doc_id>, "
             "but it was not found or did not match.").format(field)
    assert ("limit" in response_json["params"] and
            response_json["params"]["limit"] is not None), \
        "Expected 'limit' in response body of PUT /api/v1/tools/<doc_id>, but it was not found."
    for field in response_json["params"]["limit"]:
        assert (field in response_json["params"]["limit"] and
                response_json["params"]["limit"][field] == database_tool_details["params"]["limit"][field]), \
            ("Expected '{}' in response body of PUT /api/v1/tools/<doc_id>, "
             "but it was not found or did not match.").format(field)
    assert "type" in response_json and response_json["type"] == "database", \
        ("Expected 'type' in response body of PUT /api/v1/tools/<doc_id with value 'database', "
         "but it was not found or did not match.")
    assert "metadata" in response_json and response_json["metadata"] is not None, \
        "Expected 'metadata' in response body of PUT /api/v1/tools/<doc_id, but it was not found."
    assert ("version" in database_tool_details["metadata"] and
            response_json["metadata"]["version"] == database_tool_details["metadata"]["version"]), \
        ("Expected 'version' in response body of PUT /api/v1/tools/<doc_id with updated body value, "
         "but it was not found or did not match.")
    assert ("enabled" in database_tool_details["metadata"] and
            response_json["metadata"]["enabled"] == database_tool_details["metadata"]["enabled"]), \
        ("Expected 'enabled' in response body of PUT /api/v1/tools/<doc_id with updated body value, "
         "but it was not found or did not match.")


@then('The response body of "GET" "/api/v1/tools/<doc_id>" should contain updated details of database tool')
def verify_database_tool_updated_details_in_response(context):
    response_json = context.response_json
    database_tool_details = context.global_variables["database_tool_details"]
    assert "name" in response_json and response_json["name"] == database_tool_details["name"], \
        ("Expected 'name' in response body of GET /api/v1/tools/<doc_id> with updated tool name, "
         "but it was not found or did not match.")
    assert "description" in response_json and response_json["description"] == database_tool_details["description"], \
        ("Expected 'description' in response body of GET /api/v1/tools/<doc_id> with updated tool description, "
         "but it was not found or did not match.")
    assert "params" in response_json and response_json["params"] is not None, \
        "Expected 'params' in response body of GET /api/v1/tools/<doc_id>, but it was not found."
    assert ("from" in response_json["params"] and
            response_json["params"]["from"] is not None), \
        "Expected 'from' in response body of GET /api/v1/tools/<doc_id>, but it was not found."
    for field in response_json["params"]["from"]:
        assert (field in response_json["params"]["from"] and
                response_json["params"]["from"][field] == database_tool_details["params"]["from"][field]), \
            ("Expected '{}' in response body of GET /api/v1/tools/<doc_id>, "
             "but it was not found or did not match.").format(field)
    assert ("select" in response_json["params"] and
            response_json["params"]["select"] is not None), \
        "Expected 'select' in response body of GET /api/v1/tools/<doc_id>, but it was not found."
    for field in response_json["params"]["select"]:
        assert (field in response_json["params"]["select"] and
                response_json["params"]["select"][field] == database_tool_details["params"]["select"][field]), \
            ("Expected '{}' in response body of GET /api/v1/tools/<doc_id>, "
             "but it was not found or did not match.").format(field)
    assert ("where" in response_json["params"] and
            response_json["params"]["where"] is not None), \
        "Expected 'where' in response body of GET /api/v1/tools/<doc_id>, but it was not found."
    for field in response_json["params"]["where"]:
        assert (field in response_json["params"]["where"] and
                response_json["params"]["where"][field] == database_tool_details["params"]["where"][field]), \
            ("Expected '{}' in response body of GET /api/v1/tools/<doc_id>, "
             "but it was not found or did not match.").format(field)
    assert ("limit" in response_json["params"] and
            response_json["params"]["limit"] is not None), \
        "Expected 'limit' in response body of GET /api/v1/tools/<doc_id>, but it was not found."
    for field in response_json["params"]["limit"]:
        assert (field in response_json["params"]["limit"] and
                response_json["params"]["limit"][field] == database_tool_details["params"]["limit"][field]), \
            ("Expected '{}' in response body of GET /api/v1/tools/<doc_id>, "
             "but it was not found or did not match.").format(field)
    assert "type" in response_json and response_json["type"] == "database", \
        ("Expected 'type' in response body of GET /api/v1/tools/<doc_id> with value 'database', "
         "but it was not found or did not match.")
    assert "metadata" in response_json and response_json["metadata"] is not None, \
        "Expected 'metadata' in response body of GET /api/v1/tools/<doc_id>, but it was not found."
    assert ("version" in database_tool_details["metadata"] and
            response_json["metadata"]["version"] == database_tool_details["metadata"]["version"]), \
        ("Expected 'version' in response body of GET /api/v1/tools/<doc_id> with updated body value, "
         "but it was not found or did not match.")
    assert ("enabled" in database_tool_details["metadata"] and
            response_json["metadata"]["enabled"] == database_tool_details["metadata"]["enabled"]), \
        ("Expected 'enabled' in response body of GET /api/v1/tools/<doc_id> with updated body value, "
         "but it was not found or did not match.")


@when('I send a "PUT" request to the endpoint "/api/v1/tools/<doc_id>" with valid payload for api tool type and non-existent tool ID')
def send_request_put_api_tools_valid_payload_non_existent_tool_id(context):
    json_data = load_test_data(test_data_dir="mcp_tools_manager_service",
                               json_file_name="put_tools_request_valid_payload_api_tool.json")
    json_data["connection_id"] = context.connection_id
    json_data = set_unique_string(context, json_data)
    send_request(context=context, end_point_name="/api/v1/tools/{}".format(non_existent_tool_id),
                 json_payload=json_data, http_method="PUT")


@then('The response status code should be "200" for upsert operation')
def verify_status_code_upsert_api_tool(context):
    try:
        assert context.response.status_code == 200, \
            'The "PUT" "/api/v1/tools/<doc_id>" endpoint did not return code 200.'
    except AssertionError as assertion_error:
        context.failures.append(str(assertion_error))


@then('The response body of "PUT" "/api/v1/tools/<doc_id>" should contain tool ID of upserted api tool')
def verify_upserted_api_tool_id_in_response(context):
    response_json = context.response_json
    try:
        assert "id" in response_json and response_json["id"] is not None, \
            ('"id" parameter is missing or null in the response of "PUT" '
             '"/api/v1/tools/<doc_id>" endpoint.')
        context.global_variables["upserted_api_tool_id"] = response_json["id"]
        context.global_variables["upserted_api_tool_name"] = response_json["name"]
    except AssertionError as assertion_error:
        context.failures.append(str(assertion_error))


@when('I send a "GET" request to the endpoint "/api/v1/tools/<doc_id>" with valid tool ID of upserted api tool')
def send_request_get_tools_upserted_api_tool_id(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/api/v1/tools/{}"'
                          .format(context.global_variables["upserted_api_tool_id"]))


@then('The response status code should be "200" for upserted api tool')
def verify_status_code_get_upserted_api_tool(context):
    try:
        assert context.response.status_code == 200, \
            'The "GET" "/api/v1/tools/<doc_id>" endpoint did not return code 200 for upserted api tool.'
    except AssertionError as assertion_error:
        context.failures.append(str(assertion_error))


@then('The response body of "GET" "/api/v1/tools/<doc_id>" should contain name of upserted api tool')
def verify_name_upserted_api_tool_in_response(context):
    response_json = context.response_json
    try:
        assert ("name" in response_json and response_json["name"] ==
                context.global_variables["upserted_api_tool_name"]), \
            ('The "name" field in response body of "GET" "/api/v1/tools/<doc_id>" endpoint does not '
             'contain expected value for upserted api tool.')
    except AssertionError as assertion_error:
        context.failures.append(str(assertion_error))
    finally:
        # Clean up by deleting the upserted tool
        if "upserted_api_tool_id" in context.global_variables:
            context.execute_steps('when I send a "DELETE" request to the endpoint "/api/v1/tools/{}"'
                                  .format(context.global_variables["upserted_api_tool_id"]))
        if int(context.response.status_code) != 200:
            assertion_error = ("Tool with id {} is not deleted successfully. It may have already deleted by "
                               "the scenario. If that is not the case, please delete it manually."
                               .format(context.global_variables["upserted_api_tool_id"]))
            context.failures.append(str(assertion_error))


@when('I send a "PUT" request to the endpoint "/api/v1/tools/<doc_id>" with valid payload for database tool type and non-existent tool ID')
def send_request_put_database_tools_valid_payload_non_existent_tool_id(context):
    json_data = load_test_data(test_data_dir="mcp_tools_manager_service",
                               json_file_name="put_tools_request_valid_payload_database_tool.json")
    json_data["connection_id"] = context.connection_id
    json_data = set_unique_string(context, json_data)
    send_request(context=context, end_point_name="/api/v1/tools/{}".format(non_existent_tool_id),
                 json_payload=json_data, http_method="PUT")


@then('The response body of "PUT" "/api/v1/tools/<doc_id>" should contain tool ID of upserted database tool')
def verify_upserted_database_tool_id_in_response(context):
    response_json = context.response_json
    try:
        assert "id" in response_json and response_json["id"] is not None, \
            ('"id" parameter is missing or null in the response of "PUT" '
             '"/api/v1/tools/<doc_id>" endpoint.')
        context.global_variables["upserted_database_tool_id"] = response_json["id"]
        context.global_variables["upserted_database_tool_name"] = response_json["name"]
    except AssertionError as assertion_error:
        context.failures.append(str(assertion_error))


@when('I send a "GET" request to the endpoint "/api/v1/tools/<doc_id>" with valid tool ID of upserted database tool')
def send_request_get_tools_upserted_database_tool_id(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/api/v1/tools/{}"'
                          .format(context.global_variables["upserted_database_tool_id"]))


@then('The response status code should be "200" for upserted database tool')
def verify_status_code_get_upserted_database_tool(context):
    try:
        assert context.response.status_code == 200, \
            'The "GET" "/api/v1/tools/<doc_id>" endpoint did not return code 200 for upserted database tool.'
    except AssertionError as assertion_error:
        context.failures.append(str(assertion_error))


@then('The response body of "GET" "/api/v1/tools/<doc_id>" should contain name of upserted database tool')
def verify_name_upserted_database_tool_in_response(context):
    response_json = context.response_json
    try:
        assert ("name" in response_json and response_json["name"] ==
                context.global_variables["upserted_database_tool_name"]), \
            ('The "name" field in response body of "GET" "/api/v1/tools/<doc_id>" endpoint does not '
             'contain expected value for upserted database tool.')
    except AssertionError as assertion_error:
        context.failures.append(str(assertion_error))
    finally:
        # Clean up by deleting the upserted tool
        if "upserted_database_tool_id" in context.global_variables:
            context.execute_steps('when I send a "DELETE" request to the endpoint "/api/v1/tools/{}"'
                                  .format(context.global_variables["upserted_database_tool_id"]))
        if int(context.response.status_code) != 200:
            assertion_error = ("Tool with id {} is not deleted successfully. It may have already deleted by "
                               "the scenario. If that is not the case, please delete it manually."
                               .format(context.global_variables["upserted_database_tool_id"]))
            context.failures.append(str(assertion_error))


@when('I send a "PUT" request to the endpoint "/api/v1/tools/<doc_id>" with "{scenario_type}" in the payload')
def send_payload_update_tool_invalid_payload(context, scenario_type):
    if scenario_type == "missing param object":
        context.execute_steps('when I send a "PUT" request to the endpoint "/api/v1/tools/{}" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format(context.tool_id, "put_tools_request_api_missing_param.json"))
    elif scenario_type == "missing name property":
        context.execute_steps('when I send a "PUT" request to the endpoint "/api/v1/tools/{}" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format(context.tool_id, "put_tools_request_api_missing_name.json"))
    elif scenario_type == "missing description property":
        context.execute_steps('when I send a "PUT" request to the endpoint "/api/v1/tools/{}" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format(context.tool_id, "put_tools_request_missing_description_field.json"))
    elif scenario_type == "missing tool type":
        context.execute_steps('when I send a "PUT" request to the endpoint "/api/v1/tools/{}" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format(context.tool_id, "put_tools_request_missing_tool_type_field.json"))
    elif scenario_type == "empty tool type":
        context.execute_steps('when I send a "PUT" request to the endpoint "/api/v1/tools/{}" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format(context.tool_id, "put_tools_request_empty_tool_type_field.json"))
    elif scenario_type == "invalid tool type":
        context.execute_steps('when I send a "PUT" request to the endpoint "/api/v1/tools/{}" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format(context.tool_id, "put_tools_request_invalid_tool_type_field.json"))
    elif scenario_type == "empty param property api tool":
        context.execute_steps('when I send a "PUT" request to the endpoint "/api/v1/tools/{}" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format(context.tool_id, "put_tools_request_api_empty_params_field.json"))
    elif scenario_type == "empty param property database tool":
        context.execute_steps('when I send a "PUT" request to the endpoint "/api/v1/tools/{}" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format(context.tool_id, "put_tools_request_database_empty_params_field.json"))
    elif scenario_type == "empty properties api tool":
        context.execute_steps('when I send a "PUT" request to the endpoint "/api/v1/tools/{}" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format(context.tool_id, "put_tools_request_api_empty_properties.json"))
    elif scenario_type == "empty properties database tool":
        context.execute_steps('when I send a "PUT" request to the endpoint "/api/v1/tools/{}" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format(context.tool_id, "put_tools_request_database_empty_properties.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "PUT" "/api/v1/tools/<doc_id>" should contain validation message for "{scenario_type}" in the payload')
def validate_response_update_tool_invalid_payload(context, scenario_type):
    response_json = context.response_json
    assert response_json.get("detail"), \
        ('Response of "PUT" "/api/v1/tools/<doc_id>" does not contain '
         '"detail" field with proper value in case of invalid payload supplied.')
    validation_message_appears = 0
    if scenario_type == "missing param object":
        for detail in response_json["detail"]:
            if detail["type"] == "value_error" and "body" in detail["loc"]:
                assert detail["msg"] == "Value error, Missing required 'type' or 'params' field.", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "missing name property":
        for detail in response_json["detail"]:
            if detail["type"] == "missing" and "name" in detail["loc"]:
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "missing description property":
        for detail in response_json["detail"]:
            if detail["type"] == "missing" and "description" in detail["loc"]:
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "missing tool type":
        for detail in response_json["detail"]:
            if detail["type"] == "value_error" and "msg" in detail:
                assert detail["msg"] == "Value error, Missing required 'type' or 'params' field.", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "empty tool type":
        for detail in response_json["detail"]:
            if detail["type"] == "literal_error" and "type" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be 'api' or 'database'", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
        for detail in response_json["detail"]:
            if detail["type"] == "union_tag_invalid" and "msg" in detail:
                assert "'type' does not match any of the expected tags: 'api', 'database'" in detail["msg"], \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "invalid tool type":
        for detail in response_json["detail"]:
            if detail["type"] == "literal_error" and "type" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be 'api' or 'database'", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "empty param property api tool":
        for detail in response_json["detail"]:
            if (detail["type"] == "missing" and "api" in detail["loc"] and
                    "method" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "api" in detail["loc"] and
                    "uri" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "empty param property database tool":
        for detail in response_json["detail"]:
            if (detail["type"] == "missing" and "database" in detail["loc"] and
                    "from" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "database" in detail["loc"] and
                    "select" in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "empty properties api tool":
        for detail in response_json["detail"]:
            if detail["type"] == "string_too_short" and "name" in detail["loc"]:
                assert detail["msg"] == "String should have at least 1 character", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "string_too_short" and "description" in detail["loc"]:
                assert detail["msg"] == "String should have at least 1 character", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "params" in detail["loc"] and "api" in detail["loc"]
                    and "method" in detail["loc"]):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "params" in detail["loc"] and "api" in detail["loc"]
                    and "uri" in detail["loc"]):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "empty properties database tool":
        for detail in response_json["detail"]:
            if detail["type"] == "string_too_short" and "name" in detail["loc"]:
                assert detail["msg"] == "String should have at least 1 character", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "string_too_short" and "description" in detail["loc"]:
                assert detail["msg"] == "String should have at least 1 character", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "params" in detail["loc"] and "database" in detail["loc"]
                    and "from" in detail["loc"]):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "params" in detail["loc"] and "database" in detail["loc"]
                    and "select" in detail["loc"]):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))
    assert validation_message_appears, "Validation message did not appear for scenario - {}".format(scenario_type)
    if scenario_type in ["empty param property api tool", "empty param property database tool"]:
        assert validation_message_appears == 2, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)
    elif scenario_type in ["empty properties api tool", "empty properties database tool"]:
        assert validation_message_appears == 4, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)


@when('I send a "DELETE" request to the endpoint "/api/v1/tools/<doc_id>" with valid tool ID')
def send_request_delete_tool_valid(context):
    context.execute_steps('when I send a "DELETE" request to the endpoint "/api/v1/tools/{}"'
                          .format(context.tool_id))


@then('The response body of "DELETE" "/api/v1/tools/<doc_id>" should contain success message')
def validate_response_delete_tool_valid(context):
    context.execute_steps('then The response body of "DELETE" "/api/v1/tools/<doc_id>" should contain data ' \
                          'specified in "{}" json file in the "mcp_tools_manager_service" directory'
                          .format("delete_tool_response_success.json"))


@when('I send a "DELETE" request to the endpoint "/api/v1/tools/<doc_id>" with non-existent tool ID')
def send_request_delete_tool_non_existent_tool_id(context):
    context.execute_steps('when I send a "DELETE" request to the endpoint "/api/v1/tools/{}"'
                          .format(non_existent_static_tool_id))


@then('The response body of "DELETE" "/api/v1/tools/<doc_id>" should contain validation message for non-existent tool ID')
def validate_response_delete_tool_non_existent_tool_id(context):
    context.execute_steps('then The response body of "DELETE" "/api/v1/tools/<doc_id>" should contain data ' \
                          'specified in "{}" json file in the "mcp_tools_manager_service" directory'
                          .format("delete_tool_response_non_existent_tool_id.json"))


@then('The response body of "GET" "/api/v1/tools" should contain list of tools')
def validate_response_get_tools(context):
    response_json = context.response_json
    assert "tools" in response_json and response_json["tools"] and isinstance(response_json["tools"], list), \
        'Response of "GET" "/api/v1/tools" does not contain list of tools.'


@then('The response body of "GET" "/api/v1/tools" should contain newly added tool')
def validate_response_get_tools_newly_added_tool(context):
    response_json = context.response_json
    tool_found = False
    if "tools" in response_json and response_json["tools"] and isinstance(response_json["tools"], list):
        for tool in response_json["tools"]:
            if "id" in tool and tool["id"] == context.mcp_tool_id:
                tool_found = True
                break
    assert tool_found, 'Newly added tool with id {} is not found in the response of "GET" "/api/v1/tools".'


@then('The response body of "GET" "/api/v1/tools" should contain existing tools')
def validate_response_get_tools_existing_tools(context):
    response_json = context.response_json
    if "tools" in response_json and response_json["tools"] and isinstance(response_json["tools"], list):
        for existing_tool_id in context.existing_tool_id_list:
            assert any("id" in tool and tool["id"] == existing_tool_id for tool in response_json["tools"]), \
                ('Existing tool with id {} is not found in the response of "GET" "/api/v1/tools".'
                 .format(existing_tool_id))


@given('There are multiple non-automation tools available in the system')
def validate_multiple_non_automation_tools_available(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/api/v1/tools"')
    assert context.response.status_code == 200, \
        'The "GET" "/api/v1/tools" endpoint did not return code 200 to fetch tools list.'
    response_json = context.response_json
    assert ("tools" in response_json and response_json["tools"] and isinstance(response_json["tools"], list)
            and len(response_json["tools"]) > 0), \
        'Response of "GET" "/api/v1/tools" does not contain tools which is required for this scenario.'
    for tool in response_json["tools"]:
        assert "id" in tool and tool["id"] is not None, \
            '"id" parameter is missing or null for some tools in the response of "GET  " "/api/v1/tools" endpoint.'
        assert "test automation tool" not in tool["name"].lower(), \
            ('There is a tool with ID {} and name containing "{}" in the response of "GET" "/api/v1/tools" endpoint '
             'which is not expected.'.format(tool["id"], tool["name"]))


@then('The response body of "GET" "/api/v1/tools/export" should contain list of tools')
def validate_response_get_tools_export(context):
    response_json = context.response_json
    mandatory_fields = ["name", "description", "type", "connection_id", "params"]
    assert ("tools" in response_json and response_json["tools"] and isinstance(response_json["tools"], list)
            and len(response_json["tools"]) > 0), \
        'Response of "GET" "/api/v1/tools/export" does not contain list of tools.'
    for tool in response_json["tools"]:
        for mandatory_field in mandatory_fields:
            assert mandatory_field in tool and tool[mandatory_field] is not None, \
                ('"{}" parameter is missing or null for some tools in the response of "GET  "/api/v1/tools/export" '
                 'endpoint.').format(mandatory_field)
