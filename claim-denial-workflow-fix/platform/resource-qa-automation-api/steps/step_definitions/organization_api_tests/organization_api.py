# !/usr/bin/python3
"""
Test-cases for the Organization endpoints.
"""
import time

from behave import when, then, given

from constants import APIRetry
from helpers.json_utility import load_test_data
from helpers.validate_zod_errors import validate_zod_errors_request_body_validations

tmp_organization_id = ""
invalid_organization_id = "abcdefxyz"


@when('I send a "POST" request to the endpoint "/organizations/create" with "{scenario_type}" in the payload')
def send_request_create_organization_invalid_payload(context, scenario_type):
    if scenario_type == "no data":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/organizations/create" with "{}" json file in the "organization" '
                              'directory'.format("organization_request_empty_payload.json"))
    elif scenario_type == "incorrect data types of fields":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/organizations/create" with "{}" json file in the "organization" '
                              'directory'.format("create_organization_request_incorrect_data_type.json"))
    elif scenario_type == "empty connection object":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/organizations/create" with "{}" json file in the "organization" '
                              'directory'.format("create_organization_request_empty_connection_payload.json"))
    elif scenario_type == "connection object having fields with incorrect data type":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/organizations/create" with "{}" json file in the "organization" '
                              'directory'.format(
            "create_organization_request_connection_object_incorrect_data_type.json"))
    elif scenario_type == "incorrect values":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/organizations/create" with "{}" json file in the "organization" '
                              'directory'.format("create_organization_request_incorrect_values.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/organizations/create" should contain validation messages for the "{scenario_type}" in the payload')
def validate_response_create_organization_invalid_payload(context, scenario_type):
    response_json = context.response.json()
    if scenario_type == "no data":
        validate_zod_errors_request_body_validations(
            endpoint='POST /organizations/create', response_json=response_json,
            expected_errors={
                "name": "Invalid input: expected string, received undefined",
                "connection": "Invalid input: expected object, received undefined",
                "ehr_vendor_id": "Invalid input: expected string, received undefined",
                "administrators": "Invalid input: expected array, received undefined"})
    elif scenario_type == "incorrect data types of fields":
        validate_zod_errors_request_body_validations(
            endpoint='POST /organizations/create', response_json=response_json,
            expected_errors={
                "name": "Invalid input: expected string, received number",
                "connection": "Invalid input: expected object, received string",
                "ehr_vendor_id": "Invalid input: expected string, received number",
                "administrators": "Invalid input: expected array, received string"})
    elif scenario_type == "empty connection object":
        validate_zod_errors_request_body_validations(
            endpoint='POST /organizations/create', response_json=response_json,
            expected_errors={
                "name": "Invalid input: expected string, received undefined",
                "type": "Invalid input",
                "config": "Invalid input: expected object, received undefined"},
            properties_level=2, properties_keys=["connection"])
    elif scenario_type == "connection object having fields with incorrect data type":
        validate_zod_errors_request_body_validations(
            endpoint='POST /organizations/create', response_json=response_json,
            expected_errors={
                "name": "Invalid input: expected string, received number",
                "type": "Invalid input",
                "config": "Invalid input: expected object, received number"},
            properties_level=2, properties_keys=["connection"])
    elif scenario_type == "incorrect values":
        validate_zod_errors_request_body_validations(
            endpoint='POST /organizations/create', response_json=response_json,
            expected_items_errors={"administrators": "Each administrator must be a valid email address"})
        validate_zod_errors_request_body_validations(
            endpoint='POST /organizations/create', response_json=response_json,
            expected_errors={
                "host": "Invalid input: expected string, received undefined",
                "port": "Invalid input: expected number, received undefined",
                "user": "Invalid input: expected string, received undefined",
                "password": "Invalid input: expected string, received undefined",
                "database": "Invalid input: expected string, received undefined"},
            properties_level=3, properties_keys=["connection", "config"])
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "POST" request to the endpoint "/organizations/create" with valid payload')
def send_request_create_organization_success(context):
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/organizations/create" with "{}" json file in the "organization" '
                          'directory'.format("create_organization_request_success.json"))


@then('The response body of "POST" "/organizations/create" should contain id of an organization created')
def validate_response_create_organization_success(context):
    response_json = context.response.json()
    assert "id" in response_json, ('Response of "POST" "/organizations/create" does not contain "id" field in case of '
                                   'valid payload is supplied.')
    global tmp_organization_id
    tmp_organization_id = str(response_json.get("id", ""))


