# !/usr/bin/python3
"""
Test-cases for the Organization endpoints.
"""
import time

from behave import when, then, given

from constants import APIRetry
from helpers.validate_zod_errors import validate_zod_errors_request_body_validations

tmp_organization_id = ""
invalid_organization_id = "abcdefxyz"


@when('I send a "POST" request to the endpoint "/organizations/multiconnection/create" with "{scenario_type}" in the payload')
def send_request_create_organization_invalid_payload(context, scenario_type):
    if scenario_type == "no data":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/organizations/multiconnection/create" with "{}" json file in the "organization" '
                              'directory'.format("organization_request_empty_payload.json"))
    elif scenario_type == "incorrect data types of fields":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/organizations/multiconnection/create" with "{}" json file in the "organization" '
                              'directory'.format("create_organization_request_incorrect_data_type.json"))
    elif scenario_type == "empty connections object":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/organizations/multiconnection/create" with "{}" json file in the "organization" '
                              'directory'.format("create_organization_request_empty_connection_payload.json"))
    elif scenario_type == "connections object having fields with incorrect data type":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/organizations/multiconnection/create" with "{}" json file in the "organization" '
                              'directory'.format(
            "create_organization_request_connection_object_incorrect_data_type.json"))
    elif scenario_type == "incorrect values":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/organizations/multiconnection/create" with "{}" json file in the "organization" '
                              'directory'.format("create_organization_request_incorrect_values.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/organizations/multiconnection/create" should contain validation messages for the "{scenario_type}" in the payload')
def validate_response_create_organization_invalid_payload(context, scenario_type):
    response_json = context.response_json
    if scenario_type == "no data":
        validate_zod_errors_request_body_validations(
            endpoint='POST /organizations/multiconnection/create', response_json=response_json,
            expected_errors={
                "name": "Invalid input: expected string, received undefined",
                "connections": "Invalid input: expected array, received undefined",
                "ehr_vendor_id": "Invalid input: expected string, received undefined",
                "administrators": "Invalid input: expected array, received undefined"})
    elif scenario_type == "incorrect data types of fields":
        validate_zod_errors_request_body_validations(
            endpoint='POST /organizations/multiconnection/create', response_json=response_json,
            expected_errors={
                "name": "Invalid input: expected string, received number",
                "connections": "Invalid input: expected array, received string",
                "ehr_vendor_id": "Invalid input: expected string, received number",
                "administrators": "Invalid input: expected array, received string"})
    elif scenario_type == "empty connections object":
        validate_zod_errors_request_body_validations(
            endpoint='POST /organizations/multiconnection/create', response_json=response_json,
            expected_errors={
                "name": "Invalid input: expected string, received undefined",
                "type": "Invalid option",
                "config": "Invalid input: expected object, received undefined"},
            properties_level=2, properties_keys=["connections"], property_types=["array"])
    elif scenario_type == "connections object having fields with incorrect data type":
        validate_zod_errors_request_body_validations(
            endpoint='POST /organizations/multiconnection/create', response_json=response_json,
            expected_errors={
                "name": "Invalid input: expected string, received number",
                "type": "Invalid option",
                "config": "Invalid input: expected object, received number"},
            properties_level=2, properties_keys=["connections"], property_types=["array"])
    elif scenario_type == "incorrect values":
        validate_zod_errors_request_body_validations(
            endpoint='POST /organizations/multiconnection/create', response_json=response_json,
            expected_items_errors={"administrators": "Each administrator must be a valid email address"})
        validate_zod_errors_request_body_validations(
            endpoint='POST /organizations/multiconnection/create', response_json=response_json,
            expected_errors={
                "host": "Invalid input: expected string, received undefined",
                "port": "Invalid input: expected number, received undefined",
                "user": "Invalid input: expected string, received undefined",
                "password": "Invalid input: expected string, received undefined",
                "database": "Invalid input: expected string, received undefined"},
            properties_level=3, properties_keys=["connections", "config"], property_types=["array", "object"])
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "POST" request to the endpoint "/organizations/multiconnection/create" with valid payload')
def send_request_create_organization_success(context):
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/organizations/multiconnection/create" with "{}" json file in the "organization" '
                          'directory'.format("create_organization_request_success.json"))


@then('The response body of "POST" "/organizations/multiconnection/create" should contain id of an organization created')
def validate_response_create_organization_success(context):
    response_json = context.response_json
    assert "id" in response_json, ('Response of "POST" "/organizations/multiconnection/create" does not contain '
                                   '"id" field in case of valid payload is supplied.')
    global tmp_organization_id
    tmp_organization_id = str(response_json.get("id", ""))


