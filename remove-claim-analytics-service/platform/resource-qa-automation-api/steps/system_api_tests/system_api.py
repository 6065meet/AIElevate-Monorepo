# !/usr/bin/python3
"""
Test-cases for the System endpoint(s).
"""

import re

from behave import then

uptime_regex = r'^(\d+d\s*)?(\d+h\s*)?(\d+m\s*)?(\d+s\s*)?$'


@then('The response body of "GET" "/health" should matched with the schema')
def validate_health_response_body(context):
    context.execute_steps('Then The response body of "GET" "/health" should matched with the '
                          'schema "{0}" json file in the "system" directory'
                          .format("get_health_response_schema.json"))


@then('The response body of "GET" "/health" should contain the key "status" with value "healthy"')
def validate_health_response_status(context):
    context.execute_steps('Then The response body of "GET" "/health" should contain a field "status" with value "healthy"')


@then('The response body of "GET" "/health" should contain the key "service" with value "service-ux-api-webapp"')
def validate_health_response_service(context):
    context.execute_steps('Then The response body of "GET" "/health" should contain a field "service" with value "service-ux-api-webapp"')


@then('The response body of "GET" "/health" should contain the key "uptime" with a valid timestamp value')
def validate_health_response_uptime(context):
    json_response = context.response.json()
    assert 'uptime' in json_response, 'The response body should contain the key "uptime"'
    assert re.match(uptime_regex, json_response['uptime']), \
        'The response body should contain the key "uptime" with a valid timestamp value'
