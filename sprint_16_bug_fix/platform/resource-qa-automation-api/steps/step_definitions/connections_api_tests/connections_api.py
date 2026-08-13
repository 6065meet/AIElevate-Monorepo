# !/usr/bin/python3
"""
Test-cases for the Connection endpoints.
"""

from behave import when, then

invalid_id = "abcdefxyz"


@when('I send a "POST" request to the endpoint "/connections/test-connection" with valid payload')
def send_request_post_test_connection_success(context):
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/connections/test-connection" with "{}" json file in the "connections" '
                          'directory'.format("post_test_connections_request_success.json"))


@then('The response body of "POST" "/connections/test-connection" should contain success message')
def validate_response_post_test_connection_success(context):
    context.execute_steps('then The response body of "POST" "/connections/test-connection" should contain data '
                          'specified in "{}" json file in the "connections" directory'
                          .format("post_test_connections_response_success.json"))


@when('I send a "POST" request to the endpoint "/connections/test-connection" with "{scenario_type}" in the payload')
def send_request_post_test_connection_fields(context, scenario_type):
    if scenario_type == "no data":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/connections/test-connection" with "{}" json file in the "connections" '
                              'directory'.format("connections_request_empty_payload.json"))
    elif scenario_type == "incorrect data types of fields":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/connections/test-connection" with "{}" json file in the "connections" '
                              'directory'.format("post_test_connections_request_incorrect_data_type.json"))
    elif scenario_type == "empty config object":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/connections/test-connection" with "{}" json file in the "connections" '
                              'directory'.format("post_test_connections_request_empty_config.json"))
    elif scenario_type == "config object having fields with incorrect data type":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/connections/test-connection" with "{}" json file in the "connections" '
                              'directory'.format(
            "post_test_connections_request_config_object_incorrect_data_type.json"))
    elif scenario_type == "incorrect values":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/connections/test-connection" with "{}" json file in the "connections" '
                              'directory'.format("post_test_connections_request_incorrect_values.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/connections/test-connection" should contain validation messages for "{scenario_type}" in the payload')
def validate_response_post_test_connection_fields(context, scenario_type):
    response_json = context.response.json()
    assert "error" in response_json, ('Response of "POST" "/connections/test-connection" does not contain "error" '
                                      'field in case of the payload is supplied with "{}".'.format(scenario_type))
    if scenario_type == "no data":
        assert "name: Invalid input: expected string, received undefined" in response_json["error"], \
            ('Response of "POST" "/connections/test-connection" does not contain validation for missing "name" field '
             'of the payload.')
        assert "type: Invalid input" in response_json["error"], \
            ('Response of "POST" "/connections/test-connection" does not contain validation for missing "type" field '
             'of the payload.')
        assert "frequency: Invalid input: expected string, received undefined" in response_json["error"], \
            ('Response of "POST" "/connections/test-connection" does not contain validation for missing "frequency" '
             'field of the payload.')
        assert "time: Invalid input: expected string, received undefined" in response_json["error"], \
            ('Response of "POST" "/connections/test-connection" does not contain validation for missing "time" field '
             'of the payload.')
        assert "config: Invalid input: expected object, received undefined" in response_json["error"], \
            ('Response of "POST" "/connections/test-connection" does not contain validation for missing "config" '
             'field of the payload.')
    elif scenario_type == "incorrect data types of fields":
        assert "name: Invalid input: expected string, received number" in response_json["error"], \
            ('Response of "POST" "/organizations/create" does not contain validation for incorrect type of "name" '
             'field of payload.')
        assert "type: Invalid input" in response_json["error"], \
            ('Response of "POST" "/organizations/create" does not contain validation for incorrect data-type of "type" '
             'field of payload.')
        assert "frequency: Invalid input: expected string, received array" in response_json["error"], \
            ('Response of "POST" "/connections/test-connection" does not contain validation for incorrect data-type '
             '"frequency" field of the payload.')
        assert "time: Invalid input: expected string, received number" in response_json["error"], \
            ('Response of "POST" "/organizations/create" does not contain validation for incorrect type of "time" '
             'field of payload.')
        assert "config: Invalid input: expected object, received string" in response_json["error"], \
            ('Response of "POST" "/organizations/create" does not contain validation for incorrect type of "time" '
             'field of payload.')
    elif scenario_type == "empty config object":
        assert "config.host: Invalid input: expected string, received undefined" in response_json["error"], \
            ('Response of "POST" "/connections/test-connection" does not contain validation for missing "host" '
             'field of config object of payload.')
        assert "config.port: Invalid input: expected number, received undefined" in response_json["error"], \
            ('Response of "POST" "/connections/test-connection" does not contain validation for missing "port" '
             'field of config object of payload.')
        assert "config.user: Invalid input: expected string, received undefined" in response_json["error"], \
            ('Response of "POST" "/connections/test-connection" does not contain validation for missing "user" '
             'field of config object of payload.')
        assert "config.password: Invalid input: expected string, received undefined" in response_json["error"], \
            ('Response of "POST" "/connections/test-connection" does not contain validation for missing "password" '
             'field of config object of payload.')
        assert "config.database: Invalid input: expected string, received undefined" in response_json["error"], \
            ('Response of "POST" "/connections/test-connection" does not contain validation for missing "database" '
             'field of config object of payload.')
    elif scenario_type == "config object having fields with incorrect data type":
        assert "host: Invalid input: expected string, received number" in response_json["error"], \
            ('Response of "POST" "/connections/test-connection" does not contain validation for incorrect type of '
             '"host" field of config object of payload.')
        assert "config.port: Invalid input: expected number, received string" in response_json["error"], \
            ('Response of "POST" "/connections/test-connection" does not contain validation for incorrect type of '
             '"port" field of config object of payload.')
        assert "config.user: Invalid input: expected string, received number" in response_json["error"], \
            ('Response of "POST" "/connections/test-connection" does not contain validation for incorrect type of '
             '"user" field of config object of payload.')
        assert "config.password: Invalid input: expected string, received array" in response_json["error"], \
            ('Response of "POST" "/connections/test-connection" does not contain validation for incorrect type of '
             '"password" field of config object of payload.')
        assert "config.database: Invalid input: expected string, received number" in response_json["error"], \
            ('Response of "POST" "/connections/test-connection" does not contain validation for incorrect type of '
             '"database" field of config object of payload.')
    elif scenario_type == "incorrect values":
        assert "type: Invalid input" in response_json["error"], \
            ('Response of "POST" "/organizations/create" does not contain validation for incorrect value of "type" '
             'field of payload.')
        assert "frequency: Invalid option" in response_json["error"], \
            ('Response of "POST" "/connections/test-connection" does not contain validation for incorrect value '
             '"frequency" field of the payload.')
        assert "time: Time must be in half-hour increments" in response_json["error"], \
            ('Response of "POST" "/connections/test-connection" does not contain validation for incorrect value "time" '
             'field of the payload.')
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "POST" request to the endpoint "/connections/test-connection" with "{scenario_type}" in the config object')
def send_request_post_test_connection_config_object_fields(context, scenario_type):
    if scenario_type == "incorrect user":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/connections/test-connection" with "{}" json file in the "connections" '
                              'directory'.format("test_connections_request_incorrect_user_value.json"))
    elif scenario_type == "incorrect password":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/connections/test-connection" with "{}" json file in the "connections" '
                              'directory'.format("test_connections_request_incorrect_password_value.json"))
    elif scenario_type == "incorrect host":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/connections/test-connection" with "{}" json file in the "connections" '
                              'directory'.format("test_connections_request_incorrect_host_value.json"))
    elif scenario_type == "incorrect port":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/connections/test-connection" with "{}" json file in the "connections" '
                              'directory'.format("test_connections_request_incorrect_port_value.json"))
    elif scenario_type == "invalid port":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/connections/test-connection" with "{}" json file in the "connections" '
                              'directory'.format("post_test_connections_request_big_port_value.json"))
    elif scenario_type == "master database":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/connections/test-connection" with "{}" json file in the "connections" '
                              'directory'.format("post_test_connections_request_database_master.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/connections/test-connection" should contain validation message for "{scenario_type}" value in the config object')
def validate_response_post_test_connection_config_object_fields(context, scenario_type):
    response_json = context.response.json()
    assert "error" in response_json, \
        ('Response of "POST" "/connections/test-connection" does not contain "error" field in '
         'case of config object of the payload is supplied with "{}".'.format(scenario_type))
    if scenario_type in ["incorrect user", "incorrect password"]:
        assert ("Error while testing organization connection" in response_json["error"]
                and "Invalid username or password" in response_json["error"]), \
            ('Response of "POST" "/connections/test-connection" does not contain validation for {} '
             'field of config object of payload.'.format(scenario_type))
    elif scenario_type in ["incorrect host", "incorrect port"]:
       assert ("Error while testing organization connection:" in response_json["error"] and 
                "Connection timed out (host/port may be wrong)" in response_json["error"]), \
            ('Response of "POST" "/connections/test-connection" does not contain validation for {} '
             'field of config object of payload.'.format(scenario_type))
    elif scenario_type == "invalid port":
        assert "config.port: Too big: expected number to be <=65535" in response_json["error"], \
            ('Response of "POST" "/connections/test-connection" does not contain validation for the value grater than '
             '65535 of "port" field of config object of payload.')
    elif scenario_type == "master database":
        assert "No claims data found in the database." in response_json["error"], \
            ('Response of "POST" "/connections/test-connection" does not contain validation for the master value of '
             '"port" field of config object of payload.')
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with correct organization_id and connection_id')
def send_request_get_test_connection_success(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/connections/test-connection/{}/{}"'
                          .format(context.organization_id, context.connection_id))


@then('The response body of "GET" "/connections/test-connection/<organization_id>/<connection_id>" should contain success message')
def validate_response_get_test_connection_success(context):
    context.execute_steps('then The response body of "GET" '
                          '"/connections/test-connection/<organization_id>/<connection_id>" should contain data '
                          'specified in "{}" json file in the "connections" directory'
                          .format("get_test_connections_response_success.json"))


@when('I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with correct organization_id and incorrect connection_id')
def send_request_get_test_connection_invalid_connection_id(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/connections/test-connection/{}/{}"'
                          .format(context.organization_id, invalid_id))


@then('The response body of "GET" "/connections/test-connection/<organization_id>/<connection_id>" should contain validation message for the incorrect connection_id')
def validate_response_get_test_connection_invalid_connection_id(context):
    response_json = context.response.json()
    assert "error" in response_json, \
        ('Response of "GET" "/connections/test-connection/<organization_id>/<connection_id>" does not contain '
         '"error" field in case of incorrect connection_id is provided.')
    assert (("Error while testing organization connection: Provided Connection ID {} does not match the connection ID "
             "{} associated with organization {}").format(invalid_id, context.connection_id, context.organization_id)
            in response_json["error"]), \
        ('Response of "GET" "/connections/test-connection/<organization_id>/<connection_id>" does not contain '
         'validation for the incorrect connection_id.')


@when('I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with incorrect organization_id and correct connection_id')
def send_request_get_test_connection_invalid_organization_id(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/connections/test-connection/{}/{}"'
                          .format(invalid_id, context.connection_id))


@then('The response body of "GET" "/connections/test-connection/<organization_id>/<connection_id>" should contain validation message for the incorrect organization_id')
def validate_response_get_test_connection_invalid_organization_id(context):
    response_json = context.response.json()
    assert "error" in response_json, \
        ('Response of "GET" "/connections/test-connection/<organization_id>/<connection_id>" does not contain "error" '
         'field in case of incorrect organization_id is provided.')
    assert "Error while testing organization connection: Request failed with status code 404", \
        ('Response of "GET" "/connections/test-connection/<organization_id>/<connection_id>" does not contain '
         'validation for the incorrect organization_id.')


@when('I send a "POST" request to the endpoint "/organizations/create" with valid payload to create another organization')
def send_request_create_another_organization(context):
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/organizations/create" with "{}" json file in the "organization" '
                          'directory'.format("create_organization_request_success.json"))
    try:
        response_json = context.response.json()
        assert "id" in response_json, ('Response of "POST" "/organizations/create" does not contain "id" field in '
                                       'case of valid payload is supplied.')
        context.global_variables["tmp_organization_id"] = response_json.get("id", "")
    except AssertionError as assertion_error:
        context.failures.append(str(assertion_error))


