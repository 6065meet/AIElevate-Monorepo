# !/usr/bin/python3
"""
Test-cases for the data Service endpoints.
"""
from behave import when, then

from helpers.json_utility import load_test_data

invalid_connection_id = "123456789abcdef"


@then('The response body of "GET" "/api/v1/data/indices" should contain list of indices')
def validate_get_indices_response(context):
    response_json = context.response.json()
    assert ("indices" in response_json and isinstance(response_json["indices"], list) and
            len(response_json["indices"]) > 0), \
        "Response body of GET /api/v1/data/indices endpoint does not contain a list of indices"


@then('The response body of "GET" "/api/v1/data/indices" should matched with the schema')
def validate_get_indices_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/api/v1/data/indices" should matched with the '
                          'schema "{0}" json file in the "data_service" directory'
                          .format("get_indices_response_schema.json"))


@then('The response body of "GET" "/api/v1/data/indices/connections/docs" should matched with the schema')
def validate_get_connections_docs_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/api/v1/data/indices/connections/docs" should '
                          'matched with the schema "{0}" json file in the "data_service" directory'
                          .format("get_data_connections_index_response.json"))


@then('Each index name in the response body of "GET" "/api/v1/data/indices" should be in lowercase without spaces')
def validate_index_names_format(context):
    response_json = context.response.json()
    assert "indices" in response_json and isinstance(response_json["indices"], list), \
        "Response body of GET /api/v1/data/indices endpoint does not contain a list of indices"
    for index_name in response_json["indices"]:
        assert index_name == index_name.lower(), \
            "Index name '{0}' is not in lowercase".format(index_name)
        assert " " not in index_name, \
            "Index name '{0}' contains spaces".format(index_name)


@when('I send a "POST" request to the endpoint "/api/v1/data/indices/connections" with valid payload to create a connection')
def send_request_create_connection_with_data_service_valid(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/data/indices/connections" with "{}" '
                          'json file in the "data_service" directory'
                          .format("create_connection_request_success.json"))


@then('The response status code should be "201" on creating a connection with valid payload')
def verify_status_code_create_connection_with_data_service_valid(context):
    try:
        assert context.response.status_code == 201, \
            'The "POST" "/api/v1/data/indices/connections" endpoint did not return code 201.'
    except AssertionError as assertion_error:
        context.failures.append(str(assertion_error))


@then('The response of "POST" "/api/v1/data/indices/connections" endpoint should contain doc_id, index, version and result fields')
def verify_response_fields_create_connection_with_data_service_valid(context):
    response_json = context.response.json()
    expected_field_list = ["doc_id", "index", "version", "result"]
    try:
        for field in expected_field_list:
            assert field in response_json and response_json[field] is not None, \
                ('"{}" parameter is missing or null in the response of "POST" '
                 '"/api/v1/data/indices/connections" endpoint.').format(field)
        context.global_variables["connection_id_data_service"] = response_json["doc_id"]
    except AssertionError as assertion_error:
        context.failures.append(str(assertion_error))


@then('The result field should be set to "created" in the response of "POST" "/api/v1/data/indices/connections" endpoint')
def verify_result_field_create_connection_with_data_service_valid(context):
    response_json = context.response.json()
    try:
        assert response_json["result"] == "created", \
            ('"result" parameter is not set to "created" in the response of "POST" '
             '"/api/v1/data/indices/connections" endpoint.')
    except AssertionError as assertion_error:
        context.failures.append(str(assertion_error))


@then('The version field should be "1" in the response of "POST" "/api/v1/data/indices/connections" endpoint')
def verify_version_field_create_connection_with_data_service_valid(context):
    response_json = context.response.json()
    try:
        assert str(response_json["version"]) == "1", \
            '"version" is not set to "1" in the response of "POST" "/api/v1/data/indices/connections" endpoint.'
    except AssertionError as assertion_error:
        context.failures.append(str(assertion_error))


@then('The response status code should be "200" on getting list of the connections')
def verify_status_code_get_connections_with_data_service_valid(context):
    try:
        assert context.response.status_code == 200, \
            'The "GET" "/api/v1/data/indices/connections/docs" endpoint did not return code 200.'
    except AssertionError as assertion_error:
        context.failures.append(str(assertion_error))


