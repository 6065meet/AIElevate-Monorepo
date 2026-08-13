# !/usr/bin/python3
"""
Test-cases for the User Management endpoints.
"""
import logging
import time

from behave import then, when

from constants import APIRetry
from helpers.api_requests import send_request
from helpers.json_utility import load_test_data
from helpers.users import get_users_from_list_response
from helpers.validate_zod_errors import validate_zod_errors_request_body_validations


@then('The response body of "GET" "/user_management/roles" should matched with the schema')
def validate_get_user_management_roles_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/user_management/roles" should matched with the '
                          'schema "{0}" json file in the "user_management" directory'
                          .format("get_user_management_roles_response_schema.json"))


@then('The response body of "GET" "/user_management/roles" should contain "{role_type}" role')
def validate_get_user_management_roles_contains_role(context, role_type):
    response_json = context.response_json
    assert isinstance(response_json, list), 'Response of "GET" "/user_management/roles" API is expected to be a list.'
    roles = [role.get("roleId", "") for role in response_json]
    assert role_type in roles, ("{} is not present in the response of GET /user_management/roles API"
                                .format(role_type))


@then('The count of users based on roles match with data received by "GET" "/users/list?type=offset&page=1&size=1000" endpoint')
def validate_get_user_management_roles_user_count(context):
    response_json = context.response_json
    assert isinstance(response_json, list), 'Response of "GET" "/user_management/roles" API is expected to be a list.'
    user_role_dict = {}
    for user_role in response_json:
        user_role_dict[user_role.get("roleId", "")] = user_role.get("userCount", 0)
    context.execute_steps('when I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"')
    users_list = get_users_from_list_response(context.response_json)
    for user in users_list:
        user_roles = user.get("roles", [])
        for role in user_roles:
            if role in user_role_dict:
                user_role_dict[role] -= 1
    for role, count in user_role_dict.items():
        assert not count, ('User count for role {0} retrieved from "GET" "/user_management/roles" API, does not match'
                           ' with the response of "GET" "/users/list?type=offset&page=1&size=1000" API.'.format(role))


@when('I send a "POST" request to the endpoint "/user_management/roles/users" with ascending sort and "{role}" in the payload')
def send_post_request_user_management_roles_users_with_sort_asc(context, role):
    json_data = load_test_data(test_data_dir="user_management",
                               json_file_name="post_user_management_roles_users_request_success.json")
    json_data["roleId"] = role
    send_request(context=context, end_point_name="/user_management/roles/users?sort=asc&page_size=5",
                 json_payload=json_data, http_method="POST")


@then('The response shows list of users with "{role}" in ascending order in the count of users given in page page_size')
def validate_response_user_management_roles_users_asc(context, role):
    response_data = context.response_json
    users_list_by_role = response_data.get("users", [])
    assert len(users_list_by_role) <= 5
    context.execute_steps('when I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"')
    users_list = get_users_from_list_response(context.response_json)
    filtered_users_list = [user for user in users_list if role in user.get("roles", [])]
    sorted_filtered_users_list = sorted(filtered_users_list, key=lambda x: x.get("email", ""))
    sorted_filtered_users_email = [user.get("email", "") for user in sorted_filtered_users_list]
    assert users_list_by_role == sorted_filtered_users_email[:5], \
        "The users list is not in ascending order or does not match the expected users with the role."


@when('I send a "POST" request to the endpoint "/user_management/roles/users" with descending sort and "{role}" in the payload')
def send_post_request_user_management_roles_users_with_sort_desc(context, role):
    json_data = load_test_data(test_data_dir="user_management",
                               json_file_name="post_user_management_roles_users_request_success.json")
    json_data["roleId"] = role
    send_request(context=context, end_point_name="/user_management/roles/users?sort=desc&page_size=5",
                 json_payload=json_data, http_method="POST")


