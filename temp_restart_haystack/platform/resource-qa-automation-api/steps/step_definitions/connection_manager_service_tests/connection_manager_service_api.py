# !/usr/bin/python3
"""
Test-cases for the Connection Manager Service endpoints.
"""
import logging
import time

from behave import then, when

from constants import APIRetry

invalid_connection_id = "abc"


@when('I send a "GET" request to the endpoint "/api/v1/connections/<id>" with non-existent Connection id')
def send_request_get_connections_connection_id_non_existent(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/api/v1/connections/{}"'
                          .format(invalid_connection_id))


@then('The response body of "GET" "/api/v1/connections/<id>" should contain error message for non-existent Connection id')
def validate_response_get_connections_connection_id_non_existent(context):
    response_json = context.response.json()
    assert "detail" in response_json and response_json["detail"] == "Connection {} not found".format(
        invalid_connection_id), \
        ('Response of "GET" "/api/v1/connections/<id>" does not contain '
         '"detail" field with proper value in case of invalid payload supplied.')


@when('I send a "POST" request to the endpoint "/api/v1/connections" with "{scenario_type}" in the payload')
def send_request_post_connections_invalid_payload(context, scenario_type: str):
    if scenario_type == "no data":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/connections" with "{}" json file '
                              'in the "connection_manager_service" directory'
                              .format("post_connections_request_no_data.json"))
    elif scenario_type == "missing frequency field":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/connections" with "{}" json file '
                              'in the "connection_manager_service" directory'
                              .format("post_connections_request_missing_frequency_field.json"))
    elif scenario_type == "missing name field":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/connections" with "{}" json file '
                              'in the "connection_manager_service" directory'
                              .format("post_connections_request_missing_name_field.json"))
    elif scenario_type == "missing type field":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/connections" with "{}" json file '
                              'in the "connection_manager_service" directory'
                              .format("post_connections_request_missing_type_field.json"))
    elif scenario_type == "fields with empty strings":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/connections" with "{}" json file '
                              'in the "connection_manager_service" directory'
                              .format("post_connections_request_fields_with_empty_string.json"))
    elif scenario_type == "missing config field":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/connections" with "{}" json file '
                              'in the "connection_manager_service" directory'
                              .format("post_connections_request_missing_config_field.json"))
    elif scenario_type == "incorrect value of fields":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/connections" with "{}" json file '
                              'in the "connection_manager_service" directory'
                              .format("post_connections_request_incorrect_value_of_fields.json"))
    elif scenario_type == "port of config field with non-alphanumeric value":
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/connections" with "{}" json file '
                              'in the "connection_manager_service" directory'
                              .format("post_connections_request_port_field_with_non_alphanumeric_value.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/api/v1/connections" should contain error message for "{scenario_type}" in the payload')
def validate_response_post_connections_invalid_payload(context, scenario_type: str):
    response_json = context.response.json()
    assert "detail" in response_json and response_json["detail"], \
        ('Response of "POST" "/api/v1/connections" does not contain '
         '"detail" field with proper value in case of invalid payload supplied.')
    validation_message_appears = 0
    if scenario_type == "no data":
        for detail in response_json["detail"]:
            if detail["type"] == "value_error" and "body" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Value error, Missing required fields.", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "missing frequency field":
        for detail in response_json["detail"]:
            if detail["type"] == "missing" and "frequency" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "missing name field":
        for detail in response_json["detail"]:
            if detail["type"] == "missing" and "name" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "missing type field":
        for detail in response_json["detail"]:
            if detail["type"] == "value_error" and "msg" in detail:
                assert detail["msg"] == "Value error, Missing required fields.", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "fields with empty strings":
        for detail in response_json["detail"]:
            if detail["type"] == "string_too_short" and "name" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "String should have at least 1 character", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "literal_error" and "type" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be 'sql', 'api', 'elasticsearch', 'mongodb' or 'smb'", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "literal_error" and "frequency" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be 'daily', 'hourly' or 'every 12 hours'", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "missing config field":
        for detail in response_json["detail"]:
            if detail["type"] == "value_error" and "msg" in detail:
                assert detail["msg"] == "Value error, Missing required fields.", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "incorrect value of fields":
        for detail in response_json["detail"]:
            if detail["type"] == "literal_error" and "type" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be 'sql', 'api', 'elasticsearch', 'mongodb' or 'smb'", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "literal_error" and "frequency" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be 'daily', 'hourly' or 'every 12 hours'", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "port of config field with non-alphanumeric value":
        for detail in response_json["detail"]:
            if detail["type"] == "int_parsing" and "config" in detail["loc"] and "port" in detail["loc"] \
                    and "msg" in detail:
                assert detail["msg"] == "Input should be a valid integer, unable to parse string as an integer", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))
    assert validation_message_appears, "Validation message did not appear for scenario - {}".format(scenario_type)
    if scenario_type == "fields with empty strings":
        assert validation_message_appears == 3, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)
    elif scenario_type == "incorrect value of fields":
        assert validation_message_appears == 2, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)


