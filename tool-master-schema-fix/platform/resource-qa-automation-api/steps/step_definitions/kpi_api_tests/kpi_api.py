# !/usr/bin/python3
"""
Test-cases for the KPI endpoints.
"""

from datetime import datetime, timedelta, timezone

from behave import then, when

from helpers.api_requests import send_request
from helpers.json_utility import load_test_data
from helpers.validate_zod_errors import validate_zod_errors_request_body_validations

today_date = datetime.now(tz=timezone.utc).date()
first_day_of_current_month = today_date.replace(day=1)
last_day_of_previous_month = first_day_of_current_month - timedelta(days=1)
first_day_of_previous_month = last_day_of_previous_month.replace(day=1)
last_day_of_previous_month_2 = first_day_of_previous_month - timedelta(days=1)
first_day_of_previous_month_2 = last_day_of_previous_month_2.replace(day=1)
first_day_of_previous_month_str = first_day_of_previous_month.strftime("%Y-%m-%d")
last_day_of_previous_month_str = last_day_of_previous_month.replace(day=1).strftime("%Y-%m-%d")
first_day_of_previous_month_2_str = first_day_of_previous_month_2.strftime("%Y-%m-%d")
last_day_of_previous_month_2_str = last_day_of_previous_month_2.strftime("%Y-%m-%d")
invalid_id = "abcdefxyz"


@when('I send a "POST" request to the KPI endpoint "{kpi_endpoint}" with basic payload')
def send_post_kpi_basic_request(context, kpi_endpoint):
    json_data = load_test_data(test_data_dir="kpi", json_file_name="post_kpi_basic_request.json")
    json_data["dateRange"]["start"] = first_day_of_previous_month_str
    json_data["dateRange"]["end"] = last_day_of_previous_month_str
    send_request(context=context, end_point_name=kpi_endpoint, json_payload=json_data, http_method="POST")


@then('The response body of KPI endpoint "POST" "{kpi_endpoint}" should matched with the basic schema')
def verify_kpi_response_basic_schema(context, kpi_endpoint):
    context.execute_steps('Then The response body of "POST" "{}" should matched with the '
                          'schema "{}" json file in the "kpi" directory'
                          .format(kpi_endpoint, "post_kpi_basic_response_schema.json"))


@then('The response body of "POST" "{kpi_endpoint}" should contain comparisonValue')
def verify_kpi_comparison_value_in_response(context, kpi_endpoint):
    response_json = context.response_json
    assert "comparisonValue" in response_json, ('Expected "comparisonValue" in the response of POST {}, but not found'
                                                .format(kpi_endpoint))


@then('The response body of "POST" "{kpi_endpoint}" should contain chartData')
def verify_kpi_chart_data_in_response(context, kpi_endpoint):
    response_json = context.response_json
    assert "chartData" in response_json, ('Expected "chartData" in the response of POST {}, but not found'
                                          .format(kpi_endpoint))


@then('The response body of KPI endpoint "POST" "{kpi_endpoint}" should matched with the schema')
def verify_kpi_response_schema(context, kpi_endpoint):
    context.execute_steps('Then The response body of "POST" "{}" should matched with the '
                          'schema "{}" json file in the "kpi" directory'
                          .format(kpi_endpoint, "post_kpi_response_schema.json"))


@when('I send a "POST" request to the KPI endpoint "{kpi_endpoint}" with "{organization_data}" Organization ID in the payload')
def send_post_kpi_organization_request(context, kpi_endpoint, organization_data):
    json_data = load_test_data(test_data_dir="kpi", json_file_name="post_kpi_basic_request.json")
    json_data["dateRange"]["start"] = first_day_of_previous_month_str
    json_data["dateRange"]["end"] = last_day_of_previous_month_str
    json_data["organizationIds"] = []
    if organization_data == "invalid Organization ID":
        json_data["organizationIds"] = [invalid_id]
    send_request(context=context, end_point_name=kpi_endpoint, json_payload=json_data, http_method="POST")


@then('The response body of KPI endpoint "POST" "{kpi_endpoint}" should matched with the basic schema for the "{organization_data}" Organization ID')
def verify_kpi_response_basic_schema_with_organization_data(context, kpi_endpoint, organization_data):
    context.execute_steps('Then The response body of "POST" "{}" should matched with the '
                          'schema "{}" json file in the "kpi" directory'
                          .format(kpi_endpoint, "post_kpi_basic_response_schema.json"))
    if organization_data == "invalid Organization ID":
        response_json = context.response_json
        assert "currentValue" in response_json, ('Expected "currentValue" in the response of POST {}, but not found'
                                                 .format(kpi_endpoint))
        assert "value" in response_json["currentValue"] and response_json["currentValue"]["value"] == 0, \
            ('Expected "value" to be 0 in the response of POST {} for invalid Organization ID, but found value: {}'
             .format(kpi_endpoint, response_json["currentValue"]["value"]))