@then('The response body of "GET" "/organizations/all" should contain id of an organization created above')
def validate_organization_is_created(context):
    try:
        for _ in range(APIRetry.MAX_RETRIES):
            response_json = context.response_json
            if tmp_organization_id in str(response_json):
                break
            else:
                context.execute_steps('when I send a "GET" request to the endpoint "/organizations/all?type=offset&page=1&size=1000"')
            time.sleep(APIRetry.RETRY_DELAY)  # Wait before retrying
        else:
            raise AssertionError('Response of "GET" "/organizations/all" does not contain the Id of the newly created '
                                 'organization.')
        for organization in response_json["data"]:
            if str(organization.get("id")) == tmp_organization_id:
                break
        else:
            raise AssertionError('Response of "GET" "/organizations/all" does not contain the Id of an organization '
                                 'just created.')
    except Exception as err:
        raise err
    finally:
        context.execute_steps(
            'when I send a "DELETE" request to the endpoint "/organizations/{}"'.format(tmp_organization_id))


@when('I send a "POST" request to the endpoint "/organizations/multiconnection/create" with valid payload having an existing organization name')
def send_request_create_organization_with_existing_name(context):
    context.existing_string = context.organization_name.lower()
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/organizations/multiconnection/create" with "{}" json file in the "organization" '
                          'directory'.format("create_organization_request_existing_name.json"))


@then('The response body of "POST" "/organizations/multiconnection/create" should contain validation message for the organization name')
def validate_response_create_organization_with_existing_name(context):
    response_json = context.response_json
    # Added check for "error" key to avoid KeyError
    assert "error" in response_json, ('Response of "POST" "/organizations/multiconnection/create" does not contain "error" field in '
                                      'case of existing organization name is supplied in the payload.')
    assert ("An organization with the name {} already exists.".format(context.existing_string.lower()) in
            response_json["error"]), ('Response of "POST" "/organizations/multiconnection/create" does not '
                                      'contain validation message for the existing organization name.')


@when('I send a "DELETE" request to the endpoint "/organizations/<id>" with valid organization_id')
def send_request_delete_organization_success(context):
    context.execute_steps(
        'when I send a "DELETE" request to the endpoint "/organizations/{}"'.format(context.organization_id))


@then('The response body of "DELETE" "/organizations/<id>" should contain success message for the organization deleted')
def validate_response_delete_organization_success(context):
    response_json = context.response_json
    assert "message" in response_json, ('Response of "DELETE" "/organizations/<id>" does not contain '
                                        '"message" field in case of successful deletion of organization.')
    assert (("Organization {} and connections {} deleted successfully"
             .format(context.organization_id, "{}, {}"
                     .format(context.connection_id_list[0], context.connection_id_list[1]))
             in response_json["message"]) or
            ("Organization {} and connections {} deleted successfully"
             .format(context.organization_id, "{}, {}"
                     .format(context.connection_id_list[1], context.connection_id_list[0]))
             in response_json["message"])), \
        ('Response of "DELETE" "/organizations/<id>" does not contain the expected success '
         'message for the deletion of organization and its connections.')


@then('The response body of "GET" "/organizations/all" should not contain id of an organization deleted above')
def validate_organization_is_deleted(context):
    for _ in range(APIRetry.MAX_RETRIES):
        response_json = context.response_json
        if context.organization_id not in str(response_json):
            break
        else:
            context.execute_steps('when I send a "GET" request to the endpoint "/organizations/all?type=offset&page=1&size=1000"')
        time.sleep(APIRetry.RETRY_DELAY)  # Wait before retrying
    else:
        raise AssertionError('Response of "GET" "/organizations/all" contains the Id of the deleted organization.')
    for organization in response_json["data"]:
        if str(organization.get("id")) == context.organization_id:
            raise AssertionError('Response of "GET" "/organizations/all" contains the Id of an organization '
                                 'just deleted.')


@then('The response body of "DELETE" "/organizations/<id>" should contain an error message indicating the organization was not found')
def validate_organization_response_invalid_id(context):
    context.execute_steps('then The response body of "DELETE" "/organizations/<id>" should contain data specified in '
                          '"{}" json file in the "organization" directory'
                          .format("organization_response_invalid_id.json"))


@when('I send a "PUT" request to the endpoint "/organizations/multiconnection/abcdefxyz" with invalid organization_id')
def send_request_edit_organization_invalid_id(context):
    context.existing_string = "invalid_connection_id"
    context.execute_steps('when I send a "PUT" request to the endpoint '
                          '"/organizations/multiconnection/{}" with "{}" json file in the "organization" '
                          'directory'.format(invalid_organization_id, "update_organization_request_success.json"))


@then('The response body of "PUT" "/organizations/multiconnection/<id>" should contain an error message indicating the organization does not exist')
def validate_edit_organization_invalid_id(context):
    response_json = context.response_json
    # Added check for "error" key to avoid KeyError
    assert "error" in response_json, ('Response of "PUT" "/organizations/multiconnection/<id>" does not contain '
                                      '"error" field in case of request is sent with invalid organization Id.')
    assert ("An organization with the ID {} does not exist.".format(invalid_organization_id) in response_json["error"]), \
        ('Response of "PUT" "/organizations/multiconnection/<id>" does not contain validation message for '
         'the invalid organization Id.')


