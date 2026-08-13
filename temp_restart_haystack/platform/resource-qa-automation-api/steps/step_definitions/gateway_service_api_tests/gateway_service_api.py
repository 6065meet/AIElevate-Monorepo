# !/usr/bin/python3
"""
Test-cases for the Gateway Service endpoints.
"""
import base64
import json
import time

from behave import then, when, given

from constants import APIRetry
from helpers.api_requests import send_request
from helpers.json_utility import load_test_data
from steps.common_api_steps import set_unique_date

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
            break


@then('The response body of "GET" "/data/api/v1/data/indices" should contain index starts with "{partial_index_name}" name')
def verify_partial_index_in_response(context, partial_index_name):
    json_response = context.response.json()
    assert "indices" in json_response, \
        "indices is not found in the response of GET /data/api/v1/data/indices endpoint"
    assert any(partial_index_name in index_name for index_name in json_response["indices"]), \
        "{} index is not found in the response of GET /data/api/v1/data/indices endpoint".format(partial_index_name)


@then('The response body of "GET" "/data/api/v1/data/indices" should contain "{index_name}" index')
def verify_index_in_response(context, index_name):
    json_response = context.response.json()
    assert "indices" in json_response, \
        "indices is not found in the response of GET /data/api/v1/data/indices endpoint"
    assert index_name in json_response["indices"], \
        "{} index is not found in the response of GET /data/api/v1/data/indices endpoint".format(index_name)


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
    elif scenario_type == "master database":
        assert response_json["detail"] == "Unable to verify claims data in the database", \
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
    if scenario_type in ["incorrect host", "incorrect port"]:
        assert any(
            doc.get("error") == "Connection unavailable (host/port may be wrong)" for doc in json_response["docs"] if
            doc.get("id") == context.connection_id), \
            ("Error message is not found or incorrect in the response of GET "
             "/data/api/v1/data/indices/connections/docs endpoint for the errored connection with "
             "scenario type {}".format(scenario_type))
    elif scenario_type in ["incorrect user", "incorrect password"]:
        assert any(doc.get("error") == "Invalid credentials" for doc in json_response["docs"] if
                   doc.get("id") == context.connection_id), \
            ("Error message is not found or incorrect in the response of GET "
             "/data/api/v1/data/indices/connections/docs endpoint for the errored connection with "
             "scenario type {}".format(scenario_type))
    elif scenario_type == "master database":
        assert any(doc.get("error") == "Connection test failed" for doc in
                   json_response["docs"] if doc.get("id") == context.connection_id), \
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


@then('The response body of "GET" "/data/api/v1/data/indices/claim_log_events/docs" should contain claims with claim_id and workflow_id in the metadata')
def verify_claims_in_claim_log_events_index(context):
    json_response = context.response.json()
    assert "docs" in json_response, \
        "docs is not found in the response of GET /data/api/v1/data/indices/claim_log_events/docs endpoint"
    for claim_doc in json_response["docs"]:
        assert "id" in claim_doc and "workflow_id" in claim_doc, \
            "claim_id or workflow_id is not found in the metadata of claims in the response of " \
            "GET /data/api/v1/data/indices/claim_log_events/docs endpoint"


@then('The response body of "GET" "/data/api/v1/data/indices/claim_log_events/docs" should contain claims with input_output object')
def verify_input_output_in_claim_log_events_index(context):
    json_response = context.response.json()
    assert "docs" in json_response, \
        "docs is not found in the response of GET /data/api/v1/data/indices/claim_log_events/docs endpoint"
    assert any("input_output" in claim_doc for claim_doc in json_response["docs"]), \
        "input_output object is not found in the response of GET /data/api/v1/data/indices/claim_log_events/docs endpoint"


@then('The response body of "GET" "/data/api/v1/data/indices" should contain indices with main_ or . prefix')
def validate_index_name(context):
    json_response = context.response.json()
    for index_name in json_response["indices"]:
        if index_name != "execution_logs":
            assert index_name.startswith("main_") or index_name.startswith("."), \
                "Index name {} does not start with main_ or . prefix".format(index_name)


@then('The response body of "GET" "/data/api/v1/data/indices" should not contain "{index_name}" index')
def verify_index_not_in_response(context, index_name):
    json_response = context.response.json()
    assert "indices" in json_response, \
        "indices is not found in the response of GET /data/api/v1/data/indices endpoint"
    assert index_name not in json_response["indices"], \
        "{} index is found in the response of GET /data/api/v1/data/indices endpoint".format(index_name)


@then('The response body of "GET" "/data/api/v1/data/indices" has index starts with "main_claims_v" name')
def verify_index_starts_with_main_claims_v(context):
    json_response = context.response.json()
    for index_name in json_response.get("indices", []):
        if index_name.startswith("main_claims_v"):
            context.global_variables["claims_index_name"] = index_name
            break
    else:
        raise AssertionError("No index starting with 'main_claims_v' found in the response of "
                             "GET /data/api/v1/data/indices endpoint")


@when('I send a "GET" request to the endpoint "/data/api/v1/data/indices/<main_claims_index_name>/docs?size=10" with main_claims index name')
def get_claims_docs_from_main_claims_index(context):
    main_claims_index_name = context.global_variables.get("claims_index_name")
    if not main_claims_index_name:
        raise AssertionError("Claims index name not found in global variables.")
    context.execute_steps('when I send a "GET" request to the endpoint "/data/api/v1/data/indices/{}/docs?size=10"'
                          .format(main_claims_index_name))