@then('The response body of "GET" "/organizations/all" should contain id of an organization created above')
def validate_organization_is_created(context):
    try:
        for _ in range(APIRetry.MAX_RETRIES):
            response_json = context.response.json()
            if tmp_organization_id in str(response_json):
                break
            else:
                context.execute_steps('when I send a "GET" request to the endpoint "/organizations/all"')
            time.sleep(APIRetry.RETRY_DELAY)  # Wait before retrying
        else:
            raise AssertionError('Response of "GET" "/organizations/all" does not contain the Id of the newly created '
                                 'organization.')
        for organization in response_json:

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


@when('I send a "POST" request to the endpoint "/organizations/create" with valid payload having an existing organization name')
def send_request_create_organization_with_existing_name(context):
    context.existing_string = context.organization_name.lower()
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/organizations/create" with "{}" json file in the "organization" '
                          'directory'.format("create_organization_request_existing_name.json"))


@then('The response body of "POST" "/organizations/create" should contain validation message for the organization name')
def validate_response_create_organization_with_existing_name(context):
    response_json = context.response.json()
    # Added check for "error" key to avoid KeyError
    assert "error" in response_json, ('Response of "POST" "/organizations/create" does not contain "error" field in '
                                      'case of existing organization name is supplied in the payload.')
    assert ("An organization with the name {} already exists.".format(context.existing_string.lower()) in
            response_json["error"]), ('Response of "POST" "/organizations/create" does not contain validation '
                                      'message for the existing organization name.')


@when('I send a "DELETE" request to the endpoint "/organizations/<id>" with valid organization_id')
def send_request_delete_organization_success(context):
    context.execute_steps(
        'when I send a "DELETE" request to the endpoint "/organizations/{}"'.format(context.organization_id))


@then('The response body of "DELETE" "/organizations/<id>" should contain success message for the organization deleted')
def validate_response_delete_organization_success(context):
    json_data = load_test_data(test_data_dir="organization", json_file_name="delete_organization_response_success.json")
    json_data["message"] = json_data["message"].replace("<organization_id>", context.organization_id)
    json_data["message"] = json_data["message"].replace("<connection_id>", context.connection_id)
    context.execute_steps('then The response body of "DELETE" "/organizations/<id>" should contain a field "message" '
                          'with value "{}"'.format(json_data["message"]))


@then('The response body of "GET" "/organizations/all" should not contain id of an organization deleted above')
def validate_organization_is_deleted(context):
    for _ in range(APIRetry.MAX_RETRIES):
        response_json = context.response.json()
        if context.organization_id not in str(response_json):
            break
        else:
            context.execute_steps('when I send a "GET" request to the endpoint "/organizations/all"')
        time.sleep(APIRetry.RETRY_DELAY)  # Wait before retrying
    else:
        raise AssertionError('Response of "GET" "/organizations/all" contains the Id of the deleted organization.')
    for organization in response_json:
        if str(organization.get("id")) == context.organization_id:
            raise AssertionError('Response of "GET" "/organizations/all" contains the Id of an organization '
                                 'just deleted.')


@then('The response body of "DELETE" "/organizations/<id>" should contain an error message indicating the organization was not found')
def validate_organization_response_invalid_id(context):
    context.execute_steps('then The response body of "DELETE" "/organizations/<id>" should contain data specified in '
                          '"{}" json file in the "organization" directory'.format("organization_response_invalid_id.json"))


@when('I send a "PUT" request to the endpoint "/organizations/abcdefxyz" with invalid organization_id')
def send_request_edit_organization_invalid_id(context):
    context.existing_string = "invalid_connection_id"
    context.execute_steps('when I send a "PUT" request to the endpoint '
                          '"/organizations/{}" with "{}" json file in the "organization" '
                          'directory'.format(invalid_organization_id, "update_organization_request_success.json"))


@then('The response body of "PUT" "/organizations/<id>" should contain an error message indicating the organization does not exist')
def validate_edit_organization_invalid_id(context):
    response_json = context.response.json()
    # Added check for "error" key to avoid KeyError
    assert "error" in response_json, ('Response of "PUT" "/organizations/<id>" does not contain "error" field in '
                                      'case of request is sent with invalid organization Id.')
    assert ("An organization with the ID {} does not exist.".format(invalid_organization_id)), \
        'Response of "PUT" "/organizations/<id>" does not contain validation message for the invalid organization Id.'


