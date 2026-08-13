# !/usr/bin/python3
"""
Test-cases for the Users endpoints.
"""
from behave import given, when, then

from helpers.api_requests import send_request
from helpers.email_address_generator import generate_unique_random_email_address
from helpers.json_utility import load_test_data


@given('I have a non-existent email')
def set_non_existent_email(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/users/accounts"')
    existing_emails = [user["email"] for user in context.response.json().get("accounts", [])]
    context.global_variables["email"] = generate_unique_random_email_address(existing_emails)


@then('The response body of "GET" "/users/accounts" should matched with the schema')
def validate_user_account_list_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/users/accounts" should matched with the schema "{0}" '
                          'json file in the "users" directory'.format("users_accounts_response_schema.json"))


@then('The response body of "GET" "/users/<email>" should matched with the schema')
def validate_user_details_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/users/<email>" should matched with the schema "{0}" '
                          'json file in the "users" directory'.format("users_email_response_schema.json"))


@when('I send a "POST" request to the endpoint "/users/apiautomationadmin@ailevatetest.onmicrosoft.com" with valid payload')
def send_request_post_user(context):
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/users/apiautomationadmin@ailevatetest.onmicrosoft.com" with "{}" json file in the "users" '
                          'directory'.format("update_user_request.json"))


@then('The response body of "POST" "/users/<email>" should contain success message for user account details updated')
def validate_response_update_user_success(context):
    context.execute_steps('then The response body of "POST" "/users/<email>" should contain data specified in '
                          '"{}" json file in the "users" directory'.format("update_user_response_success.json"))