@then('The response body of "GET" "/data/api/v1/data/indices/<main_claims_index_name>/docs" should return 10 claims')
def verify_ten_claims_in_response(context):
    json_response = context.response.json()
    assert "docs" in json_response, \
        "docs is not found in the response of GET /data/api/v1/data/indices/<main_claims_index_name>/docs endpoint"
    assert len(json_response["docs"]) == 10, \
        "The number of docs returned is not 10 in the response of GET " \
        "/data/api/v1/data/indices/<main_claims_index_name>/docs endpoint"
    context.global_variables["main_claims_list"] = json_response["docs"]


@then('The response body of "GET" "/data/api/v1/data/indices/claims/docs" should return 10 claims')
def verify_ten_claims_in_claims_index_response(context):
    json_response = context.response.json()
    assert "docs" in json_response, \
        "docs is not found in the response of GET /data/api/v1/data/indices/claims/docs endpoint"
    assert len(json_response["docs"]) == 10, \
        "The number of docs returned is not 10 in the response of GET /data/api/v1/data/indices/claims/docs endpoint"
    context.global_variables["claims_list"] = json_response["docs"]


@then('The results of "GET" "/data/api/v1/data/indices/<main_claims_index_name>/docs" endpoint should match with the results of "GET" "/data/api/v1/data/indices/claims/docs" endpoint')
def compare_claims_from_both_endpoints(context):
    main_claims_list = context.global_variables.get("main_claims_list", [])
    claims_list = context.global_variables.get("claims_list", [])
    assert len(main_claims_list) == len(claims_list), \
        "The number of claims from both endpoints do not match."
    for main_claim, claim in zip(main_claims_list, claims_list):
        assert main_claim == claim, \
            'Mismatch found between claims from "/data/api/v1/data/indices/<main_claims_index_name>/docs?size=10" and ' \
            '"/data/api/v1/data/indices/claims/docs" endpoints.'


@when('I send a "GET" request to the endpoint "/data/api/v1/data/indices/<main_claims_index_name>/mapping" with main_claims index name')
def get_mapping_from_main_claims_index(context):
    main_claims_index_name = context.global_variables.get("claims_index_name")
    if not main_claims_index_name:
        raise AssertionError("Claims index name not found in global variables.")
    context.execute_steps('when I send a "GET" request to the endpoint "/data/api/v1/data/indices/{}/mapping"'
                          .format(main_claims_index_name))


@then('The response body of "GET" "/data/api/v1/data/indices/<main_claims_index_name>/mapping" should return claim mapping')
def verify_claim_mapping_in_response(context):
    json_response = context.response.json()
    assert "mapping" in json_response, \
        "mapping is not found in the response of GET /data/api/v1/data/indices/<main_claims_index_name>/mapping endpoint"
    context.global_variables["main_claims_mapping"] = json_response["mapping"]


@then('The response body of "GET" "/data/api/v1/data/indices/claims/mapping" should return claim mapping')
def verify_claims_index_mapping_in_response(context):
    json_response = context.response.json()
    assert "mapping" in json_response, \
        "mapping is not found in the response of GET /data/api/v1/data/indices/claims/mapping endpoint"
    context.global_variables["claims_index_mapping"] = json_response["mapping"]


@then('The results of "GET" "/data/api/v1/data/indices/<main_claims_index_name>/mapping" endpoint should match with the results of "GET" "/data/api/v1/data/indices/claims/mapping" endpoint')
def compare_claims_mapping_from_both_endpoints(context):
    main_claims_mapping = context.global_variables.get("main_claims_mapping", {})
    claims_index_mapping = context.global_variables.get("claims_index_mapping", {})
    assert main_claims_mapping == claims_index_mapping, \
        'Mismatch found between claim mappings from "/data/api/v1/data/indices/<main_claims_index_name>/mapping" ' \
        'and "/data/api/v1/data/indices/claims/mapping" endpoints.'


@then('The response body of "GET" "/data/api/v1/data/indices/organizations/docs" should contain claim_notes with "{claim_notes_value}" value for "{scenario_type}" scenario type')
def verify_claim_notes_in_organizations_index(context, claim_notes_value, scenario_type):
    json_response = context.response.json()
    assert "docs" in json_response, \
        "docs is not found in the response of GET /data/api/v1/data/indices/organizations/docs endpoint"
    expected_value = True if claim_notes_value.lower() == "true" else False
    for organizations in json_response["docs"]:
        if organizations.get("id") == context.organization_id:
            assert organizations["notes"] == expected_value, \
                ("claim_notes value is not matching in the response of GET "
                 "/data/api/v1/data/indices/organizations/docs endpoint for the {} scenario".format(scenario_type))
            break
    else:
        raise AssertionError("Organization ID {} is not found in the response of GET "
                             "/data/api/v1/data/indices/organizations/docs endpoint".format(context.organization_id))


@then('The response body of "GET" "/data/api/v1/data/indices/authentication_configurations/docs" should contain default role as "{default_role}" for Microsoft login')
def verify_default_role_for_microsoft_login(context, default_role):
    json_response = context.response.json()
    assert "docs" in json_response, \
        "docs is not found in the response of GET /data/api/v1/data/indices/authentication_configurations/docs endpoint"
    for auth_config in json_response["docs"]:
        if auth_config.get("id") == "microsoft":
            assert auth_config.get("default_role_id") == default_role, \
                ("Default role is not matching in the response of GET "
                 "/data/api/v1/data/indices/authentication_configurations/docs endpoint for Microsoft login")
            break
    else:
        raise AssertionError("Microsoft authentication configuration is not found in the response of GET "
                             "/data/api/v1/data/indices/authentication_configurations/docs endpoint")


