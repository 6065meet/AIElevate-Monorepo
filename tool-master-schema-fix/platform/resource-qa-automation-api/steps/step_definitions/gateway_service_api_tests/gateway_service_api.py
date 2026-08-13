# !/usr/bin/python3
"""
Test-cases for the Gateway Service endpoints.
"""
import base64
import json
import time
from datetime import datetime, timezone

from behave import then, when, given

from constants import APIRetry
from helpers.api_requests import send_request
from helpers.json_utility import load_test_data
from helpers.random_string import generate_random_string

invalid_connection_id = "abc"
invalid_non_existent_organization_id = "invalid_id_{}".format(generate_random_string(8))
invalid_non_existent_connection_id = "invalid_id_{}".format(generate_random_string(8))
invalid_non_existent_execution_id = "invalid_id_{}".format(generate_random_string(8))


@given('I have details of newly created connection')
def get_details_of_newly_created_connection(context):
    context.global_variables["connection_details"] = context.payload


@then('The response body of "GET" "/data/api/v1/data/indices/connections/docs" should contain details of the created connection')
def verify_connection_id_in_response(context):
    json_response = context.response_json
    assert json_response.get("docs"), \
        "docs is not found or is empty in the response of GET /data/api/v1/data/indices/connections/docs endpoint"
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
    json_response = context.response_json
    assert json_response.get("indices"), \
        "indices is not found or empty in the response of GET /data/api/v1/data/indices endpoint"
    assert any(partial_index_name in index_name for index_name in json_response["indices"]), \
        "{} index is not found in the response of GET /data/api/v1/data/indices endpoint".format(partial_index_name)


@then('The response body of "GET" "/data/api/v1/data/indices" should contain "{index_name}" index')
def verify_index_in_response(context, index_name):
    json_response = context.response_json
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
def verify_organization_status_as_healthy_get_organizations(context):
    json_response = context.response_json
    assert json_response.get("docs"), \
        "docs is not found or is empty in the response of GET /data/api/v1/data/indices/organizations/docs endpoint"
    assert any(doc.get("status") == "healthy" for doc in json_response["docs"] if doc.get("id") ==
               context.organization_id), \
        ("Organization status is not healthy in the response of GET /data/api/v1/data/indices/organizations/docs "
         "endpoint for a valid organization")


@then('The response body of "GET" "/data/api/v1/data/indices/connections/docs" should contain error as null for the valid connection')
def verify_connection_error_is_null(context):
    json_response = context.response_json
    assert json_response.get("docs"), \
        "docs is not found or is empty in the response of GET /data/api/v1/data/indices/connections/docs endpoint"
    assert any(doc.get("error") is None for doc in json_response["docs"] if doc.get("id") == context.connection_id), \
        ("Connection error is not null in the response of GET /data/api/v1/data/indices/connections/docs endpoint for "
         "a valid organization")