@when('I send a "POST" request to the endpoint "/api/v1/connections" with a valid payload')
def send_request_post_connections_valid(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/connections" with "{}" json file '
                          'in the "connection_manager_service" directory'
                          .format("post_connections_request_success.json"))


@then('The response status code should be "201" and the response body of "POST" "/api/v1/connections" should match the schema')
def validate_response_post_connections_valid(context):
    connection_id = None
    try:
        context.execute_steps('then The response status code should be "201"')
        response_json = context.response.json()
        assert "id" in response_json and response_json["id"], \
            "Response of POST /api/v1/connections does not contain 'id' field."
        connection_id = response_json["id"]
        context.execute_steps('Then The response body of "POST" "/api/v1/connections" should matched with the '
                              'schema "{0}" json file in the "connection_manager_service" directory'
                              .format("connections_response_schema.json"))
    except Exception as err:
        raise err
    finally:
        context.execute_steps(
            'when I send a "DELETE" request to the endpoint "/api/v1/connections/{}"'.format(connection_id))
        if int(context.response.status_code) != 204:
            logging.warning("Connection {} not deleted successfully. Please delete it manually.".format(connection_id))


@when('I send a "PUT" request to the endpoint "/api/v1/connections/<id>" with a valid payload and valid connection id')
def send_request_put_connections_connection_id_valid(context):
    context.execute_steps('when I send a "PUT" request to the endpoint "/api/v1/connections/{}" with "{}" json file '
                          'in the "connection_manager_service" directory'
                          .format(context.connection_id, "put_connections_connection_id_request_success.json"))


@then('The response status code should be "200" and the response body of "PUT" "/api/v1/connections/<id>" should match the schema')
def validate_response_put_connections_connection_id_valid(context):
    context.execute_steps('then The response status code should be "200"')
    response_json = context.response.json()
    assert "id" in response_json and response_json["id"] == context.connection_id, \
        "Response of PUT /api/v1/connections/<id> does not contain 'id' field with proper value."
    context.execute_steps('Then The response body of "PUT" "/api/v1/connections/<id>" should matched with the '
                          'schema "{0}" json file in the "connection_manager_service" directory'
                          .format("connections_response_schema.json"))


@when('I send a "GET" request to the endpoint "/api/v1/connections/<id>" with valid Connection id')
def send_request_get_connections_connection_id_valid(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/api/v1/connections/{}"'
                          .format(context.connection_id))


@then('The response status code should be "200" and the response body of "GET" "/api/v1/connections/<id>" should match the schema')
def validate_response_get_connections_connection_id_valid(context):
    context.execute_steps('then The response status code should be "200"')
    response_json = context.response.json()
    assert "id" in response_json and response_json["id"] == context.connection_id, \
        "Response of GET /api/v1/connections/<id> does not contain 'id' field with proper value."
    context.execute_steps('Then The response body of "GET" "/api/v1/connections/<id>" should matched with the '
                          'schema "{0}" json file in the "connection_manager_service" directory'
                          .format("connections_response_schema.json"))


@when('I send a "DELETE" request to the endpoint "/api/v1/connections/<id>" with valid Connection id')
def send_request_delete_connections_connection_id_valid(context):
    context.execute_steps('when I send a "DELETE" request to the endpoint "/api/v1/connections/{}"'
                          .format(context.connection_id))