@when('I send a "POST" request to the KPI endpoint "{kpi_endpoint}" with comparison property in the payload')
def send_post_kpi_comparison_request(context, kpi_endpoint):
    json_data = load_test_data(test_data_dir="kpi", json_file_name="post_kpi_basic_request.json")
    json_data["dateRange"]["start"] = first_day_of_previous_month_str
    json_data["dateRange"]["end"] = last_day_of_previous_month_str
    json_data["organizationIds"] = [context.mock_claim_details_list[0]["organization_id"]]
    json_data["comparison"] = {}
    json_data["comparison"]["start"] = first_day_of_previous_month_2_str
    json_data["comparison"]["end"] = last_day_of_previous_month_2_str
    send_request(context=context, end_point_name=kpi_endpoint, json_payload=json_data, http_method="POST")


@when('I send a "POST" request to the KPI endpoint "{kpi_endpoint}" with "{series_type}" series property in the payload')
def send_post_kpi_series_request(context, kpi_endpoint, series_type):
    if series_type not in ("empty", "group by payer"):
        raise NotImplementedError('Step is not implemented for Series type - {}'.format(series_type))
    json_data = load_test_data(test_data_dir="kpi", json_file_name="post_kpi_basic_request.json")
    json_data["dateRange"]["start"] = first_day_of_previous_month_str
    json_data["dateRange"]["end"] = last_day_of_previous_month_str
    json_data["organizationIds"] = [context.mock_claim_details_list[0]["organization_id"]]
    json_data["series"] = {}
    if series_type == "group by payer":
        json_data["series"] = {"groupBy": "payer"}
    send_request(context=context, end_point_name=kpi_endpoint, json_payload=json_data, http_method="POST")


@when('I send a "POST" request to the KPI endpoint "{kpi_endpoint}" with breakdown property in the payload')
def send_post_kpi_breakdown_request(context, kpi_endpoint):
    json_data = load_test_data(test_data_dir="kpi", json_file_name="post_kpi_basic_request.json")
    json_data["dateRange"]["start"] = first_day_of_previous_month_str
    json_data["dateRange"]["end"] = last_day_of_previous_month_str
    json_data["organizationIds"] = [context.mock_claim_details_list[0]["organization_id"]]
    json_data["breakdown"] = True
    send_request(context=context, end_point_name=kpi_endpoint, json_payload=json_data, http_method="POST")


@then('The response body of "POST" "{kpi_endpoint}" should contain breakdownData')
def verify_kpi_breakdown_data_in_response(context, kpi_endpoint):
    response_json = context.response_json
    assert "breakdownData" in response_json, ('Expected "breakdownData" in the response of POST {}, but not found'
                                              .format(kpi_endpoint))


@when('I send a "POST" request to the KPI endpoint "{kpi_endpoint}" with valid payload and "{operation_type}" operation')
def send_post_kpi_operation_request(context, kpi_endpoint, operation_type):
    if operation_type not in ("summation", "average"):
        raise NotImplementedError('Step is not implemented for Operation type - {}'.format(operation_type))
    json_data = load_test_data(test_data_dir="kpi", json_file_name="post_kpi_basic_request.json")
    json_data["dateRange"]["start"] = first_day_of_previous_month_str
    json_data["dateRange"]["end"] = last_day_of_previous_month_str
    json_data["organizationIds"] = [context.mock_claim_details_list[0]["organization_id"]]
    json_data["comparison"] = {}
    json_data["comparison"]["start"] = first_day_of_previous_month_2_str
    json_data["comparison"]["end"] = last_day_of_previous_month_2_str
    json_data["series"] = {"groupBy": "payer"}
    json_data["breakdown"] = True
    json_data["operation"] = "sum" if operation_type == "summation" else "avg"
    send_request(context=context, end_point_name=kpi_endpoint, json_payload=json_data, http_method="POST")