@then('The authentication configurations for Microsoft login retrieved from "GET" "/data/api/v1/data/indices/authentication_configurations/docs" should matched with the response of "GET" "/auth/microsoft" call')
def compare_microsoft_auth_configurations(context):
    json_response = context.response.json()
    assert "docs" in json_response, \
        "docs is not found in the response of GET /data/api/v1/data/indices/authentication_configurations/docs endpoint"
    assert any(auth_config.get("id") == "microsoft" for auth_config in json_response["docs"]), \
        ("Microsoft authentication configuration is not found in the response of GET "
         "/data/api/v1/data/indices/authentication_configurations/docs endpoint")
    for auth_config in json_response["docs"]:
        if auth_config.get("id") == "microsoft":
            if "name" in auth_config:
                assert auth_config["name"] == context.default_auth_config_microsoft["name"], \
                    ("name property of the Microsoft authentication configuration from GET "
                     "/data/api/v1/data/indices/authentication_configurations/docs does not match with "
                     "the response of GET /auth/microsoft call")
            if "description" in auth_config:
                assert auth_config["description"] == context.default_auth_config_microsoft["description"], \
                    ("name property of the Microsoft authentication configuration from data service "
                     "does not match with the response of GET /auth/microsoft call")
            if "active" in auth_config:
                assert auth_config["active"] == context.default_auth_config_microsoft["active"], \
                    ("active property of the Microsoft authentication configuration from data service "
                     "does not match with the response of GET /auth/microsoft call")
            if "type" in auth_config:
                assert auth_config["type"] == context.default_auth_config_microsoft["type"], \
                    ("type property of the Microsoft authentication configuration from data service "
                     "does not match with the response of GET /auth/microsoft call")
            if "protocol" in auth_config:
                assert auth_config["protocol"] == context.default_auth_config_microsoft["protocol"], \
                    ("protocol property of the Microsoft authentication configuration from data service "
                     "does not match with the response of GET /auth/microsoft call")
            if "signup_enabled" in auth_config:
                assert auth_config["signup_enabled"] == context.default_auth_config_microsoft["signup_enabled"], \
                    ("signup_enabled property of the Microsoft authentication configuration from data service "
                     "does not match with the response of GET /auth/microsoft call")
            if "auto_login" in auth_config:
                assert auth_config["auto_login"] == context.default_auth_config_microsoft["auto_login"], \
                    ("auto_login property of the Microsoft authentication configuration from data service "
                     "does not match with the response of GET /auth/microsoft call")
            if "activate_new_account" in auth_config:
                assert (auth_config["activate_new_account"] ==
                        context.default_auth_config_microsoft["activate_new_account"]), \
                    ("activate_new_account property of the Microsoft authentication configuration from data service "
                     "does not match with the response of GET /auth/microsoft call")
            if "sortId" in auth_config:
                assert auth_config["sortId"] == context.default_auth_config_microsoft["sortId"], \
                    ("sortId property of the Microsoft authentication configuration from data service "
                     "does not match with the response of GET /auth/microsoft call")
            if "profiles" in auth_config:
                assert sorted(auth_config["profiles"]) == sorted(context.default_auth_config_microsoft["profiles"]), \
                    ("profiles property of the Microsoft authentication configuration from data service "
                     "does not match with the response of GET /auth/microsoft call")
            if "default_role_id" in auth_config:
                assert auth_config["default_role_id"] == context.default_auth_config_microsoft["default_role_id"], \
                    ("default_role_id property of the Microsoft authentication configuration from data service "
                     "does not match with the response of GET /auth/microsoft call")
            if "email_subject" in auth_config:
                assert auth_config["email_subject"] == context.default_auth_config_microsoft["email_subject"], \
                    ("email_subject property of the Microsoft authentication configuration from data service "
                     "does not match with the response of GET /auth/microsoft call")
            if "link_expiry_time" in auth_config:
                assert auth_config["link_expiry_time"] == context.default_auth_config_microsoft["link_expiry_time"], \
                    ("link_expiry_time property of the Microsoft authentication configuration from data service "
                     "does not match with the response of GET /auth/microsoft call")
                break


@when('I send a "POST" request to the endpoint "/claim/api/v1/claims/<claim_id>/notes" with valid Claim ID')
def send_post_claim_notes_request_success(context):
    claim_id = context.claim_id_list[0]
    claim_details = [claim_details for claim_details in context.claim_details_list if claim_details["id"] == claim_id][0]
    json_data = load_test_data(test_data_dir="claim_service",
                               json_file_name="post_claim_notes_request_mock_data.json")
    json_data["connectionId"] = claim_details["connection_id"]
    json_data = set_unique_date(json_data)
    send_request(context=context, end_point_name="/claim/api/v1/claims/{}/notes".format(claim_id), json_payload=json_data,
                 http_method="POST")


@then('The response body of "POST" "/claim/api/v1/claims/<claim_id>/notes" should contain success message')
def verify_post_claim_notes_success(context):
    context.execute_steps('then The response body of "POST" "/claim/api/v1/claims/<claim_id>/notes" should contain data '
                          'specified in "{}" json file in the "claim_service" directory'
                          .format("post_claim_notes_response_success.json"))