@then('The response body of "GET" "/connection-manager/connections/test-connection/<organization_id>/<connection_id>" should contain error message for errored connection with "{scenario_type}" set')
def verify_connection_error_message_in_test_connection_response(context, scenario_type):
    response_json = context.response_json
    assert response_json.get("detail"), \
        ('Response of "GET" "/connection-manager/connections/test-connection/<organization_id>/<connection_id>" '
         'does not contain "detail" field with proper value in case of payload is supplied with {}.'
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
    json_response = context.response_json
    assert json_response.get("docs"), \
        "docs is not found or is empty in the response of GET /data/api/v1/data/indices/organizations/docs endpoint"
    assert any(doc.get("status") == error_status for doc in json_response["docs"] if doc.get("id") ==
               context.organization_id), \
        ("Organization status is not {} in the response of GET /data/api/v1/data/indices/organizations/docs "
         "endpoint for the organization with errored connection".format(error_status))


@then('The response body of "GET" "/data/api/v1/data/indices/connections/docs" should contain error message for the errored connection with "{scenario_type}" set')
def verify_connection_error_message(context, scenario_type):
    json_response = context.response_json
    assert json_response.get("docs"), \
        "docs is not found or is empty in the response of GET /data/api/v1/data/indices/connections/docs endpoint"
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
    context.global_variables['connection_settings'] = context.response_json


@then('The response body of "GET" "/data/api/v1/data/indices/connection_configurations/docs" should contain connection-settings data same as received from "GET" "/connection-manager/api/v1/connection-settings" endpoint')
def validate_connection_settings(context):
    json_response = context.response_json
    connection_settings = context.global_variables.get('connection_settings')
    assert json_response.get("docs"), \
        ("docs is not found or is empty in the response of "
         "GET /data/api/v1/data/indices/connection_configurations/docs endpoint")
    docs = json_response["docs"]
    assert len(docs) == len(connection_settings), \
        ("Number of connection-settings received from GET '/connection-manager/api/v1/connection-settings' endpoint does not matched with "
         "the number of connection-settings received from GET '/data/api/v1/data/indices/connection_configurations/docs' endpoint")
    for doc in docs:
        if doc["id"] not in [setting["id"] for setting in connection_settings]:
            raise AssertionError("Connection-setting id {} is not found in the response of GET "
                                 "'/connection-manager/api/v1/connection-settings' endpoint".format(doc["id"]))
        for setting in connection_settings:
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
    json_response = context.response_json
    assert ("config" in json_response and
            json_response["config"].get("password") == context.global_variables.get("connection_password")), \
        "Password in the response of POST /connection-manager/api/v1/connections endpoint is not in plain text format"


@then('The response body of "GET" "/connection-manager/api/v1/connections" should contain password in plain text format')
def verify_password_in_get_connections_response(context):
    json_response = context.response_json
    assert json_response.get("connections"), \
        "connections is not found or is empty in the response of GET /connection-manager/api/v1/connections endpoint"
    assert any(con.get("config", {}).get("password") == context.global_variables.get("connection_password")
               for con in json_response["connections"] if con.get("id") == context.connection_id), \
        "Password in the response of GET /connection-manager/api/v1/connections endpoint is not in plain text format"


@when('I send a "GET" request to the endpoint "/connection-manager/api/v1/connections/<id>" with valid Connection id')
def get_connection_by_id(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/connection-manager/api/v1/connections/{}"'
                          .format(context.connection_id))


@then('The response body of "GET" "/connection-manager/api/v1/connections/<id>" should contain password in plain text format')
def verify_password_in_get_connection_by_id_response(context):
    json_response = context.response_json
    assert ("config" in json_response and
            json_response["config"].get("password") == context.global_variables.get("connection_password")), \
        ("Password in the response of GET /connection-manager/api/v1/connections/<id> endpoint is not "
         "in plain text format")


@then('The response body of "GET" "/data/api/v1/data/indices/connections/docs" should not contain password in plain text format')
def verify_password_not_in_data_service_response(context):
    connection_found = False
    json_response = context.response_json
    assert json_response.get("docs"), \
        "docs is not found in the response of GET /data/api/v1/data/indices/connections/docs endpoint"
    for connection in json_response["docs"]:
        if connection["id"] == context.connection_id:
            connection_found = True
            assert connection.get("config", {}).get("password") != context.global_variables.get("connection_password"), \
                "Password in the response of GET /data/api/v1/data/indices/connections/docs endpoint is in plain text format"
    assert connection_found, ("Connection id {} is not found in the response of "
                              "GET /data/api/v1/data/indices/connections/docs endpoint".format(context.connection_id))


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
    json_response = context.response_json
    assert ("config" in json_response and
            json_response["config"].get("password") == context.global_variables.get("connection_password")), \
        ("Password in the response of PUT /connection-manager/api/v1/connections/<id> endpoint is not in "
         "plain text format")


@given('I have password of connection of newly created organization')
def get_password_of_newly_created_connection_of_organization(context):
    context.global_variables["connection_password"] = base64.b64decode(
        context.connection_password.encode('utf-8')).decode()


@then('The response body of "GET" "/data/api/v1/data/indices" should contain indices with main_ or . prefix')
def validate_index_name(context):
    json_response = context.response_json
    assert json_response.get("indices"), \
        "indices is not found or is empty in the response of GET /data/api/v1/data/indices endpoint"
    failed_indices = []
    for index_name in json_response["indices"]:
        if index_name != "execution_logs" and not (index_name.startswith(("main_", "."))):
            failed_indices.append(index_name)
    assert not failed_indices, "Index names {} do not start with main_ or . prefix".format(str(failed_indices))


@then('The response body of "GET" "/data/api/v1/data/indices" should not contain "{index_name}" index')
def verify_index_not_in_response(context, index_name):
    json_response = context.response_json
    assert "indices" in json_response, \
        "indices is not found in the response of GET /data/api/v1/data/indices endpoint"
    assert index_name not in json_response["indices"], \
        "{} index is found in the response of GET /data/api/v1/data/indices endpoint".format(index_name)


@then('The response body of "GET" "/data/api/v1/data/indices" has index starts with "main_claims_v" name')
def verify_index_starts_with_main_claims_v(context):
    json_response = context.response_json
    assert json_response.get("indices"), \
        "indices is not found or is empty in the response of GET /data/api/v1/data/indices endpoint"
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


@then('The response body of "GET" "/data/api/v1/data/indices/<main_claims_index_name>/docs" should return 10 or less claims')
def verify_ten_claims_in_response(context):
    json_response = context.response_json
    assert json_response.get("docs"), \
        "docs is not found in the response of GET /data/api/v1/data/indices/<main_claims_index_name>/docs endpoint"
    assert len(json_response["docs"]) <= 10, \
        "The number of docs returned is not less than or equal to 10 in the response of GET " \
        "/data/api/v1/data/indices/<main_claims_index_name>/docs endpoint"
    context.global_variables["main_claims_list"] = json_response["docs"]


@then('The response body of "GET" "/data/api/v1/data/indices/claims/docs" should return 10 or less claims')
def verify_ten_claims_in_claims_index_response(context):
    json_response = context.response_json
    assert json_response.get("docs"), \
        "docs is not found in the response of GET /data/api/v1/data/indices/claims/docs endpoint"
    assert len(json_response["docs"]) <= 10, \
        ("The number of docs returned is not less than or equal to 10 in the response of GET "
         "/data/api/v1/data/indices/claims/docs endpoint")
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
    json_response = context.response_json
    assert json_response.get("mapping"), \
        ("mapping is not found or it is empty in the response of "
         "GET /data/api/v1/data/indices/<main_claims_index_name>/mapping endpoint")
    context.global_variables["main_claims_mapping"] = json_response["mapping"]


@then('The response body of "GET" "/data/api/v1/data/indices/claims/mapping" should return claim mapping')
def verify_claims_index_mapping_in_response(context):
    json_response = context.response_json
    assert json_response.get("mapping"), \
        "mapping is not found or it is empty in the response of GET /data/api/v1/data/indices/claims/mapping endpoint"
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
    json_response = context.response_json
    assert json_response.get("docs"), \
        "docs is not found or is empty in the response of GET /data/api/v1/data/indices/organizations/docs endpoint"
    expected_value = claim_notes_value.lower() == "true"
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
    json_response = context.response_json
    assert json_response.get("docs"), \
        "docs is not found or is empty in the response of GET /data/api/v1/data/indices/authentication_configurations/docs endpoint"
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
    json_response = context.response_json
    assert json_response.get("docs"), \
        "docs is not found or is empty in the response of GET /data/api/v1/data/indices/authentication_configurations/docs endpoint"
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
                    ("description property of the Microsoft authentication configuration from data service "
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


@then('The authentication configurations for Email login retrieved from "GET" "/data/api/v1/data/indices/authentication_configurations/docs" should matched with the response of "GET" "/auth/email" call')
def verify_email_auth_configurations(context):
    json_response = context.response_json
    assert json_response.get("docs"), \
        "docs is not found or is empty in the response of GET /data/api/v1/data/indices/authentication_configurations/docs endpoint"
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
                    ("description property of the Email authentication configuration from data service "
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
    json_response = context.response_json
    assert json_response.get("docs"), \
        "docs is not found or is empty in the response of GET /data/api/v1/data/indices/authentication_configurations/docs endpoint"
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
    json_response = context.response_json
    assert json_response.get("docs"), \
        "docs is not found or is empty in the response of GET /data/api/v1/data/indices/authentication_configurations/docs endpoint"
    expected_status = new_status.lower() == "true"
    for auth_config in json_response["docs"]:
        if auth_config.get("id") == "email":
            assert auth_config.get(active_field) == expected_status, \
                ("Active status is not true in the response of GET "
                 "/data/api/v1/data/indices/authentication_configurations/docs endpoint for Email authentication method")
            break


@then('The response body of "GET" "/data/api/v1/data/indices/authentication_configurations/docs" should contain "{active_field}" with "{new_status}" status for Microsoft authentication method')
def verify_microsoft_authentication_active_status(context, active_field, new_status):
    json_response = context.response_json
    assert json_response.get("docs"), \
        "docs is not found or is empty in the response of GET /data/api/v1/data/indices/authentication_configurations/docs endpoint"
    expected_status = new_status.lower() == "true"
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
    claims_response_json = context.response_json
    assert ("hits" in claims_response_json and claims_response_json["hits"]["total"]["value"] > 0 and
            "hits" in claims_response_json["hits"] and len(claims_response_json["hits"]["hits"]) > 0), \
        "hits is not found in the response of POST /data/api/v1/data/indices/claims/search endpoint"


@then('The "{operation_type}" of "{kpi_name}" from claims should be matched with the KPI value retrieved from "POST" "{kpi_endpoint}" endpoint with "{kpi_operation_type}" operation for the same date range and organization ID')
def compare_revenue_recollection_rate_summation_with_kpi(context, operation_type, kpi_name, kpi_endpoint,
                                                         kpi_operation_type):
    claims_response_json = context.response_json
    calculated_value = 0.0
    service_count = 0
    assert ("hits" in claims_response_json and claims_response_json["hits"]["total"]["value"] > 0 and
            "hits" in claims_response_json["hits"] and len(claims_response_json["hits"]["hits"]) > 0), \
        "hits is not found in the response of POST /data/api/v1/data/indices/claims/search endpoint"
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
    json_response = context.response_json
    assert "docs" in json_response, \
        "docs is not found in the response of GET /data/api/v1/data/indices/connections/docs endpoint"


@then('The "docs" of "GET" "/data/api/v1/data/indices/connections/docs" response should contain connection ID parameter for each connection document')
def verify_connection_id_in_connections_docs_response(context):
    json_response = context.response_json
    assert json_response.get("docs"), \
        "docs is not found or is empty in the response of GET /data/api/v1/data/indices/connections/docs endpoint"
    docs = json_response.get("docs")
    for connection_details in docs:
        assert "id" in connection_details, \
            ("id is not found in the response of GET /data/api/v1/data/indices/connections/docs endpoint for document: {}"
             .format(connection_details))


@then('The response body of "GET" "/data/api/v1/data/indices/claims/docs" should contain validation message for the size parameter')
def verify_validation_message_for_size_parameter(context):
    json_response = context.response_json
    assert json_response.get("detail"), \
        ("detail is not found or is empty in the response of GET /data/api/v1/data/indices/claims/docs endpoint "
         "when size parameter is invalid")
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
    json_response = context.response_json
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
    response_json = context.response_json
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
            api_tool_details_es["params"]["body"]["additionalProp1"] is not None), \
        ("Expected 'additionalProp1' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
         "but it was not found.")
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
    response_json = context.response_json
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


@then('The response body of "GET" "/data/api/v1/data/indices/tools/docs/<doc_id>" should contain updated fields of api tool')
def verify_updated_fields_of_api_tool_in_tools_docs(context):
    response_json = context.response_json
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


@then('The response body of "GET" "/data/api/v1/data/indices/tools/docs/<doc_id>" should contain non-updated fields with existing values for api tool')
def verify_non_updated_fields_of_api_tool_in_tools_docs(context):
    response_json = context.response_json
    api_tool_details = context.mcp_tool_details
    api_tool_details_es = response_json["properties"]
    assert ("body" in api_tool_details_es["params"] and
            api_tool_details_es["params"]["body"] is not None), \
        ("Expected 'body' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
         "but it was not found.")
    assert ("additionalProp1" in api_tool_details_es["params"]["body"] and
            api_tool_details_es["params"]["body"]["additionalProp1"] is not None), \
        ("Expected 'additionalProp1' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
         "but it was not found.")
    for field in api_tool_details_es["params"]["body"]["additionalProp1"]:
        assert (field in api_tool_details_es["params"]["body"]["additionalProp1"] and
                api_tool_details_es["params"]["body"]["additionalProp1"][field] ==
                api_tool_details["params"]["body"]["additionalProp1"][field]), \
            ("Expected '{}' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
             "but it was not found or did not match with an existing value.").format(field)


@then('The response body of "GET" "/data/api/v1/data/indices/tools/docs/<doc_id>" should contain updated fields of database tool')
def verify_updated_fields_of_database_tool_in_tools_docs(context):
    response_json = context.response_json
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
    assert ("from_" in database_tool_details_es["params"] and
            database_tool_details_es["params"]["from_"] is not None), \
        ("Expected 'from_' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
         "but it was not found.")
    assert ("from_" in database_tool_details_es["params"] and database_tool_details_es["params"]["from_"] ==
            database_tool_details["params"]["from"]), \
        ("Expected 'from_' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id> "
         "with updated from value, but it was not found or did not match.")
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


@then('The response body of "GET" "/data/api/v1/data/indices/tools/docs/<doc_id>" should contain non-updated fields with existing values for database tool')
def verify_non_updated_fields_of_database_tool_in_tools_docs(context):
    response_json = context.response_json
    database_tool_details = context.mcp_tool_details
    database_tool_details_es = response_json["properties"]
    assert ("where" in database_tool_details_es["params"] and
            database_tool_details_es["params"]["where"] is not None), \
        ("Expected 'where' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
         "but it was not found.")
    for field in database_tool_details_es["params"]["where"]:
        assert (field in database_tool_details_es["params"]["where"] and
                database_tool_details_es["params"]["where"][field] ==
                database_tool_details["params"]["where"][field]), \
            ("Expected '{}' in response body of GET /data/api/v1/data/indices/tools/docs/<doc_id>, "
             "but it was not found or did not match with an existing value").format(field)


@then('The response body of "{endpoint}" should contain validation message')
def validate_tools_bulk_response(context, endpoint):
    response_json = context.response_json
    assert response_json.get("detail"), \
        ('Response of {} endpoint does not contain "detail" field with proper value in case of invalid payload '
         'supplied.'.format(endpoint))
    validation_message_appears = 0
    for detail in response_json["detail"]:
        if detail["type"] == "value_error" and "msg" in detail:
            assert detail["msg"] == "Value error, Missing required 'type' or 'params' field.", \
                "Validation message is incorrect for MCP tools added in bulk."
            validation_message_appears += 1
    assert validation_message_appears, "Validation message did not appear for the {} endpoint for the bulk payload."


@then('The response body of "GET" "/data/api/v1/data/indices/tools/docs" should not contain detail of "{scenario_type}" in bulk')
def validate_tools_bulk_in_tools_index(context, scenario_type):
    json_response = context.response_json
    mcp_tools_bulk_name_list = context.mcp_tools_bulk_name_list
    docs = json_response.get("docs", [])
    for mcp_tool_name in mcp_tools_bulk_name_list:
        assert not any(doc.get("docs", {}).get("name") == mcp_tool_name for doc in docs), \
            ("{} in bulk with name {} is found in the response of GET /data/api/v1/data/indices/tools/docs endpoint."
             .format(scenario_type, mcp_tool_name))


@when('I send a "POST" request to the endpoint "/data/api/v1/sql/run" with valid payload to run SQL query on a valid SQL connection')
def send_request_run_sql_run_valid(context):
    json_data = load_test_data(test_data_dir="data_service", json_file_name="sql_run_request_success.json")
    json_data["connection_id"] = context.connection_id
    send_request(context, end_point_name="/data/api/v1/sql/run", json_payload=json_data, http_method="POST")


@then('The response body of "POST" "/data/api/v1/sql/run" should contain details')
def verify_response_run_sql_run_valid(context):
    response_json = context.response_json
    assert "rowcount" in response_json and response_json["rowcount"] == 1, \
        'Response of "POST" "/data/api/v1/sql/run" endpoint does not contain "rowcount" field with value 1.'
    assert "rows" in response_json and isinstance(response_json["rows"], list) and len(response_json["rows"]) == 1, \
        ('Response of "POST" "/data/api/v1/sql/run" endpoint does not contain "rows" field with a list of '
         'rows containing 1 row.')


@then('The response body of "GET" "/data/api/v1/data/indices/plan_mappings/mapping" should contain "mappings" object')
def verify_plan_mappings_response(context):
    json_response = context.response_json
    assert json_response.get("mapping"), \
        ("mapping is not found or it is empty in the response of "
         "GET /data/api/v1/data/indices/plan_mappings/mapping endpoint")


@when('I send a "PUT" request to the endpoint "/claim/api/v1/claims" to update service line of an existing mock claim')
def send_put_request_to_update_service_line_of_claim(context):
    claim_id = context.mock_claim_id_list[0]
    assert claim_id is not None, "Claim ID for mock claim is not found."
    json_data = load_test_data(test_data_dir="gateway_service", json_file_name="update_claim_service_request_mock_data.json")
    json_data["id"] = claim_id
    json_data["organization_id"] = context.organization_id
    send_request(context=context, end_point_name="/claim/api/v1/claims", json_payload=json_data, http_method="PUT")


@when('I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_services/search" with proper Organization ID and existing mock claim ID')
def get_claim_services_by_existing_mock_claim_id(context):
    claim_id = context.mock_claim_id_list[0]
    assert claim_id is not None, "Claim ID for mock claim is not found."
    json_data = load_test_data(test_data_dir="gateway_service",
                               json_file_name="get_claim_services_by_organization_id_and_claim_id.json")
    for query in json_data["query"]["bool"]["must"]:
        if "term" in query and "organization_id" in query["term"]:
            query["term"]["organization_id"] = context.organization_id
        elif "term" in query and "claim_id" in query["term"]:
            query["term"]["claim_id"] = claim_id
    send_request(context=context, end_point_name="/data/api/v1/data/indices/claim_services/search", json_payload=json_data, http_method="POST")


@then('The response body of "POST" "/data/api/v1/data/indices/claim_services/search" should contain updated service line details')
def validate_service_line_of_claim_updated(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"])) > 0, \
        ("No claim services data is found in the response of POST /data/api/v1/data/indices/claim_services/search "
         "endpoint for existing mock claim ID and Organization ID.")
    claim_service_data = json_response.get("hits", {}).get("hits", [])
    claim_data = load_test_data(test_data_dir="gateway_service",
                                json_file_name="update_claim_service_request_mock_data.json")
    assert "payment" in claim_service_data[0]["_source"] and "payment" in claim_data["services"][0], \
        ("'payment' field is not found in the claim service data from response of POST "
         "/data/api/v1/data/indices/claim_services/search endpoint or in the test data for existing mock claim ID "
         "and Organization ID.")
    assert claim_service_data[0]["_source"]["payment"] == claim_data["services"][0]["payment"], \
        ("'payment' field value in the claim service data from response of POST "
         "/data/api/v1/data/indices/claim_services/search endpoint does not match the expected value.")
    assert ("amount" in claim_service_data[0]["_source"]["adjustments"][0] and
            "amount" in claim_data["services"][0]["adjustments"][0]), \
        ("'amount' field is not found in the payment data of claim service data from response of POST "
         "/data/api/v1/data/indices/claim_services/search endpoint or in the test data "
         "for existing mock claim ID and Organization ID.")
    assert (claim_service_data[0]["_source"]["adjustments"][0]["amount"] ==
            claim_data["services"][0]["adjustments"][0]["amount"]), \
        ("'amount' field value in the payment data of claim service data from response of POST "
         "/data/api/v1/data/indices/claim_services/search endpoint does not match the expected value.")
    assert ("carcs" in claim_service_data[0]["_source"]["adjustments"][0] and
            "carcs" in claim_data["services"][0]["adjustments"][0]), \
        ("'carcs' field is not found in the payment data of claim service data from response of POST "
         "/data/api/v1/data/indices/claim_services/search endpoint or in the test data for "
         "existing mock claim ID and Organization ID.")
    assert (claim_service_data[0]["_source"]["adjustments"][0]["carcs"][0]["amount"] ==
            claim_data["services"][0]["adjustments"][0]["carcs"][0]["amount"]), \
        ("'carcs' field value in the payment data of claim service data from response of POST "
         "/data/api/v1/data/indices/claim_services/search endpoint does not match the expected value.")


@when('I send a "PUT" request to the endpoint "/claim/api/v1/claims" to update encounter of an existing mock claim')
def send_put_request_to_update_encounter_of_claim(context):
    claim_id = context.mock_claim_id_list[0]
    assert claim_id is not None, "Claim ID for mock claim is not found."
    json_data = load_test_data(test_data_dir="gateway_service", json_file_name="update_claim_encounter_request_mock_data.json")
    json_data["id"] = claim_id
    json_data["organization_id"] = context.organization_id
    send_request(context=context, end_point_name="/claim/api/v1/claims", json_payload=json_data, http_method="PUT")


@when('I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_encounters/search" with proper Organization ID and existing mock claim ID')
def get_claim_encounter_by_existing_mock_claim_id(context):
    claim_id = context.mock_claim_id_list[0]
    assert claim_id is not None, "Claim ID for mock claim is not found."
    json_data = load_test_data(test_data_dir="gateway_service",
                               json_file_name="get_claim_encounters_by_organization_id_and_claim_id.json")
    for query in json_data["query"]["bool"]["must"]:
        if "term" in query and "organization_id" in query["term"]:
            query["term"]["organization_id"] = context.organization_id
        elif "term" in query and "claim_id" in query["term"]:
            query["term"]["claim_id"] = claim_id
    send_request(context=context, end_point_name="/data/api/v1/data/indices/claim_encounters/search", json_payload=json_data, http_method="POST")


@then('The response body of "POST" "/data/api/v1/data/indices/claim_encounters/search" should contain updated encounter details')
def validate_encounter_details_of_claim_updated(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"])) > 0, \
        ("No claim encounter data is found in the response of POST /data/api/v1/data/indices/claim_encounters/search "
         "endpoint for existing mock claim ID and Organization ID.")
    claim_encounter_data = json_response.get("hits", {}).get("hits", [])
    claim_data = load_test_data(test_data_dir="gateway_service",
                                json_file_name="update_claim_encounter_request_mock_data.json")
    assert "service_totals" in claim_encounter_data[0]["_source"] and "service_totals" in claim_data, \
        ("'service_totals' field is not found in the claim encounter data from response of POST "
         "/data/api/v1/data/indices/claim_encounters/search endpoint or in the test data for existing mock claim ID "
         "and Organization ID.")
    assert claim_encounter_data[0]["_source"]["service_totals"] == claim_data["service_totals"], \
        ("'service_totals' field value in the claim encounter data from response of POST "
         "/data/api/v1/data/indices/claim_encounters/search endpoint does not match the expected value.")


@when('I send a "PUT" request to the endpoint "/claim/api/v1/claims" to add a service line to an existing mock claim')
def send_put_request_to_add_service_line_of_claim(context):
    claim_id = context.mock_claim_id_list[0]
    assert claim_id is not None, "Claim ID for mock claim is not found."
    json_data = load_test_data(test_data_dir="gateway_service", json_file_name="update_claim_add_service_line_request_mock_data.json")
    json_data["id"] = claim_id
    json_data["organization_id"] = context.organization_id
    send_request(context=context, end_point_name="/claim/api/v1/claims", json_payload=json_data, http_method="PUT")


@then('The response body of "POST" "/data/api/v1/data/indices/claim_services/search" should contain details of service line added')
def validate_service_line_added_in_existing_claim(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"])) > 0, \
        ("No claim services data is found in the response of POST /data/api/v1/data/indices/claim_services/search "
         "endpoint for existing mock claim ID and Organization ID.")
    claim_service_data = json_response.get("hits", {}).get("hits", [])
    claim_data = load_test_data(test_data_dir="gateway_service",
                                json_file_name="update_claim_add_service_line_request_mock_data.json")
    assert len(claim_service_data) == len(claim_data["services"]), \
        ("Number of claim services in the response of POST /data/api/v1/data/indices/claim_services/search endpoint "
         "does not match the expected number from test data for existing mock claim ID and Organization ID.")
    for service_line in claim_service_data:
        assert "id" in service_line["_source"] and service_line["_source"]["id"] is not None, \
            ("'id' field is not found in a claim service data from response of POST "
             "/data/api/v1/data/indices/claim_services/search endpoint for existing mock claim ID and Organization ID.")
        assert any(service_line["_source"]["id"] == service["id"] for service in claim_data["services"]), \
            ("Claim service line with id {} in the response of POST /data/api/v1/data/indices/claim_services/search "
             "endpoint is not found in the test data for existing mock claim ID and Organization ID."
             .format(service_line["_source"]["id"]))


@when('I send a "PUT" request to the endpoint "/claim/api/v1/claims" to add a mock claim with service line and encounter details')
def send_put_request_to_add_claim_with_service_line(context):
    json_data = load_test_data(test_data_dir="gateway_service", json_file_name="upsert_claim_with_service_lines_and_encounter_request_mock_data.json")
    json_data["organization_id"] = context.organization_id
    send_request(context=context, end_point_name="/claim/api/v1/claims", json_payload=json_data, http_method="PUT")


@when('I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_services/search" with proper Organization ID and newly added mock claim claim ID')
def get_claim_service_by_new_mock_claim_id(context):
    json_data = load_test_data(test_data_dir="gateway_service", json_file_name="upsert_claim_with_service_lines_and_encounter_request_mock_data.json")
    claim_id = json_data["id"]
    assert claim_id is not None, "Claim ID for mock claim is not found."
    json_data = load_test_data(test_data_dir="gateway_service", json_file_name="get_claim_services_by_organization_id_and_claim_id.json")
    for query in json_data["query"]["bool"]["must"]:
        if "term" in query and "organization_id" in query["term"]:
            query["term"]["organization_id"] = context.organization_id
        elif "term" in query and "claim_id" in query["term"]:
            query["term"]["claim_id"] = claim_id
    send_request(context=context, end_point_name="/data/api/v1/data/indices/claim_services/search", json_payload=json_data, http_method="POST")


@then('The response body of "POST" "/data/api/v1/data/indices/claim_services/search" should contain details of service line which is added with mock claim')
def validate_service_line_added_by_new_mock_claim(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"])) > 0, \
        ("No claim services data is found in the response of POST /data/api/v1/data/indices/claim_services/search "
         "endpoint for existing mock claim ID and Organization ID.")
    claim_service_data = json_response.get("hits", {}).get("hits", [])
    claim_data = load_test_data(test_data_dir="gateway_service",
                                json_file_name="upsert_claim_with_service_lines_and_encounter_request_mock_data.json")
    assert len(claim_service_data) == len(claim_data["services"]) == 1, \
        ("Number of claim services in the response of POST /data/api/v1/data/indices/claim_services/search endpoint "
         "does not match the expected number from test data for existing mock claim ID and Organization ID.")
    assert "id" in claim_service_data[0]["_source"] and claim_service_data[0]["_source"]["id"] is not None, \
        ("'id' field is not found in a claim service data from response of POST "
         "/data/api/v1/data/indices/claim_services/search endpoint for existing mock claim ID and Organization ID.")
    assert claim_service_data[0]["_source"]["id"] == claim_data["services"][0]["id"], \
        ("Claim service line with id {} in the response of POST /data/api/v1/data/indices/claim_services/search "
         "endpoint is not found in the test data for existing mock claim ID and Organization ID."
         .format(claim_service_data[0]["_source"]["id"]))


@when('I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_encounters/search" with proper Organization ID and newly added mock claim claim ID')
def get_claim_encounter_by_new_mock_claim_id(context):
    json_data = load_test_data(test_data_dir="gateway_service", json_file_name="upsert_claim_with_service_lines_and_encounter_request_mock_data.json")
    claim_id = json_data["id"]
    assert claim_id is not None, "Claim ID for mock claim is not found."
    json_data = load_test_data(test_data_dir="gateway_service", json_file_name="get_claim_encounters_by_organization_id_and_claim_id.json")
    for query in json_data["query"]["bool"]["must"]:
        if "term" in query and "organization_id" in query["term"]:
            query["term"]["organization_id"] = context.organization_id
        elif "term" in query and "claim_id" in query["term"]:
            query["term"]["claim_id"] = claim_id
    send_request(context=context, end_point_name="/data/api/v1/data/indices/claim_encounters/search", json_payload=json_data, http_method="POST")


@then('The response body of "POST" "/data/api/v1/data/indices/claim_encounters/search" should contain details of encounter which is added with mock claim')
def validate_encounter_added_by_new_mock_claim(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"])) > 0, \
        ("No claim encounter data is found in the response of POST /data/api/v1/data/indices/claim_encounters/search "
         "endpoint for existing mock claim ID and Organization ID.")
    claim_encounter_data = json_response.get("hits", {}).get("hits", [])
    claim_data = load_test_data(test_data_dir="gateway_service",
                                json_file_name="upsert_claim_with_service_lines_and_encounter_request_mock_data.json")
    assert "id" in claim_encounter_data[0]["_source"] and claim_encounter_data[0]["_source"]["id"] is not None, \
        ("'id' field is not found in a claim encounter data from response of POST "
         "/data/api/v1/data/indices/claim_encounters/search endpoint for existing mock claim ID and Organization ID.")
    assert claim_encounter_data[0]["_source"]["id"] == claim_data["encounter"]["id"], \
        ("Claim encounter with id {} in the response of POST /data/api/v1/data/indices/claim_encounters/search "
         "endpoint is not found in the test data for existing mock claim ID and Organization ID."
         .format(claim_encounter_data[0]["_source"]["id"]))


@then('The response body of "POST" "/data/api/v1/data/indices/claim_services/search" should contain service line ID of the mock claim queried')
def validate_service_line_id_mock_claim(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"])) > 0, \
        ("No claim services data is found in the response of POST /data/api/v1/data/indices/claim_services/search "
         "endpoint for existing mock claim ID and Organization ID.")
    claim_service_data = json_response.get("hits", {}).get("hits", [])
    json_file_names = ["upsert_claim_request_mock_data_01.json", "upsert_claim_request_mock_data_02.json",
                       "upsert_claim_request_mock_data_03.json"]
    claim_data = {}
    for json_file in json_file_names:
        claim_data = load_test_data(test_data_dir="gateway_service", json_file_name=json_file)
        if claim_data.get("id", "") == context.mock_claim_id_list[0]:
            break
    assert claim_data, "Test data for mock claim with ID {} is not found.".format(context.mock_claim_id_list[0])
    claim_service_id = claim_data["services"][0]["id"]
    assert len(claim_service_data) == len(claim_data["services"]) == 1, \
        ("Number of claim services in the response of POST /data/api/v1/data/indices/claim_services/search endpoint "
         "does not match the expected number from test data for existing mock claim ID and Organization ID.")
    assert "id" in claim_service_data[0]["_source"] and claim_service_data[0]["_source"]["id"] is not None, \
        ("'id' field is not found in a claim service data from response of POST "
         "/data/api/v1/data/indices/claim_services/search endpoint for existing mock claim ID and Organization ID.")
    assert claim_service_data[0]["_source"]["id"] == claim_service_id, \
        ("Claim service line with id {} in the response of POST /data/api/v1/data/indices/claim_services/search "
         "endpoint is not found in the test data for existing mock claim ID and Organization ID."
         .format(claim_service_data[0]["_source"]["id"]))


@then('The response body of "POST" "/data/api/v1/data/indices/claim_encounters/search" should encounter ID of the mock claim queried')
def validate_encounter_id_mock_claim(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"])) > 0, \
        ("No claim encounter data is found in the response of POST /data/api/v1/data/indices/claim_encounters/search "
         "endpoint for existing mock claim ID and Organization ID.")
    claim_encounter_data = json_response.get("hits", {}).get("hits", [])
    json_file_names = ["upsert_claim_request_mock_data_01.json", "upsert_claim_request_mock_data_02.json",
                       "upsert_claim_request_mock_data_03.json"]
    claim_data = {}
    for json_file in json_file_names:
        claim_data = load_test_data(test_data_dir="gateway_service", json_file_name=json_file)
        if claim_data.get("id", "") == context.mock_claim_id_list[0]:
            break
    assert claim_data, "Test data for mock claim with ID {} is not found.".format(context.mock_claim_id_list[0])
    claim_encounter_id = claim_data["encounter"]["id"]
    assert "id" in claim_encounter_data[0]["_source"] and claim_encounter_data[0]["_source"]["id"] is not None, \
        ("'id' field is not found in a claim encounter data from response of POST "
         "/data/api/v1/data/indices/claim_encounters/search endpoint for existing mock claim ID and Organization ID.")
    assert claim_encounter_data[0]["_source"]["id"] == claim_encounter_id, \
        ("Claim encounter with id {} in the response of POST /data/api/v1/data/indices/claim_encounters/search "
         "endpoint is not found in the test data for existing mock claim ID and Organization ID."
         .format(claim_encounter_data[0]["_source"]["id"]))


@when('I send a "PUT" request to the endpoint "/claim/api/v1/claims" to upsert a duplicate mock claim with a service line and encounter details')
def send_put_request_to_upsert_duplicate_mock_claim(context):
    json_data = load_test_data(test_data_dir="gateway_service",
                               json_file_name="upsert_claim_request_mock_data_01.json")
    json_data["organization_id"] = context.organization_id
    context.global_variables["duplicate_claim_id"] = json_data["id"]
    send_request(context=context, end_point_name="/claim/api/v1/claims", json_payload=json_data, http_method="PUT")


@when('I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_services/search" with proper Organization ID and the mock claim ID')
def get_claim_service_line_by_mock_claim_id(context):
    claim_id = context.global_variables.get("duplicate_claim_id")
    assert claim_id is not None, "Claim ID for upserted mock claim is not found in the global variables."
    json_data = load_test_data(test_data_dir="gateway_service",
                               json_file_name="get_claim_services_by_organization_id_and_claim_id.json")
    for query in json_data["query"]["bool"]["must"]:
        if "term" in query and "organization_id" in query["term"]:
            query["term"]["organization_id"] = context.organization_id
        elif "term" in query and "claim_id" in query["term"]:
            query["term"]["claim_id"] = claim_id
    send_request(context=context, end_point_name="/data/api/v1/data/indices/claim_services/search",
                 json_payload=json_data, http_method="POST")


@then('The response body of "POST" "/data/api/v1/data/indices/claim_services/search" should contain one document for the the mock claim queried')
def validate_claim_service_details_of_duplicate_mock_claim(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"])) == 1, \
        ("Number of claim services data in the response of POST /data/api/v1/data/indices/claim_services/search "
         "endpoint is not 1 for the duplicate mock claim upserted.")


@when('I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_encounters/search" with proper Organization ID and the mock claim ID')
def get_claim_encounter_by_mock_claim_id(context):
    claim_id = context.global_variables.get("duplicate_claim_id")
    assert claim_id is not None, "Claim ID for upserted mock claim is not found in the global variables."
    json_data = load_test_data(test_data_dir="gateway_service",
                               json_file_name="get_claim_encounters_by_organization_id_and_claim_id.json")
    for query in json_data["query"]["bool"]["must"]:
        if "term" in query and "organization_id" in query["term"]:
            query["term"]["organization_id"] = context.organization_id
        elif "term" in query and "claim_id" in query["term"]:
            query["term"]["claim_id"] = claim_id
    send_request(context=context, end_point_name="/data/api/v1/data/indices/claim_encounters/search",
                 json_payload=json_data, http_method="POST")


@then('The response body of "POST" "/data/api/v1/data/indices/claim_encounters/search" should contain one document for the the mock claim queried')
def validate_claim_encounter_details_of_duplicate_mock_claim(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"])) == 1, \
        ("Number of claim services data in the response of POST /data/api/v1/data/indices/claim_encounters/search "
         "endpoint is not 1 for the duplicate mock claim upserted.")


@when('I send a "PUT" request to the endpoint "/claim/api/v1/claims" to add a mock claim with service lines and encounter details')
def send_put_request_to_upsert_mock_claim_multiple_service_lines(context):
    json_data = load_test_data(
        test_data_dir="gateway_service",
        json_file_name="upsert_claim_with_multiple_service_lines_and_encounter_request_mock_data.json")
    json_data["organization_id"] = context.organization_id
    context.global_variables["upserted_claim_id"] = json_data["id"]
    send_request(context=context, end_point_name="/claim/api/v1/claims", json_payload=json_data, http_method="PUT")


@when('I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_services/search" with proper Organization ID and newly upserted mock claim claim ID')
def get_claim_services_by_mock_claim_id(context):
    claim_id = context.global_variables.get("upserted_claim_id")
    assert claim_id is not None, "Claim ID for upserted mock claim is not found in the global variables."
    json_data = load_test_data(test_data_dir="gateway_service",
                               json_file_name="get_claim_services_by_organization_id_and_claim_id.json")
    for query in json_data["query"]["bool"]["must"]:
        if "term" in query and "organization_id" in query["term"]:
            query["term"]["organization_id"] = context.organization_id
        elif "term" in query and "claim_id" in query["term"]:
            query["term"]["claim_id"] = claim_id
    send_request(context=context, end_point_name="/data/api/v1/data/indices/claim_services/search",
                 json_payload=json_data, http_method="POST")


@then('The response body of "POST" "/data/api/v1/data/indices/claim_services/search" should contain service line IDs of the mock claim queried')
def validate_service_lines_added_by_upserted_mock_claim(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"])) > 0, \
        ("No claim services data is found in the response of POST /data/api/v1/data/indices/claim_services/search "
         "endpoint for existing mock claim ID and Organization ID.")
    claim_service_data = json_response.get("hits", {}).get("hits", [])
    claim_data = load_test_data(
        test_data_dir="gateway_service",
        json_file_name="upsert_claim_with_multiple_service_lines_and_encounter_request_mock_data.json")
    assert len(claim_service_data) == len(claim_data["services"]) == 2, \
        ("Number of claim services in the response of POST /data/api/v1/data/indices/claim_services/search endpoint "
         "does not match the expected number from test data for existing mock claim ID and Organization ID.")
    for service_line in claim_service_data:
        assert "id" in service_line["_source"] and service_line["_source"]["id"] is not None, \
            ("'id' field is not found in a claim service data from response of POST "
             "/data/api/v1/data/indices/claim_services/search endpoint for existing mock claim ID and Organization ID.")
        assert any(service_line["_source"]["id"] == service["id"] for service in claim_data["services"]), \
            ("Claim service line with id {} in the response of POST /data/api/v1/data/indices/claim_services/search "
             "endpoint is not found in the test data for existing mock claim ID and Organization ID."
             .format(service_line["_source"]["id"]))


@when('I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_encounters/search" with proper Organization ID and newly upserted mock claim claim ID')
def get_encounter_by_mock_claim_id(context):
    claim_id = context.global_variables.get("upserted_claim_id")
    assert claim_id is not None, "Claim ID for upserted mock claim is not found in the global variables."
    json_data = load_test_data(test_data_dir="gateway_service",
                               json_file_name="get_claim_encounters_by_organization_id_and_claim_id.json")
    for query in json_data["query"]["bool"]["must"]:
        if "term" in query and "organization_id" in query["term"]:
            query["term"]["organization_id"] = context.organization_id
        elif "term" in query and "claim_id" in query["term"]:
            query["term"]["claim_id"] = claim_id
    send_request(context=context, end_point_name="/data/api/v1/data/indices/claim_encounters/search",
                 json_payload=json_data, http_method="POST")


@then('The response body of "POST" "/data/api/v1/data/indices/claim_encounters/search" should contain encounter ID of the mock claim queried')
def validate_encounter_added_by_upserted_mock_claim(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"])) > 0, \
        ("No claim encounter data is found in the response of POST /data/api/v1/data/indices/claim_encounters/search "
         "endpoint for existing mock claim ID and Organization ID.")
    claim_encounter_data = json_response.get("hits", {}).get("hits", [])
    claim_data = load_test_data(
        test_data_dir="gateway_service",
        json_file_name="upsert_claim_with_multiple_service_lines_and_encounter_request_mock_data.json")
    claim_encounter_id = claim_data["encounter"]["id"]
    assert "id" in claim_encounter_data[0]["_source"] and claim_encounter_data[0]["_source"]["id"] is not None, \
        ("'id' field is not found in a claim encounter data from response of POST "
         "/data/api/v1/data/indices/claim_encounters/search endpoint for existing mock claim ID and Organization ID.")
    assert claim_encounter_data[0]["_source"]["id"] == claim_encounter_id, \
        ("Claim encounter with id {} in the response of POST /data/api/v1/data/indices/claim_encounters/search "
         "endpoint is not found in the test data for existing mock claim ID and Organization ID."
         .format(claim_encounter_data[0]["_source"]["id"]))


@when('I send a "DELETE" request to the endpoint "/claim/api/v1/organizations/<organization_id>" with valid Organization ID')
def delete_organization_by_id_backend_request(context):
    context.execute_steps('when I send a "DELETE" request to the endpoint "/claim/api/v1/organizations/{}"'
                          .format(context.organization_id))


@then('The response body of "DELETE" "/claim/api/v1/organizations/<organization_id>" should contain success message')
def delete_organization_by_id_backend_response_success(context):
    response_json = context.response_json
    assert "status" in response_json and response_json["status"] == "success", \
        ('Response of "DELETE" "/claim/api/v1/organizations/<organization_id>" does not contain "status" field '
         'with proper value in case of successful deletion of organization.')
    assert "org_id" in response_json and response_json["org_id"] == context.organization_id, \
        ('Response of "DELETE" "/claim/api/v1/organizations/<organization_id>" does not contain "org_id" field '
         'with ID of deleted organization in case of successful deletion of organization.')
    assert ("message" in response_json and
            response_json["message"] == "Successfully cleaned up all system artifacts for the organization."), \
        ('Response of "DELETE" "/claim/api/v1/organizations/<organization_id>" does not contain "message" field '
         'with proper value in case of successful deletion of organization.')


@when('I send a "GET" request to the endpoint "/data/api/v1/data/indices/organizations/docs/<organization_id>" with ID of deleted Organization')
def get_organization_deleted_backend_request(context):
    context.execute_steps('when I send a "GET" request to the endpoint '
                          '"/data/api/v1/data/indices/organizations/docs/{}"'.format(context.organization_id))


@then('The response body of "DELETE" "/claim/api/v1/organizations/<organization_id>" should contain deleted Organization count as 1')
def delete_organization_by_id_backend_response_deleted_count(context):
    response_json = context.response_json
    assert response_json.get("results"), \
        ('Response of "DELETE" "/claim/api/v1/organizations/<organization_id>" does not contain "results" field '
         'in case of successful deletion of organization.')
    assert ("organizations" in response_json["results"] and response_json["results"]["organizations"] and
            "deleted" in response_json["results"]["organizations"] and
            int(response_json["results"]["organizations"]["deleted"]) == 1), \
        ('Response of "DELETE" "/claim/api/v1/organizations/<organization_id>" does not contain "deleted" field '
         'for organizations parameter with proper value in case of successful deletion of organization.')


@then('The response body of "{endpoint}" should not contain any records for the deleted Organization')
def validate_data_deleted_organization(context, endpoint):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"])) == 0, \
        ("hits with hits list is found in the response of {} endpoint for Organization ID: {}"
         .format(endpoint, context.organization_id))


@then('The response body of "DELETE" "/claim/api/v1/organizations/<organization_id>" should contain deleted Organization count as 1 and deleted claims, claim_services, claim_encounters counts more than 0')
def delete_organization_by_id_backend_response_deleted_counts(context):
    response_json = context.response_json
    assert response_json.get("results"), \
        ('Response of "DELETE" "/claim/api/v1/organizations/<organization_id>" does not contain "results" field '
         'in case of successful deletion of organization.')
    assert ("organizations" in response_json["results"] and response_json["results"]["organizations"] and
            "deleted" in response_json["results"]["organizations"] and
            int(response_json["results"]["organizations"]["deleted"]) == 1), \
        ('Response of "DELETE" "/claim/api/v1/organizations/<organization_id>" does not contain "deleted" field '
         'for organizations parameter with proper value in case of successful deletion of organization.')
    assert ("claims" in response_json["results"] and response_json["results"]["claims"] and
            "deleted" in response_json["results"]["claims"] and
            int(response_json["results"]["claims"]["deleted"]) > 0), \
        ('Response of "DELETE" "/claim/api/v1/organizations/<organization_id>" does not contain "deleted" field '
         'for claims parameter with proper value in case of successful deletion of organization.')
    assert ("claim_services" in response_json["results"] and response_json["results"]["claim_services"] and
            "deleted" in response_json["results"]["claim_services"] and
            int(response_json["results"]["claim_services"]["deleted"]) > 0), \
        ('Response of "DELETE" "/claim/api/v1/organizations/<organization_id>" does not contain "deleted" field '
         'for claim_services parameter with proper value in case of successful deletion of organization.')
    assert ("claim_encounters" in response_json["results"] and response_json["results"]["claim_encounters"] and
            "deleted" in response_json["results"]["claim_encounters"] and
            int(response_json["results"]["claim_encounters"]["deleted"]) > 0), \
        ('Response of "DELETE" "/claim/api/v1/organizations/<organization_id>" does not contain "deleted" field '
         'for claim_encounters parameter with proper value in case of successful deletion of organization.')


@then('The response body of "DELETE" "/claim/api/v1/organizations/<organization_id>" should contain deleted Organization count as 1 and deleted executions, execution_steps, claim_processing, master_schema, claims, claim_services, claim_encounters counts more than 0')
def delete_organization_by_id_backend_response_deleted_counts_all(context):
    response_json = context.response_json
    assert response_json.get("results"), \
        ('Response of "DELETE" "/claim/api/v1/organizations/<organization_id>" does not contain "results" field '
         'in case of successful deletion of organization.')
    assert ("organizations" in response_json["results"] and response_json["results"]["organizations"] and
            "deleted" in response_json["results"]["organizations"] and
            int(response_json["results"]["organizations"]["deleted"]) == 1), \
        ('Response of "DELETE" "/claim/api/v1/organizations/<organization_id>" does not contain "deleted" field '
         'for organizations parameter with proper value in case of successful deletion of organization.')
    assert ("executions" in response_json["results"] and response_json["results"]["executions"] and
            "deleted" in response_json["results"]["executions"] and
            int(response_json["results"]["executions"]["deleted"]) > 0), \
        ('Response of "DELETE" "/claim/api/v1/organizations/<organization_id>" does not contain "deleted" field '
         'for executions parameter with proper value in case of successful deletion of organization.')
    assert ("execution_steps" in response_json["results"] and response_json["results"]["execution_steps"] and
            "deleted" in response_json["results"]["execution_steps"] and
            int(response_json["results"]["execution_steps"]["deleted"]) > 0), \
        ('Response of "DELETE" "/claim/api/v1/organizations/<organization_id>" does not contain "deleted" field '
         'for execution_steps parameter with proper value in case of successful deletion of organization.')
    assert ("claim_processing" in response_json["results"] and response_json["results"]["claim_processing"] and
            "deleted" in response_json["results"]["claim_processing"] and
            int(response_json["results"]["claim_processing"]["deleted"]) > 0), \
        ('Response of "DELETE" "/claim/api/v1/organizations/<organization_id>" does not contain "deleted" field '
         'for claim_processing parameter with proper value in case of successful deletion of organization.')
    assert ("master_schema" in response_json["results"] and response_json["results"]["master_schema"] and
            "deleted" in response_json["results"]["master_schema"] and
            int(response_json["results"]["master_schema"]["deleted"]) > 0), \
        ('Response of "DELETE" "/claim/api/v1/organizations/<organization_id>" does not contain "deleted" field '
         'for master_schema parameter with proper value in case of successful deletion of organization.')
    assert ("claims" in response_json["results"] and response_json["results"]["claims"] and
            "deleted" in response_json["results"]["claims"] and
            int(response_json["results"]["claims"]["deleted"]) > 0), \
        ('Response of "DELETE" "/claim/api/v1/organizations/<organization_id>" does not contain "deleted" field '
         'for claims parameter with proper value in case of successful deletion of organization.')
    assert ("claim_services" in response_json["results"] and response_json["results"]["claim_services"] and
            "deleted" in response_json["results"]["claim_services"] and
            int(response_json["results"]["claim_services"]["deleted"]) > 0), \
        ('Response of "DELETE" "/claim/api/v1/organizations/<organization_id>" does not contain "deleted" field '
         'for claim_services parameter with proper value in case of successful deletion of organization.')
    assert ("claim_encounters" in response_json["results"] and response_json["results"]["claim_encounters"] and
            "deleted" in response_json["results"]["claim_encounters"] and
            int(response_json["results"]["claim_encounters"]["deleted"]) > 0), \
        ('Response of "DELETE" "/claim/api/v1/organizations/<organization_id>" does not contain "deleted" field '
         'for claim_encounters parameter with proper value in case of successful deletion of organization.')


@when('I send a "POST" request to the endpoint "/data/api/v1/data/indices/executions/search" with proper Organization ID')
def get_execution_by_organization_request(context):
    json_data = load_test_data(test_data_dir="gateway_service",
                               json_file_name="get_execution_id_by_organization_id.json")
    json_data["query"]["term"]["organization_id.keyword"] = context.organization_id
    send_request(context=context, end_point_name="/data/api/v1/data/indices/executions/search",
                 json_payload=json_data, http_method="POST")


@when('I send a "POST" request to the endpoint "/data/api/v1/data/indices/execution_steps/search" with proper Organization ID')
def get_execution_steps_by_organization_request(context):
    json_data = load_test_data(test_data_dir="gateway_service",
                               json_file_name="get_execution_steps_by_organization_id.json")
    json_data["query"]["term"]["organization_id.keyword"] = context.organization_id
    send_request(context=context, end_point_name="/data/api/v1/data/indices/execution_steps/search",
                 json_payload=json_data, http_method="POST")


@when('I send a "POST" request to the endpoint "/data/api/v1/data/indices/execution_snapshots/search" with proper Organization ID')
def get_execution_snapshots_by_organization_request(context):
    json_data = load_test_data(test_data_dir="gateway_service",
                               json_file_name="get_execution_snapshots_by_organization_id.json")
    json_data["query"]["term"]["organization_id"] = context.organization_id
    send_request(context=context, end_point_name="/data/api/v1/data/indices/execution_snapshots/search",
                 json_payload=json_data, http_method="POST")


@when('I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_processing/search" with proper Organization ID')
def get_claim_processing_by_organization_request(context):
    json_data = load_test_data(test_data_dir="gateway_service",
                               json_file_name="get_claim_processing_by_organization_id.json")
    json_data["query"]["term"]["org_id.keyword"] = context.organization_id
    send_request(context=context, end_point_name="/data/api/v1/data/indices/claim_processing/search",
                 json_payload=json_data, http_method="POST")


@given('I have mock claims in the organizations')
def mock_claims(context):
    assert hasattr(context, "mock_claims_exist_all_organizations"), \
        "The attribute 'mock_claims_exist_all_organizations' is not found in the context."
    assert all(mock_claims_exist for mock_claims_exist in context.mock_claims_exist_all_organizations), \
        "Mock claims are not present for all organizations.'."


@when('I send a "DELETE" request to the endpoint "/claim/api/v1/organizations/<organization_id>" with valid Organization ID to delete the Organization1')
def delete_organization1_by_id_backend_request(context):
    context.execute_steps('when I send a "DELETE" request to the endpoint "/claim/api/v1/organizations/{}"'
                          .format(context.organization_id_list[0]))


@when('I send a "GET" request to the endpoint "/data/api/v1/data/indices/organizations/docs/<organization_id>" with name of Organization2')
def send_request_organization2_details_request(context):
    context.execute_steps('when I send a "GET" request to the endpoint '
                          '"/data/api/v1/data/indices/organizations/docs/{}"'.format(context.organization_id_list[1]))


@then('The response body of the "GET /data/api/v1/data/indices/organizations/docs/<organization_id>" endpoint should contain ID of the Organization2')
def validate_organization2_details_response(context):
    json_response = context.response_json
    assert json_response.get("properties"), \
        ('Response of "GET /data/api/v1/data/indices/organizations/docs/<organization_id>" endpoint does not contain '
         '"properties" field or it is empty for an existing organization ID.')
    assert ("name" in json_response["properties"] and json_response["properties"]["name"].lower() ==
            context.organization_name_dict[context.organization_id_list[1]].lower()), \
        ('Response of "GET /data/api/v1/data/indices/organizations/docs/<organization_id>" endpoint does not contain '
         '"name" field with proper value for existing organization ID.')


@when('I send a "POST" request to the endpoint "/data/api/v1/data/indices/claims/search" with proper Organization ID of the Organization2')
def send_post_claims_index_search_organization2_request(context):
    json_data = load_test_data(test_data_dir="gateway_service",
                               json_file_name="get_claims_by_organization_id.json")
    json_data["query"]["term"]["organization_id"] = context.organization_id_list[1]
    send_request(context=context, end_point_name="/data/api/v1/data/indices/claims/search",
                 json_payload=json_data, http_method="POST")


@then('The response body of "POST /data/api/v1/data/indices/claims/search" should contain records for the Organization2')
def validate_claims_in_organization2(context):
    response_json = context.response_json
    assert ("hits" in response_json and response_json["hits"]["total"]["value"] > 0 and
            "hits" in response_json["hits"] and len(response_json["hits"]["hits"]) > 0), \
        "hits is not found in the response of POST /data/api/v1/data/indices/claims/search endpoint"
    for claim in response_json["hits"]["hits"]:
        assert ("_source" in claim and "organization_id" in claim["_source"] and
                claim["_source"]["organization_id"] == context.organization_id_list[1]), \
            (("Claim with organization_id {} is found in the response of POST /data/api/v1/data/indices/claims/search "
              "endpoint for Organization2 with organization_id {}.")
             .format(claim["_source"]["organization_id"], context.organization_id_list[1]))


@when('I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_services/search" with proper Organization ID of the Organization2')
def send_post_claim_services_index_search_organization2_request(context):
    json_data = load_test_data(test_data_dir="gateway_service",
                               json_file_name="get_claim_services_by_organization_id.json")
    json_data["query"]["term"]["organization_id"] = context.organization_id_list[1]
    send_request(context=context, end_point_name="/data/api/v1/data/indices/claim_services/search",
                 json_payload=json_data, http_method="POST")


@then('The response body of "POST /data/api/v1/data/indices/claim_services/search" should contain records for the Organization2')
def validate_claim_services_in_organization2(context):
    response_json = context.response_json
    assert ("hits" in response_json and response_json["hits"]["total"]["value"] > 0 and
            "hits" in response_json["hits"] and len(response_json["hits"]["hits"]) > 0), \
        "hits is not found in the response of POST /data/api/v1/data/indices/claim_services/search endpoint"
    for claim_service in response_json["hits"]["hits"]:
        assert ("_source" in claim_service and "organization_id" in claim_service["_source"] and
                claim_service["_source"]["organization_id"] == context.organization_id_list[1]), \
            (("Claim service with organization_id {} is found in the response of POST "
              "/data/api/v1/data/indices/claim_services/search endpoint for Organization2 with organization_id {}.")
             .format(claim_service["_source"]["organization_id"], context.organization_id_list[1]))


@when('I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_encounters/search" with proper Organization ID of the Organization2')
def send_post_claim_encounters_index_search_organization2_request(context):
    json_data = load_test_data(test_data_dir="gateway_service",
                               json_file_name="get_claim_encounters_by_organization_id.json")
    json_data["query"]["term"]["organization_id"] = context.organization_id_list[1]
    send_request(context=context, end_point_name="/data/api/v1/data/indices/claim_encounters/search",
                 json_payload=json_data, http_method="POST")


@then('The response body of "POST /data/api/v1/data/indices/claim_encounters/search" should contain records for the Organization2')
def validate_claim_encounters_in_organization2(context):
    response_json = context.response_json
    assert ("hits" in response_json and response_json["hits"]["total"]["value"] > 0 and
            "hits" in response_json["hits"] and len(response_json["hits"]["hits"]) > 0), \
        "hits is not found in the response of POST /data/api/v1/data/indices/claim_encounters/search endpoint"
    for claim_encounters in response_json["hits"]["hits"]:
        assert ("_source" in claim_encounters and "organization_id" in claim_encounters["_source"] and
                claim_encounters["_source"]["organization_id"] == context.organization_id_list[1]), \
            (("Claim encounter with organization_id {} is found in the response of POST "
              "/data/api/v1/data/indices/claim_encounters/search endpoint for Organization2 with organization_id {}.")
             .format(claim_encounters["_source"]["organization_id"], context.organization_id_list[1]))


@then('The "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs/<connection_id>" with Connection IDs of deleted Organization should return status code 404 for the deleted Connections')
def get_connections_deleted_organization_backend_request(context):
    connection_id_list = context.connection_id_list
    assert connection_id_list and isinstance(connection_id_list, list), \
        "Connection ID list is not found or is not a list."
    for connection_id in connection_id_list:
        context.execute_steps('when I send a "GET" request to the endpoint '
                              '"/data/api/v1/data/indices/connections/docs/{}"'.format(connection_id))
        assert int(context.response.status_code) == 404, \
            ('Response status code of "GET" request to the endpoint '
             '"/data/api/v1/data/indices/connections/docs/<connection_id>" is not 404 for connection ID {} of deleted '
             'organization.'.format(connection_id))


@when('I send a "GET" request to the endpoint "/data/api/v1/data/indices/executions/docs/<execution_id>" with proper Execution ID')
def send_request_get_execution_details(context):
    context.execute_steps('when I send a "GET" request to the endpoint '
                          '"/data/api/v1/data/indices/executions/docs/{}"'.format(context.execution_id))


@then('The response body of "GET /data/api/v1/data/indices/executions/docs/<execution_id>" should the contain the execution record with interrupt_requested or interrupted status')
def validate_interrupted_execution(context):
    execution_details = context.response_json
    assert execution_details.get("properties"), \
        ('Response of "GET /data/api/v1/data/indices/executions/docs/<execution_id>" endpoint does not contain '
         '"properties" field or it is empty for an interrupted execution.')
    assert ("status" in execution_details["properties"] and
            execution_details["properties"]["status"].lower() in ["interrupt_requested", "interrupted"]), \
        ('Response of "GET /data/api/v1/data/indices/executions/docs/<execution_id>" endpoint does not contain '
         '"status" field with proper value for an interrupted execution.')


@then('A "POST" request to the endpoint "/workflow/api/v1/workflows/compute/build_corpus" with fetch limit "{fetch_limit}" should respond with status code "200" and success message with execution ID in response body')
def send_request_build_corpus_endpoint(context, fetch_limit):
    json_data = load_test_data(test_data_dir="workflow_service",
                               json_file_name="post_build_corpus_request_success.json")
    json_data["fetch_limit"] = fetch_limit
    for _ in range(APIRetry.MAX_RETRIES):
        send_request(context, end_point_name="/workflow/api/v1/workflows/compute/build_corpus", json_payload=json_data, http_method="POST")
        if int(context.response.status_code) == 200:
            break
        time.sleep(APIRetry.ONE_MINUTE_RETRY_DELAY)
    else:
        raise AssertionError('POST /workflow/api/v1/workflows/compute/build_corpus endpoint is not executed successfully after ' \
                             'retrying {} times with delay of {} seconds'
                             .format(APIRetry.MAX_RETRIES, APIRetry.ONE_MINUTE_RETRY_DELAY))
    assert int(context.response.status_code) == 200, \
        "Failed to execute POST /workflow/api/v1/workflows/compute/build_corpus endpoint."
    assert "pipeline" in context.response_json and context.response_json["pipeline"] == "build_corpus", \
        ("Response body of POST /workflow/api/v1/workflows/compute/build_corpus endpoint "
         "does not contain 'pipeline' parameter with build_corpus value.")
    assert context.response_json.get("answer"), \
        ("Response body of POST /workflow/api/v1/workflows/compute/build_corpus endpoint "
         "does not contain 'answer' parameter.")
    assert "execution_id" in context.response_json["answer"], \
        ("Response body of POST /workflow/api/v1/workflows/compute/build_corpus endpoint "
         "does not contain 'execution_id' in 'answer' parameter.")
    context.global_variables["build_corpus_execution_id"] = json.loads(context.response_json["answer"])["execution_id"]


@then('A "POST" request to the endpoint "/data/api/v1/data/indices/executions/docs/<execution_id>" with build corpus execution ID should respond with status code "200" and the status parameter with success value')
def validate_execution_status(context):
    for _ in range(APIRetry.MAX_ES_RETRIES):
        send_request(context, end_point_name="/data/api/v1/data/indices/executions/docs/{}"
                     .format(context.global_variables["build_corpus_execution_id"]), http_method="GET")
        if (int(context.response.status_code) == 200 and "properties" in context.response_json and "status" in
                context.response_json["properties"] and
                context.response_json["properties"]["status"].lower() == "success"):
            break
        time.sleep(APIRetry.MID_RETRY_DELAY)
    else:
        raise AssertionError('GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint is not ' \
                             'returning execution status as success for the build corpus execution after retrying {} '
                             'times with delay of {} seconds'
                             .format(APIRetry.MAX_ES_RETRIES, APIRetry.LONG_RETRY_DELAY))


@then('The response body of "GET" "/data/api/v1/data/indices/plan_corpus/docs" should matched with the schema')
def validate_get_plan_corpus_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/data/api/v1/data/indices/plan_corpus/docs" should '
                          'matched with the schema "{0}" json file in the "gateway_service" directory'
                          .format("get_plan_corpus_response_schema.json"))