@when('I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with correct organization_id and connection_id of another organization')
def send_request_get_test_connection_with_connection_id_of_other_organization(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/connections/test-connection/{}/{}"'
                          .format(context.global_variables["tmp_organization_id"], context.connection_id))


@then('The "GET" "/connections/test-connection/<organization_id>/<connection_id>" endpoint should return code "400" in case of connection_id is supplied of another organization')
def validate_response_code_test_connection_with_connection_id_of_other_organization(context):
    try:
        expected_response_code = 400
        assert int(context.response.status_code) == expected_response_code, \
            ("For API GET /connections/test-connection/<organization_id>/<connection_id>, expected response code is "
             "{}, but got {}.").format(expected_response_code, context.response.status_code)
    except AssertionError as assertion_error:
        context.failures.append(str(assertion_error))


@then('The response body of "GET" "/connections/test-connection/<organization_id>/<connection_id>" should contain validation message for the incorrect ids provided')
def validate_response_test_connection_with_connection_id_of_other_organization(context):
    try:
        response_json = context.response.json()
        assert "error" in response_json, \
            ('Response of "GET" "/connections/test-connection/<organization_id>/<connection_id>" does not contain '
             '"error" field in case of connection_id is supplied of another organization.')
        assert "Error while testing organization connection: Request failed with status code 404", \
            ('Response of "GET" "/connections/test-connection/<organization_id>/<connection_id>" does not contain '
             'validation in case of connection_id is supplied of another organization.')
    except AssertionError as assertion_error:
        context.failures.append(str(assertion_error))