@when('I send a "PUT" request to the endpoint "/organizations/multiconnection/<id>" with valid organization_id and valid payload')
def send_request_edit_organization_success(context):
    context.existing_string = context.connection_id
    context.execute_steps('when I send a "PUT" request to the endpoint '
                          '"/organizations/multiconnection/{}" with "{}" json file in the "organization" '
                          'directory'.format(context.organization_id, "update_organization_request_success.json"))
    context.global_variables["organization_details"] = context.payload


@then('The response body of "PUT" "/organizations/multiconnection/<id>" should contain the updated organization details')
def validate_response_edit_organization_success(context):
    response_json = context.response_json
    organization_details = context.global_variables["organization_details"]
    assert "name" in response_json and response_json["name"] == organization_details["name"], \
        "The organization name is not updated correctly by PUT /organizations/multiconnection/<id> endpoint."
    assert "description" in response_json and response_json["description"] == organization_details["description"], \
        "The organization description is not updated correctly by PUT /organizations/multiconnection/<id> endpoint."
    assert ("administrators" in response_json and sorted(response_json["administrators"]) ==
            sorted(organization_details["administrators"])), \
        "The organization administrators are not updated correctly by PUT /organizations/multiconnection/<id> endpoint."
    expected_connections_by_type = {
        connection.get("type"): connection for connection in organization_details.get("connections", [])
    }
    connection_ids = getattr(context, "connection_id_list", [])
    assert connection_ids, \
        "Connection IDs are missing in the test context after organization update."
    updated_connections_by_type = {}
    for connection_id in connection_ids:
        context.execute_steps('when I send a "GET" request to the endpoint "/connections/{}"'.format(connection_id))
        assert int(context.response.status_code) == 200, \
            'GET "/connections/{}" did not return status code 200 after organization update.'.format(connection_id)
        connection_response = context.response_json
        connection_type = connection_response.get("type")
        if connection_type in expected_connections_by_type:
            updated_connections_by_type[connection_type] = connection_response
    for connection_type, expected_connection in expected_connections_by_type.items():
        assert connection_type in updated_connections_by_type, \
            'Updated "{}" connection is missing from GET "/connections/<connection_id>" responses.'.format(connection_type)
        updated_connection = updated_connections_by_type[connection_type]
        assert updated_connection["name"] == expected_connection["name"], \
            'The "{}" connection name is not updated correctly.'.format(connection_type)
        assert updated_connection["frequency"] == expected_connection["frequency"], \
            'The "{}" connection frequency is not updated correctly.'.format(connection_type)


@then('The response body of "GET" "/organizations/all" should contain the updated details of the organization updated above')
def validate_organization_is_edited(context):
    organization_details = context.global_variables["organization_details"]
    for _ in range(APIRetry.MAX_RETRIES):
        response_json = context.response_json
        if organization_details["name"] in str(response_json):
            break
        else:
            context.execute_steps('when I send a "GET" request to the endpoint "/organizations/all?type=offset&page=1&size=1000"')
        time.sleep(APIRetry.RETRY_DELAY)  # Wait before retrying
    else:
        raise AssertionError('Response of "GET" "/organizations/all" does not contains updated details of the '
                             'organization.')
    response_json = context.response_json
    assert response_json is not None, \
        'Response of "GET" "/organizations/all" endpoint is empty.'
    assert "data" in response_json, \
        'Response of "GET" "/organizations/all" endpoint does not contain "data" field.'
    assert isinstance(response_json["data"], list), \
        'Response of "GET" "/organizations/all" endpoint "data" field is not a list.'
    assert len(response_json["data"]) > 0, \
        'Response of "GET" "/organizations/all" endpoint does not contain any organization.'
    for organization in response_json["data"]:
        if organization.get("id") == context.organization_id:
            response_organization = organization
            break
    else:
        raise AssertionError('Response of "GET" "/organizations/all" endpoint does not contain the ' \
                             'organization with id {}.'.format(context.organization_id))
    ehr_connection_details, smb_connection_details = None, None
    for connection in organization_details["connections"]:
        if connection.get("type") == "sql":
            ehr_connection_details = connection
        if connection.get("type") == "smb":
            smb_connection_details = connection
    assert ehr_connection_details, \
        "EHR connection details are missing in the payload used for updating organization."
    assert smb_connection_details, \
        "SMB connection details are missing in the payload used for updating organization."
    assert "connections" in response_organization, \
        "Connections are missing in the response of GET /organizations/all endpoint."
    assert isinstance(response_organization["connections"], list), \
        "Connections in the response of GET /organizations/all endpoint is not a list."
    assert len(response_organization["connections"]) == len(organization_details["connections"]), \
        "The number of connections in the response of GET /organizations/all endpoint is not correct."
    assert any(connection.get("type") == "sql" for connection in response_organization["connections"]), \
        "SQL connection is missing in the response of GET /organizations/all endpoint."
    assert any(connection.get("type") == "smb" for connection in response_organization["connections"]), \
        "SMB connection is missing in the response of GET /organizations/all endpoint."
    assert response_organization["name"].lower() == organization_details["name"].lower(), \
        ("Name of newly created organization does not have proper value in response of GET "
         "/organizations/all endpoint.")
    assert response_organization["description"] == organization_details["description"], \
        ("Description of newly created organization does not have proper value in response of GET "
         "/organizations/all endpoint.")
    assert response_organization["ehr_vendor_id"] == organization_details["ehr_vendor_id"], \
        ("ehr_vendor_id of newly created organization does not have proper value in response of GET "
         "/organizations/all endpoint.")
    assert sorted(response_organization["administrators"]) == sorted(organization_details["administrators"]), \
        ("Administrators of newly created organization does not have proper value in response of GET "
         "/organizations/all endpoint.")
    for connection in response_organization.get("connections", []):
        if connection.get("type") == "sql":
            assert connection["name"] == ehr_connection_details["name"], \
                ("Name of connection of newly created organization does not have proper value in response of GET "
                 "/organizations/all endpoint.")
            assert connection["frequency"] == ehr_connection_details["frequency"], \
                ("Frequency of EHR connection of newly created organization does not have proper value in response of GET "
                 "/organizations/all endpoint.")
        if connection.get("type") == "smb":
            assert connection["name"] == smb_connection_details["name"], \
                ("Name of connection of newly created organization does not have proper value in response of GET "
                 "/organizations/all endpoint.")
            assert connection["frequency"] == smb_connection_details["frequency"], \
                ("Frequency of SMB connection of newly created organization does not have proper value in response of GET "
                 "/organizations/all endpoint.")