@then('The response shows list of users with "{role}" in descending order in the count of users given in page page_size')
def validate_response_user_management_roles_users_desc(context, role):
    response_data = context.response_json
    users_list_by_role = response_data.get("users", [])
    assert len(users_list_by_role) <= 5
    context.execute_steps('when I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"')
    users_list = get_users_from_list_response(context.response_json)
    filtered_users_list = [user for user in users_list if role in user.get("roles", [])]
    sorted_filtered_users_list = sorted(filtered_users_list, key=lambda x: x.get("email", ""), reverse=True)
    sorted_filtered_users_email = [user.get("email", "") for user in sorted_filtered_users_list]
    assert users_list_by_role == sorted_filtered_users_email[:5], \
        "The users list is not in descending order or does not match the expected users with the role."


@when('I send a "POST" request to the endpoint "/user_management/roles/users" with "{scenario_type}" in the payload')
def send_post_request_user_management_roles_users_invalid_payload(context, scenario_type):
    if scenario_type == "no data":
        context.execute_steps('when I send a "POST" request to the endpoint "/user_management/roles/users" with "{}" '
                              'json file in the "user_management" directory'
                              .format("user_management_request_empty_payload.json"))
    elif scenario_type == "incorrect data types of role field":
        context.execute_steps('when I send a "POST" request to the endpoint "/user_management/roles/users" with "{}" '
                              'json file in the "user_management" directory'
                              .format("post_user_management_roles_users_request_invalid_data_type.json"))
    elif scenario_type == "invalid value of role field":
        context.execute_steps('when I send a "POST" request to the endpoint "/user_management/roles/users" with "{}" '
                              'json file in the "user_management" directory'
                              .format("post_user_management_roles_users_request_invalid_value.json"))
    elif scenario_type == "empty value of role field":
        context.execute_steps('when I send a "POST" request to the endpoint "/user_management/roles/users" with "{}" '
                              'json file in the "user_management" directory'
                              .format("post_user_management_roles_users_request_empty_role_id.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/user_management/roles/users" should contain error message for "{scenario_type}" in the payload')
def validate_response_user_management_roles_users_invalid_payload(context, scenario_type):
    response_json = context.response_json
    if scenario_type in ["no data", "incorrect data types of role field", "invalid value of role field",
                         "empty value of role field"]:
        validate_zod_errors_request_body_validations(
            endpoint='POST /user_management/roles/users', response_json=response_json,
            expected_errors={"roleId": "Invalid option"})
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "POST" request to the endpoint "/user_management/bulk/update" with "{scenario_type}" in the payload')
def send_post_request_user_management_bulk_update_invalid_payload(context, scenario_type):
    if scenario_type == "no data":
        context.execute_steps('when I send a "POST" request to the endpoint "/user_management/bulk/update" with "{}" '
                              'json file in the "user_management" directory'
                              .format("user_management_request_empty_payload.json"))
    elif scenario_type == "incorrect data types of fields":
        context.execute_steps('when I send a "POST" request to the endpoint "/user_management/bulk/update" with "{}" '
                              'json file in the "user_management" directory'
                              .format("user_management_bulk_update_request_incorrect_data_type.json"))
    elif scenario_type == "incorrect data types of role field":
        context.execute_steps('when I send a "POST" request to the endpoint "/user_management/bulk/update" with "{}" '
                              'json file in the "user_management" directory'
                              .format("user_management_bulk_update_request_incorrect_data_type_roles_field.json"))
    elif scenario_type == "incorrect value of fields":
        context.execute_steps('when I send a "POST" request to the endpoint "/user_management/bulk/update" with "{}" '
                              'json file in the "user_management" directory'
                              .format("user_management_bulk_update_request_incorrect_value.json"))
    elif scenario_type == "empty value of role field":
        context.execute_steps('when I send a "POST" request to the endpoint "/user_management/bulk/update" with "{}" '
                              'json file in the "user_management" directory'
                              .format("user_management_bulk_update_request_empty_roles.json"))
    elif scenario_type == "missing role field":
        context.execute_steps('when I send a "POST" request to the endpoint "/user_management/bulk/update" with "{}" '
                              'json file in the "user_management" directory'
                              .format("user_management_bulk_update_request_missing_roles_field.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/user_management/bulk/update" should contain error message for "{scenario_type}" in the payload')
def validate_response_user_management_bulk_update_invalid_payload(context, scenario_type):
    response_json = context.response_json
    if scenario_type == "no data":
        validate_zod_errors_request_body_validations(
            endpoint='POST /user_management/bulk/update', response_json=response_json,
            expected_errors={
                "emails": "Invalid input: expected array, received undefined",
                "properties": "Invalid input: expected object, received undefined"})
    elif scenario_type == "incorrect data types of fields":
        validate_zod_errors_request_body_validations(
            endpoint='POST /user_management/bulk/update', response_json=response_json,
            expected_errors={
                "emails": "Invalid input: expected array, received number",
                "properties": "Invalid input: expected object, received string"})
    elif scenario_type == "incorrect data types of role field":
        validate_zod_errors_request_body_validations(
            endpoint='POST /user_management/bulk/update', response_json=response_json,
            expected_errors={"roles": "Invalid input: expected array, received string"},
            properties_level=2, properties_keys=["properties"])
    elif scenario_type == "incorrect value of fields":
        validate_zod_errors_request_body_validations(
            endpoint='POST /user_management/bulk/update', response_json=response_json,
            expected_items_errors={"emails": "Invalid email address"})
        validate_zod_errors_request_body_validations(
            endpoint='POST /user_management/bulk/update', response_json=response_json,
            expected_items_errors={"roles": "Invalid option"},
            properties_level=2, properties_keys=["properties"])
        validate_zod_errors_request_body_validations(
            endpoint='POST /user_management/bulk/update', response_json=response_json,
            expected_errors={"active": "Invalid input: expected boolean, received string"},
            properties_level=2, properties_keys=["properties"])
    elif scenario_type == "empty value of role field":
        validate_zod_errors_request_body_validations(
            endpoint='POST /user_management/bulk/update', response_json=response_json,
            expected_items_errors={"roles": "Invalid option"},
            properties_level=2, properties_keys=["properties"])
    elif scenario_type == "missing role field":
        validate_zod_errors_request_body_validations(
            endpoint='POST /user_management/bulk/update', response_json=response_json,
            expected_errors={"roles": "Invalid input: expected array, received undefined"},
            properties_level=2, properties_keys=["properties"])
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "POST" request to the endpoint "/user_management/bulk/delete" with "{scenario_type}" in the payload')
def send_post_request_user_management_bulk_delete_invalid_payload(context, scenario_type):
    if scenario_type == "no data":
        context.execute_steps('when I send a "POST" request to the endpoint "/user_management/bulk/delete" with "{}" '
                              'json file in the "user_management" directory'
                              .format("user_management_request_empty_payload.json"))
    elif scenario_type == "incorrect data types of email field":
        context.execute_steps('when I send a "POST" request to the endpoint "/user_management/bulk/delete" with "{}" '
                              'json file in the "user_management" directory'
                              .format("user_management_bulk_delete_request_incorrect_data_type.json"))
    elif scenario_type == "incorrect value of email field":
        context.execute_steps('when I send a "POST" request to the endpoint "/user_management/bulk/delete" with "{}" '
                              'json file in the "user_management" directory'
                              .format("user_management_bulk_delete_request_incorrect_value.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/user_management/bulk/delete" should contain error message for "{scenario_type}" in the payload')
def validate_response_user_management_bulk_delete_invalid_payload(context, scenario_type):
    response_json = context.response_json
    if scenario_type == "no data":
        validate_zod_errors_request_body_validations(
            endpoint='POST /user_management/bulk/delete', response_json=response_json,
            expected_errors={"emails": "Invalid input: expected array, received undefined"})
    elif scenario_type == "incorrect data types of email field":
        validate_zod_errors_request_body_validations(
            endpoint='POST /user_management/bulk/delete', response_json=response_json,
            expected_errors={"emails": "Invalid input: expected array, received number"})
    elif scenario_type == "incorrect value of email field":
        validate_zod_errors_request_body_validations(
            endpoint='POST /user_management/bulk/delete', response_json=response_json,
            expected_items_errors={"emails": "Invalid email address"})
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "POST" request to the endpoint "/user_management/bulk/update" with valid payload having "{role_type}" role')
def send_request_user_management_bulk_update(context, role_type):
    json_data = load_test_data(test_data_dir="user_management",
                               json_file_name="user_management_bulk_update_request_success.json")
    json_data["emails"] = context.email_addresses
    json_data["properties"]["roles"] = [role_type]
    send_request(context=context, end_point_name="/user_management/bulk/update", json_payload=json_data,
                 http_method="POST")


@then('The response body of "POST" "/user_management/bulk/update" should contain success message for the number of users updated')
def validate_response_user_management_bulk_update_success(context):
    response_json = context.response_json
    assert ("success" in response_json and response_json["success"] == 3 and
            "updated" in response_json and response_json["updated"] == 3), \
        'Response of "POST" "/user_management/bulk/update" does not contain proper count of user accounts updated.'


@then('The response body of "GET" "/users/list?type=offset&page=1&size=1000" should contain the updated role "{role_type}" for the users updated above')
def validate_response_get_user_account_bulk_update(context, role_type):
    for _ in range(APIRetry.MAX_RETRIES):
        response_json = context.response_json
        users_list = get_users_from_list_response(response_json)
        updated_users = [user for user in users_list if user.get("email", "") in context.email_addresses]
        pending_user_update = 3
        for user in updated_users:
            if role_type in user.get("roles", []):
                pending_user_update -= 1
        if not pending_user_update:
            break
        else:
            context.execute_steps('when I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"')
            time.sleep(APIRetry.RETRY_DELAY)  # Wait before retrying
    else:
        raise AssertionError('Response of "GET" "/users/list?type=offset&page=1&size=1000" does not contains updated details of the '
                             'organization.')
    response_json = context.response_json
    users_list = get_users_from_list_response(response_json)
    updated_users = [user for user in users_list if user.get("email", "") in context.email_addresses]
    assert len(updated_users) == 3, ('Number of users fetched with updated role does not match the expected count'
                                     ' in the response of "GET" "/users/list" API.')
    for user in updated_users:
        assert role_type in user.get("roles", []), \
            ('User "{}" does not have the updated role "{}" in the response of "GET" "/users/list" '
             'API.').format(user.get("email", ""), role_type)


@when('I send a "POST" request to the endpoint "/user_management/bulk/delete" with valid payload to delete users')
def send_request_user_management_bulk_delete(context):
    json_data = load_test_data(test_data_dir="user_management",
                               json_file_name="user_management_bulk_delete_request_success.json")
    json_data["emails"] = context.email_addresses
    send_request(context=context, end_point_name="/user_management/bulk/delete",
                 json_payload=json_data, http_method="POST")
    logging.info("Request of /user_management/bulk/delete API call : {}".format(json_data))


@then('The response body of "POST" "/user_management/bulk/delete" should contain success message for the number of users deleted')
def validate_response_user_management_bulk_delete_success(context):
    response_json = context.response_json
    logging.info("Response of /user_management/bulk/delete API call : {}".format(response_json))
    assert ("deleted" in response_json and response_json["deleted"] == 3 and
            "errors" in response_json and not response_json["errors"]), \
        'Response of "POST" "/user_management/bulk/delete" does not contain proper count of user accounts deleted.'


@then('The response body of "GET" "/users/list?type=offset&page=1&size=1000" should not contain the deleted users')
def validate_response_get_user_account_bulk_delete(context):
    for _ in range(APIRetry.MAX_RETRIES):
        response_json = context.response_json
        users_list = get_users_from_list_response(response_json)
        pending_user_delete = 3
        for email in context.email_addresses:
            if not any(user.get("email", "") == email for user in users_list):
                pending_user_delete -= 1
        if not pending_user_delete:
            break
        else:
            context.execute_steps('when I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"')
            time.sleep(APIRetry.RETRY_DELAY)  # Wait before retrying
    else:
        raise AssertionError('Response of "GET" "/users/list" still contains details of the deleted users.')
    response_json = context.response_json
    users_list = get_users_from_list_response(response_json)
    for user in users_list:
        assert user.get("email", "") not in context.email_addresses, \
            ('Deleted user "{}" is still present in the response of "GET" "/users/list" API.'
             .format(user.get("email", "")))
