# !/usr/bin/python3
"""
Test-cases for the Users endpoints.
"""

from behave import given, when, then

from helpers.api_requests import send_request
from helpers.email_address_generator import generate_unique_random_email_address
from helpers.json_utility import load_test_data
from helpers.users import get_users_from_list_response
from helpers.validate_zod_errors import validate_zod_errors_request_body_validations


@given('I have a non-existent email')
def set_non_existent_email(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"')
    existing_emails = [user["email"] for user in get_users_from_list_response(context.response_json)]
    context.global_variables["email"] = generate_unique_random_email_address(context, existing_emails)


@then('The response body of "GET" "/users/list?type=offset&page=1&size=1000" should contain at-least one user account in the response')
def validate_user_account_list_response_contains_user_accounts(context):
    response_json = context.response_json
    assert "data" in response_json, 'Response of "GET" "/users/list" endpoint does not contain "data" field.'
    assert len(get_users_from_list_response(response_json)) > 0, \
        'Response of "GET" "/users/list" endpoint does not contain any user account in the "data" field.'


@then('The user accounts in the response of "GET" "/users/list?type=offset&page=1&size=1000" should contain "email" field')
def validate_user_account_list_response_user_accounts_contain_email_field(context):
    response_json = context.response_json
    assert "data" in response_json and get_users_from_list_response(response_json), \
        'Response of "GET" "/users/list" endpoint does not contain "data" field or it is empty.'
    for user_account in get_users_from_list_response(response_json):
        assert "email" in user_account, \
            'Response of "GET" "/users/list" endpoint contains a user account that does not have "email" field.'


@then('The response body of "GET" "/users/list?type=offset&page=1&size=1000" should matched with the schema')
def validate_user_account_list_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/users/list?type=offset&page=1&size=1000" should matched with the schema "{0}" '
                          'json file in the "users" directory'.format("users_accounts_response_schema.json"))


@when('I send a "GET" request to the endpoint "/users/<email>" with proper email ID')
def send_request_get_email(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/users/{}"'
                          .format(context.email_address))


@then('The response body of "GET" "/users/<email>" should contain "email" field with the email ID supplied in the request')
def validate_user_details_response_contains_email_field(context):
    response_json = context.response_json
    assert "user" in response_json, 'Response of "GET" "/users/<email>" does not contain "user" field.'
    assert "email" in response_json["user"], \
        'Response of "GET" "/users/<email>" does not contain "email" field in the user object.'
    assert response_json["user"]["email"] == context.email_address, \
        ('The "email" field in the response of "GET" "/users/<email>" does not contain expected email ID {}.'
         .format(context.email_address))


@then('The response body of "GET" "/users/<email>" should matched with the schema')
def validate_user_details_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/users/<email>" should matched with the schema "{0}" '
                          'json file in the "users" directory'.format("users_email_response_schema.json"))


@when('I send a "POST" request to the endpoint "/users/<email>" with valid payload')
def send_request_post_user(context):
    json_data = load_test_data(test_data_dir="users", json_file_name="update_user_request_success.json")
    json_data["user"]["email"] = context.email_address
    send_request(context=context, end_point_name="/users/{}".format(context.email_address), json_payload=json_data,
                 http_method="POST")


@then('The response body of "POST" "/users/<email>" should contain success message for user account details updated')
def validate_response_update_user_success(context):
    context.execute_steps('then The response body of "POST" "/users/<email>" should contain data specified in '
                          '"{}" json file in the "users" directory'.format("update_user_response_success.json"))