@then('The response body of "GET" "/data/api/v1/data/indices/plan_corpus/docs" should return atleast 1 record for the plan_corpus')
def verify_plan_corpus_exist_in_index(context):
    json_response = context.response_json
    assert ("docs" in json_response and isinstance(json_response["docs"], list) and len(json_response["docs"])) > 0, \
        "hits with hits list is not found in the response of POST /data/api/v1/data/indices/plan_corpus/search."


@then('The response body of "GET" "/data/api/v1/data/indices/plan_corpus/mapping" should contain "mappings" object')
def verify_plan_corpus_response(context):
    json_response = context.response_json
    assert json_response.get("mapping"), \
        ("mapping is not found or it is empty in the response of "
         "GET /data/api/v1/data/indices/plan_corpus/mapping endpoint.")


@then('The response body of "POST" "/data/api/v1/data/indices/executions/search" should have "start_time" parameter with non-empty value for the in-process execution')
def validate_start_time_of_execution_in_process(context):
    execution_details = context.execution_search_by_organization_id_response["hits"]["hits"][0].get("_source", {})
    assert ("start_time" in execution_details and execution_details["start_time"] and
            isinstance(execution_details["start_time"], str)), \
        ('Parameter "start_time" is not found or is empty in an execution step details in the response of '
         'POST /data/api/v1/data/indices/executions/search endpoint for the execution in-progress.')


