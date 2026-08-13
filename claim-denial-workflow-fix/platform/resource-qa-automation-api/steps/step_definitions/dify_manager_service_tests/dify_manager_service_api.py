# !/usr/bin/python3
"""
Test-cases for the Dify Manager Service endpoints.
"""

from behave import given, when, then


@given('I have claims')
def claims_exist(context):
    assert context.claim_exist, "No claims exist in the environment for testing."


@when('I send a "GET" request to the endpoint "/api/v1/activities/claims/<claim_id>" with valid Claim ID')
def get_claim_activities(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/api/v1/activities/claims/{}"'
                          .format(context.claim_id_list[0]))


@then('The response body of "GET" "/api/v1/activities/<claim_id>" should contain ID of claim')
def verify_claim_id_in_claim_activities_response(context):
    response_json = context.response.json()
    for claim_activity in response_json:
        assert "claim_id" in claim_activity, "Claim ID not found in the activity."
        assert claim_activity["claim_id"] == context.claim_id_list[0], \
            "Claim ID in the activity does not match the requested Claim ID."


@then('The response body of "GET" "/api/v1/activities/<claim_id>" should matched with the schema')
def validate_get_claim_activities_schema(context):
    context.execute_steps('Then The response body of "GET" "/api/v1/activities/<claim_id>" should matched with the '
                          'schema "{0}" json file in the "dify_manager_service" directory'
                          .format("claim_activities_response_schema.json"))


@then('The response body of "GET" "/api/v1/activities/<claim_id>" should contain error message for non-existent Claim ID')
def validate_response_get_claim_activities_with_non_exist_id(context):
    context.execute_steps('then The response body of "GET" "/api/v1/activities/<claim_id>" should contain data '
                          'specified in "{}" json file in the "dify_manager_service" directory'
                          .format("get_claim_activities_response_non_existent_claim_id.json"))