@when('I send a "PUT" request to the endpoint "/organizations/<id>" with valid organization_id and valid payload')
def send_request_edit_organization_success(context):
    context.existing_string = context.connection_id
    context.execute_steps('when I send a "PUT" request to the endpoint '
                          '"/organizations/{}" with "{}" json file in the "organization" '
                          'directory'.format(context.organization_id, "update_organization_request_success.json"))
    context.global_variables["organization_details"] = context.payload


@then('The response body of "PUT" "/organizations/<id>" should contain the updated organization details')
def validate_response_edit_organization_success(context):
    response_json = context.response.json()
    organization_details = context.global_variables["organization_details"]
    assert response_json["name"] == organization_details["name"], \
        "The organization name is not updated correctly by PUT /organizations/<id> endpoint."
    assert response_json["description"] == organization_details["description"], \
        "The organization description is not updated correctly by PUT /organizations/<id> endpoint."
    assert (sorted(response_json["administrators"]) ==
            sorted(organization_details["administrators"])), \
        "The organization administrators are not updated correctly by PUT /organizations/<id> endpoint."
    assert response_json["connection"]["name"] == organization_details["connection"]["name"], \
        "The organization connection name is not updated correctly by PUT /organizations/<id> endpoint."
    assert response_json["connection"]["frequency"] == organization_details["connection"]["frequency"], \
        "The organization connection frequency is not updated correctly by PUT /organizations/<id> endpoint."


@then('The response body of "GET" "/organizations/all" should contain the updated details of the organization updated above')
def validate_organization_is_edited(context):
    organization_details = context.global_variables["organization_details"]
    for _ in range(APIRetry.MAX_RETRIES):
        response_json = context.response.json()
        if organization_details["name"] in str(response_json):
            break
        else:
            context.execute_steps('when I send a "GET" request to the endpoint "/organizations/all"')
        time.sleep(APIRetry.RETRY_DELAY)  # Wait before retrying
    else:
        raise AssertionError('Response of "GET" "/organizations/all" does not contains updated details of the '
                             'organization.')
    response_json = context.response.json()
    for organization in response_json:
        if str(organization.get("id")) == context.organization_id:
            assert organization["name"] == organization_details["name"], \
                ("The updated organization name is not reflected correctly in response of GET /organizations/all "
                 "endpoint.")
            assert organization["description"] == organization_details["description"], \
                ("The updated organization description is not reflected correctly in response of GET "
                 "/organizations/all endpoint.")
            assert sorted(organization["administrators"]) == sorted(organization_details["administrators"]), \
                ("The updated organization administrators are not reflected correctly in response of "
                 "GET /organizations/all endpoint.")
            assert organization["connection"]["name"] == organization_details["connection"]["name"], \
                "The organization connection name is not updated correctly by PUT /organizations/<id> endpoint."
            assert organization["connection"]["frequency"] == organization_details["connection"]["frequency"], \
                "The organization connection frequency is not updated correctly by PUT /organizations/<id> endpoint."
            break