@then('The response body of "POST" "/data/api/v1/data/indices/executions/search" should have "end_time" parameter with empty value for the in-process execution')
def validate_end_time_of_execution_in_process(context):
    execution_details = context.execution_search_by_organization_id_response["hits"]["hits"][0].get("_source", {})
    assert ("end_time" in execution_details and not execution_details["end_time"]), \
        ('Parameter "end_time" is not found or is not empty in an execution step details in the response of '
         'POST /data/api/v1/data/indices/executions/search endpoint for the execution in-progress.')


@then('The response body of "POST /data/api/v1/data/indices/executions/search" should the contain the execution record with started or dispatched or running status for the in-process execution')
def validate_status_of_execution_in_process(context):
    execution_details = context.execution_search_by_organization_id_response["hits"]["hits"][0].get("_source", {})
    assert ("status" in execution_details and execution_details["status"].lower() in ["started", "dispatched", "running"]), \
        ('Response of "GET /data/api/v1/data/indices/executions/docs/<execution_id>" endpoint does not contain '
         '"status" field with proper value for the execution in-progress.')


@then('The response body of "POST" "/data/api/v1/data/indices/executions/search" should contain the execution record with interrupt_requested or interrupted status and "end_time" parameter with non-empty value for the interrupted execution')
def validate_end_time_of_execution_interrupted(context):
    json_data = load_test_data(test_data_dir="gateway_service",
                               json_file_name="get_execution_id_by_organization_id.json")
    json_data["query"]["term"]["organization_id.keyword"] = context.organization_id
    for _ in range(APIRetry.MAX_ES_RETRIES):
        send_request(context=context, end_point_name="/data/api/v1/data/indices/executions/search",
                     json_payload=json_data, http_method="POST")
        assert ("hits" in context.response_json and "hits" in context.response_json["hits"] and
                isinstance(context.response_json["hits"]["hits"], list) and len(context.response_json["hits"]["hits"])) == 1, \
            ("hits with hits list is not found in the response of POST /data/api/v1/data/indices/executions/search "
             "endpoint for Organization ID: {}".format(context.organization_id))
        execution_details = context.response_json["hits"]["hits"][0].get("_source", {})
        if ("end_time" in execution_details and execution_details["end_time"] and
                isinstance(execution_details["end_time"], str)):
            break
        time.sleep(APIRetry.RETRY_DELAY)
    else:
        raise AssertionError('POST /data/api/v1/data/indices/executions/search endpoint is not returning execution '
                             'details with non-empty "end_time" parameter for the interrupted execution after '
                             'retrying {} times with delay of {} second.'
                             .format(APIRetry.MAX_ES_RETRIES, APIRetry.RETRY_DELAY))
    assert ("end_time" in execution_details and execution_details["end_time"] and
            isinstance(execution_details["end_time"], str)), \
        ('Parameter "end_time" is not found or is empty in an execution step details in the response of '
         'POST /data/api/v1/data/indices/executions/search endpoint for an interrupted execution.')
    assert ("status" in execution_details and execution_details["status"].lower() in ["interrupted", "interrupt_requested"]), \
        ('Response of "GET /data/api/v1/data/indices/executions/docs/<execution_id>" endpoint does not contain '
         '"status" field with proper value for an interrupted execution.')