@when('I send a "DELETE" request to the endpoint "/organizations/<id>" with valid organization_id to delete additional organization')
def send_request_delete_additional_organization(context):
    context.execute_steps('when I send a "DELETE" request to the endpoint "/organizations/{}"'
                          .format(context.global_variables["tmp_organization_id"]))


@then('The "DELETE" "/organizations/<id>" endpoint should return code "200" on deleting additional organization')
def validate_response_delete_additional_organization(context):
    if int(context.response.status_code) != 200:
        assertion_error = ("Organization with id {} is not deleted successfully. It may have already deleted by "
                           "the scenario. If that is not the case, please delete it manually."
                           .format(context.global_variables["tmp_organization_id"]))
        context.failures.append(str(assertion_error))


@when('I send a "PUT" request to the endpoint "/connections/<connection_id>" with correct connection_id and config object with "{scenario_type}" in the payload')
def send_request_put_test_connection_config_object_fields(context, scenario_type):
    if scenario_type == "incorrect user":
        context.execute_steps('when I send a "PUT" request to the endpoint '
                              '"/connections/{}" with "{}" json file in the "connections" directory'
                              .format(context.connection_id, "test_connections_request_incorrect_user_value.json"))
    elif scenario_type == "incorrect password":
        context.execute_steps('when I send a "PUT" request to the endpoint '
                              '"/connections/{}" with "{}" json file in the "connections" directory'
                              .format(context.connection_id, "test_connections_request_incorrect_password_value.json"))
    elif scenario_type == "incorrect host":
        context.execute_steps('when I send a "PUT" request to the endpoint '
                              '"/connections/{}" with "{}" json file in the "connections" directory'
                              .format(context.connection_id, "test_connections_request_incorrect_host_value.json"))
    elif scenario_type == "incorrect port":
        context.execute_steps('when I send a "PUT" request to the endpoint '
                              '"/connections/{}" with "{}" json file in the "connections" directory'
                              .format(context.connection_id, "test_connections_request_incorrect_port_value.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with correct organization_id and id of errored connection')
def send_request_get_test_connection_errored_connection_id(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/connections/test-connection/{}/{}"'
                          .format(context.organization_id, context.connection_id))


@then('The response body of "GET" "/connections/test-connection/<organization_id>/<connection_id>" should contain error message for errored connection with "{scenario_type}" set')
def validate_response_get_test_connection_errored_connection(context, scenario_type):
    response_json = context.response.json()
    assert "error" in response_json, \
        ('Response of "GET" "/connections/test-connection/<organization_id>/<connection_id>" does not contain '
         '"error" field in case of errored connection is supplied with "{}".'.format(scenario_type))
    if scenario_type in ["incorrect user", "incorrect password"]:
        assert ("Error while testing organization connection" in response_json["error"]
                and "Invalid username or password" in response_json["error"]), \
            ('Response of "GET" "/connections/test-connection/<organization_id>/<connection_id>" does not contain '
             'proper error in case of errored connection is supplied with "{}"'.format(scenario_type))
    elif scenario_type in ["incorrect host", "incorrect port"]:
        assert ("Error while testing organization connection:" in response_json["error"] and 
                "Connection timed out (host/port may be wrong)" in response_json["error"]), \
            ('Response of "GET" "/connections/test-connection/<organization_id>/<connection_id>" does not contain '
             'proper error in case of errored connection is supplied with "{}"'.format(scenario_type))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "GET" request to the endpoint "/connections/<connection_id>" with id of an errored connection')
def send_request_get_connection_errored_connection_id(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/connections/{}"'.format(context.connection_id))


@then('The response body of "GET" "/connections/<connection_id>" should contain error message in the "error" field for "{scenario_type}" value set in errored connection')
def validate_response_get_connection_errored_connection(context, scenario_type):
    response_json = context.response.json()
    assert "error" in response_json, ('Response of "GET" "/connections/<connection_id>" does not contain '
                                      '"error" field')
    if scenario_type in ["incorrect user", "incorrect password"]:
        assert "Invalid credentials" in response_json["error"], \
            ('Response of "GET" "/connections/<connection_id>" does not contain proper error in case of '
             'errored connection is supplied with "{}"'.format(scenario_type))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "GET" request to the endpoint "/connections/<connection_id>" with inexistent connection_id')
def send_request_get_connection_inexistent_id(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/connections/{}"'.format(invalid_id))


@then('The response body of "GET" "/connections/<connection_id>" should contain error message for inexistent connection_id')
def validate_response_get_connection_inexistent_id(context):
    response_json = context.response.json()
    assert "error" in response_json, ('Response of "GET" "/connections/<connection_id>" does not contain "error" '
                                      'field in case of inexistent connection_id is supplied')
    assert "Connection {} not found".format(invalid_id) in response_json["error"], \
        'Response of "GET" "/connections/<connection_id>" does not contain proper error for inexistent connection_id.'


@when('I send a "PUT" request to the endpoint "/connections/<connection_id>" with correct connection_id and payload')
def send_request_update_connection_success(context):
    context.execute_steps('when I send a "PUT" request to the endpoint '
                          '"/connections/{}" with "{}" json file in the "connections" '
                          'directory'.format(context.connection_id, "update_test_connections_request_success.json"))


@when('I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with correct organization_id and healthy connection_id')
def send_request_get_test_connection_healthy_connection(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/connections/test-connection/{}/{}"'
                          .format(context.organization_id, context.connection_id))


@when('I send a "GET" request to the endpoint "/connections/<connection_id>" with healthy connection_id')
def send_request_get_connection_success(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/connections/{}"'.format(context.connection_id))


@then('The response body of "GET" "/connections/<connection_id>" should contain null value in the "error" field')
def validate_response_get_connection_success(context):
    response_json = context.response.json()
    assert "error" in response_json and not response_json["error"], ('Response of "GET" "/connections/<connection_id>" '
                                                                     'does not contain null value in the "error" field')


@then('The response body of "GET" "/connections/<connection_id>" should matched with the schema')
def validate_get_connection_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/connections/<connection_id>" should matched with the '
                          'schema "{0}" json file in the "connections" directory'
                          .format("get_connections_response_schema.json"))