@when('I send a "POST" request to the KPI endpoint "{kpi_endpoint}" with "{scenario_type}" in the payload')
def send_post_request_with_scenario(context, kpi_endpoint, scenario_type):
    if scenario_type == "no data":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"{}" with "{}" json file in the "kpi" '
                              'directory'.format(kpi_endpoint, "kpi_request_empty_payload.json"))
    elif scenario_type == "incorrect data type of properties":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"{}" with "{}" json file in the "kpi" '
                              'directory'.format(kpi_endpoint, "kpi_post_request_incorrect_data_types.json"))
    elif scenario_type == "incorrect value of properties":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"{}" with "{}" json file in the "kpi" '
                              'directory'.format(kpi_endpoint, "kpi_post_request_incorrect_values.json"))
    elif scenario_type == "incorrect range of date properties":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"{}" with "{}" json file in the "kpi" '
                              'directory'.format(kpi_endpoint, "kpi_post_request_incorrect_date_range.json"))
    elif scenario_type == "invalid date properties":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"{}" with "{}" json file in the "kpi" '
                              'directory'.format(kpi_endpoint, "kpi_post_request_invalid_date.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of KPI endpoint "POST" "{kpi_endpoint}" should contain validation message for "{scenario_type}" in the payload')
def validate_post_kpi_response(context, kpi_endpoint, scenario_type):
    response_json = context.response_json
    if scenario_type == "no data":
        validate_zod_errors_request_body_validations(
            endpoint='POST {}'.format(kpi_endpoint), response_json=response_json,
            expected_errors={"dateRange": "Invalid input: expected object, received undefined"})
    elif scenario_type == "incorrect data type of properties":
        validate_zod_errors_request_body_validations(
            endpoint='POST {}'.format(kpi_endpoint), response_json=response_json,
            expected_errors={"start": "Invalid input: expected string, received number",
                             "end": "Invalid input: expected string, received number"},
            properties_level=2, properties_keys=["dateRange"])
        validate_zod_errors_request_body_validations(
            endpoint='POST {}'.format(kpi_endpoint), response_json=response_json,
            expected_errors={"organizationIds": "Invalid input: expected array, received string"})
        validate_zod_errors_request_body_validations(
            endpoint='POST {}'.format(kpi_endpoint), response_json=response_json,
            expected_errors={"start": "Invalid input: expected string, received number",
                             "end": "Invalid input: expected string, received number"},
            properties_level=2, properties_keys=["comparison"])
        validate_zod_errors_request_body_validations(
            endpoint='POST {}'.format(kpi_endpoint), response_json=response_json,
            expected_errors={"groupBy": "Invalid input"},
            properties_level=2, properties_keys=["series"])
        validate_zod_errors_request_body_validations(
            endpoint='POST {}'.format(kpi_endpoint), response_json=response_json,
            expected_errors={"breakdown": "Invalid input: expected boolean, received string"})
        validate_zod_errors_request_body_validations(
            endpoint='POST {}'.format(kpi_endpoint), response_json=response_json,
            expected_errors={"operation": "Invalid option"})
    elif scenario_type == "incorrect value of properties":
        validate_zod_errors_request_body_validations(
            endpoint='POST {}'.format(kpi_endpoint), response_json=response_json,
            expected_errors={"start": "Invalid date",
                             "end": "Invalid date"},
            properties_level=2, properties_keys=["dateRange"])
        validate_zod_errors_request_body_validations(
            endpoint='POST {}'.format(kpi_endpoint), response_json=response_json,
            expected_errors={"start": "Invalid date",
                             "end": "Invalid date"},
            properties_level=2, properties_keys=["comparison"])
        validate_zod_errors_request_body_validations(
            endpoint='POST {}'.format(kpi_endpoint), response_json=response_json,
            expected_items_errors={"organizationIds": "Invalid input: expected string, received number"})
        validate_zod_errors_request_body_validations(
            endpoint='POST {}'.format(kpi_endpoint), response_json=response_json,
            expected_errors={"groupBy": "Invalid input"},
            properties_level=2, properties_keys=["series"])
        validate_zod_errors_request_body_validations(
            endpoint='POST {}'.format(kpi_endpoint), response_json=response_json,
            expected_errors={"operation": "Invalid option"})
    elif scenario_type == "incorrect range of date properties":
        validate_zod_errors_request_body_validations(
            endpoint='POST {}'.format(kpi_endpoint), response_json=response_json,
            expected_errors={"dateRange": "must be <=",
                             "comparison": "must be <="})
    elif scenario_type == "invalid date properties":
        validate_zod_errors_request_body_validations(
            endpoint='POST {}'.format(kpi_endpoint), response_json=response_json,
            expected_errors={"dateRange": "Invalid start date"})
        validate_zod_errors_request_body_validations(
            endpoint='POST {}'.format(kpi_endpoint), response_json=response_json,
            expected_errors={"dateRange": "Invalid end date"})
        validate_zod_errors_request_body_validations(
            endpoint='POST {}'.format(kpi_endpoint), response_json=response_json,
            expected_errors={"comparison": "Invalid start date"})
        validate_zod_errors_request_body_validations(
            endpoint='POST {}'.format(kpi_endpoint), response_json=response_json,
            expected_errors={"comparison": "Invalid end date"})
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "POST" request to the endpoint "/kpi/claims_resolved" which has invalid KPI name')
def send_post_request_validate_kpi_name(context):
    json_data = load_test_data(test_data_dir="kpi", json_file_name="post_kpi_basic_request.json")
    json_data["dateRange"]["start"] = first_day_of_previous_month_str
    json_data["dateRange"]["end"] = last_day_of_previous_month_str
    send_request(context=context, end_point_name="/kpi/claims_resolved", json_payload=json_data, http_method="POST")


@then('The response body of "POST" "/kpi/claims_resolved" should contain validation message for invalid KPI name')
def validate_kpi_name_response(context):
    response_json = context.response_json
    validate_zod_errors_request_body_validations(
        endpoint='POST /kpi/claims_resolved', response_json=response_json,
        expected_errors={"kpi": "Invalid option"})


@when('I send a "POST" request to the endpoint "/kpi/welcome" with valid payload')
def send_post_welcome_request(context):
    json_data = load_test_data(test_data_dir="kpi", json_file_name="post_kpi_basic_request.json")
    json_data["dateRange"]["start"] = first_day_of_previous_month_str
    json_data["dateRange"]["end"] = last_day_of_previous_month_str
    json_data["organizationIds"] = [context.mock_claim_details_list[0]["organization_id"]]
    send_request(context=context, end_point_name="/kpi/welcome", json_payload=json_data, http_method="POST")


@when('I send a "POST" request to the endpoint "/kpi/welcome" with "{organization_data}" Organization ID in the payload')
def send_post_welcome_request_invalid_org_id(context, organization_data):
    json_data = load_test_data(test_data_dir="kpi", json_file_name="post_kpi_basic_request.json")
    json_data["dateRange"]["start"] = first_day_of_previous_month_str
    json_data["dateRange"]["end"] = last_day_of_previous_month_str
    json_data["organizationIds"] = []
    if organization_data == "invalid Organization ID":
        json_data["organizationIds"] = [invalid_id]
    send_request(context=context, end_point_name="/kpi/welcome", json_payload=json_data, http_method="POST")


@then('The response body of "POST" "/kpi/welcome" should matched with the schema')
def verify_post_welcome_response_basic_schema(context):
    context.execute_steps('Then The response body of "POST" "/kpi/welcome" should matched with the '
                          'schema "{}" json file in the "kpi" directory'
                          .format("post_kpi_welcome_basic_response_schema.json"))


@when('I send a "POST" request to the endpoint "/kpi/welcome" with "{scenario_type}" in the payload')
def send_post_welcome_request_with_scenario(context, scenario_type):
    if scenario_type == "no data":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/kpi/welcome" with "{}" json file in the "kpi" '
                              'directory'.format("kpi_request_empty_payload.json"))
    elif scenario_type == "incorrect data type of properties":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/kpi/welcome" with "{}" json file in the "kpi" '
                              'directory'
                              .format("kpi_welcome_and_denied_claims_expanded_request_incorrect_data_types.json"))
    elif scenario_type == "incorrect value of properties":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/kpi/welcome" with "{}" json file in the "kpi" '
                              'directory'
                              .format("kpi_welcome_and_denied_claims_expanded_request_incorrect_values.json"))
    elif scenario_type == "incorrect range of date properties":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/kpi/welcome" with "{}" json file in the "kpi" '
                              'directory'
                              .format("kpi_welcome_and_denied_claims_expanded_request_incorrect_date_range.json"))
    elif scenario_type == "invalid date properties":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/kpi/welcome" with "{}" json file in the "kpi" '
                              'directory'.format("kpi_welcome_and_denied_claims_expanded_request_invalid_date.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/kpi/welcome" should contain validation message for "{scenario_type}" in the payload')
def validate_welcome_response(context, scenario_type):
    response_json = context.response_json
    if scenario_type == "no data":
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/welcome', response_json=response_json,
            expected_errors={"dateRange": "Invalid input: expected object, received undefined"})
    elif scenario_type == "incorrect data type of properties":
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/welcome', response_json=response_json,
            expected_errors={"start": "Invalid input: expected string, received number",
                             "end": "Invalid input: expected string, received number"},
            properties_level=2, properties_keys=["dateRange"])
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/welcome', response_json=response_json,
            expected_errors={"organizationIds": "Invalid input: expected array, received string"})
    elif scenario_type == "incorrect value of properties":
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/welcome', response_json=response_json,
            expected_errors={"start": "Invalid date",
                             "end": "Invalid date"},
            properties_level=2, properties_keys=["dateRange"])
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/welcome', response_json=response_json,
            expected_items_errors={"organizationIds": "Invalid input: expected string, received number"})
    elif scenario_type == "incorrect range of date properties":
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/welcome', response_json=response_json,
            expected_errors={"dateRange": "must be <="})
    elif scenario_type == "invalid date properties":
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/welcome', response_json=response_json,
            expected_errors={"dateRange": "Invalid start date"})
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/welcome', response_json=response_json,
            expected_errors={"dateRange": "Invalid end date"})
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "POST" request to the endpoint "/kpi/denied_claims_expanded" with valid payload')
def send_post_denied_claims_expanded_request(context):
    json_data = load_test_data(test_data_dir="kpi", json_file_name="post_kpi_basic_request.json")
    json_data["dateRange"]["start"] = first_day_of_previous_month_str
    json_data["dateRange"]["end"] = last_day_of_previous_month_str
    json_data["organizationIds"] = [context.mock_claim_details_list[0]["organization_id"]]
    send_request(context=context, end_point_name="/kpi/denied_claims_expanded", json_payload=json_data,
                 http_method="POST")