@then('The response body of "GET" "/data/api/v1/data/indices/master_schema/mapping" should contain "policy_bot_enrichment" property')
def validate_master_schema_mapping_policy_bot_enrichment_property(context):
    json_response = context.response_json
    assert json_response.get("mapping"), \
        ("mapping is not found or it is empty in the response of "
         "GET /data/api/v1/data/indices/master_schema/mapping endpoint")
    assert "mappings" in json_response["mapping"] and json_response["mapping"]["mappings"], \
        ("mappings is not found or it is empty in the response of "
         "GET /data/api/v1/data/indices/master_schema/mapping endpoint")
    assert ("properties" in json_response["mapping"]["mappings"]
            and json_response["mapping"]["mappings"]["properties"]), \
        ("properties is not found or it is empty in the response of "
         "GET /data/api/v1/data/indices/master_schema/mapping endpoint")
    assert ("policy_bot_enrichment" in json_response["mapping"]["mappings"]["properties"]
            and json_response["mapping"]["mappings"]["properties"]["policy_bot_enrichment"]), \
        ("policy_bot_enrichment is not found or it is empty in the response of "
         "GET /data/api/v1/data/indices/master_schema/mapping endpoint")
    assert ("type" in json_response["mapping"]["mappings"]["properties"]["policy_bot_enrichment"] and
            json_response["mapping"]["mappings"]["properties"]["policy_bot_enrichment"]["type"] == "nested"), \
        ("type is not found for policy_bot_enrichment property or it is not 'nested' in the response of "
         "GET /data/api/v1/data/indices/master_schema/mapping endpoint")