@then('The authentication configurations for Email login retrieved from "GET" "/data/api/v1/data/indices/authentication_configurations/docs" should matched with the response of "GET" "/auth/email" call')
def verify_email_auth_configurations(context):
    json_response = context.response.json()
    assert "docs" in json_response, \
        "docs is not found in the response of GET /data/api/v1/data/indices/authentication_configurations/docs endpoint"
    assert any(auth_config.get("id") == "email" for auth_config in json_response["docs"]), \
        ("Email authentication configuration is not found in the response of GET "
         "/data/api/v1/data/indices/authentication_configurations/docs endpoint")
    for auth_config in json_response["docs"]:
        if auth_config.get("id") == "email":
            if "name" in auth_config:
                assert auth_config["name"] == context.default_auth_config_email["name"], \
                    ("name property of the Email authentication configuration from GET "
                     "/data/api/v1/data/indices/authentication_configurations/docs does not match with "
                     "the response of GET /auth/email call")
            if "description" in auth_config:
                assert auth_config["description"] == context.default_auth_config_email["description"], \
                    ("name property of the Email authentication configuration from data service "
                     "does not match with the response of GET /auth/email call")
            if "active" in auth_config:
                assert auth_config["active"] == context.default_auth_config_email["active"], \
                    ("active property of the Email authentication configuration from data service "
                     "does not match with the response of GET /auth/email call")
            if "type" in auth_config:
                assert auth_config["type"] == context.default_auth_config_email["type"], \
                    ("type property of the Email authentication configuration from data service "
                     "does not match with the response of GET /auth/email call")
            if "protocol" in auth_config:
                assert auth_config["protocol"] == context.default_auth_config_email["protocol"], \
                    ("protocol property of the Email authentication configuration from data service "
                     "does not match with the response of GET /auth/email call")
            if "signup_enabled" in auth_config:
                assert auth_config["signup_enabled"] == context.default_auth_config_email["signup_enabled"], \
                    ("signup_enabled property of the Email authentication configuration from data service "
                     "does not match with the response of GET /auth/email call")
            if "activate_new_account" in auth_config:
                assert (auth_config["activate_new_account"] ==
                        context.default_auth_config_email["activate_new_account"]), \
                    ("activate_new_account property of the Email authentication configuration from data service "
                     "does not match with the response of GET /auth/email call")
            if "sortId" in auth_config:
                assert auth_config["sortId"] == context.default_auth_config_email["sortId"], \
                    ("sortId property of the Email authentication configuration from data service "
                     "does not match with the response of GET /auth/email call")
            if "link_expiry_time" in auth_config:
                assert auth_config["link_expiry_time"] == context.default_auth_config_email["link_expiry_time"], \
                    ("link_expiry_time property of the Email authentication configuration from data service "
                     "does not match with the response of GET /auth/email call")
            if "email_subject" in auth_config:
                assert sorted(auth_config["email_subject"]) == sorted(context.default_auth_config_email["email_subject"]), \
                    ("email_subject property of the Email authentication configuration from data service "
                     "does not match with the response of GET /auth/email call")
            if "default_role_id" in auth_config:
                assert auth_config["default_role_id"] == context.default_auth_config_email["default_role_id"], \
                    ("default_role_id property of the Email authentication configuration from data service "
                     "does not match with the response of GET /auth/email call")
                break


@then('The response body of "GET" "/data/api/v1/data/indices/authentication_configurations/docs" should contain default role as "{default_role}" for Email login')
def verify_default_role_for_email_login(context, default_role):
    json_response = context.response.json()
    assert "docs" in json_response, \
        "docs is not found in the response of GET /data/api/v1/data/indices/authentication_configurations/docs endpoint"
    for auth_config in json_response["docs"]:
        if auth_config.get("id") == "email":
            assert auth_config.get("default_role_id") == default_role, \
                ("Default role is not matching in the response of GET "
                 "/data/api/v1/data/indices/authentication_configurations/docs endpoint for Email login")
            break
    else:
        raise AssertionError("Email authentication configuration is not found in the response of GET "
                             "/data/api/v1/data/indices/authentication_configurations/docs endpoint")


@then('The response body of "GET" "/data/api/v1/data/indices/authentication_configurations/docs" should contain "{active_field}" with "{new_status}" status for Email authentication method')
def verify_email_authentication_active_status(context, active_field, new_status):
    json_response = context.response.json()
    assert "docs" in json_response, \
        "docs is not found in the response of GET /data/api/v1/data/indices/authentication_configurations/docs endpoint"
    expected_status = True if new_status == "true" else False
    for auth_config in json_response["docs"]:
        if auth_config.get("id") == "email":
            assert auth_config.get(active_field) == expected_status, \
                ("Active status is not true in the response of GET "
                 "/data/api/v1/data/indices/authentication_configurations/docs endpoint for Email authentication method")
            break


@then('The response body of "GET" "/data/api/v1/data/indices/authentication_configurations/docs" should contain "{active_field}" with "{new_status}" status for Microsoft authentication method')
def verify_microsoft_authentication_active_status(context, active_field, new_status):
    json_response = context.response.json()
    assert "docs" in json_response, \
        "docs is not found in the response of GET /data/api/v1/data/indices/authentication_configurations/docs endpoint"
    expected_status = True if new_status == "true" else False
    for auth_config in json_response["docs"]:
        if auth_config.get("id") == "microsoft":
            assert auth_config.get(active_field) == expected_status, \
                ("Active status is not true in the response of GET "
                 "/data/api/v1/data/indices/authentication_configurations/docs endpoint for Microsoft authentication method")
            break