@when('I send a "PUT" request to the endpoint "/organizations/multiconnection/<id>" with valid organization_id and "{scenario_type}" in the payload')
def send_request_update_organization_invalid_payload(context, scenario_type):
    if scenario_type == "incorrect data types of fields":
        context.execute_steps('when I send a "PUT" request to the endpoint '
                              '"/organizations/multiconnection/{}" with "{}" json file in the "organization" '
                              'directory'.format(context.organization_id,
                                                 "update_organization_request_incorrect_data_type.json"))
    elif scenario_type == "incorrect values":
        context.execute_steps('when I send a "PUT" request to the endpoint '
                              '"/organizations/multiconnection/{}" with "{}" json file in the "organization" '
                              'directory'.format(context.organization_id,
                                                 "update_organization_request_incorrect_values.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "PUT" "/organizations/multiconnection/<id>" should contain validation messages for the "{scenario_type}" in the payload')
def validate_response_update_organization_invalid_payload(context, scenario_type):
    response_json = context.response_json
    if scenario_type == "incorrect data types of fields":
        validate_zod_errors_request_body_validations(
            endpoint='PUT /organizations/multiconnection/<id>', response_json=response_json,
            expected_errors={
                "name": "Invalid input: expected string, received number",
                "description": "Invalid input: expected string, received number",
                "ehr_vendor_id": "Invalid input: expected string, received number",
                "administrators": "Invalid input: expected array, received string"})
    elif scenario_type == "incorrect values":
        assert "administrators do not exist or do not have admin role" in response_json["error"], \
            ('Response of "PUT" "/organizations/multiconnection/<id>" does not contain proper error in case of '
             'errored connection is supplied with "{}"'.format(scenario_type))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "GET" "/organizations/status-check" should matched with the schema')
def validate_response_status_check_schema(context):
    context.execute_steps('Then The response body of "GET" "/organizations/status-check" should matched with the '
                          'schema "{0}" json file in the "organization" directory'.format(
        "get_status_check_response_schema.json"))


@then('The response of "GET" "/organizations/status-check" should have errorCount parameter')
def validate_response_status_check_error_count(context):
    response_json = context.response_json
    assert "errorCount" in response_json, \
        'errorCount parameter is missing in the response of "GET" "/organizations/status-check" endpoint.'
    context.global_variables["error_count"] = response_json["errorCount"]


@then('The response of "GET" "/organizations/status-check" should have errorCount parameter increased by 1')
def validate_response_status_check_error_count_increased(context):
    for _ in range(APIRetry.MAX_RETRIES):
        response_json = context.response_json
        if "errorCount" in response_json and response_json["errorCount"] == context.global_variables["error_count"] + 1:
            break
        else:
            context.execute_steps('when I send a "GET" request to the endpoint "/organizations/status-check"')
        time.sleep(APIRetry.RETRY_DELAY)  # Wait before retrying
    else:
        raise AssertionError('Response of "GET" "/organizations/status-check" has improper value for errorCount.')
    assert response_json["errorCount"] == context.global_variables[
        "error_count"] + 1, 'The errorCount parameter is not increased by 1.'
    context.global_variables["error_count"] = response_json["errorCount"]


@then('The response of "GET" "/organizations/status-check" should have hasErrors set to True')
def validate_response_status_check_has_errors(context):
    response_json = context.response_json
    assert "hasErrors" in response_json, 'hasErrors parameter is missing in the response of "GET" '
    '"/organizations/status-check" endpoint.'
    assert response_json["hasErrors"] is True, 'The hasErrors parameter is not set to True.'


@then('The response status code should be "200" and response should have totalOrganizations parameter')
def validate_response_status_check_total_organizations(context):
    response_json = context.response_json
    try:
        assert context.response.status_code == 200, \
            'The "GET" "/organizations/status-check" endpoint did not return code 200.'
        assert "totalOrganizations" in response_json, \
            ('totalOrganizations parameter is missing in the response of "GET" '
             '"/organizations/status-check" endpoint.')
        context.global_variables["total_organizations"] = response_json["totalOrganizations"]
    except AssertionError as assertion_error:
        context.failures.append(str(assertion_error))


@then('The response status code should be "200" and response should have totalOrganizations parameter increased by 1')
def validate_response_status_check_total_organizations_increased(context):
    response_json = context.response_json
    try:
        assert context.response.status_code == 200, \
            'The "GET" "/organizations/status-check" endpoint did not return code 200.'
        assert "totalOrganizations" in response_json, \
            'totalOrganizations parameter is missing in the response of "GET" "/organizations/status-check" endpoint.'
        assert response_json["totalOrganizations"] == context.global_variables[
            "total_organizations"] + 1, 'The totalOrganizations parameter is not increased by 1.'
    except AssertionError as assertion_error:
        context.failures.append(str(assertion_error))


@then('The response of "GET" "/organizations/status-check" should have errorCount parameter decreased by 1')
def validate_response_status_check_error_count_decreased(context):
    for _ in range(APIRetry.MAX_RETRIES):
        response_json = context.response_json
        if "errorCount" in response_json and response_json["errorCount"] == context.global_variables["error_count"] - 1:
            break
        else:
            context.execute_steps('when I send a "GET" request to the endpoint "/organizations/status-check"')
        time.sleep(APIRetry.RETRY_DELAY)  # Wait before retrying
    else:
        raise AssertionError('Response of "GET" "/organizations/status-check" has improper value for errorCount.')
    assert response_json["errorCount"] == context.global_variables["error_count"] - 1, \
        'The errorCount parameter is not decreased by 1.'
    context.global_variables["error_count"] = response_json["errorCount"]


@then('The response body of "GET" "/organizations/all" should contain error status for the organization with errored connection')
def validate_response_organizations_all_error_status(context):
    response_json = context.response_json
    assert response_json is not None, \
        'Response of "GET" "/organizations/all" endpoint is empty.'
    assert "data" in response_json, \
        'Response of "GET" "/organizations/all" endpoint does not contain "data" field.'
    assert isinstance(response_json["data"], list), \
        'Response of "GET" "/organizations/all" endpoint "data" field is not a list.'
    assert len(response_json["data"]) > 0, \
        'Response of "GET" "/organizations/all" endpoint does not contain any organization.'
    assert any(org.get("status") == "error" for org in response_json["data"] if org.get("id") == context.organization_id), \
        ("Organization status is not error in the response of GET /organizations/all "
         "endpoint for the organization with errored connection")


@when('I send a "GET" request to the endpoint "/organizations/<organization_id>" with valid organization_id')
def send_get_request_organization_valid_id(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/organizations/{}"'
                          .format(context.organization_id))


@then('The response body of "GET" "/organizations/<organization_id>" should contain the updated details of the organization updated above')
def validate_the_organization_is_edited(context):
    organization_details = context.global_variables["organization_details"]
    response_json = context.response_json
    assert "name" in response_json and response_json["name"] == organization_details["name"], \
        ("The updated organization name is not reflected correctly in response of GET /organizations/<organization_id> "
         "endpoint.")
    assert "description" in response_json and response_json["description"] == organization_details["description"], \
        ("The updated organization description is not reflected correctly in response of GET "
         "/organizations/<organization_id> endpoint.")
    assert "administrators" in response_json and sorted(response_json["administrators"]) == sorted(organization_details["administrators"]), \
        ("The updated organization administrators are not reflected correctly in response of "
         "GET /organizations/<organization_id> endpoint.")


@then('The response body of "GET" "/organizations/all" should matched with the schema')
def validate_organizations_all_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/organizations/all" should matched with the '
                          'schema "{0}" json file in the "organization" directory'
                          .format("get_organizations_all_response_schema.json"))


@then('The response body of "GET" "/organizations/all" should contain details of an organization')
def validate_organization_details_in_get_organizations_all(context):
    organization_details = context.organization_details
    response_json = context.response_json
    assert response_json is not None, \
        'Response of "GET" "/organizations/all" endpoint is empty.'
    assert "data" in response_json, \
        'Response of "GET" "/organizations/all" endpoint does not contain "data" field.'
    assert isinstance(response_json["data"], list), \
        'Response of "GET" "/organizations/all" endpoint "data" field is not a list.'
    assert len(response_json["data"]) > 0, \
        'Response of "GET" "/organizations/all" endpoint does not contain any organization.'
    for organization in response_json["data"]:
        if organization.get("id") == context.organization_id:
            response_organization = organization
            break
    else:
        raise AssertionError('Response of "GET" "/organizations/all" endpoint does not contain the organization ' \
                             'with id {}.'.format(context.organization_id))
    ehr_connection_details, smb_connection_details = None, None
    for connection in organization_details["connections"]:
        if connection.get("type") == "sql":
            ehr_connection_details = connection
        if connection.get("type") == "smb":
            smb_connection_details = connection
    assert ehr_connection_details, \
        "EHR connection details are missing in the payload used for creating organization."
    assert smb_connection_details, \
        "SMB connection details are missing in the payload used for creating organization."
    assert "connections" in response_organization, \
        "Connections are missing in the response of GET /organizations/all endpoint."
    assert isinstance(response_organization["connections"], list), \
        "Connections in the response of GET /organizations/all endpoint is not a list."
    assert len(response_organization["connections"]) == len(organization_details["connections"]), \
        "The number of connections in the response of GET /organizations/all endpoint is not correct."
    assert any(connection.get("type") == "sql" for connection in response_organization["connections"]), \
        "SQL connection is missing in the response of GET /organizations/all endpoint."
    assert any(connection.get("type") == "smb" for connection in response_organization["connections"]), \
        "SMB connection is missing in the response of GET /organizations/all endpoint."
    assert response_organization["name"].lower() == organization_details["name"].lower(), \
        ("Name of newly created organization does not have proper value in response of GET "
         "/organizations/all endpoint.")
    assert response_organization["description"] == organization_details["description"], \
        ("Description of newly created organization does not have proper value in response of GET "
         "/organizations/all endpoint.")
    assert response_organization["ehr_vendor_id"] == organization_details["ehr_vendor_id"], \
        ("ehr_vendor_id of newly created organization does not have proper value in response of GET "
         "/organizations/all endpoint.")
    assert sorted(response_organization["administrators"]) == sorted(organization_details["administrators"]), \
        ("Administrators of newly created organization does not have proper value in response of GET "
         "/organizations/all endpoint.")
    for connection in response_organization.get("connections", []):
        if connection.get("type") == "sql":
            assert connection["frequency"] == ehr_connection_details["frequency"], \
                ("Frequency of EHR connection of newly created organization does not have proper value in response of "
                 "GET /organizations/all endpoint.")
        if connection.get("type") == "smb":
            assert connection["frequency"] == smb_connection_details["frequency"], \
                ("Frequency of SMB connection of newly created organization does not have proper value in response of "
                 "GET /organizations/all endpoint.")


@when('I send a "GET" request to the endpoint "/organizations/<organization_id>" with an organization_id')
def send_get_request_organization_existing_id(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/organizations/{}"'
                          .format(context.organization_id))


@then('The response body of "GET" "/organizations/<organization_id>" should matched with the schema')
def validate_organizations_organization_id_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/organizations/<organization_id>" should matched with the '
                          'schema "{0}" json file in the "organization" directory'
                          .format("get_organizations_organization_id_response_schema.json"))


