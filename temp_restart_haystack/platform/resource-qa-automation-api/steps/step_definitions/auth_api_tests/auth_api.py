# !/usr/bin/python3
"""
Test-cases for the Auth endpoints.
"""
import json

from behave import when, then

from helpers.validate_zod_errors import validate_zod_errors_request_body_validations


@then('The response body of "GET" "/auth/email" should matched with the schema')
def validate_get_email_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/auth/email" should matched with the '
                          'schema "{0}" json file in the "auth" directory'
                          .format("get_auth_email_response_schema.json"))


@then('The response body of "GET" "/auth/microsoft" should matched with the schema')
def validate_get_microsoft_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/auth/microsoft" should matched with the '
                          'schema "{0}" json file in the "auth" directory'
                          .format("get_auth_microsoft_response_schema.json"))


@then('The response body of "GET" "/auth/invalid_auth_method" should contain error message for invalid authentication method')
def validate_get_invalid_auth_method_response(context):
    response_json = context.response.json()
    validate_zod_errors_request_body_validations(
        endpoint='GET /auth/<auth_method>', response_json=response_json,
        expected_errors={"type": "Invalid option"})


@when('I send a "PUT" request to the endpoint "/auth/email" with valid payload')
def send_request_update_auth_email_success(context):
    context.execute_steps('when I send a "PUT" request to the endpoint '
                          '"/auth/email" with "{}" json file in the "auth" '
                          'directory'.format("update_auth_email_request_success.json"))


@then('The response body of "PUT" "/auth/email" should contain success message')
def validate_response_update_auth_email_success(context):
    context.execute_steps('then The response body of "PUT" "/auth/email" should contain data '
                          'specified in "{}" json file in the "auth" directory'
                          .format("update_auth_response_success.json"))