@then('The response body of "GET" "/data/api/v1/data/indices/master_schema/mapping" should contain nested fields for the "policy_bot_enrichment" property')
def validate_master_schema_mapping_policy_bot_enrichment_fields(context):
    json_response = context.response_json
    assert json_response.get("mapping"), \
        ("mapping is not found or it is empty in the response of "
         "GET /data/api/v1/data/indices/master_schema/mapping endpoint")
    assert "mappings" in json_response["mapping"] and json_response["mapping"]["mappings"], \
        ("mappings is not found or it is empty in the response of "
         "GET /data/api/v1/data/indices/master_schema/mapping endpoint")
    assert ("properties" in json_response["mapping"]["mappings"]
            and json_response["mapping"]["mappings"]["properties"]), \
        ("properties is not found or it is empty in the response of "
         "GET /data/api/v1/data/indices/master_schema/mapping endpoint")
    assert ("policy_bot_enrichment" in json_response["mapping"]["mappings"]["properties"]
            and json_response["mapping"]["mappings"]["properties"]["policy_bot_enrichment"]), \
        ("policy_bot_enrichment is not found or it is empty in the response of "
         "GET /data/api/v1/data/indices/master_schema/mapping endpoint")
    assert ("properties" in json_response["mapping"]["mappings"]["properties"]["policy_bot_enrichment"]
            and json_response["mapping"]["mappings"]["properties"]["policy_bot_enrichment"]["properties"]), \
        ("Properties of policy_bot_enrichment is not found or it is empty in the response of "
         "GET /data/api/v1/data/indices/master_schema/mapping endpoint")
    policy_bot_enrichment_properties = \
        json_response["mapping"]["mappings"]["properties"]["policy_bot_enrichment"]["properties"]
    assert policy_bot_enrichment_properties.get("cpt"), \
        ("'cpt' is not found in the properties of policy_bot_enrichment or it is empty in the response of "
         "GET /data/api/v1/data/indices/master_schema/mapping endpoint")
    assert (policy_bot_enrichment_properties.get("line_reference_id")), \
        ("'line_reference_id' is not found in the properties of policy_bot_enrichment or it is empty "
         "in the response of GET /data/api/v1/data/indices/master_schema/mapping endpoint")
    assert policy_bot_enrichment_properties.get("payer"), \
        ("'payer' is not found in the properties of policy_bot_enrichment or it is empty in the response of "
         "GET /data/api/v1/data/indices/master_schema/mapping endpoint")
    assert policy_bot_enrichment_properties.get("plan"), \
        ("'plan' is not found in the properties of policy_bot_enrichment or it is empty in the response of "
         "GET /data/api/v1/data/indices/master_schema/mapping endpoint")
    assert (policy_bot_enrichment_properties.get("relevant_policies")), \
        ("'relevant_policies' is not found in the properties of policy_bot_enrichment or it is empty "
         "in the response of GET /data/api/v1/data/indices/master_schema/mapping endpoint")
    assert ("policy_bot_enrichment_timestamp" in json_response["mapping"]["mappings"]["properties"]
            and json_response["mapping"]["mappings"]["properties"]["policy_bot_enrichment_timestamp"]), \
        ("policy_bot_enrichment_timestamp is not found or it is empty in the response of "
         "GET /data/api/v1/data/indices/master_schema/mapping endpoint")


@then('The response body of "GET" "/data/api/v1/data/indices/master_schema/mapping" should "policy_bot_enrichment_timestamp" property with keyword type')
def validate_master_schema_policy_bot_enrichment_timestamp_property(context):
    json_response = context.response_json
    assert json_response.get("mapping"), \
        ("mapping is not found or it is empty in the response of "
         "GET /data/api/v1/data/indices/master_schema/mapping endpoint")
    assert "mappings" in json_response["mapping"] and json_response["mapping"]["mappings"], \
        ("mappings is not found or it is empty in the response of "
         "GET /data/api/v1/data/indices/master_schema/mapping endpoint")
    assert ("properties" in json_response["mapping"]["mappings"]
            and json_response["mapping"]["mappings"]["properties"]), \
        ("properties is not found or it is empty in the response of "
         "GET /data/api/v1/data/indices/master_schema/mapping endpoint")
    assert ("policy_bot_enrichment_timestamp" in json_response["mapping"]["mappings"]["properties"]
            and json_response["mapping"]["mappings"]["properties"]["policy_bot_enrichment_timestamp"]), \
        ("policy_bot_enrichment_timestamp is not found or it is empty in the response of "
         "GET /data/api/v1/data/indices/master_schema/mapping endpoint")
    assert ("type" in json_response["mapping"]["mappings"]["properties"]["policy_bot_enrichment_timestamp"] and
            json_response["mapping"]["mappings"]["properties"]["policy_bot_enrichment_timestamp"]["type"]
            == "keyword"), \
        ("type is not found for policy_bot_enrichment_timestamp property or it is not 'keyword' in the response of "
         "GET /data/api/v1/data/indices/master_schema/mapping endpoint")


@when('I send a "POST" request to the endpoint "/workflow/api/v1/executions/resume" with valid Execution ID')
def send_post_request_to_resume_execution_success(context):
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/workflow/api/v1/executions/resume" with "{}" json file in the "workflow_service" '
                          'directory'.format("post_resume_request_success.json"))


@then('The response body of "POST" "/workflow/api/v1/executions/resume" should contain success message')
def validate_response_resume_execution_success(context):
    execution_id = context.execution_id
    response_json = context.response_json
    assert "success" in response_json and response_json["success"] is True, \
        "Success field in the response is not true as expected."
    assert "execution_id" in response_json and response_json["execution_id"] == execution_id, \
        "'execution_id' field is missing or does not have proper Execution ID in the response."
    assert "parent_execution_id" in response_json and response_json["parent_execution_id"] == execution_id, \
        "'parent_execution_id' field is missing or does not have proper Execution ID in the response."
    assert response_json.get("new_execution_id"), \
        "'new_execution_id' field is missing or it is empty in the response."
    context.global_variables["resumed_execution_id"] = response_json["new_execution_id"]
    assert ("message" in response_json and "Execution {} resumed as new execution".format(execution_id)
            in response_json["message"]), \
        "Message field in the response is missing or does not have the expected value."


@then('The response body of "POST /data/api/v1/data/indices/execution_snapshots/search" should contain record in case of execution is interrupted')
def validate_execution_snapshot_interrupted_execution(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"])) > 0, \
        ("hits with hits list not found in the response of POST /data/api/v1/data/indices/execution_snapshots/search "
         "endpoint for Organization ID: {}".format(context.organization_id))
    execution_details = context.response_json["hits"]["hits"][0].get("_source", {})
    assert "execution_id" in execution_details and execution_details["execution_id"] == context.execution_id, \
        "execution_id is not found or does not match the expected execution ID in the response of "
    "POST /data/api/v1/data/indices/execution_snapshots/search endpoint for Organization ID: {}" \
        .format(context.organization_id)


@then('The resumed execution is running')
def wait_until_resumed_execution_starts_running(context):
    for _ in range(APIRetry.MAX_ES_RETRIES):
        context.execute_steps('when I send a "GET" request to the endpoint '
                              '"/data/api/v1/data/indices/executions/docs/{}"'.format(context.global_variables["resumed_execution_id"]))
        response_json = context.response_json
        assert int(context.response.status_code) == 200, \
            ("Failed to get execution details by using the "
             "GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint")
        assert response_json.get("properties"), \
            ("Properties is not found or it is empty in the response of "
             "GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint for "
             "valid execution ID.")
        assert "status" in response_json["properties"], \
            ("Execution status is not found in the response of "
             "GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint for "
             "valid execution ID.")
        if response_json["properties"]["status"] == "running":
            break
        else:
            time.sleep(APIRetry.MID_RETRY_DELAY)
    else:
        raise AssertionError("Execution ID {} for Organization ID {} is not in running state after resumed."
                             .format(context.execution_id, context.organization_id))


@then('The response body of "POST" "/data/api/v1/data/indices/executions/search" should contain 2 records in case of the execution is resumed')
def validate_execution_count_resumed_execution(context):
    json_data = load_test_data(test_data_dir="gateway_service",
                               json_file_name="get_execution_id_by_organization_id.json")
    json_data["query"]["term"]["organization_id.keyword"] = context.organization_id
    for _ in range(APIRetry.MAX_ES_RETRIES):
        send_request(context=context, end_point_name="/data/api/v1/data/indices/executions/search",
                     json_payload=json_data, http_method="POST")
        assert context.response.status_code == 200, \
            ("Failed to execute the POST /data/api/v1/data/indices/executions/search endpoint "
             "with valid Organization ID in the request body. Response status code : {}"
             .format(context.response.status_code))
        json_response = context.response_json
        if ("hits" in json_response and "total" in json_response["hits"] and
                json_response["hits"]["total"]["value"] == 2):
            break
        else:
            time.sleep(APIRetry.RETRY_DELAY)
    else:
        raise AssertionError("2 records are not found for the resumed execution in the response of the " \
                             "POST /data/api/v1/data/indices/executions/search endpoint for Organization ID: {} after {} retries."
                             .format(context.organization_id, APIRetry.MAX_ES_RETRIES))
    assert "hits" in json_response and "hits" in json_response["hits"] and len(json_response["hits"]["hits"]) == 2, \
        ("hits with hits array is not found or the number of execution is not 2 for the resumed execution, "
         "in the response of POST /data/api/v1/data/indices/executions/search endpoint for Organization ID: {}"
         .format(context.organization_id))
    context.global_variables["executions_details_for_resumed_execution"] = context.response_json


@then('The response body of "POST" "/data/api/v1/data/indices/executions/search" should contain a record for interrupted execution with "interrupted" status in case of execution is resumed')
def validate_execution_with_interrupted_status_for_resumed_execution(context):
    json_response = context.global_variables["executions_details_for_resumed_execution"]
    assert "hits" in json_response and "hits" in json_response["hits"], \
        ("hits with hits array is not found in the response of POST /data/api/v1/data/indices/executions/search "
         "endpoint for Organization ID: {}".format(context.organization_id))
    found_interrupted_execution = False
    executions_details = json_response["hits"]["hits"]
    for execution_details in executions_details:
        assert execution_details.get("_id"), \
            ("Execution ID is not found or it is empty in the response of POST /data/api/v1/data/indices/executions/search "
             "endpoint for Organization ID: {}".format(context.organization_id))
        assert ("_source" in execution_details and execution_details["_source"] and
                "status" in execution_details["_source"] and execution_details["_source"]["status"]), \
            ("status is not found or it is empty in the response of POST /data/api/v1/data/indices/executions/search "
             "endpoint for Organization ID: {}".format(context.organization_id))
        if (execution_details["_id"] == context.execution_id
                and execution_details["_source"]["status"].lower() == "interrupted"):
            found_interrupted_execution = True
    assert found_interrupted_execution, "No interrupted execution found with the expected status."


@then('The response body of "POST" "/data/api/v1/data/indices/executions/search" should contain a record for resumed execution with "running" status')
def validate_execution_with_running_status_for_resumed_execution(context):
    json_response = context.global_variables["executions_details_for_resumed_execution"]
    assert "hits" in json_response and "hits" in json_response["hits"], \
        ("hits with hits array is not found in the response of POST /data/api/v1/data/indices/executions/search "
         "endpoint for Organization ID: {}".format(context.organization_id))
    found_resumed_execution = False
    executions_details = json_response["hits"]["hits"]
    for execution_details in executions_details:
        assert execution_details.get("_id"), \
            ("Execution ID is not found or it is empty in the response of POST /data/api/v1/data/indices/executions/search "
             "endpoint for Organization ID: {}".format(context.organization_id))
        assert ("_source" in execution_details and execution_details["_source"] and
                "status" in execution_details["_source"] and execution_details["_source"]["status"]), \
            ("status is not found or it is empty in the response of POST /data/api/v1/data/indices/executions/search "
             "endpoint for Organization ID: {}".format(context.organization_id))
        if (execution_details["_id"] == context.global_variables["resumed_execution_id"] and
                execution_details["_source"]["status"].lower() == "running"):
            found_resumed_execution = True
    assert found_resumed_execution, "No resumed execution found with the expected status."


@when('I send a "POST" request to the endpoint "/workflow/api/v1/executions/<execution_id>/restart" with valid Execution ID')
def send_request_restart_execution_success(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/workflow/api/v1/executions/{}/restart"'
                          .format(context.execution_id))


@then('The response body of "POST" "/workflow/api/v1/executions/<execution_id>/restart" should contain success message')
def validate_response_restart_execution_success(context):
    execution_id = context.execution_id
    response_json = context.response_json
    assert "success" in response_json and response_json["success"] is True, \
        "Success field in the response is not true as expected."
    assert "execution_id" in response_json and response_json["execution_id"] == execution_id, \
        "'execution_id' field is missing or does not have proper Execution ID in the response."
    assert "parent_execution_id" in response_json and response_json["parent_execution_id"] == execution_id, \
        "'parent_execution_id' field is missing or does not have proper Execution ID in the response."
    assert response_json.get("new_execution_id"), \
        "'new_execution_id' field is missing or it is empty in the response."
    context.global_variables["restarted_execution_id"] = response_json["new_execution_id"]
    assert ("message" in response_json and "Execution {} restarted as new execution".format(execution_id)
            in response_json["message"]), \
        "Message field in the response is missing or does not have the expected value."


@then('The restarted execution is running')
def wait_until_restarted_execution_starts_running(context):
    for _ in range(APIRetry.MAX_ES_RETRIES):
        context.execute_steps('when I send a "GET" request to the endpoint '
                              '"/data/api/v1/data/indices/executions/docs/{}"'.format(context.global_variables["restarted_execution_id"]))
        response_json = context.response_json
        assert int(context.response.status_code) == 200, \
            ("Failed to get execution details by using the "
             "GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint")
        assert response_json.get("properties"), \
            ("Properties is not found or it is empty in the response of "
             "GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint for "
             "valid execution ID.")
        assert "status" in response_json["properties"], \
            ("Execution status is not found in the response of "
             "GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint for "
             "valid execution ID.")
        if response_json["properties"]["status"] == "running":
            break
        else:
            time.sleep(APIRetry.MID_RETRY_DELAY)
    else:
        raise AssertionError("Execution ID {} for Organization ID {} is not in running state after restarted."
                             .format(context.execution_id, context.organization_id))


@then('The response body of "POST" "/data/api/v1/data/indices/executions/search" should contain 2 records in case of the execution is restarted')
def validate_execution_count_restarted_execution(context):
    json_data = load_test_data(test_data_dir="gateway_service",
                               json_file_name="get_execution_id_by_organization_id.json")
    json_data["query"]["term"]["organization_id.keyword"] = context.organization_id
    for _ in range(APIRetry.MAX_ES_RETRIES):
        send_request(context=context, end_point_name="/data/api/v1/data/indices/executions/search",
                     json_payload=json_data, http_method="POST")
        assert context.response.status_code == 200, \
            ("Failed to execute the POST /data/api/v1/data/indices/executions/search endpoint "
             "with valid Organization ID in the request body. Response status code : {}"
             .format(context.response.status_code))
        json_response = context.response_json
        if ("hits" in json_response and "total" in json_response["hits"] and
                json_response["hits"]["total"]["value"] == 2):
            break
        else:
            time.sleep(APIRetry.RETRY_DELAY)
    else:
        raise AssertionError("2 records are not found for the restarted execution in the response of the " \
                             "POST /data/api/v1/data/indices/executions/search endpoint for Organization ID: {} after {} retries."
                             .format(context.organization_id, APIRetry.MAX_ES_RETRIES))
    assert "hits" in json_response and "hits" in json_response["hits"] and len(json_response["hits"]["hits"]) == 2, \
        ("hits with hits array is not found or the number of execution is not 2 for the restarted execution, "
         "in the response of POST /data/api/v1/data/indices/executions/search endpoint for Organization ID: {}"
         .format(context.organization_id))
    context.global_variables["executions_details_for_restarted_execution"] = context.response_json