@when('I send a "DELETE" request to the endpoint "/api/v1/connections/<id>" with non-existent Connection id')
def send_request_delete_connections_connection_id_non_existent(context):
    context.execute_steps('when I send a "DELETE" request to the endpoint "/api/v1/connections/{}"'
                          .format(invalid_connection_id))


@then('The response body of "DELETE" "/api/v1/connections/<id>" should contain error message for non-existent Connection id')
def validate_response_delete_connections_connection_id_non_existent(context):
    response_json = context.response.json()
    assert "detail" in response_json and response_json["detail"] == "Document '{}' not found".format(
        invalid_connection_id), \
        ('Response of "DELETE" "/api/v1/connections/<id>" does not contain '
         '"detail" field with proper value in case of invalid payload supplied.')


@when('I send a "PUT" request to the endpoint "/api/v1/connections/<id>" with missing config object in the payload and valid Connection id')
def send_request_put_connections_connection_id_missing_config(context):
    context.execute_steps('when I send a "PUT" request to the endpoint "/api/v1/connections/{}" with "{}" json file '
                          'in the "connection_manager_service" directory'
                          .format(context.connection_id, "put_connections_request_missing_config_field.json"))


@then('The response body of "PUT" "/api/v1/connections/<id>" should contain error message for missing config object in the payload')
def validate_response_put_connections_connection_id_missing_config(context):
    response_json = context.response.json()
    assert "detail" in response_json and response_json["detail"], \
        ('Response of "PUT" "/api/v1/connections/<id>" does not contain '
         '"detail" field with proper value in case of invalid payload supplied.')
    assert response_json["detail"][0]["msg"] == "Value error, Missing required fields.", \
        "Validation message is incorrect for missing config object in the payload."


@when('I send a "GET" request to the endpoint "/api/v1/connections/<id>" with valid Connection id to check password masking')
def send_request_get_connections_connection_id_valid_password_masking(context):
    context.global_variables["post_connection_request"] = context.payload
    context.execute_steps('when I send a "GET" request to the endpoint "/api/v1/connections/{}"'
                          .format(context.connection_id))


@then('The response body of "GET" "/api/v1/connections/<id>" should contain password in plain text format')
def validate_response_get_connections_connection_id_valid_password_masking(context):
    response_json = context.response.json()
    assert ("config" in response_json and "password" in response_json["config"] and
            response_json["config"]["password"]), \
        ('Response of "GET" "/api/v1/connections/<id>" does not contain '
         '"password" field with proper value.')
    assert (response_json["config"]["password"] ==
            context.global_variables["post_connection_request"]["config"]["password"]), \
        "Password returned in response does not match expected value."


@when('I send a "POST" request to the endpoint "/api/v1/test-connection" with a valid payload')
def send_request_post_test_connection_valid(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/test-connection" with "{}" json file '
                          'in the "connection_manager_service" directory'
                          .format("post_connections_request_success.json"))


@then('The response body of "POST" "/api/v1/test-connection" should contain success message')
def validate_response_post_test_connection_valid(context):
    response_json = context.response.json()
    assert ("success" in response_json and response_json["success"] and "message" in response_json
            and response_json["message"] == "SQL connection successful and claims data verified"), \
        'Response of "POST" "/api/v1/test-connection" does not contain "success" field with proper value.'