@then('The response body of "GET" "/organizations/<organization_id>" should contain details of an organization')
def validate_organization_details_in_get_by_organization_id(context):
    organization_details = context.organization_details
    response_json = context.response_json
    assert "name" in response_json and response_json["name"].lower() == organization_details["name"].lower(), \
        ("Name of newly created organization does not have proper value in response of GET "
         "/organizations/<organization_id> endpoint.")
    assert "description" in response_json and response_json["description"] == organization_details["description"], \
        ("Description of newly created organization does not have proper value in response of GET "
         "/organizations/<organization_id> endpoint.")
    assert ("ehr_vendor_id" in response_json and response_json["ehr_vendor_id"] ==
            organization_details["ehr_vendor_id"]), \
        ("ehr_vendor_id of newly created organization does not have proper value in response of GET "
         "/organizations/<organization_id> endpoint.")
    assert ("administrators" in response_json and sorted(response_json["administrators"]) ==
            sorted(organization_details["administrators"])), \
        ("Administrators of newly created organization does not have proper value in response of GET "
         "/organizations/<organization_id> endpoint.")


@then('The response body of "{method_type}" "{endpoint_name}" should contain error message for the non-existent organization_id supplied')
def validate_response_with_non_existent_id(context, method_type, endpoint_name):
    context.execute_steps('then The response body of "{}" "{}" should contain data ' \
                          'specified in "{}" json file in the "organization" directory'
                          .format(method_type, endpoint_name, "organization_response_invalid_id.json"))