@then('The response body of "GET" "/api/v1/data/indices/connections/docs" should contain details of newly created connection')
def verify_response_fields_get_connections_with_data_service_valid(context):
    response_json = context.response.json()
    try:
        assert "docs" in response_json, \
            'docs parameter is missing in the response of "GET" "/api/v1/data/indices/connections/docs" endpoint.'
        assert any("id" in connection and connection["id"] is not None and
                   connection["id"] == context.global_variables["connection_id_data_service"]
                   for connection in response_json["docs"]), \
            (('Details of the newly created connection with id {} is not found in the response of "GET" '
              '"/api/v1/data/indices/connections/docs" endpoint.')
             .format(context.global_variables["connection_id_data_service"]))
    except AssertionError as assertion_error:
        context.failures.append(str(assertion_error))


@when('I send a "DELETE" request to the endpoint "/api/v1/data/indices/connections/<connection_id>" with valid connection ID')
def send_request_delete_connection_with_data_service_valid(context):
    context.execute_steps('when I send a "DELETE" request to the endpoint "/api/v1/data/indices/connections/{}"'
                          .format(context.global_variables["connection_id_data_service"]))


@then('The response status code should be "200" on deleting the connection')
def verify_status_code_delete_connection_with_data_service_valid(context):
    if int(context.response.status_code) != 200:
        assertion_error = ("Connection with id {} is not deleted successfully. It may have already deleted by "
                           "the scenario. If that is not the case, please delete it manually."
                           .format(context.global_variables["connection_id_data_service"]))
        context.failures.append(str(assertion_error))