@when('I send a "POST" request to the endpoint "/api/v1/test-connection" with "{scenario_type}" in the payload')
def send_request_post_test_connection_invalid_payload(context, scenario_type: str):
    if scenario_type == "incorrect host":
        context.execute_steps(
            'when I send a "POST" request to the endpoint "/api/v1/test-connection" with "{}" json file '
            'in the "connection_manager_service" directory'
            .format("post_connections_request_incorrect_host.json"))
    elif scenario_type == "incorrect port":
        context.execute_steps(
            'when I send a "POST" request to the endpoint "/api/v1/test-connection" with "{}" json file '
            'in the "connection_manager_service" directory'
            .format("post_connections_request_incorrect_port.json"))
    elif scenario_type == "no data":
        context.execute_steps(
            'when I send a "POST" request to the endpoint "/api/v1/test-connection" with "{}" json file '
            'in the "connection_manager_service" directory'
            .format("post_connections_request_no_data.json"))
    elif scenario_type == "incorrect user":
        context.execute_steps(
            'when I send a "POST" request to the endpoint "/api/v1/test-connection" with "{}" json file '
            'in the "connection_manager_service" directory'
            .format("post_connections_request_incorrect_user.json"))
    elif scenario_type == "incorrect password":
        context.execute_steps(
            'when I send a "POST" request to the endpoint "/api/v1/test-connection" with "{}" json file '
            'in the "connection_manager_service" directory'
            .format("post_connections_request_incorrect_password.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/api/v1/test-connection" should contain validation message for "{scenario_type}" in the payload')
def validate_response_post_test_connection_invalid_payload(context, scenario_type: str):
    response_json = context.response.json()
    assert "detail" in response_json and response_json["detail"], \
        ('Response of "POST" "/api/v1/test-connection" does not contain '
         '"detail" field with proper value in case of payload is supplied with {}.'
         .format(scenario_type))
    if scenario_type in ["incorrect host", "incorrect port"]:
        assert response_json["detail"] == "Connection timed out (host/port may be wrong)", \
            "Validation message is incorrect for scenario - {} in the payload".format(scenario_type)
    elif scenario_type == "no data":
        assert response_json["detail"][0]["msg"] == "Value error, Missing required fields.", \
            "Validation message is incorrect for scenario - {} in the payload".format(scenario_type)
    elif scenario_type in ["incorrect user", "incorrect password"]:
        assert response_json["detail"] == "Invalid username or password", \
            "Validation message is incorrect for scenario - {} in the payload".format(scenario_type)
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "GET" request to the endpoint "/api/v1/test-connection/<organization_id>/<connection_id>" with valid Connection id')
def send_request_get_test_connection_valid(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/api/v1/test-connection/{}/{}"'
                          .format(context.common_organization_id, context.common_connection_id))


@then('The response body of "GET" "/api/v1/test-connection/<organization_id>/<connection_id>" should contain success message for valid Connection id')
def validate_response_get_test_connection_valid(context):
    response_json = context.response.json()
    assert ("success" in response_json and response_json["success"] and "message" in response_json
            and response_json["message"] == "SQL connection successful and claims data verified"), \
        ('Response of "GET" "/api/v1/test-connection/<organization_id>/<connection_id>" does not contain '
         '"success" field with proper value.')


@when('I send a "GET" request to the endpoint "/api/v1/test-connection/<organization_id>/<connection_id>" with non-existent Connection id')
def send_request_get_test_connection_invalid(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/api/v1/test-connection/{}/{}"'
                          .format(context.organization_id, invalid_connection_id))


@then('The response body of "GET" "/api/v1/test-connection/<organization_id>/<connection_id>" should contain error message for non-existent Connection id')
def validate_response_get_test_connection_invalid(context):
    response_json = context.response.json()
    assert ("detail" in response_json and response_json["detail"] and
            response_json["detail"] == "Connection {} not found".format(invalid_connection_id)), \
        ('Response of "GET" "/api/v1/test-connection/<organization_id>/<connection_id>" does not contain '
         '"error" field with proper value.')


@when('I send a "POST" request to the endpoint "/api/v1/test-connection" with "{scenario_type}" in the payload to validate schema')
def send_request_post_test_connection_invalid_schema(context, scenario_type: str):
    if scenario_type == "invalid data type of fields for sql type":
        context.execute_steps(
            'when I send a "POST" request to the endpoint "/api/v1/test-connection" with "{}" json file '
            'in the "connection_manager_service" directory'
            .format("post_connections_request_incorrect_data_type_sql.json"))
    elif scenario_type == "invalid data type of fields for api type":
        context.execute_steps(
            'when I send a "POST" request to the endpoint "/api/v1/test-connection" with "{}" json file '
            'in the "connection_manager_service" directory'
            .format("post_connections_request_incorrect_data_type_api.json"))
    elif scenario_type == "invalid url format for api type":
        context.execute_steps(
            'when I send a "POST" request to the endpoint "/api/v1/test-connection" with "{}" json file '
            'in the "connection_manager_service" directory'
            .format("post_connections_request_api_invalid_url_format.json"))
    elif scenario_type == "missing required fields":
        context.execute_steps(
            'when I send a "POST" request to the endpoint "/api/v1/test-connection" with "{}" json file '
            'in the "connection_manager_service" directory'
            .format("post_connections_request_missing_required_fields.json"))
    elif scenario_type == "missing values for required fields for sql type":
        context.execute_steps(
            'when I send a "POST" request to the endpoint "/api/v1/test-connection" with "{}" json file '
            'in the "connection_manager_service" directory'
            .format("post_connections_request_missing_required_fields_sql.json"))
    elif scenario_type == "missing values for required fields for api type":
        context.execute_steps(
            'when I send a "POST" request to the endpoint "/api/v1/test-connection" with "{}" json file '
            'in the "connection_manager_service" directory'
            .format("post_connections_request_missing_required_fields_api.json"))
    elif scenario_type == "empty values for required fields for api type":
        context.execute_steps(
            'when I send a "POST" request to the endpoint "/api/v1/test-connection" with "{}" json file '
            'in the "connection_manager_service" directory'
            .format("post_connections_request_empty_required_fields_api.json"))
    elif scenario_type == "incorrect connection type":
        context.execute_steps(
            'when I send a "POST" request to the endpoint "/api/v1/test-connection" with "{}" json file '
            'in the "connection_manager_service" directory'
            .format("post_test_connections_request_incorrect_type.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/api/v1/test-connection" should contain schema validation message for "{scenario_type}" in the payload')
def validate_response_post_test_connection_invalid_schema(context, scenario_type: str):
    response_json = context.response.json()
    assert "detail" in response_json and response_json["detail"], \
        ('Response of "POST" "/api/v1/test-connection" does not contain '
         '"detail" field with proper value.')
    validation_message_appears = 0
    if scenario_type == "invalid data type of fields for sql type":
        for detail in response_json["detail"]:
            if detail["type"] == "string_type" and "name" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be a valid string", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "literal_error" and "frequency" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be 'daily', 'hourly' or 'every 12 hours'", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "string_type" and "time" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be a valid string", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "string_type" and "config" in detail["loc"] and "sql" in detail["loc"] \
                    and "host" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be a valid string", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "int_type" and "config" in detail["loc"] and "sql" in detail["loc"] \
                    and "port" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be a valid integer", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "string_type" and "config" in detail["loc"] and "sql" in detail["loc"] \
                    and "user" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be a valid string", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "string_type" and "config" in detail["loc"] and "sql" in detail["loc"] \
                    and "password" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be a valid string", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "string_type" and "config" in detail["loc"] and "sql" in detail["loc"] \
                    and "database" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be a valid string", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "invalid data type of fields for api type":
        for detail in response_json["detail"]:
            if detail["type"] == "url_type" and "config" in detail["loc"] and "api" in detail["loc"] \
                    and "url" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "URL input should be a string or URL", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "literal_error" and "config" in detail["loc"] and "api" in detail["loc"] \
                    and "auth_type" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be 'bearer' or 'basic'", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "invalid url format for api type":
        for detail in response_json["detail"]:
            if detail["type"] == "url_parsing" and "config" in detail["loc"] and "api" in detail["loc"] \
                    and "url" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be a valid URL, relative URL without a base", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "missing required fields":
        for detail in response_json["detail"]:
            if detail["type"] == "value_error" and "body" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Value error, Missing required fields.", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "missing values for required fields for sql type":
        for detail in response_json["detail"]:
            if detail["type"] == "string_too_short" and "name" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "String should have at least 1 character", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "literal_error" and "frequency" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be 'daily', 'hourly' or 'every 12 hours'", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "missing" and "config" in detail["loc"] and "sql" in detail["loc"] \
                    and "host" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "missing" and "config" in detail["loc"] and "sql" in detail["loc"] \
                    and "port" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "missing" and "config" in detail["loc"] and "sql" in detail["loc"] \
                    and "user" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "missing" and "config" in detail["loc"] and "sql" in detail["loc"] \
                    and "password" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "missing" and "config" in detail["loc"] and "sql" in detail["loc"] \
                    and "database" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "missing values for required fields for api type":
        for detail in response_json["detail"]:
            if detail["type"] == "missing" and "config" in detail["loc"] and "api" in detail["loc"] \
                    and "url" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "missing" and "config" in detail["loc"] and "api" in detail["loc"] \
                    and "auth_type" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "empty values for required fields for api type":
        for detail in response_json["detail"]:
            if detail["type"] == "url_parsing" and "config" in detail["loc"] and "api" in detail["loc"] \
                    and "url" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be a valid URL, input is empty", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "literal_error" and "config" in detail["loc"] and "api" in detail["loc"] \
                    and "auth_type" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be 'bearer' or 'basic'", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "incorrect connection type":
        for detail in response_json["detail"]:
            if detail["type"] == "literal_error" and "type" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be 'sql', 'api', 'elasticsearch', 'mongodb' or 'smb'", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))
    assert validation_message_appears, "Validation message did not appear for scenario - {}".format(scenario_type)
    if scenario_type == "invalid data type of fields for sql type":
        assert validation_message_appears == 8, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)
    elif scenario_type == "invalid data type of fields for api type":
        assert validation_message_appears == 2, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)
    elif scenario_type == "invalid url format for api type":
        assert validation_message_appears == 1, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)
    elif scenario_type == "missing required fields":
        assert validation_message_appears == 1, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)
    elif scenario_type == "missing values for required fields for sql type":
        assert validation_message_appears == 7, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)
    elif scenario_type == "missing values for required fields for api type":
        assert validation_message_appears == 2, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)
    elif scenario_type == "empty values for required fields for api type":
        assert validation_message_appears == 2, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)
    elif scenario_type == "incorrect connection type":
        assert validation_message_appears == 1, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)