@then('The response body of endpoint "POST" "/kpi/denied_claims_expanded" should matched with the schema')
def verify_post_denied_claims_expanded_response_basic_schema(context):
    context.execute_steps('Then The response body of "POST" "/kpi/denied_claims_expanded" should matched with the '
                          'schema "{}" json file in the "kpi" directory'
                          .format("post_kpi_denied_claims_expanded_response_schema.json"))


@when('I send a "POST" request to the endpoint "/kpi/denied_claims_expanded" with valid date range and organization ID in the payload')
def send_post_denied_claims_expanded_request_valid_date_range(context):
    json_data = load_test_data(test_data_dir="kpi", json_file_name="post_kpi_basic_request.json")
    json_data["dateRange"]["start"] = context.global_variables["claims_by_date_range_start_date"]
    json_data["dateRange"]["end"] = context.global_variables["claims_by_date_range_end_date"]
    json_data["organizationIds"] = [context.global_variables["claims_by_date_range_organization_id"]]
    send_request(context=context, end_point_name="/kpi/denied_claims_expanded", json_payload=json_data,
                 http_method="POST")


@then('The response body of endpoint "POST" "/kpi/denied_claims_expanded" should matched with the schema for the "{organization_data}" Organization ID')
def verify_post_denied_claims_expanded_response_basic_schema_with_organization_data(context, organization_data):
    context.execute_steps('Then The response body of "POST" "/kpi/denied_claims_expanded" should matched with the '
                          'schema "{}" json file in the "kpi" directory'
                          .format("post_kpi_denied_claims_expanded_response_schema.json"))
    if organization_data == "invalid Organization ID":
        response_json = context.response_json
        assert "chartData" in response_json, \
            'Expected "chartData" in the response of POST /kpi/denied_claims_expanded, but not found'
        assert ("data" in response_json["chartData"] and isinstance(response_json["chartData"]["data"], list)
                and len(response_json["chartData"]["data"]) == 0), \
            ('Expected "data" to be an empty list in the response of POST /kpi/denied_claims_expanded for invalid '
             'Organization ID, but found data: {}').format(response_json["chartData"]["data"])