@then('The response body of "GET" "/organizations/ehr-vendors" should contain at-least one ehr vendor in the response')
def validate_organizations_ehr_vendors_response_contains_ehr_vendor(context):
    response_json = context.response_json
    assert isinstance(response_json, list) and len(response_json) > 0, \
        'Response of "GET" "/organizations/ehr-vendors" should contain at-least one ehr vendor in the response.'


@then('The response body of "GET" "/organizations/ehr-vendors" should matched with the schema')
def validate_organizations_ehr_vendors_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/organizations/ehr-vendors" should matched with the '
                          'schema "{0}" json file in the "organization" directory'
                          .format("get_ehr_vendors_schema.json"))


@when('I send a "POST" request to the endpoint "/organizations/<organization_id>/notes" to "{scenario_type}" valid organization_id')
def send_request_update_claim_note_of_an_organization(context, scenario_type):
    if scenario_type == "enable claim notes":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/organizations/{}/notes" with "{}" json file in the "organization" '
                              'directory'.format(context.organization_id,
                                                 "enable_claim_notes_request_success.json"))
    elif scenario_type == "disable claim notes":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/organizations/{}/notes" with "{}" json file in the "organization" '
                              'directory'.format(context.organization_id,
                                                 "disable_claim_notes_request_success.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/organizations/<organization_id>/notes" should have notesEnabled field with "{claim_notes_value}" value')
def validate_response_update_claim_note_of_an_organization(context, claim_notes_value):
    response_json = context.response_json
    if claim_notes_value.lower() not in ["true", "false"]:
        raise ValueError('Invalid claim_notes_value provided: {}. Expected "true" or "false".'.format(claim_notes_value))
    expected_value = claim_notes_value.lower() == "true"
    assert "notesEnabled" in response_json, ('Response of "POST" "/organizations/<organization_id>/notes" does not '
                                             'contain "notesEnabled" field.')
    assert response_json["notesEnabled"] == expected_value, \
        ('Response of "POST" "/organizations/<organization_id>/notes" '
         'does not have proper value for "notesEnabled" field.')


@then('The response body of "GET" "/organizations/<organization_id>" should have notes field with "{claim_notes_value}" value')
def validate_organization_details_claim_notes_field(context, claim_notes_value):
    response_json = context.response_json
    if claim_notes_value.lower() not in ["true", "false"]:
        raise ValueError('Invalid claim_notes_value provided: {}. Expected "true" or "false".'
                         .format(claim_notes_value))
    expected_value = claim_notes_value.lower() == "true"
    assert "notes" in response_json, ('Response of "GET" "/organizations/<organization_id>" does not '
                                      'contain "notes" field.')
    assert response_json["notes"] == expected_value, ('Response of "GET" "/organizations/<organization_id>" '
                                                      'does not have proper value for "notes" field.')


@when('I send a "POST" request to the endpoint "/organizations/<organization_id>/notes" with non-existent organization_id')
def send_request_update_claim_note_of_an_organization_invalid_id(context):
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/organizations/{}/notes" with "{}" json file in the "organization" '
                          'directory'.format(invalid_organization_id,
                                             "disable_claim_notes_request_success.json"))