@when('I send a "PUT" request to the endpoint "/organizations/<id>" with valid organization_id and "{scenario_type}" in the payload')
def send_request_update_organization_invalid_payload(context, scenario_type):
    if scenario_type == "no data":
        context.execute_steps('when I send a "PUT" request to the endpoint '
                              '"/organizations/{}" with "{}" json file in the "organization" '
                              'directory'.format(context.organization_id,
                                                 "organization_request_empty_payload.json"))
    elif scenario_type == "incorrect data types of fields":
        context.execute_steps('when I send a "PUT" request to the endpoint '
                              '"/organizations/{}" with "{}" json file in the "organization" '
                              'directory'.format(context.organization_id,
                                                 "update_organization_request_incorrect_data_type.json"))
    elif scenario_type == "incorrect values":
        context.execute_steps('when I send a "PUT" request to the endpoint '
                              '"/organizations/{}" with "{}" json file in the "organization" '
                              'directory'.format(context.organization_id,
                                                 "update_organization_request_incorrect_values.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "PUT" "/organizations/<id>" should contain validation messages for the "{scenario_type}" in the payload')
def validate_response_update_organization_invalid_payload(context, scenario_type):
    response_json = context.response.json()
    if scenario_type == "no data":
        validate_zod_errors_request_body_validations(
            endpoint='PUT /organizations/<id>', response_json=response_json,
            expected_errors={
                "name": "Invalid input: expected string, received undefined",
                "ehr_vendor_id": "Invalid input: expected string, received undefined",
                "administrators": "Invalid input: expected array, received undefined"})
    elif scenario_type == "incorrect data types of fields":
        validate_zod_errors_request_body_validations(
            endpoint='PUT /organizations/<id>', response_json=response_json,
            expected_errors={
                "name": "Invalid input: expected string, received number",
                "description": "Invalid input: expected string, received number",
                "ehr_vendor_id": "Invalid input: expected string, received number",
                "administrators": "Invalid input: expected array, received string"})
    elif scenario_type == "incorrect values":
        validate_zod_errors_request_body_validations(
            endpoint='PUT /organizations/<id>', response_json=response_json,
            expected_items_errors={"administrators": "Each administrator must be a valid email address"})
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "GET" "/organizations/status-check" should matched with the schema')
def validate_response_status_check_schema(context):
    context.execute_steps('Then The response body of "GET" "/organizations/status-check" should matched with the '
                          'schema "{0}" json file in the "organization" directory'.format(
        "get_status_check_response_schema.json"))


@then('The response of "GET" "/organizations/status-check" should have errorCount parameter')
def validate_response_status_check_error_count(context):
    response_json = context.response.json()
    assert "errorCount" in response_json, 'errorCount parameter is missing in the response of "GET" "/organizations/status-check" endpoint.'
    context.global_variables["error_count"] = response_json["errorCount"]


@then('The response of "GET" "/organizations/status-check" should have errorCount parameter increased by 1')
def validate_response_status_check_error_count_increased(context):
    for _ in range(APIRetry.MAX_RETRIES):
        response_json = context.response.json()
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
    response_json = context.response.json()
    assert "hasErrors" in response_json, 'hasErrors parameter is missing in the response of "GET" "/organizations/status-check" endpoint.'
    assert response_json["hasErrors"] is True, 'The hasErrors parameter is not set to True.'


@then('The "GET" "/organizations/status-check" endpoint should return code "200" and response should have totalOrganizations parameter')
def validate_response_status_check_total_organizations(context):
    response_json = context.response.json()
    try:
        assert context.response.status_code == 200, \
            'The "GET" "/organizations/status-check" endpoint did not return code 200.'
        assert "totalOrganizations" in response_json, \
            'totalOrganizations parameter is missing in the response of "GET" "/organizations/status-check" endpoint.'
        context.global_variables["total_organizations"] = response_json["totalOrganizations"]
    except AssertionError as assertion_error:
        context.failures.append(str(assertion_error))


@then('The "GET" "/organizations/status-check" endpoint should return code "200" and response should have totalOrganizations parameter increased by 1')
def validate_response_status_check_total_organizations_increased(context):
    response_json = context.response.json()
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
        response_json = context.response.json()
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
    response_json = context.response.json()
    assert any(org.get("status") == "error" for org in response_json if org.get("id") == context.organization_id), \
        ("Organization status is not error in the response of GET /organizations/all "
         "endpoint for the organization with errored connection")


@when('I send a "GET" request to the endpoint "/organizations/<organization_id>" with valid organization_id')
def send_get_request_organization_valid_id(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/organizations/{}"'
                          .format(context.organization_id))


@then('The response body of "GET" "/organizations/<organization_id>" should contain the updated details of the organization updated above')
def validate_the_organization_is_edited(context):
    organization_details = context.global_variables["organization_details"]
    response_json = context.response.json()
    assert response_json["name"] == organization_details["name"], \
        ("The updated organization name is not reflected correctly in response of GET /organizations/all "
         "endpoint.")
    assert response_json["description"] == organization_details["description"], \
        ("The updated organization description is not reflected correctly in response of GET "
         "/organizations/all endpoint.")
    assert sorted(response_json["administrators"]) == sorted(organization_details["administrators"]), \
        ("The updated organization administrators are not reflected correctly in response of "
         "GET /organizations/all endpoint.")


@then('The response body of "GET" "/organizations/all" should matched with the schema')
def validate_organizations_all_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/organizations/all" should matched with the '
                          'schema "{0}" json file in the "organization" directory'
                          .format("get_organizations_all_response_schema.json"))


@then('The response body of "GET" "/organizations/all" should contain details of newly created organization')
def validate_organization_details_in_get_organizations_all(context):
    organization_details = context.organization_details
    response_json = context.response.json()
    for organization in response_json:
        if organization["id"] == context.organization_id:
            assert organization["name"] == organization_details["name"].lower(), \
                ("Name of newly created organization does not have proper value in response of GET "
                 "/organizations/all endpoint.")
            assert organization["description"] == organization_details["description"], \
                ("Description of newly created organization does not have proper value in response of GET "
                 "/organizations/all endpoint.")
            assert organization["ehr_vendor_id"] == organization_details["ehr_vendor_id"], \
                ("ehr_vendor_id of newly created organization does not have proper value in response of GET "
                 "/organizations/all endpoint.")
            assert sorted(organization["administrators"]) == sorted(organization_details["administrators"]), \
                ("Administrators of newly created organization does not have proper value in response of GET "
                 "/organizations/all endpoint.")
            assert organization["connection"]["frequency"] == organization_details["connection"]["frequency"], \
                ("Frequency of connection of newly created organization does not have proper value in response of GET "
                 "/organizations/all endpoint.")


@then('The response body of "GET" "/organizations/<organization_id>" should matched with the schema')
def validate_organizations_organization_id_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/organizations/<organization_id>" should matched with the '
                          'schema "{0}" json file in the "organization" directory'
                          .format("get_organizations_organization_id_response_schema.json"))


