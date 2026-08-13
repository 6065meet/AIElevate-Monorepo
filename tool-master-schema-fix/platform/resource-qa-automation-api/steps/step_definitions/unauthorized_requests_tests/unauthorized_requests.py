# !/usr/bin/python3
"""
Test-cases for the API calls with unauthorized requests.
"""
from behave import when, then

from helpers.api_requests import send_request

invalid_id = "abcdefxyz"
invalid_email_id = "abcdefxyz@ailevate.com"
kpi_json_data = {"dateRange": {"start": "2025-10-12", "end": "2025-10-22"}}


@when('When I send a "POST" request to the endpoint "/organizations/multiconnection/create" with an invalid authentication cookie')
def send_request_create_organization_unauthorized_request(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/organizations/multiconnection/create" '
                          'with "{}" json file in the "organization" directory'
                          .format("organization_request_empty_payload.json"))


@then('The response body of "{http_method}" "{end_point_name}" should contain the unauthorized access message')
def validate_response_message_of_unauthorized_request(context, http_method, end_point_name):
    context.execute_steps('then The response body of "{}" "{}" should contain data specified in "{}" json file in the'
                          ' "unauthorized_requests" directory'
                          .format(http_method, end_point_name, "unauthorized_response.json"))


@when('When I send a "PUT" request to the endpoint "/organizations/multiconnection/<id>" with an invalid authentication cookie')
def send_request_update_multiconnection_unauthorized_request(context):
    context.execute_steps('when I send a "PUT" request to the endpoint "/organizations/multiconnection/{}" '
                          'with "{}" json file in the "organization" directory'
                          .format(invalid_id, "organization_request_empty_payload.json"))


@when('When I send a "POST" request to the endpoint "/connections/test-connection" with an invalid authentication cookie')
def send_request_post_test_connections_unauthorized_request(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/connections/test-connection" with "{}" json'
                          ' file in the "connections" directory'.format("connections_request_empty_payload.json"))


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
                          .format("user_management_request_empty_payload.json"))


@when('I send a "POST" request to the endpoint "/user_management/bulk/delete" with an invalid authentication cookie')
def send_request_bulk_delete_user_accounts_unauthorized_request(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/user_management/bulk/delete" with "{}" json file in the'
                          ' "user_management" directory'
                          .format("user_management_request_empty_payload.json"))


@when('I send a "POST" request to the endpoint "/user_management/roles/users" with an invalid authentication cookie')
def send_request_post_user_management_roles_users_unauthorized_request(context):
    json_data = {"roleId": "role_admin"}
    send_request(context=context, end_point_name="/user_management/roles/users", json_payload=json_data, http_method="POST")


