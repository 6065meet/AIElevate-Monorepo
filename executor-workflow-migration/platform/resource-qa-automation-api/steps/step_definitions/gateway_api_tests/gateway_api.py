# !/usr/bin/python3
"""
Test-cases for the Gateway Service endpoints.
"""
import base64

from behave import then, when, given

invalid_connection_id = "abc"


@given('I have details of newly created connection')
def get_details_of_newly_created_connection(context):
    context.global_variables["connection_details"] = context.payload


@then('The response body of "GET" "/data/api/v1/data/indices/connections/docs" should contain details of the created connection')
def verify_connection_id_in_response(context):
    json_response = context.response.json()
    assert "docs" in json_response, \
        "docs is not found in the response of GET /data/api/v1/data/indices/connections/docs endpoint"
    assert any(doc.get("id") == context.connection_id for doc in json_response["docs"]), \
        ("Connection ID {0} of newly created connection is not found in the response of GET "
         "/data/api/v1/data/indices/connections/docs endpoint").format(context.connection_id)
    for doc in json_response["docs"]:
        if doc.get("id") == context.connection_id:
            assert doc.get("name") == context.global_variables["connection_details"]["name"], \
                ("Name is not matching in the response of GET /data/api/v1/data/indices/connections/docs "
                 "endpoint for the newly created connection ID {0}").format(context.connection_id)
            assert doc.get("type") == context.global_variables["connection_details"]["type"], \
                ("Type is not matching in the response of GET /data/api/v1/data/indices/connections/docs "
                 "endpoint for the newly created connection ID {0}").format(context.connection_id)
            assert doc.get("frequency") == context.global_variables["connection_details"]["frequency"], \
                ("Frequency is not matching in the response of GET /data/api/v1/data/indices/connections/docs "
                 "endpoint for the newly created connection ID {0}").format(context.connection_id)
            assert doc.get("time") == context.global_variables["connection_details"]["time"], \
                ("Time is not matching in the response of GET /data/api/v1/data/indices/connections/docs "
                 "endpoint for the newly created connection ID {0}").format(context.connection_id)
            assert doc.get("config").get("host") == context.global_variables["connection_details"]["config"]["host"], \
                ("Host in config is not matching in the response of GET /data/api/v1/data/indices/connections/docs "
                 "endpoint for the newly created connection ID {0}").format(context.connection_id)
            assert doc.get("config").get("port") == context.global_variables["connection_details"]["config"]["port"], \
                ("Port in config is not matching in the response of GET /data/api/v1/data/indices/connections/docs "
                 "endpoint for the newly created connection ID {0}").format(context.connection_id)
            assert doc.get("config").get("user") == context.global_variables["connection_details"]["config"]["user"], \
                ("User in config is not matching in the response of GET /data/api/v1/data/indices/connections/docs "
                 "endpoint for the newly created connection ID {0}").format(context.connection_id)
            assert doc.get("config").get("database") == context.global_variables["connection_details"]["config"][
                "database"], \
                ("Database in config is not matching in the response of GET /data/api/v1/data/indices/connections/docs"
                 " endpoint for the newly created connection ID {0}").format(context.connection_id)


@then('The response body of "GET" "/data/api/v1/data/indices" should contain "main_connection_configurations" index')
def verify_main_connection_configurations_index_in_response(context):
    json_response = context.response.json()
    assert "indices" in json_response, \
        "indices is not found in the response of GET /data/api/v1/data/indices endpoint"
    assert "main_connection_configurations" in json_response["indices"], \
        "main_connection_configurations index is not found in the response of GET /data/api/v1/data/indices endpoint"


@when('I send a "GET" request to the endpoint "/connection-manager/api/v1/test-connection/<organization_id>/<connection_id>" with valid Connection id and Organization id')
def test_connection_with_valid_ids(context):
    context.execute_steps(
        'when I send a "GET" request to the endpoint "/connection-manager/api/v1/test-connection/{}/{}"'.format(
            context.organization_id, context.connection_id))


@then('The response body of "GET" "/data/api/v1/data/indices/organizations/docs" should contain status as "healthy" for the valid organization')
def verify_organization_status_as_healthy(context):
    json_response = context.response.json()
    assert "docs" in json_response, \
        "docs is not found in the response of GET /data/api/v1/data/indices/organizations/docs endpoint"
    assert any(doc.get("status") == "healthy" for doc in json_response["docs"] if doc.get("id") ==
               context.organization_id), \
        ("Organization status is not healthy in the response of GET /data/api/v1/data/indices/organizations/docs "
         "endpoint for a valid organization")


