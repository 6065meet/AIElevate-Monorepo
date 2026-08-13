# !/usr/bin/python3
"""
Test-cases for the Connection Manager Service endpoints with AthenaHealth connection.
"""
import logging

from behave import then, when

invalid_connection_id = "abc"


@then('The response body of "GET" "/api/v1/connection-settings" should include the configuration for API type connection')
def validate_api_type_connection_configuration(context):
    response_json = context.response_json
    assert response_json and isinstance(response_json, list), \
        "Response of GET /api/v1/connection-settings is not a list or is empty."
    api_type_connection_configuration_found = False
    for connection_configuration in response_json:
        if ("type" in connection_configuration and connection_configuration["type"]
                and connection_configuration["type"].lower() == "api" and
                "id" in connection_configuration and connection_configuration["id"]
                and connection_configuration["id"].lower() == "apistandard"):
            api_type_connection_configuration_found = True
            break
    assert api_type_connection_configuration_found, \
        "Response of GET /api/v1/connection-settings does not have the configuration for API type connection."


@when('I send a "POST" request to the endpoint "/api/v1/connections" with the API oath2 client credential connection payload')
def send_request_post_connection_api_oath2_client_credentials(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/connections" with "{}" json file '
                          'in the "connection_manager_service" directory'
                          .format("post_connections_request_api_oath2_client_credential_success.json"))


@then('The response status code should be "201" and the response body of "POST" "/api/v1/connections" should match the schema for API oath2 client credential connection')
def validate_response_post_connection_api_oath2_client_credentials(context):
    connection_id = None
    try:
        context.execute_steps('then The response status code should be "201"')
        response_json = context.response_json
        assert response_json.get("id"), \
            "Response of POST /api/v1/connections does not contain 'id' field."
        connection_id = response_json["id"]
        context.execute_steps('Then The response body of "POST" "/api/v1/connections" should matched with the '
                              'schema "{0}" json file in the "connection_manager_service" directory'
                              .format("api_oath2_client_credential_connection_response_schema.json"))
    except Exception as err:
        raise err
    finally:
        context.execute_steps(
            'when I send a "DELETE" request to the endpoint "/api/v1/connections/{}"'.format(connection_id))
        if int(context.response.status_code) != 204:
            logging.warning("Connection {} not deleted successfully. Please delete it manually.".format(connection_id))


@when('I send a "POST" request to the endpoint "/api/v1/test-connection" with the API oath2 client credential connection payload')
def send_request_post_test_connection_api_oath2_client_credentials(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/test-connection" with "{}" json file '
                          'in the "connection_manager_service" directory'
                          .format("post_connections_request_api_oath2_client_credential_success.json"))


@then('The response body of "POST" "/api/v1/test-connection" should contain success message for the API oath2 client credential connection')
def validate_response_post_test_connections_api_oath2_type_valid(context):
    response_json = context.response_json
    assert ("success" in response_json and response_json["success"] is True and "message" in response_json
            and response_json["message"] == "OAuth2 token acquisition successful"), \
        ('Response of "POST" "/api/v1/test-connection" does not contain success message for '
         'the API oath2 client credential connection.')


@when('I send a "POST" request to the endpoint "/api/v1/test-connection" with the API oath2 client credential connection having with test object in the payload')
def send_request_post_test_connection_api_oath2_client_credentials_with_test(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/test-connection" with "{}" json file '
                          'in the "connection_manager_service" directory'
                          .format("post_connections_request_api_oath2_client_credential_with_test_object_success.json")
                          )


@then('The response body of "POST" "/api/v1/test-connection" should contain success message for the API oath2 client credential test connection')
def validate_response_post_test_connections_api_oath2_type_valid_with_test(context):
    response_json = context.response_json
    assert ("success" in response_json and response_json["success"] is True and "message" in response_json
            and response_json["message"] == "API responded with status 200"), \
        ('Response of "POST" "/api/v1/test-connection" does not contain success message for '
         'the API oath2 client credential connection with test object.')


@when('I send a "PUT" request to the endpoint "/api/v1/connections/<connection_id>" with the API oath2 client credential connection payload and valid Connection ID')
def send_request_update_connection_api_oath2_client_credentials_valid(context):
    context.execute_steps('when I send a "PUT" request to the endpoint "/api/v1/connections/{}" with "{}" json file '
                          'in the "connection_manager_service" directory'
                          .format(context.connection_id,
                                  "put_connections_request_api_oath2_client_credential_success.json"))


@then('The response body of "PUT" "/api/v1/connections/<connection_id>" should match the schema for API oath2 client credential connection')
def validate_response_update_connection_api_oath2_client_credentials_valid(context):
    response_json = context.response_json
    assert "id" in response_json and response_json["id"] and response_json["id"] == context.connection_id, \
        "Response of PUT /api/v1/connections/<connection_id> does not contain 'id' field with proper value."
    context.execute_steps('Then The response body of "PUT" "/api/v1/connections/<id>" should matched with the '
                          'schema "{0}" json file in the "connection_manager_service" directory'
                          .format("api_oath2_client_credential_connection_response_schema.json"))


@then('The response body of "GET" "/api/v1/connections" should contain ID of API oath2 client credential connection')
def validate_api_oath2_connection_in_get_connections(context):
    response_json = context.response_json
    assert response_json.get("connections"), \
        "Response of GET /api/v1/connections does not contain 'connections' field or it is empty."
    api_connection_found = False
    for connection in response_json["connections"]:
        if "id" in connection and connection["id"] and connection["id"] == context.connection_id:
            api_connection_found = True
            break
    assert api_connection_found, ("API Oath2 Connection with ID {} not found in GET /api/v1/connections response."
                                  .format(context.connection_id))


@when('I send a "GET" request to the endpoint "/api/v1/connections/<connection_id>" with ID of API oath2 client credential connection')
def send_request_api_oath2_get_connection(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/api/v1/connections/{}"'
                          .format(context.connection_id))


@then('The response body of "GET" "/api/v1/connections/<connection_id>" should match the schema for API oath2 client credential connection')
def validate_api_oath2_connection_in_get_connection_response(context):
    context.execute_steps('Then The response body of "GET" "/api/v1/connections/<connection_id>" should matched with '
                          'the schema "{0}" json file in the "connection_manager_service" directory'
                          .format("api_oath2_client_credential_connection_response_schema.json"))