@when('I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID')
def post_claims_search_with_date_range_and_org_id(context):
    json_data = {
        "query": {
            "bool": {
                "filter": [
                    {
                        "range": {
                            "source_modified_at": {
                                "gte": context.global_variables['claims_by_date_range_start_date'],
                                "lte": context.global_variables["claims_by_date_range_end_date"]
                            }
                        }
                    },
                    {
                        "term": {
                            "organization_id": context.global_variables["claims_by_date_range_organization_id"]
                        }
                    }
                ]
            }
        },
        "sort": [
            {
                "id": {
                    "order": "asc"
                }
            }
        ],
        "size": 1000
    }
    send_request(context=context, end_point_name="/data/api/v1/data/indices/claims/search", json_payload=json_data,
                 http_method="POST")


@then('The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims')
def claims_returned(context):
    claims_response_json = context.response.json()
    assert ("hits" in claims_response_json and claims_response_json["hits"]["total"]["value"] > 0 and
            "hits" in claims_response_json["hits"] and len(claims_response_json["hits"]["hits"]) > 0), \
        "hits is not found in the response of POST /data/api/v1/data/indices/claims/search endpoint"


@then('The "{operation_type}" of "{kpi_name}" from claims should be matched with the KPI value retrieved from "POST" "{kpi_endpoint}" endpoint with "{kpi_operation_type}" operation for the same date range and organization ID')
def compare_revenue_recollection_rate_summation_with_kpi(context, operation_type, kpi_name, kpi_endpoint,
                                                         kpi_operation_type):
    claims_response_json = context.response.json()
    calculated_value = 0.0
    service_count = 0
    for claim_doc in claims_response_json["hits"]["hits"]:
        claim_details = claim_doc.get("_source", {})
        kpi_value = None
        if kpi_name in ("revenue_recollection_rate", "accounts_receivable", "write_off_ratio"):
            kpi_value = claim_details.get(kpi_name)
        elif kpi_name == "potential_revenue":
            kpi_value = claim_details.get("service_totals", {}).get("potential_amount")
            service_count += len(claim_details.get("services", []))
        if kpi_value is not None:
            calculated_value += float(kpi_value)
    if kpi_name in ("revenue_recollection_rate", "write_off_ratio"):
        calculated_value = calculated_value / 100
    if operation_type == "average":
        if kpi_name == "potential_revenue" and service_count > 0:
            calculated_value = calculated_value / service_count
        else:
            calculated_value = calculated_value / len(claims_response_json["hits"]["hits"])
    assert abs(calculated_value - context.kpi_value) < 0.1, \
        ("{} of {} from claims retrieved from Elastic Search, does not match with the KPI value retrieved from "
         "{} endpoint with operation {}").format(operation_type, kpi_name, kpi_endpoint, kpi_operation_type)


@then('The response body of "GET" "/data/api/v1/data/indices/connections/docs" should contain "docs" parameter')
def verify_docs_in_connections_index_response(context):
    json_response = context.response.json()
    assert "docs" in json_response, \
        "docs is not found in the response of GET /data/api/v1/data/indices/connections/docs endpoint"


@then('The "docs" of "GET" "/data/api/v1/data/indices/connections/docs" response should contain connection ID parameter for each connection document')
def verify_connection_id_in_connections_docs_response(context):
    json_response = context.response.json()
    docs = json_response.get("docs", [])
    for connection_details in docs:
        assert "id" in connection_details, \
            ("id is not found in the response of GET /data/api/v1/data/indices/connections/docs endpoint for document: {}"
             .format(connection_details))


@then('The response body of "GET" "/data/api/v1/data/indices/claims/docs" should contain validation message for the size parameter')
def verify_validation_message_for_size_parameter(context):
    json_response = context.response.json()
    assert "detail" in json_response, \
        ("detail is not found in the response of GET /data/api/v1/data/indices/claims/docs endpoint when size "
         "parameter is invalid")
    assert "loc" in json_response["detail"][0] and "size" in json_response["detail"][0]["loc"], \
        ("Validation message for size parameter is not found in the response of GET "
         "/data/api/v1/data/indices/claims/docs endpoint when size parameter is invalid")
    assert json_response["detail"][0]["msg"] == "Input should be less than or equal to 10000", \
        ("Validation message for size parameter is not correct in the response of GET "
         "/data/api/v1/data/indices/claims/docs endpoint when size parameter is invalid")


@then('The response body of "GET" "/data/api/v1/data/indices/non_existing_index/docs" should contain validation message for non-existent index')
def verify_validation_message_for_non_existent_index(context):
    context.execute_steps('then The response body of "GET" "/data/api/v1/data/indices/invalid_index_name/docs" '
                          'should contain data specified in "{}" json file in the "gateway_service" directory'
                          .format("get_docs_invalid_index_response.json"))


@then('The response body of "GET" "/data/api/v1/data/indices/claims/docs/123456789abcdef" should contain validation message for non-existent document ID')
def verify_validation_message_for_non_existent_doc_id(context):
    context.execute_steps('then The response body of "GET" "/data/api/v1/data/indices/claims/docs/123456789abcdef" '
                          'should contain data specified in "{}" json file in the "gateway_service" directory'
                          .format("get_docs_invalid_doc_id_response.json"))