@when('I send a "POST" request to the endpoint "/organizations/<organization_id>/notes" with valid organization_id and "{scenario_type}" in the payload')
def send_request_update_claim_note_of_an_organization_invalid_payload(context, scenario_type):
    if scenario_type == "no data":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/organizations/{}/notes" with "{}" json file in the "organization" '
                              'directory'.format(context.organization_id,
                                                 "organization_request_empty_payload.json"))
    elif scenario_type == "incorrect data types of enabled property":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/organizations/{}/notes" with "{}" json file in the "organization" '
                              'directory'.format(context.organization_id,
                                                 "update_claim_notes_request_incorrect_data_type.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/organizations/<organization_id>/notes" should contain validation messages for the "{scenario_type}" in the payload')
def validate_response_update_claim_note_of_an_organization_invalid_payload(context, scenario_type):
    response_json = context.response_json
    if scenario_type == "no data":
        validate_zod_errors_request_body_validations(
            endpoint='POST /organizations/<organization_id>/notes', response_json=response_json,
            expected_errors={"enabled": "Invalid input: expected boolean, received undefined"})
    elif scenario_type == "incorrect data types of enabled property":
        validate_zod_errors_request_body_validations(
            endpoint='POST /organizations/<organization_id>/notes', response_json=response_json,
            expected_errors={"enabled": "Invalid input: expected boolean, received string"})
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "POST" request to the endpoint "/organizations/multiconnection/create"  with valid organization_id and non-boolean value for the claim notes property')
def send_request_create_organization_invalid_claim_notes_value(context):
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/organizations/multiconnection/create" with "{}" json file in the "organization" '
                          'directory'.format("create_organization_request_invalid_claim_notes_value.json"))


@then('The response body of "POST" "/organizations/multiconnection/create" should contain error message for the non-boolean value for the claim notes property')
def validate_response_create_organization_invalid_claim_notes_value(context):
    response_json = context.response_json
    validate_zod_errors_request_body_validations(
        endpoint='POST /organizations/multiconnection/create', response_json=response_json,
        expected_errors={"notes": "Invalid input: expected boolean, received string"})


@given('I have sent a request to create an organization with claim notes "{scenario_type}" in the payload')
def create_organization_with_claim_notes(context, scenario_type):
    assert scenario_type in ["enabled", "disabled"], \
        'Invalid scenario_type provided: {}. Expected "enabled" or "disabled".'.format(scenario_type)
    assert hasattr(context, "organization_id"), \
        'The organization_id is not set in the context. Please ensure the organization is created first.'


@then('The response status code should be "200" for creating an organization request with claim notes "{scenario_type}" in the payload')
def validate_response_code_create_organization_with_claim_notes(context, scenario_type):
    assert scenario_type in ["enabled", "disabled"], \
        'Invalid scenario_type provided: {}. Expected "enabled" or "disabled".'.format(scenario_type)
    assert int(context.create_organization_status_code) == 200, \
        'The "POST" "/organizations/multiconnection/create" endpoint did not return code 200 for creating an organization request ' \
        'with claim notes "{}" in the payload.'.format(scenario_type)


