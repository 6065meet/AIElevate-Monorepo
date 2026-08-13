# !/usr/bin/python3
"""
Test-cases for the Workflow Service endpoints.
"""
import json
import time
from datetime import datetime, timezone

from behave import then, when

from constants import APIRetry
from helpers.api_requests import send_request
from helpers.json_utility import load_test_data

invalid_id = "abcdefxyz"


@then('A "POST" request to the endpoint "/api/v1/workflows/compute/build_corpus" with fetch limit "{fetch_limit}" should respond with status code "200" and success message with execution ID in response body')
def send_request_build_corpus(context, fetch_limit):
    json_data = load_test_data(test_data_dir="workflow_service",
                               json_file_name="post_build_corpus_request_success.json")
    json_data["fetch_limit"] = fetch_limit
    for _ in range(APIRetry.MAX_RETRIES):
        send_request(context, end_point_name="/api/v1/workflows/compute/build_corpus",
                     json_payload=json_data, http_method="POST")
        if int(context.response.status_code) == 200:
            break
        time.sleep(APIRetry.ONE_MINUTE_RETRY_DELAY)
    else:
        raise AssertionError('POST /api/v1/workflows/compute/build_corpus endpoint is not executed successfully after '
                             'retrying {} times with delay of {} seconds'
                             .format(APIRetry.MAX_RETRIES, APIRetry.ONE_MINUTE_RETRY_DELAY))
    assert int(context.response.status_code) == 200, \
        "Failed to execute POST /api/v1/workflows/compute/build_corpus endpoint."
    assert "pipeline" in context.response_json and context.response_json["pipeline"] == "build_corpus", \
        ("Response body of POST /api/v1/workflows/compute/build_corpus endpoint "
         "does not contain 'pipeline' parameter with build_corpus value.")
    assert context.response_json.get("answer"), \
        ("Response body of POST /api/v1/workflows/compute/build_corpus endpoint "
         "does not contain 'answer' parameter.")
    assert "execution_id" in context.response_json["answer"], \
        ("Response body of POST /api/v1/workflows/compute/build_corpus endpoint "
         "does not contain 'execution_id' in 'answer' parameter.")
    context.global_variables["build_corpus_execution_id"] = json.loads(context.response_json["answer"])["execution_id"]


@when('I send a "POST" request to the endpoint "/api/v1/executions/resume" with valid Execution ID')
def send_post_request_to_resume_execution(context):
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/api/v1/executions/resume" with "{}" json file in the "workflow_service" '
                          'directory'.format("post_resume_request_success.json"))


@then('The response body of "POST" "/api/v1/executions/resume" should contain success message')
def validate_response_resume_execution(context):
    execution_id = context.execution_id
    response_json = context.response_json
    assert "success" in response_json and response_json["success"] is True, \
        "Success field in the response is not true as expected."
    assert "execution_id" in response_json and response_json["execution_id"] == execution_id, \
        "'execution_id' field is missing or does not have proper Execution ID in the response."
    assert "parent_execution_id" in response_json and response_json["parent_execution_id"] == execution_id, \
        "'parent_execution_id' field is missing or does not have proper Execution ID in the response."
    assert response_json.get("new_execution_id"), \
        "'new_execution_id' field is missing or it is empty in the response."
    assert ("message" in response_json and "Execution {} resumed as new execution".format(execution_id)
            in response_json["message"]), \
        "Message field in the response is missing or does not have the expected value."


@when('I send a "POST" request to the endpoint "/api/v1/executions/resume" with "{scenario_type}" in the payload')
def send_post_request_to_resume_execution_invalid_payload(context, scenario_type):
    if scenario_type == "no data":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/api/v1/executions/resume" with "{}" json file in the "workflow_service" '
                              'directory'.format("workflow_request_empty_payload.json"))
    elif scenario_type == "incorrect type of document_body property":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/api/v1/executions/resume" with "{}" json file in the "workflow_service" '
                              'directory'.format("post_resume_request_incorrect_data_type.json"))
    elif scenario_type == "non existent Execution ID":
        json_data = load_test_data(test_data_dir="workflow_service",
                                   json_file_name="post_resume_request_non_existent_execution_id.json")
        json_data["execution_id"] = invalid_id
        send_request(context=context, end_point_name="/api/v1/executions/resume", json_payload=json_data,
                     http_method="POST")
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/api/v1/executions/resume" should contain validation message for "{scenario_type}" in the payload')
def validate_response_resume_execution_invalid_payload(context, scenario_type):
    response_json = context.response_json
    assert response_json.get("detail"), \
        ('Response of "POST" "/api/v1/executions/resume" does not contain '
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
        assert validation_message_appears == 3, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)