@then('The response body of "GET" "/data/api/v1/data/indices/tools/docs" should contain ID and name of newly created tool')
def verify_newly_created_tool_in_tools_docs(context):
    json_response = context.response.json()
    docs = json_response.get("docs", [])
    assert len(docs) > 0, "No tools found in the response of GET /data/api/v1/data/indices/tools/docs endpoint"
    for doc in docs:
        assert "id" in doc and "name" in doc, \
            ("ID and name are not found in the response of GET /data/api/v1/data/indices/tools/docs endpoint for document: {}"
             .format(doc))
    assert any(doc.get("id") == context.tool_id and doc.get("name") == context.tool_name
               for doc in docs), \
        ("Newly created tool with ID {} and name {} is not found in the response of GET "
         "/data/api/v1/data/indices/tools/docs endpoint".format(context.tool_id, context.tool_name))


@when('I send a "GET" request to the endpoint "/data/api/v1/data/indices/tools/docs/<doc_id>" with valid tool ID')
def get_tool_details_from_tools_docs(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/data/api/v1/data/indices/tools/docs/{}"'
                          .format(context.tool_id))


@then('The response body of "GET" "/data/api/v1/data/indices/tools/docs/<doc_id>" should contain updated details of api tool')
def verify_updated_tool_details_in_tools_docs(context):
    response_json = context.response.json()
    assert ("properties" in response_json and "name" in response_json["properties"]
            and response_json["properties"]["name"] == context.updated_tool_name), \
        ("Updated tool name {} is not found in the properties of the response of "
         "GET /data/api/v1/data/indices/tools/docs/<doc_id> endpoint for document: {}"
         .format(context.updated_tool_name, response_json))
    api_tool_details = context.tool_details
    api_tool_details_es = response_json["properties"]
    assert ("description" in api_tool_details_es and
            api_tool_details_es["description"] == api_tool_details["description"]), \
        ("Expected 'description' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id> "
         "with updated tool description, but it was not found or did not match.")
    assert "params" in api_tool_details_es and api_tool_details_es["params"] is not None, \
        ("Expected 'params' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
         "but it was not found.")
    assert ("method" in api_tool_details_es["params"] and
            api_tool_details_es["params"]["method"] is not None), \
        ("Expected 'method' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
         "but it was not found.")
    for field in api_tool_details_es["params"]["method"]:
        assert (field in api_tool_details_es["params"]["method"] and
                api_tool_details_es["params"]["method"][field] ==
                api_tool_details["params"]["method"][field]), \
            ("Expected '{}' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
             "but it was not found or did not match.").format(field)
    assert ("uri" in api_tool_details_es["params"] and
            api_tool_details_es["params"]["uri"] is not None), \
        ("Expected 'uri' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
         "but it was not found.")
    for field in api_tool_details_es["params"]["uri"]:
        assert (field in api_tool_details_es["params"]["uri"] and
                api_tool_details_es["params"]["uri"][field] ==
                api_tool_details["params"]["uri"][field]), \
            ("Expected '{}' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
             "but it was not found or did not match.").format(field)
    assert ("body" in api_tool_details_es["params"] and
            api_tool_details_es["params"]["body"] is not None), \
        ("Expected 'body' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
         "but it was not found.")
    assert ("additionalProp1" in api_tool_details_es["params"]["body"] and
            api_tool_details_es["params"]["body"]["additionalProp1"] is not None)
    for field in api_tool_details_es["params"]["body"]["additionalProp1"]:
        assert (field in api_tool_details_es["params"]["body"]["additionalProp1"] and
                api_tool_details_es["params"]["body"]["additionalProp1"][field] ==
                api_tool_details["params"]["body"]["additionalProp1"][field]), \
            ("Expected '{}' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
             "but it was not found or did not match.").format(field)
    assert "type" in api_tool_details_es and api_tool_details_es["type"] == "api", \
        ("Expected 'type' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id> "
         "with value 'api', but it was not found or did not match.")
    assert "metadata" in api_tool_details_es and api_tool_details_es["metadata"] is not None, \
        ("Expected 'metadata' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
         "but it was not found.")
    assert ("version" in api_tool_details["metadata"] and api_tool_details_es["metadata"]["version"] ==
            api_tool_details["metadata"]["version"]), \
        ("Expected 'version' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id> "
         "with updated body value, but it was not found or did not match.")
    assert ("enabled" in api_tool_details["metadata"] and api_tool_details_es["metadata"]["enabled"] ==
            api_tool_details["metadata"]["enabled"]), \
        ("Expected 'enabled' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id> "
         "with updated body value, but it was not found or did not match.")


