# !/usr/bin/python3
"""
Test-cases for the Claim Service endpoints.
"""

from behave import when, then

invalid_id = "12345678"


@when('I send a "POST" request to the endpoint "/api/v1/claims/<claim_id>/notes" with "{scenario_type}" in the payload')
def send_post_claim_notes_request_with_invalid_payload(context, scenario_type):
    if scenario_type == "no data":
        payload_file = "post_claim_request_no_data.json"
    elif scenario_type == "missing mandatory properties of noteContent":
        payload_file = "post_claim_request_missing_required_properties_of_noteContent.json"
    elif scenario_type == "incorrect data type of properties":
        payload_file = "post_claim_request_incorrect_data_types.json"
    elif scenario_type == "date properties in incorrect format":
        payload_file = "post_claim_request_incorrect_date_properties.json"
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))
    context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/claims/{}/notes" with "{}" json file in the'
                          ' "claim_service" directory'.format(invalid_id, payload_file))


@then('The response body of "POST" "/api/v1/claims/<claim_id>/notes" should contain error message for "{scenario_type}" in the payload')
def verify_post_claim_notes_with_invalid_payload(context, scenario_type):
    response_json = context.response.json()
    assert "detail" in response_json, \
        'Response of "POST" "/api/v1/claims/<claim_id>/notes" does not contain "detail" in case of payload is ' \
        'supplied with {}.'.format(scenario_type)
    validation_message_appears = 0
    if scenario_type == "no data":
        for detail in response_json["detail"]:
            if detail["type"] == "missing" and "noteContent" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "missing" and "createdBy" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "missing" and "timestamp" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "missing" and "connectionId" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "missing mandatory properties of noteContent":
        for detail in response_json["detail"]:
            if (detail["type"] == "missing" and "noteContent" in detail["loc"] and "practiceId"
                    in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "noteContent" in detail["loc"] and "createTimestamp"
                    in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "noteContent" in detail["loc"] and "subject"
                    in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "noteContent" in detail["loc"] and "text"
                    in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "noteContent" in detail["loc"] and "description"
                    in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "noteContent" in detail["loc"] and "personId"
                    in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "noteContent" in detail["loc"] and "deleteInd"
                    in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "noteContent" in detail["loc"] and "createdBy"
                    in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required",   \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "noteContent" in detail["loc"] and "modifiedBy"
                    in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "noteContent" in detail["loc"] and "modifyTimestamp"
                    in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "noteContent" in detail["loc"] and "lockoutInd"
                    in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "noteContent" in detail["loc"] and "createTimestampTz"
                    in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "missing" and "noteContent" in detail["loc"] and "modifyTimestampTz"
                    in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Field required", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "incorrect data type of properties":
        for detail in response_json["detail"]:
            if (detail["type"] == "string_type" and "noteContent" in detail["loc"] and "practiceId"
                    in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Input should be a valid string", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "datetime_type" and "noteContent" in detail["loc"] and "createTimestamp" 
                in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Input should be a valid datetime", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "string_type" and "noteContent" in detail["loc"] and "subject"
                    in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Input should be a valid string", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "string_type" and "noteContent" in detail["loc"] and "text"
                    in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Input should be a valid string", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "string_type" and "noteContent" in detail["loc"] and "description"
                    in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Input should be a valid string", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "string_type" and "noteContent" in detail["loc"] and "personId"
                    in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Input should be a valid string", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "string_type" and "noteContent" in detail["loc"] and "deleteInd"
                    in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Input should be a valid string", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "string_type" and "noteContent" in detail["loc"] and "createdBy"
                    in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Input should be a valid string", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "string_type" and "noteContent" in detail["loc"] and "modifiedBy"
                    in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Input should be a valid string", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "datetime_type" and "noteContent" in detail["loc"] and "modifyTimestamp" 
                in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Input should be a valid datetime", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "string_type" and "noteContent" in detail["loc"] and "lockoutInd"
                    in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Input should be a valid string", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "int_parsing" and "noteContent" in detail["loc"] and "createTimestampTz" 
                in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Input should be a valid integer, unable to parse string as an integer", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "int_parsing" and "noteContent" in detail["loc"] and "modifyTimestampTz" 
                in detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Input should be a valid integer, unable to parse string as an integer", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "string_type" and "createdBy" in detail["loc"] and "noteContent" not in 
                detail["loc"] and "msg" in detail):
                assert detail["msg"] == "Input should be a valid string", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "datetime_type" and "timestamp" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be a valid datetime", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if detail["type"] == "string_type" and "connectionId" in detail["loc"] and "msg" in detail:
                assert detail["msg"] == "Input should be a valid string", \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    elif scenario_type == "date properties in incorrect format":
        for detail in response_json["detail"]:
            if (detail["type"] == "datetime_from_date_parsing" and "timestamp" in detail["loc"]
                    and "msg" in detail):
                assert "Input should be a valid datetime or date" in detail["msg"], \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "datetime_from_date_parsing" and "noteContent" in detail["loc"]
                    and "createTimestamp" in detail["loc"] and "msg" in detail):
                assert "Input should be a valid datetime or date" in detail["msg"], \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
            if (detail["type"] == "datetime_from_date_parsing" and "noteContent" in detail["loc"]
                    and "modifyTimestamp" in detail["loc"] and "msg" in detail):
                assert "Input should be a valid datetime or date" in detail["msg"], \
                    "Validation message is incorrect for scenario - {}".format(scenario_type)
                validation_message_appears += 1
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))
    assert validation_message_appears, "Validation message did not appear for scenario - {}".format(scenario_type)
    if scenario_type == "no data":
        assert validation_message_appears == 4, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)
    elif scenario_type == "missing mandatory properties of noteContent":
        assert validation_message_appears == 13, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)
    elif scenario_type == "incorrect data type of properties":
        assert validation_message_appears == 16, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)
    elif scenario_type == "date properties in incorrect format":
        assert validation_message_appears == 3, \
            "Validation message did not appear for all the fields for scenario - {}".format(scenario_type)
