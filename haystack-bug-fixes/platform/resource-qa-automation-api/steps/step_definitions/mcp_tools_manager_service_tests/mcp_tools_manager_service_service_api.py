# !/usr/bin/python3
"""
Test-cases for the MCP Tools Manager Service endpoints.
"""

from behave import then, when


@then('The response body of "POST" "/api/v1/tools" should contain tool ID')
def verify_tool_id_in_response(context):
    response_json = context.response.json()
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
    elif scenario_type == "invalid tool type":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_invalid_tool_type.json"))
    elif scenario_type == "missing param property":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/tools" with "{}" json file '
                              'in the "mcp_tools_manager_service" directory'
                              .format("post_tools_request_missing_param_field.json"))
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
    response_json = context.response.json()
    assert "detail" in response_json and response_json["detail"], \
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
    if scenario_type in ["missing method and uri objects", "empty method object", "empty uri object",
                         "invalid method and uri objects"]:
        assert validation_message_appears == 2, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)
    if scenario_type in ["empty method and uri objects"]:
        assert validation_message_appears == 4, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)


@when('I send a "GET" request to the endpoint "/api/v1/tools/<doc_id>" with valid tool ID')
def send_request_get_tools_valid_tool_id(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/api/v1/tools/{}"'
                          .format(context.tool_id))


@then('The response body of "GET" "/api/v1/tools/<doc_id>" should contain tool name and parameters')
def verify_tool_name_and_params_in_response(context):
    response_json = context.response.json()
    assert "name" in response_json and response_json["name"], \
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
    if scenario_type == "missing from object":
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
    response_json = context.response.json()
    assert "detail" in response_json and response_json["detail"], \
        ('Response of "POST" "/api/v1/tools" does not contain '
         '"detail" field with proper value in case of invalid payload supplied.')
    validation_message_appears = 0
    if scenario_type == "missing from object":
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
    if scenario_type in ["missing from and select objects", "empty from object", "empty select object",
                         "invalid from and select objects"]:
        assert validation_message_appears == 2, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)
    if scenario_type in ["empty from and select objects"]:
        assert validation_message_appears == 4, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)
