# !/usr/bin/python3
"""
Test-cases for the Security Configuration endpoints.
"""
import json
import operator

from behave import when, then

from helpers.login_scripts import login_and_validate_domain_restriction


@then('The response body of "GET" "/security/config" should matched with the schema')
def validate_get_security_config_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/security/config" should matched with the '
                          'schema "{0}" json file in the "security_configuration" directory'
                          .format("get_security_configuration_response_schema.json"))


@when('I send a "POST" request to the endpoint "/security/config" to add security configuration with valid domain and IPs')
def send_request_add_security_config_success(context):
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/security/config" with "{}" json file in the "security_configuration" '
                          'directory'.format("add_security_configurations_request_success.json"))


@then('The response body of "POST" "/security/config" should contain success message')
def validate_response_post_security_config_success(context):
    context.security_configurations = context.payload
    context.execute_steps('then The response body of "POST" "/security/config" should contain data '
                          'specified in "{}" json file in the "security_configuration" directory'
                          .format("add_security_configurations_response_success.json"))


@then('The response body of "GET" "/security/config" should contain domain and IPs set')
def validate_response_add_security_config_success_parameter(context):
    response_json = context.response.json()
    assert (sorted(context.security_configurations["config"]["domainSettings"]["domains"],
                   key=operator.itemgetter('createdAt')) ==
            sorted(response_json["properties"]["domainSettings"]["domains"], key=operator.itemgetter('createdAt'))), \
        "domainSettings are not updated by the POST /security/config endpoint."
    assert (sorted(context.security_configurations["config"]["ipSettings"]["ips"],
                   key=operator.itemgetter('createdAt')) ==
            sorted(response_json["properties"]["ipSettings"]["ips"], key=operator.itemgetter('createdAt'))), \
        "ipSettings are not updated by the POST /security/config endpoint."


@when('I send a "POST" request to the endpoint "/security/config" to update security configuration with valid domain and IPs')
def send_request_update_security_config_success(context):
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/security/config" with "{}" json file in the "security_configuration" '
                          'directory'.format("update_security_configurations_request_success.json"))


@when('I send a "POST" request to the endpoint "/security/config" to remove security configurations')
def send_request_delete_security_config_success(context):
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/security/config" with "{}" json file in the "security_configuration" '
                          'directory'.format("delete_security_configurations_request_success.json"))


@then('The response body of "GET" "/security/config" should not contain domain and IPs removed')
def validate_response_delete_security_config_success_parameter(context):
    response_json = context.response.json()
    assert not len(response_json["properties"]["domainSettings"]["domains"]), \
        "domainSettings are not removed by the POST /security/config endpoint."
    assert not len(response_json["properties"]["ipSettings"]["ips"]), \
        "ipSettings are not removed by the POST /security/config endpoint."