@then('The response body of "GET" "/api/v1/connections" should matched with the schema')
def validate_get_connections_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/api/v1/connections" should matched with the '
                          'schema "{0}" json file in the "connection_manager_service" directory'
                          .format("connections_response_schema.json"))


@when('I send a "POST" request to the endpoint "/api/v1/test-connection" with a valid payload for api type connection')
def send_request_post_test_connections_api_type_valid(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/test-connection" with "{}" json file '
                          'in the "connection_manager_service" directory'
                          .format("post_connections_request_api_success.json"))
    for _ in range(APIRetry.MAX_RETRIES):
        if int(context.response.status_code) == 200:
            break
        else:
            context.execute_steps(
                'when I send a "POST" request to the endpoint "/api/v1/test-connection" with "{}" json file '
                'in the "connection_manager_service" directory'
                .format("post_connections_request_api_success.json"))
        time.sleep(APIRetry.RETRY_DELAY)  # Wait before retrying
    else:
        raise AssertionError('Response code of "POST" "/api/v1/test-connection" is not 200 for api type connection.')


@then('The response body of "POST" "/api/v1/test-connection" should contain success message for a valid api type request')
def validate_response_post_test_connections_api_type_valid(context):
    response_json = context.response.json()
    assert ("success" in response_json and response_json["success"] and "message" in response_json
            and response_json["message"] == "API responded with status 200"), \
        'Response of "POST" "/api/v1/test-connection" does not contain success message for a valid api type request.'


