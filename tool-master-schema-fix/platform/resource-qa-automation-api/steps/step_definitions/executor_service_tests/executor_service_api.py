# !/usr/bin/python3
"""
Test-cases for the Executor Service endpoints.
"""
from behave import then, when

from helpers.api_requests import send_request
from helpers.json_utility import load_test_data

invalid_id = "abcdefxyz"


@when('I send a "POST" request to the endpoint "/api/v1/executions/interrupt" with valid Execution ID and force parameter with "{force_type}" value')
def send_post_request_to_interrupt_execution(context, force_type):
    json_data = load_test_data(test_data_dir="executor_service",
                               json_file_name="post_interrupt_request_success.json")
    json_data["execution_id"] = context.execution_id
    json_data["force"] = force_type.lower() == "true"
    send_request(context=context, end_point_name="/api/v1/executions/interrupt", json_payload=json_data,
                 http_method="POST")


@then('The response body of "POST" "/api/v1/executions/interrupt" should contain success message for the forced interrupt')
def validate_post_interrupt_execution_forced(context):
    execution_id = context.execution_id
    response_json = context.response_json
    assert "success" in response_json and response_json["success"] is True, \
        "Success field in the response is not true as expected."
    assert "execution_id" in response_json and response_json["execution_id"] == execution_id, \
        "'execution_id' field is missing or does not have proper Execution ID in the response."
    json_data = load_test_data(test_data_dir="executor_service",
                               json_file_name="post_interrupt_response_force_true_success.json")
    json_data["message"] = json_data["message"].replace("<execution_id>", execution_id)
    context.execute_steps('then The response body of "POST" "/api/v1/executions/interrupt"'
                          ' should contain a field "message" with value "{}"'.format(json_data["message"]))


@then('The response body of "POST" "/api/v1/executions/interrupt" should contain success message for the non-forced interrupt')
def validate_post_interrupt_execution(context):
    execution_id = context.execution_id
    response_json = context.response_json
    assert "success" in response_json and response_json["success"] is True, \
        "Success field in the response is not true as expected."
    assert "execution_id" in response_json and response_json["execution_id"] == execution_id, \
        "'execution_id' field is missing or does not have proper Execution ID in the response."
    json_data = load_test_data(test_data_dir="executor_service",
                               json_file_name="post_interrupt_response_force_false_success.json")
    json_data["message"] = json_data["message"].replace("<execution_id>", execution_id)
    context.execute_steps('then The response body of "POST" "/api/v1/executions/interrupt"'
                          ' should contain a field "message" with value "{}"'.format(json_data["message"]))


@when('I send a "POST" request to the endpoint "/api/v1/executions/interrupt" with "{scenario_type}" in the payload')
def send_post_request_to_interrupt_execution_invalid_payload(context, scenario_type):
    if scenario_type == "no data":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/api/v1/executions/interrupt" with "{}" json file in the "executor_service" '
                              'directory'.format("executor_request_empty_payload.json"))
    elif scenario_type == "incorrect type of document_body property":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/api/v1/executions/interrupt" with "{}" json file in the "executor_service" '
                              'directory'.format("post_interrupt_request_incorrect_data_type.json"))
    elif scenario_type == "non existent Execution ID":
        json_data = load_test_data(test_data_dir="executor_service",
                                   json_file_name="post_interrupt_request_non_existent_execution_id.json")
        json_data["execution_id"] = invalid_id
        send_request(context=context, end_point_name="/api/v1/executions/interrupt", json_payload=json_data,
                     http_method="POST")
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/api/v1/executions/interrupt" should contain validation message for "{scenario_type}" in the payload')
def validate_response_interrupt_execution_invalid_payload(context, scenario_type):
    response_json = context.response_json
    assert response_json.get("detail"), \
        ('Response of "POST" "/api/v1/executions/interrupt" does not contain '
         '"detail" field in case of invalid payload is supplied.')
    detail = response_json["detail"]
    validation_message_appears = 0
    if scenario_type == "no data":
        assert (detail[0]["type"] == "missing" and "execution_id" in detail[0]["loc"] and "msg" in detail[0] and
                detail[0]["msg"] == "Field required"), \
            "Validation message is incorrect in case of payload is supplied with - {}".format(scenario_type)
    elif scenario_type == "incorrect type of document_body property":
        for detail in response_json["detail"]:
            if detail["type"] == "string_type" and "execution_id" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be a valid string", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "string_type" and "requester" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be a valid string", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "string_type" and "reason" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be a valid string", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "bool_parsing" and "force" in detail["loc"] and "msg" in detail:
                assert "Input should be a valid boolean" in detail["msg"], \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "non existent Execution ID":
        assert detail == "Execution '{}' not found.".format(invalid_id), \
            "Validation message is incorrect in case of payload is supplied with - {}".format(scenario_type)
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))
    if scenario_type == "incorrect type of document_body property":
        assert validation_message_appears == 4, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)