@when('I send a "PUT" request to the endpoint "/auth/email" with "{scenario_type}" in the payload')
def send_request_update_auth_email_invalid_payload(context, scenario_type):
    if scenario_type == "no data":
        context.execute_steps('when I send a "PUT" request to the endpoint '
                              '"/auth/email" with "{}" json file in the "auth" '
                              'directory'.format("auth_request_empty_payload.json"))
    elif scenario_type == "incorrect data types of fields":
        context.execute_steps('when I send a "PUT" request to the endpoint '
                              '"/auth/email" with "{}" json file in the "auth" '
                              'directory'.format("update_auth_email_request_incorrect_data_type.json"))
    elif scenario_type == "incorrect values":
        context.execute_steps('when I send a "PUT" request to the endpoint '
                              '"/auth/email" with "{}" json file in the "auth" '
                              'directory'.format("update_auth_email_request_incorrect_link_expiry_time.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "PUT" "/auth/email" should contain error message for "{scenario_type}" in the payload')
def validate_response_update_auth_email_invalid_payload(context, scenario_type):
    response_json = context.response.json()
    assert "error" in response_json, \
        ('Response of "PUT" "/auth/email" does not contain "error" field in case of payload is supplied with {}.'
         .format(scenario_type))
    if scenario_type == "no data":
        assert "Request body validation failed" in response_json["error"], \
            'Response of "PUT" "/auth/email" does not contain proper error in case of empty payload is supplied.'
        zod_error = json.loads(response_json.get("meta", {}).get("zodErrors", {}))
        assert "At least one field must be provided" in zod_error.get("errors", ""), \
            'Response of "PUT" "/auth/email" does not contain proper error in case of empty payload is supplied.'
    elif scenario_type == "incorrect data types of fields":
        validate_zod_errors_request_body_validations(
            endpoint='PUT /auth/email', response_json=response_json,
            expected_errors={"type": "Invalid input: expected string, received number",
                             "name": "Invalid input: expected string, received number",
                             "description": "Invalid input: expected string, received number",
                             "active": "Invalid input: expected boolean, received string",
                             "protocol": "Invalid input: expected string, received number",
                             "signup_enabled": "Invalid input: expected boolean, received string",
                             "activate_new_account": "Invalid input: expected boolean, received string",
                             "sortId": "Invalid input: expected number, received array",
                             "link_expiry_time": "link_expiry_time must be an integer number of seconds",
                             "email_subject": "Invalid input: expected string, received number",
                             "default_role_id": "Invalid option"})
    elif scenario_type == "incorrect values":
        validate_zod_errors_request_body_validations(
            endpoint='PUT /auth/email', response_json=response_json,
            expected_errors={"link_expiry_time": "link_expiry_time must be one of",
                             "default_role_id": "Invalid option"})
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "PUT" request to the endpoint "/auth/microsoft" with valid payload')
def send_request_update_auth_microsoft_success(context):
    context.execute_steps('when I send a "PUT" request to the endpoint '
                          '"/auth/microsoft" with "{}" json file in the "auth" '
                          'directory'.format("update_auth_microsoft_request_success.json"))


@then('The response body of "PUT" "/auth/microsoft" should contain success message')
def validate_response_update_auth_microsoft_success(context):
    context.execute_steps('then The response body of "PUT" "/auth/microsoft" should contain data '
                          'specified in "{}" json file in the "auth" directory'
                          .format("update_auth_response_success.json"))


@when('I send a "PUT" request to the endpoint "/auth/microsoft" with "{scenario_type}" in the payload')
def send_request_update_auth_microsoft_invalid_payload(context, scenario_type):
    if scenario_type == "no data":
        context.execute_steps('when I send a "PUT" request to the endpoint '
                              '"/auth/microsoft" with "{}" json file in the "auth" '
                              'directory'.format("auth_request_empty_payload.json"))
    elif scenario_type == "incorrect data types of fields":
        context.execute_steps('when I send a "PUT" request to the endpoint '
                              '"/auth/microsoft" with "{}" json file in the "auth" '
                              'directory'.format("update_auth_microsoft_request_incorrect_data_type.json"))
    elif scenario_type == "incorrect values":
        context.execute_steps('when I send a "PUT" request to the endpoint '
                              '"/auth/microsoft" with "{}" json file in the "auth" '
                              'directory'.format("update_auth_microsoft_request_incorrect_values.json"))
    elif scenario_type == "empty value for default_role_id":
        context.execute_steps('when I send a "PUT" request to the endpoint '
                              '"/auth/microsoft" with "{}" json file in the "auth" '
                              'directory'.format("update_auth_microsoft_request_empty_default_role_id.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "PUT" "/auth/microsoft" should contain error message for "{scenario_type}" in the payload')
def validate_response_update_auth_microsoft_invalid_payload(context, scenario_type):
    response_json = context.response.json()
    assert "error" in response_json, \
        ('Response of "PUT" "/auth/microsoft" does not contain "error" field in case of payload is supplied with {}.'
         .format(scenario_type))
    if scenario_type == "no data":
        assert "Request body validation failed" in response_json["error"], \
            'Response of "PUT" "/auth/microsoft" does not contain proper error in case of empty payload is supplied.'
        zod_error = json.loads(response_json.get("meta", {}).get("zodErrors", {}))
        assert "At least one field must be provided" in zod_error.get("errors", ""), \
            'Response of "PUT" "/auth/microsoft" does not contain proper error in case of empty payload is supplied.'
    elif scenario_type == "incorrect data types of fields":
        validate_zod_errors_request_body_validations(
            endpoint='PUT /auth/microsoft', response_json=response_json,
            expected_errors={"type": "Invalid input: expected string, received number",
                             "name": "Invalid input: expected string, received array",
                             "description": "Invalid input: expected string, received number",
                             "active": "Invalid input: expected boolean, received string",
                             "protocol": "Invalid input: expected string, received number",
                             "signup_enabled": "Invalid input: expected boolean, received string",
                             "auto_login": "Invalid input: expected boolean, received string",
                             "activate_new_account": "Invalid input: expected boolean, received string",
                             "sortId": "Invalid input: expected number, received string",
                             "profiles": "Invalid input: expected array, received number"})
    elif scenario_type == "incorrect values":
        validate_zod_errors_request_body_validations(
            endpoint='PUT /auth/microsoft', response_json=response_json,
            expected_errors={"link_expiry_time": "link_expiry_time must be one of",
                             "default_role_id": "Invalid option"})
    elif scenario_type == "empty value for default_role_id":
        validate_zod_errors_request_body_validations(
            endpoint='PUT /auth/microsoft', response_json=response_json,
            expected_errors={"default_role_id": "Invalid option"})
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "PUT" "/auth/invalid_auth_method" should contain error message for invalid authentication method')
def validate_put_invalid_auth_method_response(context):
    response_json = context.response.json()
    validate_zod_errors_request_body_validations(
        endpoint='PUT /auth/<auth_method>', response_json=response_json,
        expected_errors={"type": "Invalid option"})


@when('I send a "POST" request to the endpoint "/auth/request-magic-link" with "{scenario_type}" in the payload')
def send_request_post_request_magic_link_invalid_payload(context, scenario_type):
    if scenario_type == "no data":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/auth/request-magic-link" with "{}" json file in the "auth" '
                              'directory'.format("auth_request_empty_payload.json"))
    elif scenario_type == "incorrect data types of email":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/auth/request-magic-link" with "{}" json file in the "auth" '
                              'directory'.format("request_magic_link_post_request_incorrect_data_type.json"))
    elif scenario_type == "invalid email":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/auth/request-magic-link" with "{}" json file in the "auth" '
                              'directory'.format("request_magic_link_post_request_invalid_email.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/auth/request-magic-link" should contain error message for "{scenario_type}" in the payload')
def validate_response_post_request_magic_link_invalid_payload(context, scenario_type):
    response_json = context.response.json()
    assert "error" in response_json, \
        ('Response of "POST" "/auth/request-magic-link" does not contain "error" field in case of payload is supplied '
         'with {}.'.format(scenario_type))
    if scenario_type == "no data":
        assert "Invalid input: expected string, received undefined" in response_json["error"], \
            ('Response of "POST" "/auth/request-magic-link" does not contain proper error in case of empty payload is '
             'supplied.')
    elif scenario_type == "incorrect data types of email":
        assert "Invalid input: expected string, received number" in response_json["error"], \
            ('Response of "POST" "/auth/request-magic-link" does not contain proper error in case of email is supplied '
             'with incorrect data-type in the payload.')
    elif scenario_type == "invalid email":
        assert "Invalid email format" in response_json["error"], \
            ('Response of "POST" "/auth/request-magic-link" does not contain proper error in case of invalid email is '
             'supplied in the payload.')
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "POST" request to the endpoint "/auth/request-magic-link" with valid payload')
def send_request_post_request_magic_link_success(context):
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/auth/request-magic-link" with "{}" json file in the "auth" '
                          'directory'.format("request_magic_link_post_request_success.json"))


@then('The response body of "POST" "/auth/request-magic-link" should contain success message')
def validate_response_post_request_magic_link_success(context):
    response_json = context.response.json()
    assert "success" in response_json and response_json["success"] is True, \
        ('Response of "POST" "/auth/request-magic-link" does not contain "success": true in case of valid payload '
         'is supplied.')
    assert "message" in response_json and (response_json["message"] == "Onboarding Email Sent!" or
                                           response_json["message"] == "Magic link sent! Please check your email."), \
        ('Response of "POST" "/auth/request-magic-link" does not contain proper success message in case of valid '
         'payload is supplied.')


@when('I send "PUT" request to the endpoint "/auth/microsoft" to deactivate Microsoft authentication method')
def send_request_deactivate_microsoft_authentication(context):
    context.execute_steps('when I send a "PUT" request to the endpoint '
                          '"/auth/microsoft" with "{}" json file in the "auth" '
                          'directory'.format("deactivate_auth_request.json"))


@when('I send "PUT" request to the endpoint "/auth/email" to deactivate Email authentication method')
def send_request_deactivate_email_authentication(context):
    context.execute_steps('when I send a "PUT" request to the endpoint '
                          '"/auth/email" with "{}" json file in the "auth" '
                          'directory'.format("deactivate_auth_request.json"))


@then('The response body of "GET" "/auth/microsoft" should show the "{active_field}" with "{new_status}" status')
def validate_microsoft_authentication_status(context, active_field, new_status):
    response_json = context.response.json()
    assert active_field in response_json, \
        'Response of "GET" "/auth/microsoft" does not contain "{}" field.'.format(active_field)
    expected_status = True if new_status == "true" else False
    assert response_json[active_field] == expected_status, \
        ('Response of "GET" "/auth/microsoft" shows incorrect status for "{}" field. Expected: {}, Actual: {}.'
         .format(active_field, expected_status, response_json[active_field]))


@then('The response body of "GET" "/auth/email" should show the "{active_field}" with "{new_status}" status')
def validate_email_authentication_status(context, active_field, new_status):
    response_json = context.response.json()
    assert active_field in response_json, \
        'Response of "GET" "/auth/email" does not contain "{}" field.'.format(active_field)
    expected_status = True if new_status == "true" else False
    assert response_json[active_field] == expected_status, \
        ('Response of "GET" "/auth/email" shows incorrect status for "{}" field. Expected: {}, Actual: {}.'
         .format(active_field, expected_status, response_json[active_field]))


@then('The response body of "PUT" "/auth/microsoft" should contain error message for deactivating both authentication methods')
def validate_deactivate_microsoft_authentication_method_response(context):
    context.execute_steps('then The response body of "PUT" "/auth/microsoft" should contain data '
                          'specified in "{}" json file in the "auth" directory'
                          .format("deactivate_both_auth_method_response.json"))


@then('The response body of "PUT" "/auth/email" should contain error message for deactivating both authentication methods')
def validate_deactivate_email_authentication_method_response(context):
    context.execute_steps('then The response body of "PUT" "/auth/email" should contain data '
                          'specified in "{}" json file in the "auth" directory'
                          .format("deactivate_both_auth_method_response.json"))
