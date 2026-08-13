# !/usr/bin/python3
"""
Test-cases for the Gateway Service endpoints.
"""
from behave import then, when

invalid_connection_id = "abc"


@then('The response body of "GET" "/data/api/v1/data/indices/connections/docs" should contain id of the created connection')
def verify_connection_id_in_response(context):
    assert context.connection_id in context.response.text, \
        ("Connection ID {0} of newly created connection is not found in the response of GET "
         "/data/api/v1/data/indices/connections/docs?size=1000 endpoint").format(context.connection_id)


@then('The response body of "GET" "/data/api/v1/data/indices" should contain "main_connection_configurations" index')
def verify_main_connection_configurations_index_in_response(context):
    json_response = context.response.json()
    assert "indices" in json_response, \
        "indices is not found in the response of GET /data/api/v1/data/indices endpoint"
    assert "main_connection_configurations" in json_response["indices"], \
        "main_connection_configurations index is not found in the response of GET /data/api/v1/data/indices endpoint"


@when('I send a "GET" request to the endpoint "/connection-manager/api/v1/test-connection/<organization_id>/<connection_id>" with valid Connection id and Organization id')
def test_connection_with_valid_ids(context):
    context.execute_steps(
        'when I send a "GET" request to the endpoint "/connection-manager/api/v1/test-connection/{}/{}"'.format(
            context.organization_id, context.connection_id))


@then('The response body of "GET" "/data/api/v1/data/indices/organizations/docs" should contain status as "healthy" for the valid organization')
def verify_organization_status_as_healthy(context):
    json_response = context.response.json()
    assert "docs" in json_response, \
        "docs is not found in the response of GET /data/api/v1/data/indices/organizations/docs endpoint"
    assert any(doc.get("status") == "healthy" for doc in json_response["docs"] if doc.get("id") ==
               context.organization_id), \
        ("Organization status is not healthy in the response of GET /data/api/v1/data/indices/organizations/docs "
         "endpoint for a valid organization")


@then('The response body of "GET" "/data/api/v1/data/indices/connections/docs" should contain error as null for the valid organization')
def verify_connection_error_is_null(context):
    json_response = context.response.json()
    assert "docs" in json_response, \
        "docs is not found in the response of GET /data/api/v1/data/indices/connections/docs endpoint"
    assert any(doc.get("error") is None for doc in json_response["docs"] if doc.get("id") == context.connection_id), \
        ("Connection error is not null in the response of GET /data/api/v1/data/indices/connections/docs endpoint for "
         "a valid organization")