@then('The response body of "POST" "/data/api/v1/data/indices/executions/search" should contain a record for interrupted execution with "interrupted" status in case of execution is restarted')
def validate_execution_with_interrupted_status_for_restarted_execution(context):
    json_response = context.global_variables["executions_details_for_restarted_execution"]
    assert "hits" in json_response and "hits" in json_response["hits"], \
        ("hits with hits array is not found in the response of POST /data/api/v1/data/indices/executions/search "
         "endpoint for Organization ID: {}".format(context.organization_id))
    found_interrupted_execution = False
    executions_details = json_response["hits"]["hits"]
    for execution_details in executions_details:
        assert execution_details.get("_id"), \
            ("Execution ID is not found or it is empty in the response of POST /data/api/v1/data/indices/executions/search "
             "endpoint for Organization ID: {}".format(context.organization_id))
        assert ("_source" in execution_details and execution_details["_source"] and
                "status" in execution_details["_source"] and execution_details["_source"]["status"]), \
            ("status is not found or it is empty in the response of POST /data/api/v1/data/indices/executions/search "
             "endpoint for Organization ID: {}".format(context.organization_id))
        if (execution_details["_id"] == context.execution_id
                and execution_details["_source"]["status"].lower() == "interrupted"):
            found_interrupted_execution = True
    assert found_interrupted_execution, "No interrupted execution found with the expected status."


@then('The response body of "POST" "/data/api/v1/data/indices/executions/search" should contain a record for restarted execution with "running" status')
def validate_execution_with_running_status_for_restarted_execution(context):
    json_response = context.global_variables["executions_details_for_restarted_execution"]
    assert "hits" in json_response and "hits" in json_response["hits"], \
        ("hits with hits array is not found in the response of POST /data/api/v1/data/indices/executions/search "
         "endpoint for Organization ID: {}".format(context.organization_id))
    found_restarted_execution = False
    executions_details = json_response["hits"]["hits"]
    for execution_details in executions_details:
        assert execution_details.get("_id"), \
            ("Execution ID is not found or it is empty in the response of POST /data/api/v1/data/indices/executions/search "
             "endpoint for Organization ID: {}".format(context.organization_id))
        assert ("_source" in execution_details and execution_details["_source"] and
                "status" in execution_details["_source"] and execution_details["_source"]["status"]), \
            ("status is not found or it is empty in the response of POST /data/api/v1/data/indices/executions/search "
             "endpoint for Organization ID: {}".format(context.organization_id))
        if (execution_details["_id"] == context.global_variables["restarted_execution_id"] and
                execution_details["_source"]["status"].lower() == "running"):
            found_restarted_execution = True
    assert found_restarted_execution, "No restarted execution found with the expected status."


@then('The execution IDs of interrupted execution and restarted execution should be different in the response of "POST /data/api/v1/data/indices/executions/search" endpoint')
def validate_execution_ids_for_restarted_execution(context):
    assert context.execution_id != context.global_variables["restarted_execution_id"], \
        "The execution IDs of interrupted and restarted executions should be different."


@when('I send a "POST" request to the endpoint "/connection-manager/api/v1/connections" with the API oath2 client credential connection payload')
def send_request_post_connection_api_oath2_client_credentials_success(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/connection-manager/api/v1/connections" with "{}" json file '
                          'in the "connection_manager_service" directory'
                          .format("post_connections_request_api_oath2_client_credential_success.json"))


@then('The response body of "POST" "/connection-manager/api/v1/connections" should contain Connection ID for the API oath2 client credential connection')
def validate_response_post_connection_api_oath2_client_credentials_success(context):
    response_json = context.response_json
    assert "id" in response_json and response_json["id"] and response_json["id"] == context.connection_id, \
        ("Response of POST /connection-manager/api/v1/connections does not contain 'id' field or it is not equal "
         "to the expected connection ID for the API oath2 client credential connection.")


@then('The response body of "{endpoint}" should contain decrypted value for the client_secret parameter')
def validate_client_secret_decrypted(context, endpoint):
    response_json = context.response_json
    assert response_json.get("config"), \
        "config parameter is missing or it is empty in the response of the {} endpoint.".format(endpoint)
    assert "auth" in response_json["config"] and response_json["config"]["auth"], \
        "auth parameter is missing or it is empty in the response of the {} endpoint.".format(endpoint)
    assert "client_secret" in response_json["config"]["auth"] and response_json["config"]["auth"]["client_secret"], \
        "client_secret parameter is missing or it is empty in the response of the {} endpoint.".format(endpoint)
    assert response_json["config"]["auth"]["client_secret"] == context.api_connection_secret, \
        ("The response of the {} endpoint does not contain decrypted value for the client_secret parameter."
         .format(endpoint))


@when('I send a "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs/<connection_id>" with ID of the API oath2 client credential connection')
def send_request_get_connection_doc_by_connection_id(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs/{}"'
                          .format(context.connection_id))


@then('The response body of "GET" "/data/api/v1/data/indices/connections/docs/<connection_id>" should not contain decrypted value for the client_secret parameter')
def validate_password_get_connection_doc_by_connection_id(context):
    response_json = context.response_json
    assert response_json.get("properties"), \
        ("Response of the GET /data/api/v1/data/indices/connections/docs/<connection_id> "
         "endpoint does not contain property parameter or it is empty.")
    connection_details = response_json["properties"]
    assert connection_details.get("config"), \
        ("config parameter is missing or it is empty in the response of "
         "the GET /data/api/v1/data/indices/connections/docs/<connection_id> endpoint.")
    assert "auth" in connection_details["config"] and connection_details["config"]["auth"], \
        ("auth parameter is missing or it is empty in the response of "
         "the GET /data/api/v1/data/indices/connections/docs/<connection_id> endpoint.")
    assert ("client_secret" in connection_details["config"]["auth"] and
            connection_details["config"]["auth"]["client_secret"]), \
        ("client_secret parameter is missing or it is empty in the response of "
         "the GET /data/api/v1/data/indices/connections/docs/<connection_id> endpoint.")
    assert response_json["properties"]["config"]["auth"]["client_secret"] != context.api_connection_secret, \
        ("The response of the GET /data/api/v1/data/indices/connections/docs/<connection_id> endpoint "
         "contains decrypted value for the client_secret parameter.")


@when('I send a "POST" request to the endpoint "/connection-manager/api/v1/test-connection" with the API oath2 client credential connection payload')
def send_request_post_test_connection_api_oath2_client_credentials_success(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/connection-manager/api/v1/test-connection"' \
                          ' with "{}" json file in the "connection_manager_service" directory'
                          .format("post_connections_request_api_oath2_client_credential_success.json"))


@then('The response body of "POST" "/connection-manager/api/v1/test-connection" should contain success message for the API oath2 client credential connection')
def validate_response_post_test_connections_api_oath2_type_success(context):
    response_json = context.response_json
    assert ("success" in response_json and response_json["success"] is True and "message" in response_json
            and response_json["message"] == "OAuth2 token acquisition successful"), \
        ('Response of "POST" "/connection-manager/api/v1/test-connection" does not contain success message for '
         'the API oath2 client credential connection.')


@when('I send a "POST" request to the endpoint "/connection-manager/api/v1/test-connection" with the API oath2 client credential connection having with test object in the payload')
def send_request_post_test_connection_api_oath2_client_credentials_with_test_success(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/connection-manager/api/v1/test-connection"' \
                          ' with "{}" json file in the "connection_manager_service" directory'
                          .format("post_connections_request_api_oath2_client_credential_with_test_object_success.json"))


@then('The response body of "POST" "/connection-manager/api/v1/test-connection" should contain success message for the API oath2 client credential test connection')
def validate_response_post_test_connections_api_oath2_type_success_with_test(context):
    response_json = context.response_json
    assert ("success" in response_json and response_json["success"] is True and "message" in response_json
            and response_json["message"] == "API responded with status 200"), \
        ('Response of "POST" "/connection-manager/api/v1/test-connection" does not contain success message for '
         'the API oath2 client credential connection with test object.')


@when('I send a "PUT" request to the endpoint "/connection-manager/api/v1/connections/<connection_id>" with the API oath2 client credential connection payload and valid Connection ID')
def send_request_update_connection_api_oath2_client_credentials_success(context):
    context.execute_steps('when I send a "PUT" request to the endpoint "/connection-manager/api/v1/connections/{}"' \
                          ' with "{}" json file in the "connection_manager_service" directory'
                          .format(context.connection_id, "put_connections_request_api_oath2_client_credential_success.json"))


@then('The response body of "PUT" "/connection-manager/api/v1/connections/<connection_id>" should contain Connection ID in the response')
def validate_response_update_connection_api_oath2_client_credentials_valid(context):
    response_json = context.response_json
    assert "id" in response_json and response_json["id"] and response_json["id"] == context.connection_id, \
        ('Response of "PUT" "/connection-manager/api/v1/connections/<connection_id>" does not contain ID field for '
         'the API oath2 client credential connection or it does not have proper value.')


@then('The response body of "GET" "/connection-manager/api/v1/connections" should contain ID of API oath2 client credential connection')
def validate_api_oath2_connection_in_get_connections_response(context):
    response_json = context.response_json
    assert response_json.get("connections"), \
        "Response of GET /connection-manager/api/v1/connections does not contain 'connections' field or it is empty."
    api_connection_found = False
    for connection in response_json["connections"]:
        if "id" in connection and connection["id"] and connection["id"] == context.connection_id:
            api_connection_found = True
            break
    assert api_connection_found, \
        ("API Oath2 Connection with ID {} not found in GET /connection-manager/api/v1/connections response."
         .format(context.connection_id))


@then('The response body of "GET /connection-manager/api/v1/connections" should contain decrypted value for the client_secret parameter of the oath2 client credential connection')
def validate_client_secret_api_oath2_connection_in_get_connections_response(context):
    response_json = context.response_json
    assert response_json.get("connections"), \
        "Response of GET /connection-manager/api/v1/connections does not contain 'connections' field or it is empty."
    for connection in response_json["connections"]:
        if "id" in connection and connection["id"] and connection["id"] == context.connection_id:
            assert connection.get("config"), \
                ("config parameter is missing or it is empty in the response of the "
                 "GET /connection-manager/api/v1/connections endpoint.")
            assert "auth" in connection["config"] and connection["config"]["auth"], \
                ("auth parameter is missing or it is empty in the response of the "
                 "GET /connection-manager/api/v1/connections endpoint.")
            assert "client_secret" in connection["config"]["auth"] and connection["config"]["auth"]["client_secret"], \
                ("client_secret parameter is missing or it is empty in the response of the "
                 "GET /connection-manager/api/v1/connections endpoint.")
            assert connection["config"]["auth"]["client_secret"] == context.api_connection_secret, \
                ("The response of the GET /connection-manager/api/v1/connections endpoint does not contain decrypted "
                 "value for the client_secret parameter.")


@when('I send a "GET" request to the endpoint "/connection-manager/api/v1/connections/<connection_id>" with ID of API oath2 client credential connection')
def send_request_api_oath2_get_connection_success(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/connection-manager/api/v1/connections/{}"'
                          .format(context.connection_id))


@then('The response body of "GET" "/connection-manager/api/v1/connections/<connection_id>" should match the schema for API oath2 client credential connection')
def validate_api_oath2_connection_in_get_connection_response_success(context):
    context.execute_steps('Then The response body of "GET" "/connection-manager/api/v1/connections/<connection_id>" ' \
                          'should matched with the schema "{0}" json file in the "connection_manager_service" '
                          'directory'.format("api_oath2_client_credential_connection_response_schema.json"))


@when('I send a "GET" request to the endpoint "/connection-manager/api/v1/test-connection/<organization_id>/<connection_id>" with Organization ID and Connection ID of the API oath2 client credential connection')
def send_request_api_oath2_test_connection(context):
    context.execute_steps('when I send a "GET" request to the endpoint '
                          '"/connection-manager/api/v1/test-connection/{}/{}"'.format(context.organization_id, context.connection_id))


@then('The response body of "GET" "/connection-manager/api/v1/connections/<organization_id>/<connection_id>" should contain success message for the healthy API oath2 client credential connection')
def validate_response_test_connection_by_organization_success(context):
    response_json = context.response_json
    assert ("success" in response_json and response_json["success"] is True and "message" in response_json
            and response_json["message"] and response_json["message"] == "API responded with status 200"), \
        ('Response of "POST" "/connection-manager/api/v1/test-connection" does not contain success message for '
         'the healthy API oath2 client credential connection.')


@when('I send a "GET" request to the endpoint "/data/api/v1/data/indices/organizations/docs/<organization_id>" with ID of an organization having API oath2 client credential connection')
def send_request_api_oath2_get_organization(context):
    context.execute_steps('when I send a "GET" request to the endpoint '
                          '"/data/api/v1/data/indices/organizations/docs/{}"'.format(context.organization_id))


@then('The response body of "GET" "/data/api/v1/data/indices/organizations/docs/<organization_id>"  should contain status as "healthy" for an organization with healthy API oath2 client credential connection')
def verify_organization_status_as_healthy_get_organization_details(context):
    response_json = context.response_json
    assert response_json.get("properties"), \
        ("Response of the GET /data/api/v1/data/indices/organizations/docs/<organization_id> "
         "endpoint does not contain property parameter or it is empty.")
    assert ("status" in response_json["properties"] and response_json["properties"]["status"]
            and response_json["properties"]["status"].lower() == "healthy"), \
        ("Organization status in not healthy in the response of the "
         "GET /data/api/v1/data/indices/organizations/docs/<organization_id> endpoint.")


@then('The response body of "GET" "/data/api/v1/data/indices/connections/docs/<connection_id>" should contain error as null for the healthy API oath2 client credential connection')
def verify_connection_status_as_no_error(context):
    response_json = context.response_json
    assert response_json.get("properties"), \
        ("Response of the GET /data/api/v1/data/indices/connections/docs/<connection_id> "
         "endpoint does not contain property parameter or it is empty.")
    assert "error" in response_json["properties"] and not response_json["properties"]["error"], \
        ("Connection's error parameter value is not null in the response of the "
         "GET /data/api/v1/data/indices/connections/docs/<connection_id> endpoint.")