@then('bucketLabel are breakdown where end date of each bucket is one second less than start date of next bucket for "POST" "/kpi/denied_claims_expanded" API')
def verify_bucket_label_breakdown_date_range(context):
    response_json = context.response_json
    assert "chartData" in response_json, \
        'Expected "chartData" in the response of POST /kpi/denied_claims_expanded, but not found'
    assert ("data" in response_json["chartData"] and isinstance(response_json["chartData"]["data"], list)
            and len(response_json["chartData"]["data"]) > 0), \
        'Expected "data" in the response of POST /kpi/denied_claims_expanded, but not found'
    data = response_json["chartData"]["data"]
    for bucket_number, bucket in enumerate(data):
        assert "bucketLabel" in bucket, \
            'Expected "bucketLabel" in each bucket of POST /kpi/denied_claims_expanded, but not found'
        assert bucket["bucketLabel"] is not None and bucket["bucketLabel"] != "", \
            'Expected non-empty "bucketLabel" in each bucket of POST /kpi/denied_claims_expanded'
        if bucket_number < len(data) - 1:
            assert "bucketLabelEndDate" in bucket, \
                'Expected "bucketLabelEndDate" in each bucket of POST /kpi/denied_claims_expanded, but not found'
            assert "bucketLabelStartDate" in data[bucket_number + 1], \
                'Expected "bucketLabelStartDate" in next bucket of POST /kpi/denied_claims_expanded, but not found'
            assert (datetime.strptime(bucket["bucketLabelEndDate"], "%Y-%m-%dT%H:%M:%SZ").
                    replace(tzinfo=timezone.utc) -
                    datetime.strptime(data[bucket_number + 1]["bucketLabelStartDate"], "%Y-%m-%dT%H:%M:%SZ").
                    replace(tzinfo=timezone.utc)
                    <= timedelta(seconds=1)), \
                ('Expected "bucketLabelEndDate" of current bucket to be less than "bucketLabelStartDate" of next '
                 'bucket in POST /kpi/denied_claims_expanded')