@when('I send a "POST" request to the endpoint "/api/v1/data/indices/connections" with "{scenario_type}" in the payload')
def send_request_create_connection_with_data_service_invalid(context, scenario_type):
    if scenario_type == "no data":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/api/v1/data/indices/connections" with "{}" json file in the "data_service" '
                              'directory'.format("data_service_request_empty_payload.json"))
    elif scenario_type == "incorrect type of document_body property":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/api/v1/data/indices/connections" with "{}" json file in the "data_service" '
                              'directory'.format("create_document_request_incorrect_type.json"))
    elif scenario_type == "empty document_body":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/api/v1/data/indices/connections" with "{}" json file in the "data_service" '
                              'directory'.format("create_document_request_empty_document_body.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/api/v1/data/indices/connections" endpoint should contain error message for "{scenario_type}" in the payload')
def validate_response_create_connection_with_data_service_invalid(context, scenario_type):
    response_json = context.response.json()
    assert "detail" in response_json and response_json["detail"], \
        ('Response of "POST" "/api/v1/data/indices/connections" does not contain '
         '"detail" field in case of invalid payload is supplied.')
    detail = response_json["detail"]
    if scenario_type == "no data":
        assert (detail[0]["type"] == "missing" and "document_body" in detail[0]["loc"] and "msg" in detail[0] and
                detail[0]["msg"] == "Field required"), \
            "Validation message is incorrect in case of payload is supplied with - {}".format(scenario_type)
    elif scenario_type == "incorrect type of document_body property":
        assert (detail[0]["type"] == "dict_type" and "document_body" in detail[0]["loc"] and "msg" in detail[0] and
                detail[0]["msg"] == "Input should be a valid dictionary"), \
            "Validation message is incorrect in case of payload is supplied with - {}".format(scenario_type)
    elif scenario_type == "empty document_body":
        assert detail == "Document body is required", \
            "Validation message is incorrect in case of payload is supplied with - {}".format(scenario_type)
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "PUT" request to the endpoint "/api/v1/data/indices/connections/<connection_id>" with empty payload')
def send_request_update_connection_with_data_service_empty_payload(context):
    context.execute_steps('when I send a "PUT" request to the endpoint "/api/v1/data/indices/connections/{}" with '
                          '"{}" json file in the "data_service" directory'
                          .format(context.connection_id, "data_service_request_empty_payload.json"))


@then('The response body of "PUT" "/api/v1/data/indices/connections/<connection_id>" endpoint should contain error message for the empty payload')
def validate_response_update_connection_with_data_service_empty_payload(context):
    context.execute_steps('then The response body of "PUT" "/api/v1/data/indices/connections/<connection_id>" '
                          'should contain data specified in "{}" json file in the "data_service" directory'
                          .format("update_connection_data_response_empty_payload.json"))


@when('I send a "PUT" request to the endpoint "/api/v1/data/indices/connections/<connection_id>" with valid payload to update the connection')
def send_request_update_connection_with_data_service_valid(context):
    context.execute_steps('when I send a "PUT" request to the endpoint "/api/v1/data/indices/connections/{}" with "{}" '
                          'json file in the "data_service" directory'
                          .format(context.connection_id, "update_connection_request_success.json"))
    context.global_variables["connection_details"] = context.payload


@then('The response of "PUT" "/api/v1/data/indices/connections/<connection_id>" should contain success message')
def verify_response_update_connection_with_data_service_valid(context):
    context.execute_steps('then The response body of "PUT" "/api/v1/data/indices/connections/<connection_id>" '
                          'should contain data specified in "{}" json file in the "data_service" directory'
                          .format("update_connection_data_response_success.json"))


@when('I send a "GET" request to the endpoint "/api/v1/data/indices/connections/docs/<connection_id>" to get the details of the connection')
def send_request_get_connection_details_with_data_service_valid(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/api/v1/data/indices/connections/docs/{}"'
                          .format(context.connection_id))


@then('The response body of "GET" "/api/v1/data/indices/connections/docs/<connection_id>" should contain updated details of the connection')
def verify_response_get_connection_details_with_data_service_valid(context):
    response_json = context.response.json()
    expected_details = context.global_variables["connection_details"]
    assert "properties" in response_json and response_json["properties"] is not None, \
        'Response of "GET" "/api/v1/data/indices/connections/docs/<connection_id>" endpoint does not contain "properties" field.'
    connection_details = response_json["properties"]
    assert connection_details["name"] == expected_details["name"], \
        'The "name" of the connection in the response does not match the updated value.'
    assert connection_details["frequency"] == expected_details["frequency"], \
        'The "frequency" of the connection in the response does not match the updated value.'
    assert connection_details["time"] == expected_details["time"], \
        'The "time" of the connection in the response does not match the updated value.'


@when('I send a "DELETE" request to the endpoint "/api/v1/data/indices/connections/<connection_id>" with valid connection ID to delete the connection')
def send_request_delete_connection_with_data_service_valid_connection_id(context):
    context.execute_steps('when I send a "DELETE" request to the endpoint "/api/v1/data/indices/connections/{}"'
                          .format(context.connection_id))


@then('The response body of "DELETE" "/api/v1/data/indices/connections/<connection_id>" endpoint should contain success message')
def verify_response_delete_connection_with_data_service_valid(context):
    context.execute_steps('then The response body of "DELETE" "/api/v1/data/indices/connections/<connection_id>"'
                          ' should contain data specified in "{}" json file in the "data_service" directory'
                          .format("delete_connection_response_success.json"))


@then('The response body of "GET" "/api/v1/data/indices/connections/docs" should not contain details of deleted connection')
def verify_response_get_connections_docs_after_delete(context):
    response_json = context.response.json()
    assert context.connection_id not in [doc["id"] for doc in response_json["docs"]], \
        ('The deleted connection is still present in the response of "GET" '
         '"/api/v1/data/indices/connections/docs" endpoint.')


@when('I send a "DELETE" request to the endpoint "/api/v1/data/indices/connections/<connection_id>" with non-existent connection ID to delete the connection')
def send_request_delete_connection_with_data_service_non_existing_connection_id(context):
    context.execute_steps('when I send a "DELETE" request to the endpoint "/api/v1/data/indices/connections/{}"'
                          .format(invalid_connection_id))


@then('The response body of "DELETE" "/api/v1/data/indices/connections/<connection_id>" endpoint should contain error message for non-existent connection ID')
def verify_response_delete_connection_with_data_service_non_existing_connection_id(context):
    context.execute_steps('then The response body of "DELETE" "/api/v1/data/indices/connections/<connection_id>"'
                          ' should contain data specified in "{}" json file in the "data_service" directory'
                          .format("get_delete_connection_response_non_existent_connection_id.json"))


@when('I send a "DELETE" request to the endpoint "/api/v1/data/indices/nonexistent_index/<connection_id>" with valid connection ID')
def send_request_delete_connection_with_data_service_non_existing_index(context):
    context.execute_steps('when I send a "DELETE" request to the endpoint "/api/v1/data/indices/nonexistent_index/{}"'
                          .format(context.connection_id))


@then('The response body of "DELETE" "/api/v1/data/indices/nonexistent_index/<connection_id>" endpoint should contain error message for non-existent index name')
def verify_response_delete_connection_with_data_service_non_existing_index(context):
    json_data = load_test_data(test_data_dir="data_service", json_file_name="get_delete_connection_response_non_existent_connection_id.json")
    json_data["detail"] = "Document '{}' not found".format(context.connection_id)
    context.execute_steps('then The response body of "DELETE" "/api/v1/data/indices/nonexistent_index/<connection_id>"'
                          ' should contain a field "detail" with value "{}"'.format(json_data["detail"]))


@when('I send a "POST" request to the endpoint "/api/v1/data/indices/nonexistent_index/search" with non-existent connection ID')
def send_request_search_with_data_service_non_existing_index(context):
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/api/v1/data/indices/nonexistent_index/search" with "{}" json file in the '
                          '"data_service" directory'.format("data_service_request_empty_payload.json"))