@when('I send a "POST" request to the endpoint "/users/<email>" with "{scenario_type}" in the payload')
def send_request_post_user_invalid_field(context, scenario_type):
    if scenario_type == "missing user field":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/users/{}" with "{}" json file in the '
                              '"users" directory'.format(context.email_address,
                                                         "update_user_request_missing_user_field.json"))
    elif scenario_type == "incorrect data type for user field":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/users/{}" with "{}" json file in the '
                              '"users" directory'.format(context.email_address,
                                                         "update_user_request_incorrect_data_type_user.json"))
    elif scenario_type == "missing required fields of user object":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/users/{}" with "{}" json file in the '
                              '"users" directory'.format(context.email_address,
                                                         "update_user_request_missing_required_fields.json"))
    elif scenario_type == "incorrect data types of fields":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/users/{}" with "{}" json file in the '
                              '"users" directory'.format(context.email_address,
                                                         "update_user_request_incorrect_data_type.json"))
    elif scenario_type == "incorrect role":
        json_data = load_test_data(test_data_dir="users", json_file_name="update_user_request_incorrect_role.json")
        json_data["user"]["email"] = context.email_address
        send_request(context=context, end_point_name="/users/{}".format(context.email_address), json_payload=json_data,
                     http_method="POST")
    elif scenario_type == "empty role":
        json_data = load_test_data(test_data_dir="users", json_file_name="update_user_request_empty_role.json")
        json_data["user"]["email"] = context.email_address
        send_request(context=context, end_point_name="/users/{}".format(context.email_address), json_payload=json_data,
                     http_method="POST")
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/users/<email>" should contain the validation message for the "{scenario_type}" in the payload')
def validate_response_post_user_invalid_field(context, scenario_type):
    response_json = context.response_json
    if scenario_type == "missing user field":
        validate_zod_errors_request_body_validations(
            endpoint='POST /users/<email>', response_json=response_json,
            expected_errors={"user": "Invalid input: expected nonoptional, received undefined"})
    elif scenario_type == "incorrect data type for user field":
        validate_zod_errors_request_body_validations(
            endpoint='POST /users/<email>', response_json=response_json,
            expected_errors={"user": "Invalid input: expected object, received string"})
    elif scenario_type == "missing required fields of user object":
        validate_zod_errors_request_body_validations(
            endpoint='POST /users/<email>', response_json=response_json,
            expected_errors={
                "email": "Invalid input: expected string, received undefined",
                "active": "Invalid input: expected boolean, received undefined"},
            properties_level=2, properties_keys=["user"])
    elif scenario_type == "incorrect data types of fields":
        validate_zod_errors_request_body_validations(
            endpoint='POST /users/<email>', response_json=response_json,
            expected_errors={
                "email": "Invalid email address",
                "name": "Invalid input: expected string, received number",
                "active": "Invalid input: expected boolean, received string",
                "roles": "Invalid input: expected array, received string"},
            properties_level=2, properties_keys=["user"])
    elif scenario_type in ["incorrect role", "empty role"]:
        validate_zod_errors_request_body_validations(
            endpoint='POST /users/<email>', response_json=response_json,
            expected_items_errors={"roles": 'Invalid option'},
            properties_level=2, properties_keys=["user"])
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "POST" request to the endpoint "/users/123+-" with valid payload')
def send_request_post_user_with_invalid_email(context):
    json_data = load_test_data(test_data_dir="users", json_file_name="update_user_request_success.json")
    json_data["user"]["email"] = context.email_address
    send_request(context=context, end_point_name="/users/123+-", json_payload=json_data, http_method="POST")


@then('The response body of "{http_method}" "/users/<email>" should contain the respective validation message')
def validate_response_with_invalid_email_address(context, http_method):
    response_json = context.response_json
    if http_method == "GET":
        validate_zod_errors_request_body_validations(
            endpoint='GET /users/<email>', response_json=response_json,
            expected_errors={"email": "Invalid email address"})
    elif http_method == "POST":
        validate_zod_errors_request_body_validations(
            endpoint='POST /users/<email>', response_json=response_json,
            expected_errors={"email": "Invalid email address"})
    elif http_method == "DELETE":
        validate_zod_errors_request_body_validations(
            endpoint='DELETE /users/<email>', response_json=response_json,
            expected_errors={"email": "Invalid email address"})
    else:
        raise NotImplementedError('Step is not implemented for HTTP method - {}'.format(http_method))


@when('I send a "POST" request to the endpoint "/users/<email>" with valid payload to create the user')
def send_request_create_user(context):
    email_address = context.global_variables["email"]
    json_data = load_test_data(test_data_dir="users", json_file_name="create_user_request_success.json")
    json_data["user"]["email"] = json_data["user"]["email"].replace("<email>", email_address)
    send_request(context=context, end_point_name="/users/{}".format(email_address), json_payload=json_data,
                 http_method="POST")


@then('The response body of "POST" "/users/<email>" should contain success message for user account created and listed in the users accounts')
def validate_response_user_account_created_success(context):
    try:
        response_json = context.response_json
        assert response_json.get("success"), \
            'Response of "POST" "/users/<email>" does not contain "success" field/"success" field is not set to True in case of '
        'user account is created.'
        assert "message" in response_json and response_json["message"] == "User created successfully", \
            'Response of "POST" "/users/<email>" does not contain proper success message in case of '
        'user account is created.'
        assert "createdAt" in response_json, 'Response of "POST" "/users/<email>" does not contain "createdAt" field in case of '
        'user account is created.'
        send_request(context=context, end_point_name="/users/list?type=offset&page=1&size=1000", http_method="GET")
        response_json = context.response_json
        assert "data" in response_json, 'Response of "GET" "/users/list" does not contain "data" field.'
        for user_account in get_users_from_list_response(response_json):
            if user_account["email"] == context.global_variables["email"]:
                break
        else:
            assert False, ('Response of "GET" "/users/list" does not contain the email ID of the '
                           'user account created with email {}'.format(context.global_variables["email"]))
    except Exception as err:
        raise err
    finally:
        context.execute_steps('when I send a "DELETE" request to the endpoint "/users/{}"'
                              .format(context.global_variables["email"]))