@then('Each bucket should contain 1 to 5 payers with "amount" and "deniedClaims" properties for "POST" "/kpi/denied_claims_expanded" API')
def verify_bucket_payer_properties(context):
    response_json = context.response_json
    assert "chartData" in response_json, \
        'Expected "chartData" in the response of POST /kpi/denied_claims_expanded, but not found'
    assert ("data" in response_json["chartData"] and isinstance(response_json["chartData"]["data"], list) and
            len(response_json["chartData"]["data"]) > 0), \
        'Expected "data" in the response of POST /kpi/denied_claims_expanded, but not found'
    data = response_json["chartData"]["data"]
    for bucket in data:
        assert "data" in bucket and isinstance(bucket["data"], list) and len(bucket["data"]) > 0, \
            'Expected "data" to be a non-empty list in the response of POST /kpi/denied_claims_expanded, but not found'
        inner_data = bucket["data"]
        assert 1 <= len(inner_data) <= 5, \
            ('Expected 1 to 5 payers in each bucket of POST /kpi/denied_claims_expanded, but found {}'
             .format(len(inner_data)))
        for payer in inner_data:
            assert "payer" in payer, \
                'Expected "payer" in each bucket of POST /kpi/denied_claims_expanded, but not found'
            assert "amount" in payer and "deniedClaims" in payer, \
                'Expected "amount" and "deniedClaims" properties for each payer in POST /kpi/denied_claims_expanded'


@when('I send a "POST" request to the endpoint "/kpi/denied_claims_expanded" with "{organization_data}" Organization ID in the payload')
def send_post_denied_claims_expanded_request_invalid_org_id(context, organization_data):
    json_data = load_test_data(test_data_dir="kpi", json_file_name="post_kpi_basic_request.json")
    json_data["dateRange"]["start"] = first_day_of_previous_month_str
    json_data["dateRange"]["end"] = last_day_of_previous_month_str
    json_data["organizationIds"] = []
    if organization_data == "invalid Organization ID":
        json_data["organizationIds"] = [invalid_id]
    send_request(context=context, end_point_name="/kpi/denied_claims_expanded", json_payload=json_data,
                 http_method="POST")


@then('The response body of endpoint "POST" "/kpi/denied_claims_expanded" should return empty data')
def validate_response_post_denied_claims_expanded_empty_org_id(context):
    response_json = context.response_json
    assert "data" in response_json, ('Expected "data" in the response of POST /kpi/denied_claims_expanded, '
                                     'but not found')
    assert response_json["data"] == [], ('Expected "data" to be empty in the response of '
                                         'POST /kpi/denied_claims_expanded, but found data: {}'
                                         .format(response_json["data"]))