@then('The response body of "POST" "/api/v1/test-connection" should matched with the schema')
def validate_schema_post_test_connections_api_type_valid(context):
    context.execute_steps('Then The response body of "POST" "/api/v1/test-connection" should matched with the '
                          'schema "{0}" json file in the "connection_manager_service" directory'
                          .format("test_connection_response_schema.json"))


@when('I send a "POST" request to the endpoint "/api/v1/test-connection" with "{scenario_type}" in the payload with api type')
def send_request_post_test_connections_api_type_empty_token(context, scenario_type):
    if scenario_type == "empty token":
        context.execute_steps(
            'when I send a "POST" request to the endpoint "/api/v1/test-connection" with "{}" json file '
            'in the "connection_manager_service" directory'
            .format("post_connections_request_api_empty_token.json"))
    elif scenario_type == "bad domain":
        context.execute_steps(
            'when I send a "POST" request to the endpoint "/api/v1/test-connection" with "{}" json file '
            'in the "connection_manager_service" directory'
            .format("post_connections_request_api_bad_domain.json"))
    elif scenario_type == "missing Bearer":
        context.execute_steps(
            'when I send a "POST" request to the endpoint "/api/v1/test-connection" with "{}" json file '
            'in the "connection_manager_service" directory'
            .format("post_connections_request_api_missing_bearer.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/api/v1/test-connection" should validation message for "{scenario_type}" in the payload with api type')
def validate_response_post_test_connections_api_type_empty_token(context, scenario_type):
    response_json = context.response.json()
    if scenario_type == "empty token":
        assert ("detail" in response_json and response_json["detail"] == "Bearer token is empty"), \
            ('Response of "POST" "/api/v1/test-connection" does not contain validation message for scenario - {}'
             .format(scenario_type))
    elif scenario_type == "bad domain":
        assert ("detail" in response_json and "Failed to resolve hostname" in response_json["detail"]), \
            ('Response of "POST" "/api/v1/test-connection" does not contain validation message for scenario - {}'
             .format(scenario_type))
    elif scenario_type == "missing Bearer":
        assert ("detail" in response_json and response_json[
            "detail"] == "Missing 'Bearer' prefix in Authorization header"), \
            ('Response of "POST" "/api/v1/test-connection" does not contain validation message for scenario - {}'
             .format(scenario_type))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "GET" "/api/v1/connection-settings" should matched with the schema')
def validate_schema_get_connection_settings(context):
    context.execute_steps('Then The response body of "GET" "/api/v1/connection-settings" should matched with the '
                          'schema "{0}" json file in the "connection_manager_service" directory'
                          .format("connection_settings_response_schema.json"))


@then('The response body of "GET" "/api/v1/connections" should return data of "{number_of_connections}" connections')
def validate_num_of_connections_by_get_connections(context, number_of_connections):
    response_json = context.response.json()
    assert "connections" in response_json and len(response_json["connections"]) == int(number_of_connections), \
        ('Response of "GET" "/api/v1/connections" does not contain "connections" field with {} connections.'
         .format(number_of_connections))


@when('I send a "POST" request to the endpoint "/api/v1/test-connection" with database having no claims')
def send_request_test_connection_no_claims(context):
    context.execute_steps(
        'when I send a "POST" request to the endpoint "/api/v1/test-connection" with "{}" json file '
        'in the "connection_manager_service" directory'
        .format("post_connections_request_master_database.json"))


@then('The response body of "POST" "/api/v1/test-connection" should contain proper message for the provided database without claims')
def validate_response_post_test_connection_no_claims(context):
    response_json = context.response.json()
    assert ("detail" in response_json and response_json["detail"] == "Unable to verify claims data in the database"), \
        'Response of "POST" "/api/v1/test-connection" does not contain "detail" field with proper value.'


@when('I send a "POST" request to the endpoint "/api/v1/test-connection" with valid payload for SMB connection')
def send_request_post_test_connections_smb_type_valid(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/test-connection" with "{}" json file '
                          'in the "connection_manager_service" directory'
                          .format("post_smb_connection_request_success.json"))


@then('The response body of "POST" "/api/v1/test-connection" should contain success message for SMB connection')
def validate_response_post_smb_test_connection_valid(context):
    response_json = context.response.json()
    assert ("success" in response_json and response_json["success"] and "message" in response_json
            and "SMB connection successful" in response_json["message"]), \
        'Response of "POST" "/api/v1/test-connection" does not contain "success" field with proper value.'


@when('I send a "POST" request to the endpoint "/api/v1/connections" with a valid payload for SMB connection')
def send_request_post_smb_connection_valid(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/connections" with "{}" json file '
                          'in the "connection_manager_service" directory'
                          .format("post_smb_connection_request_success.json"))


@then('The response status code should be "201" and the response body of "POST" "/api/v1/connections" should match the schema for SMB connection')
def validate_response_post_smb_connection_valid(context):
    connection_id = None
    try:
        context.execute_steps('then The response status code should be "201"')
        response_json = context.response.json()
        assert "id" in response_json and response_json["id"], \
            "Response of POST /api/v1/connections does not contain 'id' field."
        connection_id = response_json["id"]
        context.execute_steps('Then The response body of "POST" "/api/v1/connections" should matched with the '
                              'schema "{0}" json file in the "connection_manager_service" directory'
                              .format("smb_connection_response_schema.json"))
    except Exception as err:
        raise err
    finally:
        context.execute_steps(
            'when I send a "DELETE" request to the endpoint "/api/v1/connections/{}"'.format(connection_id))
        if int(context.response.status_code) != 204:
            logging.warning("Connection {} not deleted successfully. Please delete it manually.".format(connection_id))