@then('The response body of "GET" "/data/api/v1/data/indices/tools/docs/<doc_id>" should contain updated details of database tool')
def verify_updated_database_tool_details_in_tools_docs(context):
    response_json = context.response.json()
    assert ("properties" in response_json and "name" in response_json["properties"] and
            response_json["properties"]["name"] == context.updated_tool_name), \
        ("Updated tool name {} is not found in the properties of the response of "
         "GET /data/api/v1/data/indices/tools/docs/<doc_id> endpoint for document: {}"
         .format(context.updated_tool_name, response_json))
    database_tool_details = context.tool_details
    database_tool_details_es = response_json["properties"]
    assert ("description" in database_tool_details_es and database_tool_details_es["description"] ==
            database_tool_details["description"]), \
        ("Expected 'description' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id> "
         "with updated tool description, but it was not found or did not match.")
    assert "params" in database_tool_details_es and database_tool_details_es["params"] is not None, \
        ("Expected 'params' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
         "but it was not found.")
    assert ("from_" in database_tool_details_es["params"] and database_tool_details_es["params"]["from_"] ==
            database_tool_details["params"]["from"]), \
        ("Expected 'from_' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id> "
         "with updated from value, but it was not found or did not match.")
    assert ("from_" in database_tool_details_es["params"] and
            database_tool_details_es["params"]["from_"] is not None), \
        ("Expected 'from_' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
         "but it was not found.")
    for field in database_tool_details_es["params"]["from_"]:
        assert (field in database_tool_details_es["params"]["from_"] and
                database_tool_details_es["params"]["from_"][field] ==
                database_tool_details["params"]["from"][field]), \
            ("Expected '{}' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
             "but it was not found or did not match.").format(field)
    assert ("select" in database_tool_details_es["params"] and
            database_tool_details_es["params"]["select"] is not None), \
        ("Expected 'select' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
         "but it was not found.")
    for field in database_tool_details_es["params"]["select"]:
        assert (field in database_tool_details_es["params"]["select"] and
                database_tool_details_es["params"]["select"][field] ==
                database_tool_details["params"]["select"][field]), \
            ("Expected '{}' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
             "but it was not found or did not match.").format(field)
    assert ("where" in database_tool_details_es["params"] and
            database_tool_details_es["params"]["where"] is not None), \
        ("Expected 'where' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
         "but it was not found.")
    for field in database_tool_details_es["params"]["where"]:
        assert (field in database_tool_details_es["params"]["where"] and
                database_tool_details_es["params"]["where"][field] ==
                database_tool_details["params"]["where"][field]), \
            ("Expected '{}' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
             "but it was not found or did not match.").format(field)
    assert ("limit" in database_tool_details_es["params"] and
            database_tool_details_es["params"]["limit"] is not None), \
        ("Expected 'limit' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
         "but it was not found.")
    for field in database_tool_details_es["params"]["limit"]:
        assert (field in database_tool_details_es["params"]["limit"] and
                database_tool_details_es["params"]["limit"][field] ==
                database_tool_details["params"]["limit"][field]), \
            ("Expected '{}' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
             "but it was not found or did not match.").format(field)
    assert "type" in database_tool_details_es and database_tool_details_es["type"] == "database", \
        ("Expected 'type' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id> "
         "with value 'database', but it was not found or did not match.")
    assert "metadata" in database_tool_details_es and database_tool_details_es["metadata"] is not None, \
        ("Expected 'metadata' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
         "but it was not found.")
    assert ("version" in database_tool_details["metadata"] and database_tool_details_es["metadata"]["version"] ==
            database_tool_details["metadata"]["version"]), \
        ("Expected 'version' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id> "
         "with updated body value, but it was not found or did not match.")
    assert ("enabled" in database_tool_details["metadata"] and database_tool_details_es["metadata"]["enabled"] ==
            database_tool_details["metadata"]["enabled"]), \
        ("Expected 'enabled' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id> "
         "with updated body value, but it was not found or did not match.")


@when('I send a "POST" request to the endpoint "/workflow/api/v1/workflows/compute/denied_claims_remediation" with valid Organization ID and Connection ID')
def send_post_denied_claims_remediation_request(context):
    json_data = load_test_data(test_data_dir="gateway_service", json_file_name="post_denied_claims_remediation.json")
    json_data["org_id"] = context.organization_id
    json_data["connection_id"] = context.connection_id
    send_request(context=context, end_point_name="/workflow/api/v1/workflows/compute/denied_claims_remediation",
                 json_payload=json_data, http_method="POST")


@then('The response body of "POST" "/data/api/v1/workflows/compute/denied_claims_remediation" should contain success message with Execution ID')
def verify_post_denied_claims_remediation_success(context):
    json_response = context.response.json()
    assert "answer" in json_response and "Denied claims remediation pipeline started" in json_response["answer"], \
        ("Success message is not found or does not match in the response of "
         "POST /workflow/api/v1/workflows/compute/denied_claims_remediation.")
    assert "execution_id" in json_response["answer"], \
        ("execution_id is not found in the response of "
         "POST /workflow/api/v1/workflows/compute/denied_claims_remediation.")
    context.global_variables["denied_claims_remediation_execution_id"] = json.loads(json_response["answer"])["execution_id"]


@then('A "GET" request to the endpoint "/data/api/v1/data/indices/executions/docs/<execution_id>" with valid Execution ID should return status code 200 and response body should contain execution for "denied_claims_remediation" workflow with proper Organization ID')
def verify_denied_claims_remediation_execution_in_main_executions_docs(context):
    execution_id = context.global_variables.get("denied_claims_remediation_execution_id")
    assert execution_id is not None, "Execution ID for denied claims remediation is not found in the global variables"
    send_request(context=context, end_point_name="/data/api/v1/data/indices/executions/docs/{}"
                 .format(execution_id), http_method="GET")
    assert context.response.status_code == 200, \
        ("Status code is not 200 for GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint "
         "with valid execution ID for denied claims remediation workflow")
    json_response = context.response.json()
    assert "properties" in json_response, \
        ("properties is not found in the response of "
         "GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint")
    execution_properties = json_response["properties"]
    assert execution_properties.get("pipeline_name") == "denied_claims_remediation", \
        ("pipeline_name property of the execution from response of "
         "GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint does not match.")
    assert execution_properties.get("organization_id") == context.organization_id, \
        ("organization_id property of the execution from response of "
         "GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint does not match with "
         "the Organization ID used in the request body of "
         "POST /workflow/api/v1/workflows/compute/denied_claims_remediation endpoint.")