@when('I send a "POST" request to the endpoint "/kpi/denied_claims_expanded" with "{scenario_type}" in the payload')
def send_post_denied_claims_expanded_request_with_scenario_type(context, scenario_type):
    if scenario_type == "no data":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/kpi/welcome" with "{}" json file in the "kpi" directory'
                              .format("kpi_request_empty_payload.json"))
    elif scenario_type == "incorrect data type of properties":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/kpi/denied_claims_expanded" with "{}" json file in the "kpi" directory'
                              .format("kpi_welcome_and_denied_claims_expanded_request_incorrect_data_types.json"))
    elif scenario_type == "incorrect value of properties":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/kpi/denied_claims_expanded" with "{}" json file in the "kpi" directory'
                              .format("kpi_welcome_and_denied_claims_expanded_request_incorrect_values.json"))
    elif scenario_type == "incorrect range of date properties":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/kpi/denied_claims_expanded" with "{}" json file in the "kpi" directory'
                              .format("kpi_welcome_and_denied_claims_expanded_request_incorrect_date_range.json"))
    elif scenario_type == "invalid date properties":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/kpi/denied_claims_expanded" with "{}" json file in the "kpi" directory'
                              .format("kpi_welcome_and_denied_claims_expanded_request_invalid_date.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of endpoint "POST" "/kpi/denied_claims_expanded" should contain validation message for "{scenario_type}" in the payload')
def validate_denied_claims_expanded_response(context, scenario_type):
    response_json = context.response_json
    if scenario_type == "no data":
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/denied_claims_expanded', response_json=response_json,
            expected_errors={"dateRange": "Invalid input: expected object, received undefined"})
    elif scenario_type == "incorrect data type of properties":
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/denied_claims_expanded', response_json=response_json,
            expected_errors={"start": "Invalid input: expected string, received number",
                             "end": "Invalid input: expected string, received number"},
            properties_level=2, properties_keys=["dateRange"])
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/denied_claims_expanded', response_json=response_json,
            expected_errors={"organizationIds": "Invalid input: expected array, received string"})
    elif scenario_type == "incorrect value of properties":
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/denied_claims_expanded', response_json=response_json,
            expected_errors={"start": "Invalid date",
                             "end": "Invalid date"},
            properties_level=2, properties_keys=["dateRange"])
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/denied_claims_expanded', response_json=response_json,
            expected_items_errors={"organizationIds": "Invalid input: expected string, received number"})
    elif scenario_type == "incorrect range of date properties":
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/denied_claims_expanded', response_json=response_json,
            expected_errors={"dateRange": "must be <="})
    elif scenario_type == "invalid date properties":
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/denied_claims_expanded', response_json=response_json,
            expected_errors={"dateRange": "Invalid start date"})
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/welcome', response_json=response_json,
            expected_errors={"dateRange": "Invalid end date"})
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "POST" request to the endpoint "/kpi/denial_code" with basic payload')
def send_post_denial_code_request(context):
    json_data = load_test_data(test_data_dir="kpi", json_file_name="post_denial_code_basic_request.json")
    json_data["dateRange"]["start"] = first_day_of_previous_month_str
    json_data["dateRange"]["end"] = last_day_of_previous_month_str
    send_request(context=context, end_point_name="/kpi/denial_code", json_payload=json_data, http_method="POST")


@then('The response body of endpoint "POST" "/kpi/denial_code" should matched with the basic schema')
def verify_post_denial_code_response_basic_schema(context):
    context.execute_steps('Then The response body of "POST" "/kpi/denial_code" should matched with the '
                          'schema "{}" json file in the "kpi" directory'
                          .format("post_kpi_denial_code_basic_response_schema.json"))


@when('I send a "POST" request to the endpoint "/kpi/denial_code" with "{organization_data}" Organization ID in the payload')
def send_post_denial_code_request_invalid_org_id(context, organization_data):
    json_data = load_test_data(test_data_dir="kpi", json_file_name="post_denial_code_basic_request.json")
    json_data["dateRange"]["start"] = first_day_of_previous_month_str
    json_data["dateRange"]["end"] = last_day_of_previous_month_str
    json_data["organizationIds"] = []
    if organization_data == "invalid Organization ID":
        json_data["organizationIds"] = [invalid_id]
    send_request(context=context, end_point_name="/kpi/denial_code", json_payload=json_data, http_method="POST")


@then('The response body of endpoint "POST" "/kpi/denial_code" should matched with the basic schema for the "{organization_data}" Organization ID')
def verify_post_denial_code_response_basic_schema_org_id(context, organization_data):
    context.execute_steps('Then The response body of "POST" "/kpi/denial_code" should matched with the '
                          'schema "{}" json file in the "kpi" directory'
                          .format("post_kpi_denial_code_basic_response_schema.json"))
    if organization_data == "invalid Organization ID":
        response_json = context.response_json
        assert "chartData" in response_json, \
            'Expected "chartData" in the response of POST /kpi/denial_code, but not found'
        assert ("data" in response_json["chartData"] and isinstance(response_json["chartData"]["data"], list)
                and len(response_json["chartData"]["data"]) == 0), \
            ('Expected "data" to be an empty list in the response of POST /kpi/denial_code for invalid '
             'Organization ID, but found data: {}').format(response_json["chartData"]["data"])