@when('I send a "POST" request to the endpoint "/api/v1/executions/<execution_id>/restart" with valid Execution ID')
def send_request_restart_execution(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/executions/{}/restart"'
                          .format(context.execution_id))


@then('The response body of "POST" "/api/v1/executions/<execution_id>/restart" should contain success message')
def validate_response_restart_execution(context):
    execution_id = context.execution_id
    response_json = context.response_json
    assert "success" in response_json and response_json["success"] is True, \
        "Success field in the response is not true as expected."
    assert "execution_id" in response_json and response_json["execution_id"] == execution_id, \
        "'execution_id' field is missing or does not have proper Execution ID in the response."
    assert "parent_execution_id" in response_json and response_json["parent_execution_id"] == execution_id, \
        "'parent_execution_id' field is missing or does not have proper Execution ID in the response."
    assert response_json.get("new_execution_id"), \
        "'new_execution_id' field is missing or it is empty in the response."
    assert ("message" in response_json and "Execution {} restarted as new execution".format(execution_id)
            in response_json["message"]), \
        "Message field in the response is missing or does not have the expected value."


@when('I send a "POST" request to the endpoint "/api/v1/executions/<execution_id>/restart" with "non existent Execution ID" in the payload')
def send_post_request_to_restart_execution_invalid_payload(context):
    context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/executions/{}/restart"'
                          .format(invalid_id))


@then('The response body of "POST" "/api/v1/executions/<execution_id>/restart" should contain validation message for "non existent Execution ID" in the payload')
def validate_response_restart_execution_invalid_payload(context):
    response_json = context.response_json
    assert response_json.get("detail"), \
        ('Response of "POST" "/api/v1/executions/<execution_id>/restart" does not contain '
         '"detail" field in case of invalid payload is supplied.')
    assert response_json["detail"] == "Execution '{}' not found.".format(invalid_id), \
        ("Validation message is incorrect in case of POST /api/v1/executions/<execution_id>/restart is "
         "called with invalid Execution ID")


@then('A "POST" request to the endpoint "/api/v1/workflows/compute/icd10_collection" with fiscal_year as current year should respond with status code "200" and success message with execution ID in response body')
def send_request_icd_collection(context):
    json_data = load_test_data(test_data_dir="workflow_service",
                               json_file_name="post_icd_request_success.json")
    current_year = datetime.now(timezone.utc).strftime("%Y")
    json_data["fiscal_year"] = current_year
    for _ in range(APIRetry.MAX_RETRIES):
        send_request(context, end_point_name="/api/v1/workflows/compute/icd10_collection",
                     json_payload=json_data, http_method="POST")
        if int(context.response.status_code) == 200:
            break
        time.sleep(APIRetry.ONE_MINUTE_RETRY_DELAY)
    else:
        raise AssertionError('POST /api/v1/workflows/compute/icd10_collection endpoint is not executed successfully after '
                             'retrying {} times with delay of {} seconds'
                             .format(APIRetry.MAX_RETRIES, APIRetry.ONE_MINUTE_RETRY_DELAY))
    assert int(context.response.status_code) == 200, \
        "Failed to execute POST /api/v1/workflows/compute/icd10_collection endpoint."
    assert "pipeline" in context.response_json and context.response_json["pipeline"] == "icd10_collection", \
        ("Response body of POST /api/v1/workflows/compute/icd10_collection endpoint "
         "does not contain 'pipeline' parameter with icd10_collection value.")
    assert context.response_json.get("answer"), \
        ("Response body of POST /api/v1/workflows/compute/icd10_collection endpoint "
         "does not contain 'answer' parameter.")
    assert "execution_id" in context.response_json["answer"], \
        ("Response body of POST /api/v1/workflows/compute/icd10_collection endpoint "
         "does not contain 'execution_id' in 'answer' parameter.")
    context.global_variables["icd_execution_id"] = json.loads(context.response_json["answer"])["execution_id"]