@then('The response body of "POST" "/api/v1/data/indices/nonexistent_index/search" endpoint should contain error message for non-existent index name')
def verify_response_search_with_data_service_non_existing_index(context):
    context.execute_steps('then The response body of "POST" "/api/v1/data/indices/nonexistent_index/search"'
                          ' should contain data specified in "{}" json file in the "data_service" directory'
                          .format("post_search_response_non_existent_index.json"))


@when('I send a "POST" request to the endpoint "/api/v1/data/indices/nonexistent_index/search/field" with non-existent connection ID')
def send_request_field_search_with_data_service_non_existing_index(context):
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/api/v1/data/indices/nonexistent_index/search/field" with "{}" json file in the '
                          '"data_service" directory'.format("post_search_request_basic.json"))


@then('The response body of "POST" "/api/v1/data/indices/nonexistent_index/search/field" endpoint should contain error message for non-existent index name')
def verify_response_field_search_with_data_service_non_existing_index(context):
    context.execute_steps('then The response body of "POST" "/api/v1/data/indices/nonexistent_index/search/field"'
                          ' should contain data specified in "{}" json file in the "data_service" directory'
                          .format("post_search_response_non_existent_index.json"))


@when('I send a "GET" request to the endpoint "/api/v1/data/indices/nonexistent_index/docs/<doc_id>" with non-existent connection ID')
def send_request_get_doc_with_data_service_non_existing_index(context):
    context.execute_steps('when I send a "GET" request to the endpoint '
                          '"/api/v1/data/indices/nonexistent_index/docs/{}"'.format(context.connection_id))


@then('The response body of "GET" "/api/v1/data/indices/nonexistent_index/docs/<doc_id>" endpoint should contain error message for non-existent index name')
def verify_response_get_doc_with_data_service_non_existing_index(context):
    json_data = load_test_data(test_data_dir="data_service", json_file_name="get_delete_connection_response_non_existent_connection_id.json")
    json_data["detail"] = "Document '{}' not found".format(context.connection_id)
    context.execute_steps('then The response body of "GET" "/api/v1/data/indices/nonexistent_index/docs/<doc_id>"'
                          ' should contain a field "detail" with value "{}"'.format(json_data["detail"]))


@then('The response body of "GET" "/api/v1/data/indices/connections/docs/123456789abcdef" endpoint should contain error message for non-existent document ID')
def verify_response_get_doc_with_data_service_non_existing_doc_id(context):
    json_data = load_test_data(test_data_dir="data_service", json_file_name="get_delete_connection_response_non_existent_connection_id.json")
    json_data["detail"] = "Document '123456789abcdef' not found"
    context.execute_steps('then The response body of "GET" "/api/v1/data/indices/connections/docs/123456789abcdef"'
                          ' should contain a field "detail" with value "{}"'.format(json_data["detail"]))