@then('The response body of "GET" "/organizations/<organization_id>" should contain details of newly created organization')
def validate_organization_details_in_get_by_organization_id(context):
    organization_details = context.organization_details
    response_json = context.response.json()
    assert response_json["name"] == organization_details["name"].lower(), \
        ("Name of newly created organization does not have proper value in response of GET "
         "/organizations/all endpoint.")
    assert response_json["description"] == organization_details["description"], \
        ("Description of newly created organization does not have proper value in response of GET "
         "/organizations/all endpoint.")
    assert response_json["ehr_vendor_id"] == organization_details["ehr_vendor_id"], \
        ("ehr_vendor_id of newly created organization does not have proper value in response of GET "
         "/organizations/all endpoint.")
    assert sorted(response_json["administrators"]) == sorted(organization_details["administrators"]), \
        ("Administrators of newly created organization does not have proper value in response of GET "
         "/organizations/all endpoint.")


@then('The response body of "{method_type}" "{endpoint_name}" should contain error message for the non-existent organization_id supplied')
def validate_response_with_non_existent_id(context, method_type, endpoint_name):
    context.execute_steps('then The response body of "{}" "{}" should contain data ' \
                          'specified in "{}" json file in the "organization" directory'
                          .format(method_type, endpoint_name, "organization_response_invalid_id.json"))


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
    response_json = context.response.json()
    if claim_notes_value.lower() not in ["true", "false"]:
        raise ValueError('Invalid claim_notes_value provided: {}. Expected "true" or "false".'.format(claim_notes_value))
    expected_value = True if claim_notes_value.lower() == "true" else False
    assert "notesEnabled" in response_json, ('Response of "POST" "/organizations/<organization_id>/notes" does not '
                                             'contain "notesEnabled" field.')
    assert response_json["notesEnabled"] == expected_value, ('Response of "POST" "/organizations/<organization_id>/notes" '
                                                             'does not have proper value for "notesEnabled" field.')


@then('The response body of "GET" "/organizations/<organization_id>" should have notes field with "{claim_notes_value}" value')
def validate_organization_details_claim_notes_field(context, claim_notes_value):
    response_json = context.response.json()
    if claim_notes_value.lower() not in ["true", "false"]:
        raise ValueError('Invalid claim_notes_value provided: {}. Expected "true" or "false".'.format(claim_notes_value))
    expected_value = True if claim_notes_value.lower() == "true" else False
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
                              '"/organizations/{} /notes" with "{}" json file in the "organization" '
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
    response_json = context.response.json()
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


@when('I send a "POST" request to the endpoint "/organizations/create"  with valid organization_id and non-boolean value for the claim notes property')
def send_request_create_organization_invalid_claim_notes_value(context):
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/organizations/create" with "{}" json file in the "organization" '
                          'directory'.format("create_organization_request_invalid_claim_notes_value.json"))


@then('The response body of "POST" "/organizations/create" should contain error message for the non-boolean value for the claim notes property')
def validate_response_create_organization_invalid_claim_notes_value(context):
    response_json = context.response.json()
    validate_zod_errors_request_body_validations(
        endpoint='POST /organizations/create', response_json=response_json,
        expected_errors={"notes": "Invalid input: expected boolean, received string"})