@then('The response body of "GET" "/connection-manager/api/v1/connections/<organization_id>/<connection_id>" should contain error message for the errored API oath2 client credential connection')
def validate_response_test_connection_by_organization_error(context):
    response_json = context.response_json
    assert ("detail" in response_json and response_json["detail"]
            and "OAuth2 token request rejected" in response_json["detail"]), \
        ('Response of "GET" "/connection-manager/api/v1/connections/<organization_id>/<connection_id>" does not contain error message for '
         'the errored API oath2 client credential connection.')


@then('The response body of "GET" "/data/api/v1/data/indices/organizations/docs/<organization_id>"  should contain status as "error" for an organization having errored API oath2 client credential connection')
def verify_organization_status_as_error(context):
    response_json = context.response_json
    assert response_json.get("properties"), \
        ("Response of the GET /data/api/v1/data/indices/organizations/docs/<organization_id> "
         "endpoint does not contain property parameter or it is empty.")
    assert ("status" in response_json["properties"] and response_json["properties"]["status"]
            and response_json["properties"]["status"].lower() == "error"), \
        ("Organization status in not error in the response of the "
         "GET /data/api/v1/data/indices/organizations/docs/<organization_id> endpoint.")


@then('The response body of "GET" "/data/api/v1/data/indices/connections/docs/<connection_id>" should contain error with proper error message for the errored API oath2 client credential connection')
def verify_connection_status_as_error(context):
    response_json = context.response_json
    assert response_json.get("properties"), \
        ("Response of the GET /data/api/v1/data/indices/connections/docs/<connection_id> "
         "endpoint does not contain property parameter or it is empty.")
    assert ("error" in response_json["properties"] and response_json["properties"]["error"]
            and response_json["properties"]["error"].lower() == "connection test failed"), \
        ("Connection's error parameter value is not proper in the response of the "
         "GET /data/api/v1/data/indices/connections/docs/<connection_id> endpoint.")


@when('I send a "DELETE" request to the endpoint "/connection-manager/api/v1/connections/<connection_id>" with ID of API oath2 client credential connection')
def send_request_delete_api_oath2_connection(context):
    context.execute_steps('when I send a "DELETE" request to the endpoint '
                          '"/connection-manager/api/v1/connections/{}"'.format(context.connection_id))


@when('I send a "GET" request to the endpoint "/data/api/v1/data/indices/organizations/docs/<organization_id>" with ID of the Organization')
def send_request_get_organization_es_details(context):
    context.execute_steps('when I send a "GET" request to the endpoint '
                          '"/data/api/v1/data/indices/organizations/docs/{}"'.format(context.organization_id))


@then('The response body of "GET" "/data/api/v1/data/indices/organizations/docs/<organization_id>" should contain "{ehr_vendor_id_value}" value for the ehr_vendor_id parameter')
def validate_organization_es_details_ehr_vendor_id(context, ehr_vendor_id_value):
    response_json = context.response_json
    assert response_json.get("properties"), \
        ("Response of the GET /data/api/v1/data/indices/organizations/docs/<organization_id> "
         "endpoint does not contain property parameter or it is empty.")
    assert ("ehr_vendor_id" in response_json["properties"] and response_json["properties"]["ehr_vendor_id"] and
            response_json["properties"]["ehr_vendor_id"] == ehr_vendor_id_value), \
        ("Response of the GET /data/api/v1/data/indices/organizations/docs/<organization_id> "
         "endpoint does not contain ehr_vendor_id parameter or it does not have proper value.")


@then('The response body of "GET" "/data/api/v1/data/indices/organizations/docs/<organization_id>" should not contain "client_id" or "client_secret" parameters or parameter with name "token" for the Athena Connection')
def validate_organization_es_details_no_sensitive_parameters(context):
    response_json = context.response_json
    assert "client_id" not in str(response_json) and context.api_connection_client_id not in str(response_json), \
        ("Response of the GET /data/api/v1/data/indices/organizations/docs/<organization_id> endpoint contains "
         "'client_id' parameter or the Athena connection client ID value, which is not expected for the Athena Connection.")
    assert "client_secret" not in str(response_json) and context.api_connection_secret not in str(response_json), \
        ("Response of the GET /data/api/v1/data/indices/organizations/docs/<organization_id> endpoint contains "
         "'client_secret' parameter or the Athena connection client secret value, which is not expected for the Athena Connection.")
    assert "token" not in str(response_json), \
        ("Response of the GET /data/api/v1/data/indices/organizations/docs/<organization_id> endpoint contains "
         "'token' parameter which is not expected for the Athena Connection.")


@when('I send a "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs/<connection_id>" with ID of the Connection')
def send_request_get_connection_es_details(context):
    context.execute_steps('when I send a "GET" request to the endpoint '
                          '"/data/api/v1/data/indices/connections/docs/{}"'.format(context.connection_id))


@then('The response body of "GET" "/data/api/v1/data/indices/connections/docs/<connection_id>" should contain "{connection_type}" value for type field')
def validate_connection_es_details_type(context, connection_type):
    response_json = context.response_json
    assert response_json.get("properties"), \
        ("Response of the GET /data/api/v1/data/indices/connections/docs/<connection_id> "
         "endpoint does not contain property parameter or it is empty.")
    assert ("type" in response_json["properties"] and response_json["properties"]["type"] and
            response_json["properties"]["type"] == connection_type), \
        ("Response of the GET /data/api/v1/data/indices/connections/docs/<connection_id> "
         "endpoint does not contain proper 'type' parameter or it has an incorrect value.")


@then('The response body of "GET" "/data/api/v1/data/indices/connections/docs/<connection_id>" should contain details of Athena Connection')
def validate_connection_es_details(context):
    response_json = context.response_json
    assert response_json.get("properties"), \
        ("Response of the GET /data/api/v1/data/indices/connections/docs/<connection_id> "
         "endpoint does not contain property parameter or it is empty.")
    connection_es_details = response_json["properties"]
    assert "type" in connection_es_details and connection_es_details["type"] == "api", \
        ("Response of the GET /data/api/v1/data/indices/connections/docs/<connection_id> "
         "endpoint does not contain 'type' parameter or it does not have proper value.")
    organization_details = context.organization_details
    assert organization_details.get("connections"), \
        "Organization details does not contain 'connections' field or it is empty."
    for connection_details in organization_details["connections"]:
        if connection_details["type"] == "api":
            assert connection_details.get("config"), \
                "Connection details does not contain 'config' field or it is empty."
            assert "auth" in connection_details["config"] and connection_details["config"]["auth"], \
                "Connection config does not contain 'auth' field or it is empty."
            auth_parameters = ["client_id", "type", "token_url", "token_endpoint_auth_method"]
            for auth_parameter in auth_parameters:
                assert (auth_parameter in connection_details["config"]["auth"] and
                        connection_details["config"]["auth"][auth_parameter] and
                        connection_details["config"]["auth"][auth_parameter] ==
                        connection_es_details["config"]["auth"][auth_parameter]), \
                    ("Connection auth does not contain '{}' field or it does not have proper value."
                     .format(auth_parameter))
            assert ("url" in connection_details["config"] and connection_details["config"]["url"] and
                    connection_details["config"]["url"] == connection_es_details["config"]["url"]), \
                "Connection config does not contain 'url' field or it does not have proper value."
            assert "test" in connection_details["config"] and connection_details["config"]["test"], \
                "Connection config does not contain 'test' field or it is empty."
            for test_parameter in connection_es_details["config"]["test"]:
                assert (test_parameter in connection_details["config"]["test"] and
                        connection_details["config"]["test"][test_parameter] and
                        connection_details["config"]["test"][test_parameter] ==
                        connection_es_details["config"]["test"][test_parameter]), \
                    ("Connection test does not contain '{}' field or it does not have proper value."
                     .format(test_parameter))


@then('The response body of "GET" "/data/api/v1/data/indices/ehr_vendors/docs" should contain "athena" in the ehr vendor list')
def validate_ehr_vendor_list(context):
    response_json = context.response_json
    assert response_json.get("docs"), \
        ("Response of the GET /data/api/v1/data/indices/ehr_vendors/docs endpoint "
         "does not contain 'docs' field or it is empty.")
    athena_vendor_found = False
    for ehr_vendor in response_json["docs"]:
        if "id" in ehr_vendor and ehr_vendor["id"] == "athena":
            athena_vendor_found = True
            break
    assert athena_vendor_found, \
        "'athena' vendor not found in the response of GET /data/api/v1/data/indices/ehr_vendors/docs endpoint."


@then('The response body of "GET" "/data/api/v1/data/indices/ehr_vendors/docs" should matched with the schema')
def validate_get_ehr_vendors_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/data/api/v1/data/indices/ehr_vendors/docs" should '
                          'matched with the schema "{0}" json file in the "gateway_service" directory'
                          .format("get_ehr_vendors_response_schema.json"))


@then('A "POST" request to the endpoint "/workflow/api/v1/workflows/compute/icd10_collection" with fiscal_year as current year should respond with status code "200" and success message with execution ID in response body')
def send_request_icd_collection(context):
    json_data = load_test_data(test_data_dir="workflow_service",
                               json_file_name="post_icd_request_success.json")
    current_year = datetime.now(timezone.utc).strftime("%Y")
    json_data["fiscal_year"] = current_year
    for _ in range(APIRetry.MAX_RETRIES):
        send_request(context, end_point_name="/workflow/api/v1/workflows/compute/icd10_collection",
                     json_payload=json_data, http_method="POST")
        if int(context.response.status_code) == 200:
            break
        time.sleep(APIRetry.ONE_MINUTE_RETRY_DELAY)
    else:
        raise AssertionError('POST /workflow/api/v1/workflows/compute/icd10_collection endpoint is not executed successfully after '
                             'retrying {} times with delay of {} seconds'
                             .format(APIRetry.MAX_RETRIES, APIRetry.ONE_MINUTE_RETRY_DELAY))
    assert int(context.response.status_code) == 200, \
        "Failed to execute POST /workflow/api/v1/workflows/compute/icd10_collection endpoint."
    assert "pipeline" in context.response_json and context.response_json["pipeline"] == "icd10_collection", \
        ("Response body of POST /workflow/api/v1/workflows/compute/icd10_collection endpoint "
         "does not contain 'pipeline' parameter with icd10_collection value.")
    assert context.response_json.get("answer"), \
        ("Response body of POST /workflow/api/v1/workflows/compute/icd10_collection endpoint "
         "does not contain 'answer' parameter.")
    assert "execution_id" in context.response_json["answer"], \
        ("Response body of POST /workflow/api/v1/workflows/compute/icd10_collection endpoint "
         "does not contain 'execution_id' in 'answer' parameter.")
    context.global_variables["icd_execution_id"] = json.loads(context.response_json["answer"])["execution_id"]


@then('A "POST" request to the endpoint "/data/api/v1/data/indices/executions/docs/<execution_id>" with ICD10 execution ID should respond with status code "200" and the status parameter with success value')
def validate_execution_status_icd_pipeline(context):
    for _ in range(APIRetry.MAX_ES_RETRIES):
        send_request(context, end_point_name="/data/api/v1/data/indices/executions/docs/{}"
                     .format(context.global_variables["icd_execution_id"]), http_method="GET")
        if (int(context.response.status_code) == 200 and "properties" in context.response_json and "status" in
                context.response_json["properties"] and
                context.response_json["properties"]["status"].lower() == "success"):
            break
        time.sleep(APIRetry.MID_RETRY_DELAY)
    else:
        raise AssertionError('GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint is not '
                             'returning execution status as success for the ICD10 collection execution after retrying '
                             '{} times with delay of {} seconds'
                             .format(APIRetry.MAX_ES_RETRIES, APIRetry.LONG_RETRY_DELAY))


@then('The response body of "GET" "/data/api/v1/data/indices/icd10_codes/docs" should return atleast 1 record for the icd10_codes')
def verify_icd_codes_exist_in_index(context):
    json_response = context.response_json
    assert ("docs" in json_response and isinstance(json_response["docs"], list) and len(json_response["docs"])) > 0, \
        "hits with hits list is not found in the response of the POST /data/api/v1/data/indices/icd10_codes/search."


@then('The response body of "GET" "/data/api/v1/data/indices/icd10_codes/docs" should matched with the schema')
def validate_get_icd10_codes_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/data/api/v1/data/indices/icd10_codes/docs" should '
                          'matched with the schema "{0}" json file in the "gateway_service" directory'
                          .format("get_icd_codes_response_schema.json"))


@then('The response body of "GET" "/data/api/v1/data/indices/icd10_notes/docs" should return atleast 1 record for the icd10_codes')
def verify_icd_notes_exist_in_index(context):
    json_response = context.response_json
    assert ("docs" in json_response and isinstance(json_response["docs"], list) and len(json_response["docs"])) > 0, \
        "hits with hits list is not found in the response of the POST /data/api/v1/data/indices/icd10_notes/search."


@then('The response body of "GET" "/data/api/v1/data/indices/icd10_notes/docs" should matched with the schema')
def validate_get_icd_notes_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/data/api/v1/data/indices/icd10_notes/docs" should '
                          'matched with the schema "{0}" json file in the "gateway_service" directory'
                          .format("get_icd_notes_response_schema.json"))


@then('The response body of "GET" "/data/api/v1/data/indices/icd10_rules/docs" should return atleast 1 record for the icd10_codes')
def verify_icd_rules_exist_in_index(context):
    json_response = context.response_json
    assert ("docs" in json_response and isinstance(json_response["docs"], list) and len(json_response["docs"])) > 0, \
        "hits with hits list is not found in the response of the POST /data/api/v1/data/indices/icd10_rules/search."


@then('The response body of "GET" "/data/api/v1/data/indices/icd10_rules/docs" should matched with the schema')
def validate_get_icd10_rules_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/data/api/v1/data/indices/icd10_rules/docs" should '
                          'matched with the schema "{0}" json file in the "gateway_service" directory'
                          .format("get_icd_rules_response_schema.json"))


@then('The response body of "GET" "/data/api/v1/data/indices/icd10_corpus_metadata/docs" should return atleast 1 record for the icd10_codes')
def verify_icd_corpus_metadata_exist_in_index(context):
    json_response = context.response_json
    assert ("docs" in json_response and isinstance(json_response["docs"], list) and len(json_response["docs"])) > 0, \
        ("hits with hits list is not found in the response of the "
         "POST /data/api/v1/data/indices/icd10_corpus_metadata/search.")


@then('The response body of "GET" "/data/api/v1/data/indices/icd10_corpus_metadata/docs" should matched with the schema')
def validate_get_icd10_corpus_metadata_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/data/api/v1/data/indices/icd10_corpus_metadata/docs" should '
                          'matched with the schema "{0}" json file in the "gateway_service" directory'
                          .format("get_icd_corpus_metadata_response_schema.json"))
