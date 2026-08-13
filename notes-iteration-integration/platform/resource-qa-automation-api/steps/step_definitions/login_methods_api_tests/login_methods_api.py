# !/usr/bin/python3
"""
Test-cases for the Login Methods endpoints.
"""

from behave import then


@then('The response body of "GET" "/login_methods" should matched with the schema')
def validate_get_login_methods_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/login_methods" should matched with the '
                          'schema "{0}" json file in the "login_methods" directory'
                          .format("get_login_methods_response_schema.json"))


@then('The response body of "GET" "/login_methods" should contain "{login_method}" login method')
def validate_login_methods_in_response_body(context, login_method):
    response_json = context.response.json()
    assert "login_methods" in response_json and isinstance(response_json["login_methods"], list), \
        'Response of "GET" "/login_methods" does not contain "login_methods" field.'
    assert len(response_json["login_methods"]), \
        'Response of "GET" "/login_methods" contains empty "login_methods" list.'
    assert any(login_method == login_method_details.get("id") for login_method_details in
               response_json["login_methods"]), \
        'Login method not found for "{0}" in the response of "GET" "/login_methods".'.format(login_method)
