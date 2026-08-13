# !/usr/bin/python3
"""
Test-cases for the API calls with unauthorized requests.
"""
from behave import when, then

invalid_organization_id = "abcdefxyz"


@when('When I send a "POST" request to the endpoint "/organizations/create" with an invalid authentication cookie')
def send_request_create_organization_unauthorized_request(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/organizations/create" with "{}" json file in'
                          ' the "organization" directory'.format("create_organization_request_success.json"))


@then('The response body of "{http_method}" "{end_point_name}" should contain the unauthorized access message')
def validate_response_message_of_unauthorized_request(context, http_method, end_point_name):
    context.execute_steps('then The response body of "{}" "{}" should contain data specified in "{}" json file in the'
                          ' "unauthorized_requests" directory'
                          .format(http_method, end_point_name, "unauthorized_response.json"))


@when('When I send a "PUT" request to the endpoint "/organizations/<id>" with an invalid authentication cookie')
def send_request_update_organization_unauthorized_request(context):
    context.execute_steps('when I send a "PUT" request to the endpoint "/organizations/{}" with "{}" json file in the'
                          ' "organization" directory'.format(invalid_organization_id,
                                                             "organization_request_empty_payload.json"))


@when('When I send a "POST" request to the endpoint "/connections/test-connection" with an invalid authentication cookie')
def send_request_post_test_connections_unauthorized_request(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/connections/test-connection" with "{}" json'
                          ' file in the "connections" directory'.format("post_test_connections_request_success.json"))


@when('I send a "PUT" request to the endpoint "/auth/email" with an invalid authentication cookie')
def send_request_update_auth_email_unauthorized_request(context):
    context.execute_steps('when I send a "PUT" request to the endpoint "/auth/email" with "{}" json file in the '
                          '"auth" directory'.format("update_auth_email_request_success.json"))


@when('I send a "PUT" request to the endpoint "/auth/microsoft" with an invalid authentication cookie')
def send_request_update_auth_microsoft_unauthorized_request(context):
    context.execute_steps('when I send a "PUT" request to the endpoint "/auth/microsoft" with "{}" json file in the'
                          ' "auth" directory'.format("update_auth_microsoft_request_success.json"))


@when('I send a "GET" request to the endpoint "/security/config" with an invalid authentication cookie')
def send_request_get_security_config_unauthorized_request(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/security/config"')


@when('I send a "POST" request to the endpoint "/security/config" with an invalid authentication cookie')
def send_request_update_security_config_unauthorized_request(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/security/config" with "{}" json file in the'
                          ' "security_configuration" directory'
                          .format("add_security_configurations_request_success.json"))
    
    
@when('I send a "POST" request to the endpoint "/user_management/bulk/update" with an invalid authentication cookie')
def send_request_bulk_update_user_account_details_unauthorized_request(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/user_management/bulk/update" with "{}" json file in the'
                          ' "user_management" directory'
                          .format("user_management_bulk_update_request_success.json"))

@when('I send a "POST" request to the endpoint "/user_management/bulk/delete" with an invalid authentication cookie')
def send_request_bulk_delete_user_accounts_unauthorized_request(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/user_management/bulk/delete" with "{}" json file in the'
                          ' "user_management" directory'
                          .format("user_management_bulk_delete_request_success.json"))

@when('I send a "POST" request to the endpoint "/user_management/roles/users" with an invalid authentication cookie')
def send_request_post_user_management_roles_users_unauthorized_request(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/user_management/roles/users" with "{}" json'
                          ' file in the "user_management" directory'.format(
        "post_user_management_roles_users_request_success.json"))