@then('A "POST" request to the endpoint "/data/api/v1/data/indices/claim_processing/search" with payload with valid Organization ID should return status code 200 and response body should contain at least 1 hit')
def verify_claim_processing_docs_for_denied_claims_remediation(context):
    for _ in range(APIRetry.MAX_CLAIM_RETRIES):
        json_data = load_test_data(test_data_dir="gateway_service",
                                   json_file_name="get_claim_processing_data_by_organization_id.json")
        json_data["query"]["match"]["org_id"] = context.organization_id
        send_request(context=context, end_point_name="/data/api/v1/data/indices/claim_processing/search",
                     json_payload=json_data, http_method="POST")
        assert context.response.status_code == 200, \
            ("Status code is not 200 for POST /data/api/v1/data/indices/claim_processing/search endpoint "
             "with valid Organization ID in the request body")
        json_response = context.response.json()
        if ("hits" in json_response and "total" in json_response["hits"] and
                json_response["hits"]["total"]["value"] < 1):
            time.sleep(APIRetry.RETRY_DELAY)
            continue
        if (json_response["hits"]["total"]["value"] > 0 and "hits" in json_response["hits"] and
                len(json_response["hits"]["hits"]) > 0):
            break
    else:
        raise AssertionError("hits with total value greater than 0 is not found in the response of "
                             "POST /data/api/v1/data/indices/claim_processing/search endpoint for "
                             "Organization ID: {} after {} retries".format(context.organization_id, APIRetry.MAX_CLAIM_RETRIES))
    assert "hits" in json_response and "hits" in json_response["hits"] and len(json_response["hits"]["hits"]) > 0, \
        ("hits with hits array is not found in the response of POST /data/api/v1/data/indices/claim_processing/search "
         "endpoint for Organization ID: {}".format(context.organization_id))


@then('A "POST" request to the endpoint "/data/api/v1/data/indices/master_schema/search" with payload with valid Organization ID should return status code 200 and response body should contain data for at least 1 claim')
def verify_master_schema_data_for_denied_claims_remediation(context):
    for _ in range(APIRetry.MAX_CLAIM_RETRIES):
        json_data = load_test_data(test_data_dir="gateway_service", json_file_name="get_claim_processing_data_by_organization_id.json")
        json_data["query"]["match"]["org_id"] = context.organization_id
        send_request(context=context, end_point_name="/data/api/v1/data/indices/master_schema/search",
                     json_payload=json_data, http_method="POST")
        assert context.response.status_code == 200, \
            ("Status code is not 200 for POST /data/api/v1/data/indices/master_schema/search endpoint "
             "with valid Organization ID in the request body")
        json_response = context.response.json()
        if ("hits" in json_response and "total" in json_response["hits"] and
                json_response["hits"]["total"]["value"] < 1):
            time.sleep(APIRetry.RETRY_DELAY)
            continue
        if (json_response["hits"]["total"]["value"] > 0 and "hits" in json_response["hits"] and
                len(json_response["hits"]["hits"]) > 0):
            break
    else:
        raise AssertionError("hits with total value greater than 0 is not found in the response of "
                             "POST /data/api/v1/data/indices/master_schema/search endpoint for "
                             "Organization ID: {} after {} retries".format(context.organization_id, APIRetry.MAX_CLAIM_RETRIES))
    assert ("hits" in json_response and "hits" in json_response["hits"]
            and len(json_response["hits"]["hits"]) > 0), \
        ("hits with hits array is not found in the response of POST /data/api/v1/data/indices/master_schema/search "
         "endpoint for Organization ID: {}".format(context.organization_id))


@then('A "POST" request to the endpoint "/data/api/v1/data/indices/claims/search" with payload with valid Organization ID should return status code 200 and response body should contain data for at least 1 claim')
def verify_claims_data_for_denied_claims_remediation(context):
    for _ in range(APIRetry.MAX_CLAIM_RETRIES):
        json_data = load_test_data(test_data_dir="gateway_service",
                                   json_file_name="get_claims_by_organization_id.json")
        json_data["query"]["match"]["organization_id"] = context.organization_id
        send_request(context=context, end_point_name="/data/api/v1/data/indices/claims/search",
                     json_payload=json_data, http_method="POST")
        assert context.response.status_code == 200, \
            ("Status code is not 200 for POST /data/api/v1/data/indices/claims/search endpoint with valid "
             "Organization ID in the request body")
        json_response = context.response.json()
        if ("hits" in json_response and "total" in json_response["hits"] and
                json_response["hits"]["total"]["value"] < 1):
            time.sleep(APIRetry.RETRY_DELAY)
            continue
        if (json_response["hits"]["total"]["value"] > 0 and "hits" in json_response["hits"] and
                len(json_response["hits"]["hits"]) > 0):
            break
    else:
        raise AssertionError("hits with total value greater than 0 is not found in the response of "
                             "POST /data/api/v1/data/indices/claims/search endpoint for "
                             "Organization ID: {} after {} retries".format(context.organization_id, APIRetry.MAX_CLAIM_RETRIES))
    assert "hits" in json_response and "hits" in json_response["hits"] and len(json_response["hits"]["hits"]) > 0, \
        ("hits with hits array is not found in the response of POST "
         "/data/api/v1/data/indices/claims/search endpoint for Organization ID: {}".format(context.organization_id))