@when('I send a "POST" request to the endpoint "/users/apiautomationadmin@ailevatetest.onmicrosoft.com" with "{scenario_type}" in the payload')
def send_request_post_user_invalid_field(context, scenario_type):
    if scenario_type == "missing user field":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/users/apiautomationadmin@ailevatetest.onmicrosoft.com" with "{}" json file in the '
                              '"users" directory'.format("update_user_request_missing_user_field.json"))
    elif scenario_type == "incorrect data type for user field":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/users/apiautomationadmin@ailevatetest.onmicrosoft.com" with "{}" json file in the '
                              '"users" directory'.format("update_user_request_incorrect_data_type_user.json"))
    elif scenario_type == "missing required fields of user object":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/users/apiautomationadmin@ailevatetest.onmicrosoft.com" with "{}" json file in the '
                              '"users" directory'.format("update_user_request_missing_required_fields.json"))
    elif scenario_type == "incorrect data types of fields":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/users/apiautomationadmin@ailevatetest.onmicrosoft.com" with "{}" json file in the '
                              '"users" directory'.format("update_user_request_incorrect_data_type.json"))
    elif scenario_type == "incorrect role":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/users/apiautomationadmin@ailevatetest.onmicrosoft.com" with "{}" json file in the '
                              '"users" directory'.format("update_user_request_incorrect_role.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/users/<email>" should contain the validation message for the "{scenario_type}" in the payload')
def validate_response_post_user_invalid_field(context, scenario_type):
    response_json = context.response.json()
    # Added check for "error" key to avoid KeyError
    assert "error" in response_json, ('Response of "POST" "/users/<email>" does not contain "error" field in case of '
                                      '{} in the payload.'.format(scenario_type))
    if scenario_type == "missing user field":
        assert "user: Invalid input: expected nonoptional, received undefined" in response_json["error"], \
            ('Response of "POST" "/users/<email>" does not contain validation for missing the "user" field in the '
             'payload.')
    elif scenario_type == "incorrect data type for user field":
        assert "user: Invalid input: expected object, received string" in response_json["error"], \
            ('Response of "POST" "/users/<email>" does not contain validation for incorrect data type of the the '
             '"user" field in the payload.')
    elif scenario_type == "missing required fields of user object":
        assert "user.email: Invalid input: expected string, received undefined" in response_json["error"], \
            ('Response of "POST" "/users/<email>" does not contain validation for missing the "email" field in the '
             'payload.')
        assert "user.active: Invalid input: expected boolean, received undefined" in response_json["error"], \
            ('Response of "POST" "/users/<email>" does not contain validation for missing the "active" field in the '
             'payload.')
    elif scenario_type == "incorrect data types of fields":
        assert "user.name: Invalid input: expected string, received number" in response_json["error"], \
            ('Response of "POST" "/users/<email>" does not contain validation for incorrect data type of the "name" '
             'field in the payload.')
        assert "user.email: Invalid email address" in response_json["error"], \
            ('Response of "POST" "/users/<email>" does not contain validation for incorrect data type of the "email" '
             'field in the payload.')
        assert "user.active: Invalid input: expected boolean, received string" in response_json["error"], \
            ('Response of "POST" "/users/<email>" does not contain validation for incorrect data type of the "active" '
             'field in the payload.')
        assert "user.roles: Invalid input: expected array, received string" in response_json["error"], \
            ('Response of "POST" "/users/<email>" does not contain validation for incorrect data type of the "roles" '
             'field in the payload.')
    elif scenario_type == "incorrect role":
        assert "user.roles.0: Invalid option" in response_json["error"], \
            ('Response of "POST" "/users/<email>" does not contain validation for the incorrect value for the roles '
             'field in the payload.')
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "POST" request to the endpoint "/users/123+-" with valid payload')
def send_request_post_user_with_invalid_email(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/users/123+-" with "{}" json file in the '
                          '"users" directory'.format("update_user_request.json"))


@then('The response body of "{http_method}" "/users/<email>" should contain the respective validation message')
def validate_response_with_invalid_email_address(context, http_method):
    if http_method == "GET":
        context.execute_steps('then The response body of "GET" "/users/<email>" should contain data specified in '
                              '"{}" json file in the "users" directory'
                              .format("get_user_response_invalid_email_address.json"))
    elif http_method == "POST":
        context.execute_steps('then The response body of "POST" "/users/<email>" should contain data specified in '
                              '"{}" json file in the "users" directory'
                              .format("post_user_response_invalid_email_address.json"))
    elif http_method == "DELETE":
        context.execute_steps('then The response body of "DELETE" "/users/<email>" should contain data specified in '
                              '"{}" json file in the "users" directory'
                              .format("delete_user_response_invalid_email_address.json"))
    else:
        raise NotImplementedError('Step is not implemented for HTTP method - {}'.format(http_method))


@when('I send a "POST" request to the endpoint "/users/<email>" with valid payload to create the user')
def send_request_create_user(context):
    email_address = context.global_variables["email"]
    json_data = load_test_data(test_data_dir="users", json_file_name="create_user_request.json")
    json_data["user"]["email"] = json_data["user"]["email"].replace("<email>", email_address)
    send_request(context=context, end_point_name="/users/{}".format(email_address), json_payload=json_data,
                 http_method="POST")


@then('The response body of "POST" "/users/<email>" should contain success message for user account created')
def validate_response_user_account_created_success(context):
    try:
        response_json = context.response.json()
        assert "success" in response_json and response_json["success"], \
            'Response of "POST" "/users/<email>" does not contain "success" field/"success" field is not set to True in case of '
        'user account is created.'
        assert "message" in response_json and response_json["message"] == "User created successfully", \
            'Response of "POST" "/users/<email>" does not contain proper success message in case of '
        'user account is created.'
        assert "createdAt" in response_json, 'Response of "POST" "/users/<email>" does not contain "createdAt" field in case of '
        'user account is created.'
    except Exception as err:
        raise err
    finally:
        context.execute_steps('when I send a "DELETE" request to the endpoint "/users/{}"'
                              .format(context.global_variables["email"]))


@when('I send a "DELETE" request to the endpoint "/users/<email>" to delete the user account')
def send_request_delete_user_account(context):
    context.execute_steps('when I send a "DELETE" request to the endpoint "/users/{}"'
                          .format(context.email_address))


@then('The response body of "DELETE" "/users/<email>" should contain success message')
def validate_response_delete_user_success(context):
    context.execute_steps('then The response body of "DELETE" "/users/<email>" should contain data specified in '
                          '"{}" json file in the "users" directory'.format("delete_user_response_success.json"))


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