@when('I send a "POST" request to the endpoint "/kpi/denial_code" with group by payer property in the payload')
def send_post_denial_code_request_group_by_payer(context):
    json_data = load_test_data(test_data_dir="kpi", json_file_name="post_denial_code_basic_request.json")
    json_data["dateRange"]["start"] = first_day_of_previous_month_str
    json_data["dateRange"]["end"] = last_day_of_previous_month_str
    json_data["organizationIds"] = [context.mock_claim_details_list[0]["organization_id"]]
    json_data["groupBy"] = {"groupBy": "payer"}
    send_request(context=context, end_point_name="/kpi/denial_code", json_payload=json_data, http_method="POST")


@then('The response body of "POST" "/kpi/denial_code" should matched with the schema')
def verify_post_denial_code_response_schema(context):
    context.execute_steps('Then The response body of "POST" "/kpi/denial_code" should matched with the '
                          'schema "{}" json file in the "kpi" directory'
                          .format("post_kpi_denial_code_response_schema.json"))


@when('I send a "POST" request to the endpoint "/kpi/denial_code" with "{scenario_type}" in the payload')
def send_post_denial_code_request_with_scenario(context, scenario_type):
    if scenario_type == "no data":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/kpi/denial_code" with "{}" json file in the "kpi" '
                              'directory'.format("kpi_request_empty_payload.json"))
    elif scenario_type == "incorrect data type of properties":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/kpi/denial_code" with "{}" json file in the "kpi" '
                              'directory'.format("post_denial_code_request_incorrect_data_types.json"))
    elif scenario_type == "incorrect value of properties":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/kpi/denial_code" with "{}" json file in the "kpi" '
                              'directory'.format("post_denial_code_request_incorrect_values.json"))
    elif scenario_type == "incorrect range of date properties":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/kpi/denial_code" with "{}" json file in the "kpi" '
                              'directory'.format("post_denial_code_request_incorrect_date_range.json"))
    elif scenario_type == "invalid date properties":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/kpi/denial_code" with "{}" json file in the "kpi" '
                              'directory'.format("post_denial_code_request_invalid_date.json"))
    elif scenario_type == "invalid Top N value":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/kpi/denial_code" with "{}" json file in the "kpi" '
                              'directory'.format("post_denial_code_request_invalid_top_n.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of endpoint "POST" "/kpi/denial_code" should contain validation message for "{scenario_type}" in the payload')
def validate_post_denial_code_response_with_scenario(context, scenario_type):
    response_json = context.response_json
    if scenario_type == "no data":
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/denial_code', response_json=response_json,
            expected_errors={"dateRange": "Invalid input: expected object, received undefined",
                             "series": "Invalid input: expected object, received undefined",
                             "topN": "Invalid input: expected number, received undefined"})
    elif scenario_type == "incorrect data type of properties":
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/denial_code', response_json=response_json,
            expected_errors={"start": "Invalid input: expected string, received number",
                             "end": "Invalid input: expected string, received number"},
            properties_level=2, properties_keys=["dateRange"])
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/denial_code', response_json=response_json,
            expected_errors={"organizationIds": "Invalid input: expected array, received string",
                             "topN": "Invalid input: expected number, received string"})
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/denial_code', response_json=response_json,
            expected_errors={"groupBy": "Invalid input"},
            properties_level=2, properties_keys=["series"])
    elif scenario_type == "incorrect value of properties":
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/denial_code', response_json=response_json,
            expected_errors={"start": "Invalid date",
                             "end": "Invalid date"},
            properties_level=2, properties_keys=["dateRange"])
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/denial_code', response_json=response_json,
            expected_items_errors={"organizationIds": "Invalid input: expected string, received number"})
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/denial_code', response_json=response_json,
            expected_errors={"groupBy": "Invalid input"},
            properties_level=2, properties_keys=["series"])
    elif scenario_type == "incorrect range of date properties":
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/denial_code', response_json=response_json,
            expected_errors={"dateRange": "must be <="})
    elif scenario_type == "invalid date properties":
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/denial_code', response_json=response_json,
            expected_errors={"dateRange": "Invalid start date"})
        validate_zod_errors_request_body_validations(
            endpoint='POST /kpi/denial_code', response_json=response_json,
            expected_errors={"dateRange": "Invalid end date"})
    elif scenario_type == "invalid Top N value":
        assert "type" in response_json and response_json["type"] == "ValidationError", \
            'Expected "type" in the response of POST /kpi/denial_code for invalid Top N value, but not found'
        assert "error" in response_json and "failed to parse field" in response_json["error"], \
            ('Expected error message "failed to parse field" in the response of POST /kpi/denial_code for '
             'invalid Top N value, but not found')
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))