@when('I send a "DELETE" request to the endpoint "/users/<email>" to delete the user account')
def send_request_delete_user_account(context):
    context.execute_steps('when I send a "DELETE" request to the endpoint "/users/{}"'
                          .format(context.email_address))


@then('The response body of "DELETE" "/users/<email>" should contain success message and the user account should not be listed in the users accounts')
def validate_response_delete_user_success(context):
    context.execute_steps('then The response body of "DELETE" "/users/<email>" should contain data specified in '
                          '"{}" json file in the "users" directory'.format("delete_user_response_success.json"))
    send_request(context=context, end_point_name="/users/list?type=offset&page=1&size=1000", http_method="GET")
    response_json = context.response_json
    assert "data" in response_json, 'Response of "GET" "/users/list" does not contain "data" field.'
    for user_account in get_users_from_list_response(response_json):
        if user_account["email"] == context.global_variables["email"]:
            assert False, ('Response of "GET" "/users/list" contains the email ID of the '
                           'user account deleted with email {}').format(context.global_variables["email"])


@when('I send a "{http_method}" request to the endpoint "/users/<email>" with a non-existent email')
def send_request_with_non_existent_email(context, http_method):
    context.execute_steps('when I send a "{}" request to the endpoint "/users/{}"'
                          .format(http_method, context.global_variables["email"]))


@then('The response body of "DELETE" "/users/<email>" with a non-existent email should contain the respective validation message')
def validate_response_delete_user_with_non_existent_email(context):
    json_data = load_test_data(test_data_dir="users",
                               json_file_name="delete_user_response_non_existent_email_address.json")
    json_data["error"] = json_data["error"].replace("<email>", context.global_variables["email"])
    context.execute_steps('then The response body of "DELETE" "/users/<email>" should contain a field "error" with '
                          'value "{}"'.format(json_data["error"]))


@then('The response body of "GET" "/users/profile" should matched with the schema')
def validate_user_profile_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/users/profile" should matched with the schema "{0}" '
                          'json file in the "users" directory'.format("users_profile_response_schema.json"))


@then('The response body of "GET" "/users/profile" should contain "email" field')
def validate_user_profile_response_contains_email_field(context):
    response_json = context.response_json
    assert "user" in response_json, 'Response of "GET" "/users/profile" does not contain "user" field.'
    assert "email" in response_json["user"], \
        'Response of "GET" "/users/profile" does not contain "email" field in the user object.'


@when('I send a "POST" request to the endpoint "/users/<email>" with valid email ID and payload to update role to "{role_type}" of the user account')
def send_request_update_user_role(context, role_type):
    email_address = context.email_address
    json_data = load_test_data(test_data_dir="users", json_file_name="update_user_request_success.json")
    json_data["user"]["email"] = email_address
    if role_type == "role_contributor":
        json_data["user"]["roles"] = ["role_contributor"]
    elif role_type == "role_viewer":
        json_data["user"]["roles"] = ["role_viewer"]
    elif role_type == "role_no_access":
        json_data["user"]["roles"] = ["role_no_access"]
    elif role_type == "role_admin":
        json_data["user"]["roles"] = ["role_admin"]
    else:
        raise NotImplementedError('Step is not implemented for User Account Role - {}'.format(role_type))
    send_request(context=context, end_point_name="/users/{}".format(email_address), json_payload=json_data,
                 http_method="POST")


@when('I send a "GET" request to the endpoint "/users/<email>" with the email ID of the user account')
def send_request_get_user_details(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/users/{}"'
                          .format(context.email_address))


@then('The response body of "GET" "/users/<email>" should contain "roles" field with "{role_type}" value')
def validate_user_role_in_user_details_response(context, role_type):
    response_json = context.response_json
    assert "user" in response_json, 'Response of "GET" "/users/<email>" does not contain "user" field.'
    assert "roles" in response_json["user"], ('Response of "GET" "/users/<email>" does not contain "roles" '
                                              'field in "user" object.')
    assert role_type in response_json["user"]["roles"], \
        'Response of "GET" "/users/<email>" does not contain {} in "roles" field.'.format(role_type)


@then('The response body of "GET" "/users/list?type=offset&page=1&size=1000" should contain "roles" field with "{role_type}" value for the user account')
def validate_user_role_in_user_accounts_response(context, role_type):
    response_json = context.response_json
    assert "data" in response_json, 'Response of "GET" "/users/list" endpoint does not contain "data" field.'
    for user_account in get_users_from_list_response(response_json):
        if user_account["email"] == context.email_address:
            assert "roles" in user_account, ('Response of "GET" "/users/list" endpoint does not contain '
                                             '"roles" field in the user account.')
            assert role_type in user_account["roles"], \
                'Response of "GET" "/users/list" endpoint does not contain {} in "roles" field.'.format(role_type)
            break
    else:
        assert False, ('Response of "GET" "/users/list" endpoint does not contain the user account with email {}'
                       .format(context.email_address))