@when('I send a "GET" request to the endpoint "/api/v1/executions/<execution_id>" with non-existent Execution ID')
def get_execution_details_non_existent_execution_id(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/api/v1/executions/{}"'
                          .format(invalid_id))


@then('The response body of "GET" "/api/v1/executions/<execution_id>" should contain validation message for non existent Execution ID in the payload')
def validate_execution_details_non_existent_execution_id_response(context):
    response_json = context.response_json
    assert response_json.get("detail"), \
        ('Response of "GET" "/api/v1/executions/<execution_id>" does not contain '
         '"detail" field in case of invalid payload is supplied.')
    detail = response_json["detail"]
    assert detail == "Execution '{}' not found.".format(invalid_id), \
        ("Validation message is incorrect in case of non existent Execution ID is supplied in the "
         "GET /api/v1/executions/<execution_id> request.")


@when('I send a "GET" request to the endpoint "/api/v1/executions/<execution_id>/steps/<step_id>" with non-existent "{scenario_type}" in the request')
def get_execution_steps_non_existent_ids(context, scenario_type):
    if scenario_type == "Valid Execution ID and non-existent Step ID":
        context.execute_steps('when I send a "GET" request to the endpoint "/api/v1/executions/{}/steps/{}"'
                              .format(context.execution_id, invalid_id))
    elif scenario_type == "non-existent Execution ID and valid Step ID":
        context.execute_steps('when I send a "GET" request to the endpoint "/api/v1/executions/{}/steps/{}"'
                              .format(invalid_id, context.execution_step_id))
    elif scenario_type == "non-existent Execution ID and non-existent Step ID":
        context.execute_steps('when I send a "GET" request to the endpoint "/api/v1/executions/{}/steps/{}"'
                              .format(invalid_id, invalid_id))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "GET" "/api/v1/executions/<execution_id>/steps/<step_id>" should contain validation message for "{scenario_type}" in the payload')
def validate_step_details_non_existent_execution_id_response(context, scenario_type):
    response_json = context.response_json
    assert response_json.get("detail"), \
        ('Response of "GET" "/api/v1/executions/<execution_id>/steps/<step_id>" does not contain '
         '"detail" field in case of invalid payload is supplied.')
    detail = response_json["detail"]
    if scenario_type in ("Valid Execution ID and non-existent Step ID", "non-existent Execution ID and non-existent Step ID"):
        assert detail == "Execution step '{}' not found.".format(invalid_id), \
            ("Validation message is incorrect in case of {} is supplied in the "
             "GET /api/v1/executions/<execution_id>/steps/<step_id> request.".format(scenario_type))
    elif scenario_type == "non-existent Execution ID and valid Step ID":
        assert detail == "Execution step '{}' not found for execution '{}'.".format(context.execution_step_id,
                                                                                    invalid_id), \
            ("Validation message is incorrect in case of non existent Execution ID is supplied in the "
             "GET /api/v1/executions/<execution_id> request.")
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "GET" request to the endpoint "/api/v1/executions/steps/<claim_guid>" with non-existent Claim GUID')
def get_execution_details_non_existent_claim_guid(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/api/v1/executions/steps/{}"'
                          .format(invalid_id))


@then('The response body of "GET" "/api/v1/executions/steps/<claim_guid>" should contain empty array')
def validate_execution_details_non_existent_claim_guid(context):
    response_json = context.response_json
    assert not len(response_json), \
        ("Response is expected to be an empty array in case of non-existent Claim GUID is supplied in the "
         "GET /api/v1/executions/steps/<claim_guid> request.")


@then('The response body of "GET" "/api/v1/executions" should contain ID of an interrupted execution with status parameter')
def validate_interrupted_execution_in_get_all_executions(context):
    response_json = context.response_json
    found_interrupted_execution = False
    for execution_details in response_json:
        if ("id" in execution_details and execution_details["id"] and execution_details["id"] == context.execution_id
                and "status" in execution_details and execution_details["status"].lower() == "interrupted"):
            found_interrupted_execution = True
            break
    assert found_interrupted_execution, \
        "No interrupted execution found in the response of GET /api/v1/executions endpoint."


@then('The response body of "GET" "/api/v1/executions" should contain ID of a restarted execution with status parameter')
def validate_restarted_execution_in_get_all_executions(context):
    response_json = context.response_json
    found_restarted_execution = False
    for execution_details in response_json:
        if ("id" in execution_details and execution_details["id"] and execution_details["id"] ==
                context.restarted_execution_id and "status" in execution_details and
                execution_details["status"].lower() in ["started", "dispatched", "running"]):
            found_restarted_execution = True
            break
    assert found_restarted_execution, \
        "No restarted execution found in the response of GET /api/v1/executions endpoint."


@then('The execution IDs of interrupted execution and restarted execution should be different in the response of  "GET /api/v1/executions" endpoint')
def validate_execution_ids_for_restarted_execution_in_get_all_executions(context):
    assert context.execution_id != context.restarted_execution_id, \
        "The execution IDs of interrupted and restarted executions should be different."