@when('I send a "POST" request to the endpoint "/security/config" with "{scenario_type}" in the payload')
def send_request_update_security_config_invalid_payload(context, scenario_type):
    if scenario_type == "active flag of domainSettings having non-boolean value":
        context.execute_steps('when I send a "POST" request to the endpoint "/security/config" with "{}" json file in '
                              'the "security_configuration" directory'
                              .format("add_security_configurations_request_invalid_domain_setting_active.json"))
    elif scenario_type == "active flag of ipSettings having non-boolean value":
        context.execute_steps('when I send a "POST" request to the endpoint "/security/config" with "{}" json file in '
                              'the "security_configuration" directory'
                              .format("add_security_configurations_request_invalid_ip_setting_active.json"))
    elif scenario_type == "non-string value in the domains field":
        context.execute_steps('when I send a "POST" request to the endpoint "/security/config" with "{}" json file in '
                              'the "security_configuration" directory'
                              .format("add_security_configurations_request_invalid_data_type_domains_field.json"))
    elif scenario_type == "non-string value in the ips field":
        context.execute_steps('when I send a "POST" request to the endpoint "/security/config" with "{}" json file in '
                              'the "security_configuration" directory'
                              .format("add_security_configurations_request_invalid_data_type_ips_field.json"))
    elif scenario_type == "without domains field":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/security/config" with "{}" json file in the "security_configuration" '
                              'directory'.format("add_security_configurations_request_without_domains_field.json"))
    elif scenario_type == "without ips field":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/security/config" with "{}" json file in the "security_configuration" '
                              'directory'.format("add_security_configurations_request_without_ips_field.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/security/config" should contain error message for "{scenario_type}" in the payload')
def validate_response_update_security_config_invalid_payload(context, scenario_type):
    response_json = context.response.json()
    zod_errors = response_json["meta"]["zodErrors"]
    zod_error_dict = json.loads(zod_errors) if isinstance(zod_errors, str) else zod_errors
    if scenario_type == "active flag of domainSettings having non-boolean value":
        assert zod_error_dict["properties"]["config"]["properties"]["domainSettings"]["properties"]["active"]["errors"][
                   0] == \
               "Invalid input", \
            ('Response of {} does not contain expected error message for "active" field.'.format(scenario_type))
    elif scenario_type == "active flag of ipSettings having non-boolean value":
        assert zod_error_dict["properties"]["config"]["properties"]["ipSettings"]["properties"]["active"]["errors"][
                   0] == \
               "Invalid input", \
            ('Response of {} does not contain expected error message for "active" field.'.format(scenario_type))
    elif scenario_type == "non-string value in the domains field":
        assert \
        zod_error_dict["properties"]["config"]["properties"]["domainSettings"]["properties"]["domains"]["items"][0][
            "properties"]["domain"]["errors"][0] == \
        "Invalid input: expected string, received number", \
            ('Response of {} does not contain expected error message for "domain" field.'.format(scenario_type))
        assert \
        zod_error_dict["properties"]["config"]["properties"]["domainSettings"]["properties"]["domains"]["items"][0][
            "properties"]["description"]["errors"][0] == \
        "Invalid input: expected string, received array", \
            ('Response of {} does not contain expected error message for "description" field.'.format(scenario_type))
        assert \
        zod_error_dict["properties"]["config"]["properties"]["domainSettings"]["properties"]["domains"]["items"][0][
            "properties"]["createdAt"]["errors"][0] == \
        "Invalid input: expected string, received number", \
            ('Response of {} does not contain expected error message for "createdAt" field.'.format(scenario_type))
    elif scenario_type == "non-string value in the ips field":
        assert zod_error_dict["properties"]["config"]["properties"]["ipSettings"]["properties"]["ips"]["items"][0][
                   "properties"]["ip"]["errors"][0] == \
               "Invalid input: expected string, received boolean", \
            ('Response of {} does not contain expected error message for "ip" field.'.format(scenario_type))
        assert zod_error_dict["properties"]["config"]["properties"]["ipSettings"]["properties"]["ips"]["items"][0][
                   "properties"]["description"]["errors"][0] == \
               "Invalid input: expected string, received number", \
            ('Response of {} does not contain expected error message for "description" field.'.format(scenario_type))
        assert zod_error_dict["properties"]["config"]["properties"]["ipSettings"]["properties"]["ips"]["items"][0][
                   "properties"]["createdAt"]["errors"][0] == \
               "Invalid input: expected string, received array", \
            ('Response of {} does not contain expected error message for "createdAt" field.'.format(scenario_type))
    elif scenario_type == "without domains field":
        assert \
        zod_error_dict["properties"]["config"]["properties"]["domainSettings"]["properties"]["domains"]["errors"][0] == \
        "Invalid input: expected array, received undefined", \
            ('Response of {} does not contain expected error message for "domains" field.'.format(scenario_type))
    elif scenario_type == "without ips field":
        assert zod_error_dict["properties"]["config"]["properties"]["ipSettings"]["properties"]["ips"]["errors"][0] == \
               "Invalid input: expected array, received undefined", \
            ('Response of {} does not contain expected error message for "ips" field.'.format(scenario_type))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I login with user account having contributor role and non-whitelisted domain after adding domain restriction with active True')
def login_with_contributor_account_domain_restriction_enabled(context):
    context.alert_found = login_and_validate_domain_restriction(context,
                                                                email_address=context.restricted_domain_user_email,
                                                                password=context.restricted_domain_user_password)


@then('I should get alert message saying Access Restricted')
def check_access_restricted_alert_present(context):
    assert context.alert_found, \
        ("Access Restricted alert is not displayed on trying to login with a user account having contributor role "
         "and non-whitelisted domain after adding domain restriction with active True using POST /security/config")


@when(
    'I login with user account having contributor role and non-whitelisted domain after adding domain restriction with active False')
def login_with_contributor_account_domain_restriction_disabled(context):
    context.alert_found = login_and_validate_domain_restriction(context,
                                                                email_address=context.restricted_domain_user_email,
                                                                password=context.restricted_domain_user_password)


@then('I should not get alert message regarding domain restriction')
def check_access_restricted_alert_not_present(context):
    assert not context.alert_found, \
        ("Access Restricted alert is displayed on trying to login with a user account having contributor role and "
         "non-whitelisted domain after adding domain restriction with active False using POST /security/config")