@when('I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000" with an invalid authentication cookie')
def send_request_get_users_accounts_unauthorized_request(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"')


@when('I send a "GET" request to the endpoint "/users/<email>" with an invalid authentication cookie')
def send_request_get_users_email_unauthorized_request(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/users/{}"'.format(invalid_email_id))


@when('I send a "POST" request to the endpoint "/users/<email>" with an invalid authentication cookie')
def send_request_post_users_email_unauthorized_request(context):
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/users/{}" with "{}" json file in the '
                          '"users" directory'.format(invalid_email_id, "update_user_request_missing_user_field.json"))


@when('I send a "DELETE" request to the endpoint "/users/<email>" with an invalid authentication cookie')
def send_request_delete_users_email_unauthorized_request(context):
    context.execute_steps('when I send a "DELETE" request to the endpoint "/users/{}"'.format(invalid_email_id))


@when('I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with an invalid authentication cookie')
def send_request_get_connections_organization_id_connection_id_unauthorized_request(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/connections/test-connection/{0}/{0}"'
                          .format(invalid_id))


@when('I send a "GET" request to the endpoint "/connections/<connection_id>" with an invalid authentication cookie')
def send_request_get_connections_connection_id_unauthorized_request(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/connections/{}"'.format(invalid_id))


@when('I send a "PUT" request to the endpoint "/connections/<connection_id>" with an invalid authentication cookie')
def send_request_put_connections_connection_id_unauthorized_request(context):
    context.execute_steps('when I send a "PUT" request to the endpoint '
                          '"/connections/{}" with "{}" json file in the "connections" '
                          'directory'.format(invalid_id, "connections_request_empty_payload.json"))


@when('I send a "DELETE" request to the endpoint "/organizations/<id>" with an invalid authentication cookie')
def send_request_delete_organization_id_unauthorized_request(context):
    context.execute_steps('when I send a "DELETE" request to the endpoint "/organizations/{}"'.format(invalid_id))


@when('I send a "GET" request to the endpoint "/organizations/all" with an invalid authentication cookie')
def send_request_get_organizations_all_unauthorized_request(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/organizations/all"')


@when('I send a "GET" request to the endpoint "/organizations/<organization_id>" with an invalid authentication cookie')
def send_request_get_organization_by_organization_id_unauthorized_request(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/organizations/{}"'.format(invalid_id))


@when('I send a "GET" request to the endpoint "/organizations/ehr-vendors" with an invalid authentication cookie')
def send_request_get_organizations_ehr_vendors_unauthorized_request(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/organizations/ehr-vendors"')


@when('I send a "GET" request to the endpoint "/organizations/status-check" with an invalid authentication cookie')
def send_request_get_organizations_status_check_unauthorized_request(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/organizations/status-check"')


@when('I send a "GET" request to the endpoint "/user_management/roles" with an invalid authentication cookie')
def send_request_get_user_management_roles_unauthorized_request(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/user_management/roles"')


@when('I send a "POST" request to the endpoint "/claims" with an invalid authentication cookie')
def send_request_post_claims_unauthorized_request(context):
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/claims" with "{}" json file in the '
                          '"claims" directory'.format("post_claims_request_success.json"))


@when('I send a "GET" request to the endpoint "/claims/<claim_id>" with an invalid authentication cookie')
def send_request_get_claim_unauthorized_request(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/claims/{}"'.format(invalid_id))


@when('I send a "POST" request to the endpoint "/organizations/<organization_id>/notes" with an invalid authentication cookie')
def send_request_post_organization_notes_unauthorized_request(context):
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/organizations/{0}/notes" with "{1}" json file in the '
                          '"organization" directory'
                          .format(invalid_id, "disable_claim_notes_request_success.json"))


@when('I send a "POST" request to the endpoint "/claims/feedback" with an invalid authentication cookie')
def send_request_post_claims_feedback_unauthorized_request(context):
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/claims/feedback" with "{}" json file in the "claims" directory'
                          .format("claims_request_empty_payload.json"))


@when('I send a "GET" request to the endpoint "/claims/<claim_id>/edi/download" with an invalid authentication cookie')
def send_request_get_claim_edit_download_unauthorized_request(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/claims/{}/edi/download"'.format(invalid_id))


@when('I send a "GET" request to the endpoint "/claims/logs/<claim_id>" with an invalid authentication cookie')
def send_request_get_claim_logs_unauthorized_request(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/claims/logs/{}"'.format(invalid_id))


@when('I send a "POST" request to the endpoint "/claims/filter-options" with an invalid authentication cookie')
def send_request_post_claims_filter_options_unauthorized_request(context):
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/claims/filter-options" with "{}" json file in the "claims" directory'
                          .format("claims_request_empty_payload.json"))


@when('I send a "POST" request to the KPI endpoint "{endpoint}" with an invalid authentication cookie')
def send_request_post_kpi_unauthorized_request(context, endpoint):
    send_request(context=context, end_point_name=endpoint, json_payload=kpi_json_data, http_method="POST")


@when('I send a "POST" request to the endpoint "/kpi/denial_code" with an invalid authentication cookie')
def send_request_post_kpi_denial_code_unauthorized_request(context):
    denial_code_kpi_json_data = {"dateRange": {"start": "2025-10-12", "end": "2025-10-22"},
                                 "series": {"groupBy": "payer"}, "topN": 5}
    send_request(context=context, end_point_name="/kpi/denial_code", json_payload=denial_code_kpi_json_data, http_method="POST")


@when('I send a "PATCH" request to the endpoint "/connections/test-connection/<connection_id>" with an invalid authentication cookie')
def send_request_patch_test_connection_unauthorized_request(context):
    context.execute_steps('when I send a "PATCH" request to the endpoint '
                          '"/connections/test-connection/{}" with "{}" json file in the "organization" '
                          'directory'.format(invalid_id, "organization_request_empty_payload.json"))


@when('I send a "PATCH" request to the endpoint "/connections/<connection_id>" with an invalid authentication cookie')
def send_request_patch_connection_unauthorized_request(context):
    context.execute_steps('when I send a "PATCH" request to the endpoint '
                          '"/connections/{}" with "{}" json file in the "organization" '
                          'directory'.format(invalid_id, "organization_request_empty_payload.json"))
