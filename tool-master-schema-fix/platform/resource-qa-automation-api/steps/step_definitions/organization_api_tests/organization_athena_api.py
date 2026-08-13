# !/usr/bin/python3
"""
Test-cases for the Organization endpoints.
"""

from behave import when, then

invalid_id = "abcdefxyz"


@then('The response status code should be "200" for the Organization creation endpoint called with Athena connection')
def validate_response_status_code_for_organization_with_athena_connection(context):
    assert context.create_organization_status_code == 200, \
        "Expected response status code to be 200, but got {}".format(context.create_organization_status_code)


@then('The response body of "{endpoint}" should not contain decrypted value of client_secret parameter')
def validate_response_body_for_client_secret(context, endpoint):
    response_json = context.create_organization_response_body
    assert context.api_connection_secret not in str(response_json), \
        ("Decrypted value of client_secret parameter found in the response body of the "
         "{} endpoint.".format(endpoint))


@when('I send a "PUT" request to the endpoint "/organizations/multiconnection/<organization_id>" with valid organization_id and valid payload for the Athena connection')
def send_request_update_organization_details_with_athena_connection(context):
    context.execute_steps('when I send a "PUT" request to the endpoint '
                          '"/organizations/multiconnection/{}" with "{}" json file in the "organization" '
                          'directory'.format(context.organization_id, "update_organization_request_api_oath2_success.json"))
    context.global_variables["updated_organization_details_athena"] = context.payload


@then('The response body of "PUT" "/organizations/multiconnection/<organization_id>" should contain the updated organization details for the Athena connection')
def validate_updated_organization_details_with_athena_connection(context):
    response_json = context.response_json
    organization_details = context.global_variables["updated_organization_details_athena"]
    assert "name" in response_json and response_json["name"] == organization_details["name"], \
        ("The organization name is not updated correctly by the PUT /organizations/multiconnection/<id> endpoint "
         "for Athena connection.")
    assert "description" in response_json and response_json["description"] == organization_details["description"], \
        ("The organization description is not updated correctly by the PUT /organizations/multiconnection/<id> endpoint "
         "for Athena connection.")
    assert ("administrators" in response_json and sorted(response_json["administrators"]) ==
            sorted(organization_details["administrators"])), \
        "The organization administrators are not updated correctly by PUT /organizations/multiconnection/<id> endpoint."


@when('I send a "PATCH" request to the endpoint "/connections/test-connection/<connection_id>" with valid Athena Connection ID')
def send_request_test_athena_connection_patch_request(context):
    context.execute_steps('when I send a "PATCH" request to the endpoint '
                          '"/connections/test-connection/{}" with "{}" json file in the "organization" '
                          'directory'.format(context.connection_id, "update_api_oath2_test_connection_request_success.json"))


@then('The response body of "PATCH" "/connections/test-connection/<connection_id>" should contain success message for the Athena connection')
def validate_response_test_athena_connection_patch_request(context):
    response_json = context.response_json
    assert "success" in response_json and response_json["success"] is True, \
        ("The response body of PATCH /connections/test-connection/<connection_id> does not contain success message "
         "for the Athena connection.")
    assert "message" in response_json and response_json["message"] == "API responded with status 200", \
        ("The response body of PATCH /connections/test-connection/<connection_id> does not contain "
         "the expected success message for the Athena connection.")