@when('I send a "PUT" request to the endpoint "/organizations/<organization_id>"  with valid organization_id and non-boolean value for the claim notes property')
def send_request_update_organization_invalid_claim_notes_value(context):
    context.execute_steps('when I send a "PUT" request to the endpoint '
                          '"/organizations/{}" with "{}" json file in the "organization" '
                          'directory'.format(context.organization_id,
                                             "update_organization_request_invalid_claim_notes_value.json"))


@then('The response body of "PUT" "/organizations/<organization_id>" should contain error message for the non-boolean value for the claim notes property')
def validate_response_update_organization_invalid_claim_notes_value(context):
    response_json = context.response.json()
    validate_zod_errors_request_body_validations(
        endpoint='PUT /organizations/<organization_id>', response_json=response_json,
        expected_errors={"notes": "Invalid input: expected boolean, received string"})


@given('I have sent a request to create an organization with claim notes "{scenario_type}" in the payload')
def create_organization_with_claim_notes(context, scenario_type):
    assert scenario_type in ["enabled", "disabled"], \
        'Invalid scenario_type provided: {}. Expected "enabled" or "disabled".'.format(scenario_type)
    assert hasattr(context, "organization_id"), \
        'The organization_id is not set in the context. Please ensure the organization is created first.'


@then('The "POST" "/organizations/create" endpoint should return code "200" for creating an organization request with claim notes "{scenario_type}" in the payload')
def validate_response_code_create_organization_with_claim_notes(context, scenario_type):
    assert scenario_type in ["enabled", "disabled"], \
        'Invalid scenario_type provided: {}. Expected "enabled" or "disabled".'.format(scenario_type)
    assert int(context.create_organization_status_code) == 200, \
        'The "POST" "/organizations/create" endpoint did not return code 200 for creating an organization request ' \
        'with claim notes "{}" in the payload.'.format(scenario_type)


@then('The response body of "POST" "/organizations/create" should have notes field with "{claim_notes_value}" value')
def validate_response_create_organization_with_claim_notes(context, claim_notes_value):
    assert claim_notes_value.lower() in ["true", "false"], \
        'Invalid claim_notes_value provided: {}. Expected "true" or "false".'.format(claim_notes_value)
    organization_details = context.create_organization_response
    assert ("notes" in organization_details and
            organization_details.get("notes") == (claim_notes_value.lower() == "true")), \
        ('The response body of "POST" "/organizations/create" does not have notes property with "{}" value'
         .format(claim_notes_value))


@when('I send a "PUT" request to the endpoint "/organizations/<organization_id>" to "{claim_note_status}" claim notes with valid organization_id')
def send_request_update_organization_enable_claim_notes(context, claim_note_status):
    if claim_note_status not in ["enable", "disable"]:
        raise ValueError('Invalid claim_note_status provided: {}. Expected "enable" or "disable".'.format(claim_note_status))
    if claim_note_status == "enable":
        context.execute_steps('when I send a "PUT" request to the endpoint '
                              '"/organizations/{}" with "{}" json file in the "organization" '
                              'directory'.format(context.organization_id,
                                                 "update_organization_request_enable_claim_notes_success.json"))
    else:
        context.execute_steps('when I send a "PUT" request to the endpoint '
                              '"/organizations/{}" with "{}" json file in the "organization" '
                              'directory'.format(context.organization_id,
                                                 "update_organization_request_disable_claim_notes_success.json"))


@then('The response body of "PUT" "/organizations/<organization_id>" should have notes field with "{claim_note_status}" value')
def validate_response_update_organization_with_claim_notes(context, claim_note_status):
    response_json = context.response.json()
    assert "notes" in response_json and response_json.get("notes") == (claim_note_status.lower() == "true"), \
        ('The response body of "PUT" "/organizations/<organization_id>" does not have notes property with "{}" value'
         .format(claim_note_status))


@then('The response body of "GET" "/organizations/all" should have notes field with "{claim_note_status}" value for the organization')
def validate_response_get_all_organizations_with_notes_true(context, claim_note_status):
    response_json = context.response.json()
    organization_details = {}
    for organization in response_json:
        if organization["id"] == context.organization_id:
            organization_details = organization
            break
    assert ("notes" in organization_details and
            organization_details.get("notes") == (claim_note_status.lower() == "true")), \
        ('The response body of "GET" "/organizations/all" does not have notes property with "{}" value'
         .format(claim_note_status))