@then('The response body of "POST" "/organizations/multiconnection/create" should have notes field with "{claim_notes_value}" value')
def validate_response_create_organization_with_claim_notes(context, claim_notes_value):
    assert claim_notes_value.lower() in ["true", "false"], \
        'Invalid claim_notes_value provided: {}. Expected "true" or "false".'.format(claim_notes_value)
    organization_details = context.create_organization_response_body
    assert ("notes" in organization_details and
            organization_details.get("notes") == (claim_notes_value.lower() == "true")), \
        ('The response body of "POST" "/organizations/multiconnection/create" does not have notes property '
         'with "{}" value'.format(claim_notes_value))


@then('The response body of "GET" "/organizations/all" should have notes field with "{claim_note_status}" value for the organization')
def validate_response_get_all_organizations_with_notes_true(context, claim_note_status):
    response_json = context.response_json
    organization_details = {}
    assert "data" in response_json, \
        'Response of "GET" "/organizations/all" endpoint does not contain "data" field.'
    for organization in response_json["data"]:
        if organization["id"] == context.organization_id:
            organization_details = organization
            break
    assert ("notes" in organization_details and
            organization_details.get("notes") == (claim_note_status.lower() == "true")), \
        ('The response body of "GET" "/organizations/all" does not have notes property with "{}" value'
         .format(claim_note_status))


@when('I send a "PATCH" request to the endpoint "/connections/test-connection/<connection_id>" with valid EHR Connection ID')
def send_request_test_ehr_connection_patch_request(context):
    context.execute_steps('when I send a "PATCH" request to the endpoint '
                          '"/connections/test-connection/{}" with "{}" json file in the "organization" '
                          'directory'.format(context.connection_id, "update_ehr_test_connection_request_success.json"))


@then('The response body of "PATCH" "/connections/test-connection/<connection_id>" should contain success message for the EHR connection')
def validate_response_test_ehr_connection_patch_request(context):
    response_json = context.response_json
    assert "success" in response_json and response_json["success"] is True, \
        ("The response body of PATCH /connections/test-connection/<connection_id> does not contain success message "
         "for the EHR connection.")
    assert ("message" in response_json and response_json["message"] ==
            "SQL connection successful and claims data verified"), \
        ("The response body of PATCH /connections/test-connection/<connection_id> does not contain "
         "the expected success message for the EHR connection.")


@when('I send a "PATCH" request to the endpoint "/connections/test-connection/<connection_id>" with valid SMB Connection ID')
def send_request_test_smb_connection_patch_request(context):
    context.execute_steps('when I send a "PATCH" request to the endpoint '
                          '"/connections/test-connection/{}" with "{}" json file in the "organization" '
                          'directory'.format(context.smb_connection_id,
                                             "update_smb_test_connection_request_success.json"))


@then('The response body of "PATCH" "/connections/test-connection/<connection_id>" should contain success message for the SMB connection')
def validate_response_test_smb_connection_patch_request(context):
    response_json = context.response_json
    assert "success" in response_json and response_json["success"] is True, \
        ("The response body of PATCH /connections/test-connection/<connection_id> does not contain success message "
         "for the EHR connection.")
    assert "message" in response_json and "SMB connection successful" in response_json["message"], \
        ("The response body of PATCH /connections/test-connection/<connection_id> does not contain "
         "the expected success message for the EHR connection.")


@when('I send a "PATCH" request to the endpoint "/connections/<connection_id>" with valid EHR Connection ID')
def send_request_patch_ehr_connection_request(context):
    context.execute_steps('when I send a "PATCH" request to the endpoint '
                          '"/connections/{}" with "{}" json file in the "organization" '
                          'directory'.format(context.connection_id, "update_ehr_connection_request_success.json"))


@then('The response body of "PATCH" "/connections/<connection_id>" should contain ID of the EHR connection details updated')
def validate_response_patch_ehr_connection_request(context):
    response_json = context.response_json
    assert "id" in response_json and response_json["id"] == context.connection_id, \
        ("The response body of PATCH /connections/<connection_id> does not contain the correct ID of "
         "the EHR connection details updated.")


@when('I send a "PATCH" request to the endpoint "/connections/<connection_id>" with valid SMB Connection ID')
def send_request_patch_smb_connection_request(context):
    context.execute_steps('when I send a "PATCH" request to the endpoint '
                          '"/connections/{}" with "{}" json file in the "organization" '
                          'directory'.format(context.smb_connection_id, "update_smb_connection_request_success.json"))


@then('The response body of "PATCH" "/connections/<connection_id>" should contain ID of the SMB connection details updated')
def validate_response_patch_smb_connection_request(context):
    response_json = context.response_json
    assert "id" in response_json and response_json["id"] == context.smb_connection_id, \
        ("The response body of PATCH /connections/<connection_id> does not contain the correct ID of "
         "the SMB connection details updated.")