@when('I send a "PATCH" request to the endpoint "/connections/test-connection/<connection_id>" with "{scenario_type}" in the payload and valid Athena Connection ID')
def send_request_test_athena_connection_patch_request_with_invalid_payload(context, scenario_type):
    if scenario_type == "incorrect type":
        context.execute_steps('when I send a "PATCH" request to the endpoint '
                              '"/connections/test-connection/{}" with "{}" json file in the '
                              '"organization" directory'
                              .format(context.connection_id,
                                      "update_api_oath2_test_connection_request_incorrect_type.json"))
    elif scenario_type == "incorrect URL":
        context.execute_steps('when I send a "PATCH" request to the endpoint '
                              '"/connections/test-connection/{}" with "{}" json file in the '
                              '"organization" directory'
                              .format(context.connection_id,
                                      "update_api_oath2_test_connection_request_incorrect_url.json"))
    elif scenario_type == "incorrect token URL":
        context.execute_steps('when I send a "PATCH" request to the endpoint '
                              '"/connections/test-connection/{}" with "{}" json file in the '
                              '"organization" directory'
                              .format(context.connection_id,
                                      "update_api_oath2_test_connection_request_incorrect_token_url.json"))
    elif scenario_type == "incorrect client ID":
        context.execute_steps('when I send a "PATCH" request to the endpoint '
                              '"/connections/test-connection/{}" with "{}" json file in the '
                              '"organization" directory'
                              .format(context.connection_id,
                                      "update_api_oath2_test_connection_request_incorrect_client_id.json"))
    elif scenario_type == "incorrect client secret":
        context.execute_steps('when I send a "PATCH" request to the endpoint '
                              '"/connections/test-connection/{}" with "{}" json file in the '
                              '"organization" directory'
                              .format(context.connection_id,
                                      "update_api_oath2_test_connection_request_incorrect_client_secret.json"))
    elif scenario_type == "incorrect Organization ID":
        context.execute_steps('when I send a "PATCH" request to the endpoint '
                              '"/connections/test-connection/{}" with "{}" json file in the '
                              '"organization" directory'
                              .format(context.connection_id,
                                      "update_api_oath2_test_connection_request_incorrect_organization_id.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "PATCH" "/connections/test-connection/<connection_id>" should contain validation message for the Athena connection having "{scenario_type}" in the payload')
def validate_response_test_athena_connection_patch_request_with_invalid_payload(context, scenario_type):
    response_json = context.response_json
    if scenario_type == "incorrect type":
        assert "type" in response_json and response_json["type"] == "ValidationError", \
            ("The response body of PATCH /connections/test-connection/<connection_id> does not contain "
             "the expected value for the type parameter for the Athena connection with {} in the payload."
             .format(scenario_type))
        assert "error" in response_json and response_json["error"] == "Request body validation failed", \
            ("The response body of PATCH /connections/test-connection/<connection_id> does not contain "
             "the expected value for the error parameter for the Athena connection with {} in the payload."
             .format(scenario_type))
        assert "meta" in response_json and "Invalid option" in str(response_json["meta"]), \
            ("The response body of PATCH /connections/test-connection/<connection_id> does not contain "
             "the expected value for the meta parameter for the Athena connection with {} in the payload."
             .format(scenario_type))
    elif scenario_type in ["incorrect URL", "incorrect token URL"]:
        assert "type" in response_json and response_json["type"] == "ValidationError", \
            ("The response body of PATCH /connections/test-connection/<connection_id> does not contain "
             "the expected value for the type parameter for the Athena connection with {} in the payload."
             .format(scenario_type))
        assert "error" in response_json and "Failed to resolve hostname" in response_json["error"], \
            ("The response body of PATCH /connections/test-connection/<connection_id> does not contain "
             "the expected value for the error parameter for the Athena connection with {} in the payload."
             .format(scenario_type))
        assert "meta" in response_json and "Failed to resolve hostname" in str(response_json["meta"]), \
            ("The response body of PATCH /connections/test-connection/<connection_id> does not contain "
             "the expected value for the meta parameter for the Athena connection with {} in the payload."
             .format(scenario_type))
    elif scenario_type in ["incorrect client ID", "incorrect client secret"]:
        assert "type" in response_json and response_json["type"] == "ValidationError", \
            ("The response body of PATCH /connections/test-connection/<connection_id> does not contain "
             "the expected value for the type parameter for the Athena connection with {} in the payload."
             .format(scenario_type))
        assert "error" in response_json and "OAuth2 token request rejected" in response_json["error"], \
            ("The response body of PATCH /connections/test-connection/<connection_id> does not contain "
             "the expected value for the error parameter for the Athena connection with {} in the payload."
             .format(scenario_type))
        assert "meta" in response_json and "OAuth2 token request rejected" in str(response_json["meta"]), \
            ("The response body of PATCH /connections/test-connection/<connection_id> does not contain "
             "the expected value for the meta parameter for the Athena connection with {} in the payload."
             .format(scenario_type))
    elif scenario_type == "incorrect Organization ID":
        assert "type" in response_json and response_json["type"] == "NotFound", \
            ("The response body of PATCH /connections/test-connection/<connection_id> does not contain "
             "the expected value for the type parameter for the Athena connection with {} in the payload."
             .format(scenario_type))
        assert "error" in response_json and "not found" in response_json["error"], \
            ("The response body of PATCH /connections/test-connection/<connection_id> does not contain "
             "the expected value for the error parameter for the Athena connection with {} in the payload."
             .format(scenario_type))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "PATCH" request to the endpoint "/connections/test-connection/<connection_id>" with valid payload without Organization ID in it and non-existent Athena Connection ID')
def send_request_test_athena_connection_patch_request_with_incorrect_connection_id(context):
    context.execute_steps('when I send a "PATCH" request to the endpoint '
                          '"/connections/test-connection/{}" with "{}" json file in the '
                          '"organization" directory'
                          .format(invalid_id, "update_api_oath2_test_connection_request_without_organization_id_success.json"))


@then('The response body of "PATCH" "/connections/test-connection/<connection_id>" should contain validation message for the non-existent Athena Connection ID in case of Organization ID is not supplied')
def validate_response_test_athena_connection_patch_request_with_incorrect_connection_id(context):
    response_json = context.response_json
    assert "type" in response_json and response_json["type"] == "NotFound", \
        ("The response body of PATCH /connections/test-connection/<connection_id> does not contain the "
         "expected value for the type parameter for the Athena connection with non-existent Connection ID.")
    assert "error" in response_json and "not found" in response_json["error"], \
        ("The response body of PATCH /connections/test-connection/<connection_id> does not contain the "
         "expected value for the error parameter for the Athena connection with non-existent Connection ID.")


@when('I send a "PATCH" request to the endpoint "/connections/test-connection/<connection_id>" with valid payload with Organization ID in it and non-existent Athena Connection ID')
def send_request_test_athena_connection_request_with_incorrect_connection_id(context):
    context.execute_steps('when I send a "PATCH" request to the endpoint '
                          '"/connections/test-connection/{}" with "{}" json file in the '
                          '"organization" directory'
                          .format(invalid_id, "update_api_oath2_test_connection_request_success.json"))


@then('The response body of "PATCH" "/connections/test-connection/<connection_id>" should contain validation message for the non-existent Athena Connection ID in case of Organization ID is supplied')
def validate_response_test_athena_connection_request_with_incorrect_connection_id(context):
    response_json = context.response_json
    assert "type" in response_json and response_json["type"] == "ValidationError", \
        ("The response body of GET /connections/test-connection/<organization_id>/<connection_id> does not contain "
         "the expected value for the type parameter for the Athena connection with non-existent Connection ID.")
    assert ("error" in response_json and response_json["error"] ==
            "Provided Connection ID {} does not match the connection ID {} associated with organization {}"
            .format(invalid_id, context.connection_id, context.organization_id)), \
        ("The response body of GET /connections/test-connection/<organization_id>/<connection_id> does not contain "
         "the expected value for the error parameter for the Athena connection with non-existent Connection ID.")


@when('I send a "PATCH" request to the endpoint "/connections/<connection_id>" with valid Athena Connection ID')
def send_request_patch_athena_connection_request(context):
    context.execute_steps('when I send a "PATCH" request to the endpoint '
                          '"/connections/{}" with "{}" json file in the "organization" '
                          'directory'.format(context.connection_id, "update_api_oath2_connection_request_success.json"))


@then('The response body of "PATCH" "/connections/<connection_id>" should contain ID of the Athena connection details updated')
def validate_response_patch_athena_connection_request(context):
    response_json = context.response_json
    assert "id" in response_json and response_json["id"] == context.connection_id, \
        ("The response body of PATCH /connections/<connection_id> does not contain the correct ID of "
         "the Athena connection details updated.")


@when('I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with valid Organization ID and valid Athena Connection ID')
def send_request_test_connection_by_organization_id_connection_id(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/connections/test-connection/{}/{}"'
                          .format(context.organization_id, context.connection_id))


@then('The response body of "GET" "/connections/test-connection/<organization_id>/<connection_id>" should contain success message for the Athena connection')
def validate_response_test_connection_by_organization_id_connection_id(context):
    response_json = context.response_json
    assert "success" in response_json and response_json["success"] is True, \
        ("The response body of GET /connections/test-connection/<organization_id>/<connection_id> does not contain "
         "success message for the Athena connection.")
    assert "message" in response_json and response_json["message"] == "API responded with status 200", \
        ("The response body of GET /connections/test-connection/<organization_id>/<connection_id> does not contain "
         "the expected success message for the Athena connection.")


@when('I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with non-existent Organization ID and valid Athena Connection ID')
def send_request_test_connection_by_non_existent_organization_id(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/connections/test-connection/{}/{}"'
                          .format(invalid_id, context.connection_id))


@then('The response body of "GET" "/connections/test-connection/<organization_id>/<connection_id>" should contain error message for the non-existent Organization ID')
def validate_response_test_connection_by_non_existent_organization_id(context):
    response_json = context.response_json
    assert "type" in response_json and response_json["type"] == "NotFound", \
        ("The response body of GET /connections/test-connection/<organization_id>/<connection_id> does not contain "
         "the expected value for the type parameter for the Athena connection with non-existent Organization ID.")
    assert "error" in response_json and "not found" in response_json["error"], \
        ("The response body of GET /connections/test-connection/<organization_id>/<connection_id> does not contain "
         "the expected value for the error parameter for the Athena connection with non-existent Organization ID.")


@when('I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with valid Organization ID and non-existent Athena Connection ID')
def send_request_test_connection_by_non_existent_connection_id(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/connections/test-connection/{}/{}"'
                          .format(context.organization_id, invalid_id))


@then('The response body of "GET" "/connections/test-connection/<organization_id>/<connection_id>" should contain error message for the non-existent Athena Connection ID')
def validate_response_test_connection_by_non_existent_connection_id(context):
    response_json = context.response_json
    assert "type" in response_json and response_json["type"] == "ValidationError", \
        ("The response body of GET /connections/test-connection/<organization_id>/<connection_id> does not contain "
         "the expected value for the type parameter for the Athena connection with non-existent Connection ID.")
    assert ("error" in response_json and response_json["error"] ==
            "Provided Connection ID {} does not match the connection ID {} associated with organization {}"
            .format(invalid_id, context.connection_id, context.organization_id)), \
        ("The response body of GET /connections/test-connection/<organization_id>/<connection_id> does not contain "
         "the expected value for the error parameter for the Athena connection with non-existent Connection ID.")