@then('The response body of "GET" "/data/api/v1/data/indices/connections/docs" should contain error as null for the valid connection')
def verify_connection_error_is_null(context):
    json_response = context.response.json()
    assert "docs" in json_response, \
        "docs is not found in the response of GET /data/api/v1/data/indices/connections/docs endpoint"
    assert any(doc.get("error") is None for doc in json_response["docs"] if doc.get("id") == context.connection_id), \
        ("Connection error is not null in the response of GET /data/api/v1/data/indices/connections/docs endpoint for "
         "a valid organization")


@when('I send a "PUT" request to the endpoint "/connection-manager/connections/<connection_id>" with correct connection_id and config object with "{scenario_type}" in the payload')
def update_connection_with_invalid_payload(context, scenario_type):
    if scenario_type == "incorrect host":
        context.execute_steps(
            'when I send a "POST" request to the endpoint "/connection-manager/api/v1/test-connection" with "{}" json'
            ' file in the "connection_manager_service" directory'
            .format("test_connections_request_incorrect_host.json"))
    elif scenario_type == "incorrect port":
        context.execute_steps(
            'when I send a "POST" request to the endpoint "/connection-manager/api/v1/test-connection" with "{}" json'
            ' file in the "connection_manager_service" directory'
            .format("test_connections_request_incorrect_port.json"))
    elif scenario_type == "incorrect user":
        context.execute_steps(
            'when I send a "POST" request to the endpoint "/connection-manager/api/v1/test-connection" with "{}" json'
            ' file in the "connection_manager_service" directory'
            .format("test_connections_request_incorrect_user.json"))
    elif scenario_type == "incorrect password":
        context.execute_steps(
            'when I send a "POST" request to the endpoint "/connection-manager/api/v1/test-connection" with "{}" json'
            ' file in the "connection_manager_service" directory'
            .format("test_connections_request_incorrect_password.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "GET" "/connection-manager/connections/test-connection/<organization_id>/<connection_id>" should contain error message for errored connection with "{scenario_type}" set')
def verify_connection_error_message_in_test_connection_response(context, scenario_type):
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


@then('The response body of "GET" "/data/api/v1/data/indices/organizations/docs" should contain status as "{error_status}" for the organization with errored connection')
def verify_status_of_errored_organization(context, error_status):
    json_response = context.response.json()
    assert "docs" in json_response, \
        "docs is not found in the response of GET /data/api/v1/data/indices/organizations/docs endpoint"
    assert any(doc.get("status") == error_status for doc in json_response["docs"] if doc.get("id") ==
               context.organization_id), \
        ("Organization status is not {} in the response of GET /data/api/v1/data/indices/organizations/docs "
         "endpoint for the organization with errored connection".format(error_status))


@then('The response body of "GET" "/data/api/v1/data/indices/connections/docs" should contain error message for the errored connection with "{scenario_type}" set')
def verify_connection_error_message(context, scenario_type):
    json_response = context.response.json()
    assert "docs" in json_response, \
        "docs is not found in the response of GET /data/api/v1/data/indices/connections/docs endpoint"
    if scenario_type == "incorrect host":
        assert any(
            doc.get("error") == "Connection unavailable (host/port may be wrong)" for doc in json_response["docs"] if
            doc.get("id") == context.connection_id), \
            ("Error message is not found or incorrect in the response of GET "
             "/data/api/v1/data/indices/connections/docs endpoint for the errored connection with "
             "scenario type {}".format(scenario_type))
    elif scenario_type == "incorrect port":
        assert any(
            doc.get("error") == "Connection unavailable (host/port may be wrong)" for doc in json_response["docs"] if
            doc.get("id") == context.connection_id), \
            ("Error message is not found or incorrect in the response of GET "
             "/data/api/v1/data/indices/connections/docs endpoint for the errored connection with "
             "scenario type {}".format(scenario_type))
    elif scenario_type == "incorrect user":
        assert any(doc.get("error") == "Invalid credentials" for doc in json_response["docs"] if
                   doc.get("id") == context.connection_id), \
            ("Error message is not found or incorrect in the response of GET "
             "/data/api/v1/data/indices/connections/docs endpoint for the errored connection with "
             "scenario type {}".format(scenario_type))
    elif scenario_type == "incorrect password":
        assert any(doc.get("error") == "Invalid credentials" for doc in json_response["docs"] if
                   doc.get("id") == context.connection_id), \
            ("Error message is not found or incorrect in the response of GET "
             "/data/api/v1/data/indices/connections/docs endpoint for the errored connection with "
             "scenario type {}".format(scenario_type))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "GET" "/connection-manager/api/v1/connection-settings" should have connection-settings data')
def get_connection_settings(context):
    context.global_variables['connection_settings'] = context.response.json()


@then('The response body of "GET" "/data/api/v1/data/indices/connection_configurations/docs" should contain connection-settings data same as received from "GET" "/connection-manager/api/v1/connection-settings" endpoint')
def validate_connection_settings(context):
    json_response = context.response.json()
    assert "docs" in json_response, \
        "docs is not found in the response of GET /data/api/v1/data/indices/connection_configurations/docs endpoint"
    docs = json_response["docs"]
    assert len(docs) == len(context.global_variables['connection_settings']), \
        ("Number of connection-settings received from GET '/connection-manager/api/v1/connection-settings' endpoint does not matched with "
         "the number of connection-settings received from GET '/data/api/v1/data/indices/connection_configurations/docs' endpoint")
    for doc in docs:
        if doc["id"] not in [setting["id"] for setting in context.global_variables['connection_settings']]:
            raise AssertionError("Connection-setting id {} is not found in the response of GET "
                                 "'/connection-manager/api/v1/connection-settings' endpoint".format(doc["id"]))
        for setting in context.global_variables['connection_settings']:
            if doc["id"] == setting["id"]:
                assert doc == setting, \
                    ("Connection-setting data is not matching for connection-setting id {} between GET "
                     "'/connection-manager/api/v1/connection-settings' and GET "
                     "'/data/api/v1/data/indices/connection_configurations/docs' endpoints".format(doc["id"]))


@given('I have password of newly created connection')
def get_password_of_newly_created_connection(context):
    context.global_variables["connection_password"] = context.payload.get("config", {}).get("password", "")


@then('The response body of "POST" "/connection-manager/api/v1/connections" should contain password in plain text format')
def verify_password_in_post_response(context):
    json_response = context.response.json()
    assert ("config" in json_response and
            json_response["config"].get("password") == context.global_variables.get("connection_password")), \
        "Password in the response of POST /connection-manager/api/v1/connections endpoint is not in plain text format"


@then('The response body of "GET" "/connection-manager/api/v1/connections" should contain password in plain text format')
def verify_password_in_get_connections_response(context):
    json_response = context.response.json()
    assert "connections" in json_response, \
        "connections is not found in the response of GET /connection-manager/api/v1/connections endpoint"
    assert any(con.get("config", {}).get("password") == context.global_variables.get("connection_password")
               for con in json_response["connections"] if con.get("id") == context.connection_id), \
        "Password in the response of GET /connection-manager/api/v1/connections endpoint is not in plain text format"


@when('I send a "GET" request to the endpoint "/connection-manager/api/v1/connections/<id>" with valid Connection id')
def get_connection_by_id(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/connection-manager/api/v1/connections/{}"'
                          .format(context.connection_id))


@then('The response body of "GET" "/connection-manager/api/v1/connections/<id>" should contain password in plain text format')
def verify_password_in_get_connection_by_id_response(context):
    json_response = context.response.json()
    assert ("config" in json_response and
            json_response["config"].get("password") == context.global_variables.get("connection_password")), \
        ("Password in the response of GET /connection-manager/api/v1/connections/<id> endpoint is not "
         "in plain text format")


@then('The response body of "GET" "/data/api/v1/data/indices/connections/docs" should not contain password in plain text format')
def verify_password_not_in_data_service_response(context):
    json_response = context.response.json()
    assert "docs" in json_response, \
        "docs is not found in the response of GET /data/api/v1/data/indices/connections/docs endpoint"
    assert all(doc.get("config", {}).get("password") != context.global_variables.get("connection_password")
               for doc in json_response["docs"]), \
        "Password in the response of GET /data/api/v1/data/indices/connections/docs endpoint is in plain text format"


@when('I send a "PUT" request to the endpoint "/connection-manager/api/v1/connections/<id>" with "{scenario_type}" in the payload')
def update_connection(context, scenario_type):
    if scenario_type == "correct password":
        context.execute_steps(
            'when I send a "PUT" request to the endpoint "/connection-manager/api/v1/connections/{}" with "{}" json'
            ' file in the "connection_manager_service" directory'
            .format(context.connection_id, "put_connections_connection_id_request_success.json"))
    elif scenario_type == "incorrect password":
        context.execute_steps(
            'when I send a "PUT" request to the endpoint "/connection-manager/api/v1/connections/{}" with "{}" json'
            ' file in the "connection_manager_service" directory'
            .format(context.connection_id, "put_connections_connection_id_incorrect_password.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))
    context.global_variables["connection_password"] = context.payload.get("config", {}).get("password", "")


@then('The response body of "PUT" "/connection-manager/api/v1/connections/<id>" should contain password in plain text format')
def verify_password_in_put_response(context):
    json_response = context.response.json()
    assert ("config" in json_response and
            json_response["config"].get("password") == context.global_variables.get("connection_password")), \
        ("Password in the response of PUT /connection-manager/api/v1/connections/<id> endpoint is not in "
         "plain text format")


@given('I have password of connection of newly created organization')
def get_password_of_newly_created_connection_of_organization(context):
    context.global_variables["connection_password"] = base64.b64decode(
        context.connection_password.encode('utf-8')).decode()
