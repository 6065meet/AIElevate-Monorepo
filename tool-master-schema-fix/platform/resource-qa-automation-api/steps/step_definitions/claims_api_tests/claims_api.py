# !/usr/bin/python3
"""
Test-cases for the Claims endpoints.
"""

import re

from behave import when, then, given

from helpers.api_requests import send_request
from helpers.json_utility import load_test_data
from helpers.validate_claims_exist import claim_exists
from helpers.validate_zod_errors import validate_zod_errors_request_body_validations

timestamp_regex = r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}(?:Z|[+-]\d{2}:\d{2})$"
invalid_id = "abcdefxyz"


@when('I send a "POST" request to the endpoint "/claims" with "{scenario_type}" in the payload')
def send_request_get_claims_invalid_payload(context, scenario_type):
    if scenario_type == "incorrect sorting field name":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/claims" with "{}" json file in the "claims" '
                              'directory'.format("post_claims_request_incorrect_field.json"))
    elif scenario_type == "incorrect sorting order":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/claims" with "{}" json file in the "claims" '
                              'directory'.format("post_claims_request_incorrect_order.json"))
    elif scenario_type == "incorrect data types of properties":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/claims" with "{}" json file in the "claims" '
                              'directory'.format("post_claims_request_incorrect_data_type.json"))
    elif scenario_type == "incorrect values":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/claims" with "{}" json file in the "claims" '
                              'directory'.format("post_claims_request_incorrect_values.json"))
    elif scenario_type == "incorrect values for terms filter":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/claims" with "{}" json file in the "claims" '
                              'directory'.format("post_claims_request_incorrect_values_terms_filter.json"))
    elif scenario_type == "missing mandatory properties":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/claims" with "{}" json file in the "claims" '
                              'directory'.format("post_claims_request_missing_mandatory_properties.json"))
    elif scenario_type == "incorrect values for range filter":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/claims" with "{}" json file in the "claims" '
                              'directory'.format("post_claims_request_incorrect_values_range_filter.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/claims" should contain error message for "{scenario_type}" in the payload')
def validate_response_get_claims_invalid_payload(context, scenario_type):
    response_json = context.response_json
    if scenario_type == "incorrect sorting field name":
        validate_zod_errors_request_body_validations(
            endpoint='POST /claims', response_json=response_json,
            expected_errors={
                "field": "Invalid option"},
            properties_level=2, properties_keys=["sort"])
    elif scenario_type == "incorrect sorting order":
        validate_zod_errors_request_body_validations(
            endpoint='POST /claims', response_json=response_json,
            expected_errors={
                "order": "Invalid option"},
            properties_level=2, properties_keys=["sort"])
    elif scenario_type == "incorrect data types of properties":
        validate_zod_errors_request_body_validations(
            endpoint='POST /claims', response_json=response_json,
            expected_errors={
                "pageSize": "Invalid input: expected number, received string",
                "search": "Invalid input: expected string, received number",
                "organizationIds": "Invalid input: expected array, received string"})
        validate_zod_errors_request_body_validations(
            endpoint='POST /claims', response_json=response_json,
            expected_errors={
                "start": "Invalid input: expected string, received number",
                "end": "Invalid input: expected string, received number"},
            properties_level=2, properties_keys=["dateRange"])
        validate_zod_errors_request_body_validations(
            endpoint='POST /claims', response_json=response_json,
            expected_errors={
                "type": "Invalid input"},
            properties_level=2, properties_keys=["claimFilters"], property_types=["array"])
    elif scenario_type == "incorrect values":
        validate_zod_errors_request_body_validations(
            endpoint='POST /claims', response_json=response_json,
            expected_errors={
                "field": "Invalid input"},
            properties_level=2, properties_keys=["claimFilters"], property_types=["array"])
        validate_zod_errors_request_body_validations(
            endpoint='POST /claims', response_json=response_json,
            expected_errors={
                "start": "Invalid date",
                "end": "Invalid date"},
            properties_level=2, properties_keys=["dateRange"])
    elif scenario_type == "incorrect values for terms filter":
        validate_zod_errors_request_body_validations(
            endpoint='POST /claims', response_json=response_json,
            expected_errors={
                "field": "Invalid option",
                "values": "Invalid input: expected array, received number"},
            properties_level=2, properties_keys=["claimFilters"], property_types=["array"])
    elif scenario_type == "missing mandatory properties":
        validate_zod_errors_request_body_validations(
            endpoint='POST /claims', response_json=response_json,
            expected_errors={
                "field": "Invalid option"},
            properties_level=2, properties_keys=["sort"])
        validate_zod_errors_request_body_validations(
            endpoint='POST /claims', response_json=response_json,
            expected_errors={
                "start": "Invalid input: expected string, received undefined",
                "end": "Invalid input: expected string, received undefined"},
            properties_level=2, properties_keys=["dateRange"])
    elif scenario_type == "incorrect values for range filter":
        validate_zod_errors_request_body_validations(
            endpoint='POST /claims', response_json=response_json,
            expected_errors={
                "gte_value": "Invalid input: expected number, received NaN",
                "lte_value": "Invalid input: expected number, received NaN"},
            properties_level=2, properties_keys=["claimFilters"], property_types=["array"])
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "POST" request to the endpoint "/claims" with claimFilters TERMS property having "{term_type}" and RANGE property with potentialAmount in the payload')
def send_request_get_claims_with_terms_and_range_filters(context, term_type):
    json_data = load_test_data(test_data_dir="claims",
                               json_file_name="post_claims_request_basic_success.json")
    json_data["claimFilters"] = [
        {
            "type": "RANGE",
            "field": "potentialAmount",
            "from": 0,
            "to": 10000
        }
    ]
    patient_first_name = context.mock_claim_details_list[0]["patient"]["firstname"]
    payer_name = context.mock_claim_details_list[0]["payer"]["name"]
    claim_status = context.mock_claim_details_list[0]["status"]
    patient_id = context.mock_claim_details_list[0]["patient"]["id"]
    claim_id = context.mock_claim_details_list[0]["id"]
    encounter_id = context.mock_claim_details_list[0]["encounter"]["id"]
    denial_code = None
    for claim_detail in context.mock_claim_details_list:
        if claim_detail.get("denialCodes"):
            denial_code = claim_detail["denialCodes"][0]
            break
    context.global_variables["claim_filters"] = {
        "patient_first_name": patient_first_name,
        "payer_name": payer_name,
        "claim_status": claim_status,
        "patient_id": patient_id,
        "claim_id": claim_id,
        "encounter_id": encounter_id,
        "denial_code": denial_code
    }
    if term_type == "patient name":
        json_data["claimFilters"].append(
            {
                "type": "TERMS",
                "field": "patientName",
                "values": [patient_first_name]
            }
        )
    elif term_type == "payer":
        json_data["claimFilters"].append(
            {
                "type": "TERMS",
                "field": "payer",
                "values": [payer_name]
            }
        )
    elif term_type == "claim status":
        json_data["claimFilters"].append(
            {
                "type": "TERMS",
                "field": "claimStatus",
                "values": [claim_status]
            }
        )
    elif term_type == "patient ID":
        json_data["claimFilters"].append(
            {
                "type": "TERMS",
                "field": "patientId",
                "values": [patient_id]
            }
        )
    elif term_type == "claim ID":
        json_data["claimFilters"].append(
            {
                "type": "TERMS",
                "field": "id",
                "values": [claim_id]
            }
        )
    elif term_type == "encounter ID":
        json_data["claimFilters"].append(
            {
                "type": "TERMS",
                "field": "encounterId",
                "values": [encounter_id]
            }
        )
    elif term_type == "denial code":
        assert denial_code, "No denial code found in existing claims for testing."
        json_data["claimFilters"].append(
            {
                "type": "TERMS",
                "field": "denialCodes",
                "values": [denial_code]
            }
        )
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(term_type))
    send_request(context=context, end_point_name="/claims", json_payload=json_data,
                 http_method="POST")


@then('The claims retuned by "POST" "/claims" endpoint should be filtered by the "{term_type}" and potentialAmount supplied in the payload')
def validate_claims_filtered_by_terms_and_range(context, term_type):
    response_json = context.response_json
    assert "docs" in response_json and len(response_json["docs"]) > 0, \
        ('No claims found in the response of "POST" "/claims" endpoint to verify filtering by {} and potentialAmount.'
         .format(term_type))
    claims = response_json["docs"]
    if term_type not in ["patient name", "payer", "claim status", "patient ID",
                         "claim ID", "encounter ID", "denial code"]:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(term_type))
    for claim in claims:
        assert 0 <= claim["service_totals"]["potential_amount"] <= 10000, \
            ('Claim with ID {} has potential_amount outside the specified range in the response of "POST" "/claims" '
             'endpoint.'.format(claim["id"]))
        if term_type == "patient name":
            assert claim["patient"]["firstname"] == context.global_variables["claim_filters"]["patient_first_name"], \
                ('Claim with ID {} does not match the patient name filter in the response of "POST" "/claims" '
                 'endpoint.'.format(claim["id"]))
        elif term_type == "payer":
            assert claim["payer"]["name"] == context.global_variables["claim_filters"]["payer_name"], \
                ('Claim with ID {} does not match the payer name filter in the response of "POST" "/claims" '
                 'endpoint.'.format(claim["id"]))
        elif term_type == "claim status":
            assert claim["status"] == context.global_variables["claim_filters"]["claim_status"], \
                ('Claim with ID {} does not match the claim status filter in the response of "POST" "/claims" '
                 'endpoint.'.format(claim["id"]))
        elif term_type == "patient ID":
            assert claim["patient"]["id"] == context.global_variables["claim_filters"]["patient_id"], \
                ('Claim with ID {} does not match the patient ID filter in the response of "POST" "/claims" '
                 'endpoint.'.format(claim["id"]))
        elif term_type == "claim ID":
            assert claim["id"] == context.global_variables["claim_filters"]["claim_id"], \
                ('Claim with ID {} does not match the claim ID filter in the response of "POST" "/claims" '
                 'endpoint.'.format(claim["id"]))
        elif term_type == "encounter ID":
            assert claim["encounter"]["id"] == context.global_variables["claim_filters"]["encounter_id"], \
                ('Claim with ID {} does not match the encounter ID filter in the response of "POST" "/claims" '
                 'endpoint.'.format(claim["id"]))
        elif term_type == "denial code":
            assert context.global_variables["claim_filters"]["denial_code"] in claim.get("denialCodes", []), \
                ('Claim with ID {} does not match the denial code filter in the response of "POST" "/claims" '
                 'endpoint.'.format(claim["id"]))


@when('I send a "POST" request to the endpoint "/claims" with claimFilters TERMS property having "patient first name and last name" in the payload')
def send_request_get_claims_with_patient_full_name_filter(context):
    json_data = load_test_data(test_data_dir="claims",
                               json_file_name="post_claims_request_basic_success.json")
    patient_first_name = context.mock_claim_details_list[0]["patient"]["firstname"]
    patient_last_name = None
    for claim_detail in context.mock_claim_details_list:
        if "lastname" in claim_detail["patient"] and claim_detail["patient"]["lastname"]:
            patient_last_name = claim_detail["patient"]["lastname"]
            break
    assert patient_last_name, "No last name found in existing claims for testing."
    patient_full_name = patient_first_name + " " + patient_last_name
    context.global_variables["claim_filters"] = {
        "patient_first_name": patient_first_name,
        "patient_last_name": patient_last_name,
        "patient_full_name": patient_full_name
    }
    json_data["claimFilters"] = [
        {
            "type": "TERMS",
            "field": "patientName",
            "values": [patient_full_name]
        }
    ]
    send_request(context=context, end_point_name="/claims", json_payload=json_data,
                 http_method="POST")


@then('The claims retuned by "POST" "/claims" endpoint should be filtered by the "patient first name and last name" supplied in the payload')
def verify_claims_filtered_by_patient_full_name(context):
    response_json = context.response_json
    assert "docs" in response_json and len(response_json["docs"]) > 0, \
        "No claims returned by POST /claims endpoint."
    for claim in response_json["docs"]:
        assert claim["patient"]["firstname"] == context.global_variables["claim_filters"]["patient_first_name"], \
            ('Claim with ID {} does not match the patient first name filter in the response of "POST" "/claims" '
             'endpoint.'.format(claim["id"]))
        assert claim["patient"]["lastname"] == context.global_variables["claim_filters"]["patient_last_name"], \
            ('Claim with ID {} does not match the patient last name filter in the response of "POST" "/claims" '
             'endpoint.'.format(claim["id"]))


@then('The response body of "GET" "/claims/<claim_id>" should contain error message for non-existent Claim ID')
def validate_response_get_claim_with_invalid_id(context):
    context.execute_steps('then The response body of "GET" "/claims/<claim_id>" should contain data '
                          'specified in "{}" json file in the "claims" directory'
                          .format("get_claims_response_non_existent_claim_id.json"))


@given('I have claims')
def claims_exist(context):
    claim_exists(context)
    assert context.claims_exist, "No claims exist in the environment for testing."


@given('I have mock claims')
def mock_claims(context):
    assert context.mock_claims_exist, "No mock claims exist in the environment for testing."


@when('I send a "GET" request to the endpoint "/claims/<claim_id>" with valid Claim ID')
def get_claim_details_valid_id(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/claims/{}"'
                          .format(context.mock_claim_details_list[0]["uniqueId"]))


@then('The response body of "GET" "/claims/<claim_id>" should contain ID of claim')
def verify_claim_id_in_claim_details_response(context):
    response_json = context.response_json
    assert "id" in response_json and response_json["id"] == context.mock_claim_details_list[0]["id"], \
        "Claim ID in the response of GET /claims/<claim_id> does not match the requested Claim's NBR ID."


@then('The response body of "GET" "/claims/<claim_id>" should matched with the schema')
def validate_get_claim_details_schema(context):
    context.execute_steps('Then The response body of "GET" "/claims/<claim_id>" should matched with the '
                          'schema "{0}" json file in the "claims" directory'
                          .format("get_claim_details_response_schema.json"))


@when('I send a "POST" request to the endpoint "/claims" with search property having "{scenario_type}" in the payload')
def search_claims(context, scenario_type):
    json_data = load_test_data(test_data_dir="claims",
                               json_file_name="post_claims_request_basic_success.json")
    claim_id = context.mock_claim_details_list[0]["id"]
    patient_id = context.mock_claim_details_list[0]["patient"]["id"]
    encounter_id = context.mock_claim_details_list[0]["encounter"]["id"]
    denial_code, last_name = None, None
    for claim_detail in context.mock_claim_details_list:
        if claim_detail.get("denialCodes"):
            denial_code = claim_detail["denialCodes"][0]
            break
    first_name = context.mock_claim_details_list[0]["patient"]["firstname"]
    for claim_detail in context.mock_claim_details_list:
        if "lastname" in claim_detail["patient"] and claim_detail["patient"]["lastname"]:
            last_name = claim_detail["patient"]["lastname"]
            break
    payer_name = context.mock_claim_details_list[0]["payer"]["name"]
    status = context.mock_claim_details_list[0]["status"]
    organization_id = context.mock_claim_details_list[0]["organization_id"]
    json_data["organizationIds"] = [organization_id]
    context.global_variables["claim_details"] = {
        "id": claim_id,
        "patient_id": patient_id,
        "encounter_id": encounter_id,
        "denial_code": denial_code,
        "first_name": first_name,
        "last_name": last_name,
        "payer_name": payer_name,
        "status": status,
        "organization_id": organization_id
    }
    if scenario_type == "only wildcard character":
        json_data["search"] = "*"
    elif scenario_type == "claim ID":
        json_data["search"] = claim_id
    elif scenario_type == "partial claim ID":
        json_data["search"] = claim_id[0:len(claim_id) // 2]
    elif scenario_type == "claim ID with wildcard character":
        json_data["search"] = "*" + claim_id[len(claim_id) // 2:len(claim_id)]
    elif scenario_type == "patient ID":
        json_data["search"] = patient_id
    elif scenario_type == "partial patient ID":
        json_data["search"] = patient_id[0:len(patient_id) // 2]
    elif scenario_type == "patient ID with wildcard character":
        json_data["search"] = "*" + patient_id[len(patient_id) // 2:len(patient_id)]
    elif scenario_type == "encounter ID":
        json_data["search"] = encounter_id
    elif scenario_type == "partial encounter ID":
        json_data["search"] = encounter_id[0:len(encounter_id) // 2]
    elif scenario_type == "encounter ID with wildcard character":
        json_data["search"] = "*" + encounter_id[len(encounter_id) // 2:len(encounter_id)]
    elif scenario_type == "denial code":
        assert denial_code, "No denial code found in existing claims for testing."
        json_data["search"] = denial_code
    elif scenario_type == "partial denial code":
        assert denial_code, "No denial code found in existing claims for testing."
        json_data["search"] = denial_code[0:len(denial_code) // 2]
    elif scenario_type == "denial code with wildcard character":
        assert denial_code, "No denial code found in existing claims for testing."
        json_data["search"] = "*" + denial_code[len(denial_code) // 2:len(denial_code)]
    elif scenario_type == "denial code in lower case":
        assert denial_code, "No denial code found in existing claims for testing."
        json_data["search"] = denial_code.lower()
    elif scenario_type == "first name":
        json_data["search"] = first_name
    elif scenario_type == "partial first name":
        json_data["search"] = first_name[0:len(first_name) // 2]
    elif scenario_type == "first name with wildcard character":
        json_data["search"] = "*" + first_name[len(first_name) // 2:len(first_name)]
    elif scenario_type == "first name in upper case":
        json_data["search"] = first_name.upper()
    elif scenario_type == "first name in lower case":
        json_data["search"] = first_name.lower()
    elif scenario_type == "last name":
        assert last_name, "No last name found in existing claims for testing."
        json_data["search"] = last_name
    elif scenario_type == "partial last name":
        assert last_name, "No last name found in existing claims for testing."
        json_data["search"] = last_name[0:len(last_name) // 2]
    elif scenario_type == "last name with wildcard character":
        assert last_name, "No last name found in existing claims for testing."
        json_data["search"] = "*" + last_name[len(last_name) // 2:len(last_name)]
    elif scenario_type == "last name in upper case":
        assert last_name, "No last name found in existing claims for testing."
        json_data["search"] = last_name.upper()
    elif scenario_type == "last name in lower case":
        assert last_name, "No last name found in existing claims for testing."
        json_data["search"] = last_name.lower()
    elif scenario_type == "payer name":
        json_data["search"] = payer_name
    elif scenario_type == "partial payer name":
        json_data["search"] = payer_name[0:len(payer_name) // 2]
    elif scenario_type == "payer name with wildcard character":
        json_data["search"] = "*" + payer_name[len(payer_name) // 2:len(payer_name)]
    elif scenario_type == "payer name in upper case":
        json_data["search"] = payer_name.upper()
    elif scenario_type == "payer name in lower case":
        json_data["search"] = payer_name.lower()
    elif scenario_type == "status":
        json_data["search"] = status
    elif scenario_type == "partial status":
        json_data["search"] = status[0:len(status) // 2]
    elif scenario_type == "status with wildcard character":
        json_data["search"] = "*" + status[len(status) // 2:len(status)]
    elif scenario_type == "status in upper case":
        json_data["search"] = status.upper()
    elif scenario_type == "with sort property":
        json_data["search"] = payer_name[0:len(payer_name) // 2]
        json_data["sort"] = {
            "field": "payer",
            "order": "desc"
        }
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))
    send_request(context=context, end_point_name="/claims", json_payload=json_data,
                 http_method="POST")


@then('Any of the claims retuned by "POST" "/claims" endpoint should match the search criteria "{scenario_type}" supplied in the payload')
def validate_search_criteria_in_claims_response(context, scenario_type):
    response_json = context.response_json
    assert "docs" in response_json and len(response_json["docs"]) > 0, \
        'No claims found in the response of "POST" "/claims" endpoint to verify search criteria - {}.'.format(scenario_type)
    claims = response_json["docs"]
    search_matched = False
    if scenario_type == "only wildcard character":
        if len(claims) > 0:
            search_matched = True
    elif scenario_type in ["claim ID", "partial claim ID", "claim ID with wildcard character"]:
        for claim in claims:
            if claim["id"].lower() == context.global_variables["claim_details"]["id"].lower():
                search_matched = True
                break
    elif scenario_type in ["patient ID", "partial patient ID", "patient ID with wildcard character"]:
        for claim in claims:
            if claim["patient"]["id"].lower() == context.global_variables["claim_details"]["patient_id"].lower():
                search_matched = True
                break
    elif scenario_type in ["encounter ID", "partial encounter ID", "encounter ID with wildcard character"]:
        for claim in claims:
            if claim["encounter"]["id"].lower() == context.global_variables["claim_details"]["encounter_id"].lower():
                search_matched = True
                break
    elif scenario_type in ["denial code", "partial denial code", "denial code with wildcard character",
                           "denial code in lower case"]:
        for claim in claims:
            if context.global_variables["claim_details"]["denial_code"] in claim.get("denialCodes", []):
                search_matched = True
                break
    elif scenario_type in ["first name", "partial first name", "first name with wildcard character",
                           "first name in upper case", "first name in lower case"]:
        for claim in claims:
            if claim["patient"]["firstname"].lower() == context.global_variables["claim_details"]["first_name"].lower():
                search_matched = True
                break
    elif scenario_type in ["last name", "partial last name", "last name with wildcard character",
                           "last name in upper case", "last name in lower case"]:
        for claim in claims:
            if claim["patient"].get("lastname", "").lower() == context.global_variables["claim_details"].get("last_name", "").lower():
                search_matched = True
                break
    elif scenario_type in ["payer name", "partial payer name", "payer name with wildcard character",
                           "payer name in upper case", "payer name in lower case"]:
        for claim in claims:
            if claim["payer"]["name"].lower() == context.global_variables["claim_details"]["payer_name"].lower():
                search_matched = True
                break
    elif scenario_type in ["status", "partial status", "status with wildcard character", "status in upper case"]:
        for claim in claims:
            if claim["status"] == context.global_variables["claim_details"]["status"]:
                search_matched = True
                break
    elif scenario_type == "with sort property":
        payer_name_list = [claim["payer"]["name"] for claim in claims]
        for claim in claims:
            if (claim["payer"]["name"].lower() == context.global_variables["claim_details"]["payer_name"].lower() and
                    claim["organization_id"].lower() == context.global_variables["claim_details"]["organization_id"].lower()):
                search_matched = True
                break
        assert payer_name_list == sorted(payer_name_list, reverse=True), \
            'Claims are not sorted in descending order by payer name in the response of "POST" "/claims" endpoint ' \
            'along with search criteria - {}.'.format(scenario_type)
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))
    assert search_matched, 'No claims matched the search criteria - {}.'.format(scenario_type)


@when('I send a "POST" request to the endpoint "/claims" with sort property having "{scenario_type}" in the "{order}" in the payload')
def sort_claims(context, scenario_type, order):
    json_data = load_test_data(test_data_dir="claims",
                               json_file_name="post_claims_request_basic_success.json")
    if scenario_type == "claim ID":
        json_data["sort"] = {"field": "id"}
    elif scenario_type == "encounter ID":
        json_data["sort"] = {"field": "encounterId"}
    elif scenario_type == "patient ID":
        json_data["sort"] = {"field": "patientId"}
    elif scenario_type == "patient name":
        json_data["sort"] = {"field": "patientName"}
    elif scenario_type == "payer name":
        json_data["sort"] = {"field": "payer"}
    elif scenario_type == "potential amount":
        json_data["sort"] = {"field": "potentialAmount"}
    elif scenario_type == "claim last updated":
        json_data["sort"] = {"field": "lastUpdated"}
    elif scenario_type == "claim status":
        json_data["sort"] = {"field": "claimStatus"}
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))
    if order == "ascending":
        json_data["sort"]["order"] = "asc"
    elif order == "descending":
        json_data["sort"]["order"] = "desc"
    else:
        raise NotImplementedError('Incorrect order supplied - {}'.format(order))
    send_request(context=context, end_point_name="/claims", json_payload=json_data,
                 http_method="POST")


@then('The claims retuned by "POST" "/claims" endpoint should be sorted by the "{scenario_type}" sort criteria in the "{order}" as supplied in the payload')
def validate_claims_sorted_in_response(context, scenario_type, order):
    if order not in ["ascending", "descending"]:
        raise NotImplementedError('Incorrect order supplied - {}'.format(order))
    response_json = context.response_json
    assert "docs" in response_json and len(response_json["docs"]) > 0, \
        ('No claims found in the response of "POST" "/claims" endpoint to verify sort criteria {} by {} order.'
         .format(scenario_type, order))
    claims = response_json["docs"]
    if scenario_type == "claim ID":
        claim_id_list = [claim["id"] for claim in claims]
        assert claim_id_list == sorted(claim_id_list, reverse=(order == "descending")), \
            ('Claims are not sorted by claim ID in {} order in the response of "POST" "/claims" endpoint.'
             .format(order))
    elif scenario_type == "encounter ID":
        encounter_id_list = [claim["encounter"]["id"] for claim in claims]
        assert encounter_id_list == sorted(encounter_id_list, reverse=(order == "descending")), \
            ('Claims are not sorted by encounter ID in {} order in the response of "POST" "/claims" endpoint.'
             .format(order))
    elif scenario_type == "patient ID":
        patient_id_list = [claim["patient"]["id"] for claim in claims]
        assert patient_id_list == sorted(patient_id_list, reverse=(order == "descending")), \
            ('Claims are not sorted by patient ID in {} order in the response of "POST" "/claims" endpoint.'
             .format(order))
    elif scenario_type == "patient name":
        patient_name_list = [claim["patient"]["firstname"] + " " + \
                             claim["patient"].get("lastname", "") + " " + \
                             claim["patient"].get("middlename", "") for claim in claims]
        assert patient_name_list == sorted(patient_name_list, reverse=(order == "descending")), \
            ('Claims are not sorted by patient name in {} order in the response of "POST" "/claims" endpoint.'
             .format(order))
    elif scenario_type == "payer name":
        payer_name_list = [claim["payer"]["name"] for claim in claims]
        assert payer_name_list == sorted(payer_name_list, reverse=(order == "descending")), \
            ('Claims are not sorted by payer name in {} order in the response of "POST" "/claims" endpoint.'
             .format(order))
    elif scenario_type == "potential amount":
        potential_amount_list = [claim["service_totals"]["potential_amount"] for claim in claims]
        assert potential_amount_list == sorted(potential_amount_list, reverse=(order == "descending")), \
            ('Claims are not sorted by potential amount in {} order in the response of "POST" "/claims" endpoint.'
             .format(order))
    elif scenario_type == "claim last updated":
        last_updated_list = [claim["source_modified_at"] for claim in claims]
        assert last_updated_list == sorted(last_updated_list, reverse=(order == "descending")), \
            'Claims are not sorted by claim last updated in {} order in the response of "POST" "/claims" endpoint.' \
                .format(order)
    elif scenario_type == "claim status":
        claim_status_list = [claim["status"] for claim in claims]
        assert claim_status_list == sorted(claim_status_list, reverse=(order == "descending")), \
            ('Claims are not sorted by claim status in {} order in the response of "POST" "/claims" endpoint.'
             .format(order))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "GET" request to the endpoint "/claims/logs/<claim_id>" with valid Claim ID')
def get_claims_logs(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/claims/logs/{}"'
                          .format(context.claim_details_list[0]["uniqueId"]))
    context.global_variables["claim_logs_response"] = context.response_json


@then('The response body of "GET" "/claims/logs/<claim_id>" should matched with the schema')
def validate_response_schema(context):
    context.execute_steps('Then The response body of "GET" "/claims/<claim_id>" should matched with the '
                          'schema "{0}" json file in the "claims" directory'
                          .format("get_claim_logs_response_schema.json"))


@then('The response body of "GET" "/claims/logs/<claim_id>" should contain ID of claim')
def verify_claim_id_in_logs_response(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/claims/{}"'
                          .format(context.claim_details_list[0]["uniqueId"]))
    assert (context.global_variables["claim_logs_response"] and
            isinstance(context.global_variables["claim_logs_response"], list)), \
        "The response body of GET /claims/logs/<claim_id> is empty or not a list."
    response_json = context.response_json
    assert "source_claim_guid" in response_json, \
        "source_claim_guid is missing in the response of GET /claims/logs/<claim_id> API call."
    claim_guid = response_json["source_claim_guid"]
    for claim_activity in context.global_variables["claim_logs_response"]:
        assert "claim_id" in claim_activity and claim_activity["claim_id"] == claim_guid, \
            "Claim ID in the response of GET /claims/logs/<claim_id> does not match the requested Claim's GUID."


@then('The response body of "GET" "/claims/logs/<claim_id>" should contain "timestamp" property with a valid timestamp value')
def verify_timestamp_property(context):
    for claim_activity in context.global_variables["claim_logs_response"]:
        if "timestamp" not in claim_activity:
            raise AssertionError('timestamp property is missing in the response of GET /claims/logs/<claim_id> API call')
        assert re.match(timestamp_regex, claim_activity["timestamp"]), \
            'The response body should contain the key "timestamp" with a valid timestamp value'


@then('The response body of "GET" "/claims/logs/<claim_id>" should contain error message for the invalid Claim ID parameter')
def validate_invalid_claim_id_in_logs(context):
    context.execute_steps('then The response body of "GET" "/claims/logs/<claim_id>" should contain data '
                          'specified in "{}" json file in the "claims" directory'
                          .format("get_claims_logs_response_invalid_claim_id.json"))


@then('The response body of "GET" "/claims/logs/<claim_id>" should contain error message for the non-existent Claim ID parameter')
def validate_non_existent_claim_id_in_logs(context):
    context.execute_steps('then The response body of "GET" "/claims/logs/<claim_id>" should contain data '
                          'specified in "{}" json file in the "claims" directory'
                          .format("get_claims_logs_response_non_existent_claim_id.json"))


@when('I send a "POST" request to the endpoint "/claims/feedback" with valid payload with "{feedback_type}" feedback type')
def send_request_post_claims_feedback_valid_payload(context, feedback_type):
    if feedback_type == "up":
        json_file_name = "claims_feedback_request_feedback_type_up_success.json"
    elif feedback_type == "down":
        json_file_name = "claims_feedback_request_feedback_type_down_success.json"
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(feedback_type))
    json_data = load_test_data(test_data_dir="claims",
                               json_file_name=json_file_name)
    json_data["orgID"] = context.mock_claim_details_list[0]["organization_id"]
    json_data["claimId"] = context.mock_claim_details_list[0]["uniqueId"]
    send_request(context=context, end_point_name="/claims/feedback", json_payload=json_data,
                 http_method="POST")


@then('The response body of "POST" "/claims/feedback" should contain success message')
def validate_response_post_claims_feedback_valid_payload(context):
    context.execute_steps('then The response body of "POST" "/claims/feedback" should contain data '
                          'specified in "{}" json file in the "claims" directory'
                          .format("claims_feedback_response_success.json"))


@when('I send a "POST" request to the endpoint "/claims/feedback" with "{scenario_type}" in the payload')
def send_request_post_claims_feedback_invalid_payload(context, scenario_type):
    if scenario_type == "no data":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/claims/feedback" with "{}" json file in the "claims" '
                              'directory'.format("claims_request_empty_payload.json"))
    elif scenario_type == "incorrect data types of properties":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/claims/feedback" with "{}" json file in the "claims" '
                              'directory'.format("claims_feedback_request_incorrect_data_type.json"))
    elif scenario_type == "incorrect value of feedbackType property":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/claims/feedback" with "{}" json file in the "claims" '
                              'directory'.format("claims_feedback_request_incorrect_feedback_type_value.json"))
    elif scenario_type == "missing comment property":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/claims/feedback" with "{}" json file in the "claims" '
                              'directory'.format("claims_feedback_request_missing_comment.json"))
    elif scenario_type == "incorrect data types of comment property":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/claims/feedback" with "{}" json file in the "claims" '
                              'directory'.format("claims_feedback_request_comment_incorrect_data_type.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/claims/feedback" should contain error message for "{scenario_type}" in the payload')
def validate_response_post_claims_feedback_invalid_payload(context, scenario_type):
    response_json = context.response_json
    if scenario_type == "no data":
        validate_zod_errors_request_body_validations(endpoint='POST /claims/feedback', response_json=response_json,
                                                     expected_errors={
                                                         "orgID": "Invalid input: expected string, received undefined",
                                                         "claimId": "Invalid input: expected string, received undefined",
                                                         "feedbackType": "Invalid option"})
    elif scenario_type == "incorrect data types of properties":
        validate_zod_errors_request_body_validations(endpoint='POST /claims/feedback', response_json=response_json,
                                                     expected_errors={
                                                         "orgID": "Invalid input: expected string, received number",
                                                         "claimId": "Invalid input: expected string, received number",
                                                         "feedbackType": "Invalid option"})
    elif scenario_type == "incorrect value of feedbackType property":
        validate_zod_errors_request_body_validations(endpoint='POST /claims/feedback', response_json=response_json,
                                                     expected_errors={"feedbackType": "Invalid option"})
    elif scenario_type == "missing comment property":
        validate_zod_errors_request_body_validations(endpoint='POST /claims/feedback', response_json=response_json,
                                                     expected_errors={
                                                         "comment": "Comment is required"})
    elif scenario_type == "incorrect data types of comment property":
        validate_zod_errors_request_body_validations(endpoint='POST /claims/feedback', response_json=response_json,
                                                     expected_errors={
                                                         "comment": "Invalid input: expected string, received number"})


@when('I send a "POST" request to the endpoint "/claims/feedback" with non-existent "{entity_id}" in the payload')
def send_request_post_claims_feedback_non_existent_entity_id(context, entity_id):
    json_data = load_test_data(test_data_dir="claims",
                               json_file_name="claims_feedback_request_feedback_type_up_success.json")
    if entity_id == "Organization ID":
        json_data["orgID"] = invalid_id
        json_data["claimId"] = context.mock_claim_details_list[0]["id"]
    elif entity_id == "Claim ID":
        json_data["orgID"] = context.mock_claim_details_list[0]["organization_id"]
        json_data["claimId"] = invalid_id
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(entity_id))
    send_request(context=context, end_point_name="/claims/feedback", json_payload=json_data,
                 http_method="POST")


@then('The response body of "POST" "/claims/feedback" should contain error message for non-existent "{entity_id}" in the payload')
def validate_response_post_claims_feedback_non_existent_entity_id(context, entity_id):
    if entity_id == "Organization ID":
        context.execute_steps('then The response body of "POST" "/claims/feedback" should contain data '
                              'specified in "{}" json file in the "claims" directory'
                              .format("post_claims_feedback_invalid_organization_id.json"))
    elif entity_id == "Claim ID":
        context.execute_steps('then The response body of "POST" "/claims/feedback" should contain data '
                              'specified in "{}" json file in the "claims" directory'
                              .format("post_claims_feedback_invalid_claim_id.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(entity_id))


@when('I send a "GET" request to the endpoint "/claims/<claim_id>/edi/download" with valid Claim ID')
def download_edi_file_for_claim(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/claims/{}/edi/download"'
                          .format(context.mock_claim_details_list[0]["uniqueId"]))


@then('The response header "{header_name}" of "GET" "/claims/<claim_id>/edi/download" should have "{header_value}" in the value')
def validate_content_type_header(context, header_name, header_value):
    response_headers = context.response.headers
    assert header_value in response_headers.get(header_name, ""), \
        'The response header "{}" of "GET" "/claims/<claim_id>/edi/download" does not contain the {} value.' \
            .format(header_name, header_value)


@then('The response header "Content-Disposition" of "GET" "/claims/<claim_id>/edi/download" should have "filename" with "Claim_<claim_id>.edi" value')
def validate_content_disposition_header(context):
    response_headers = context.response.headers
    expected_filename = "Claim_{}.edi".format(context.mock_claim_details_list[0]["id"])
    assert expected_filename in response_headers.get("Content-Disposition", ""), \
        'The response header "Content-Disposition" of "GET" "/claims/<claim_id>/edi/download" does not contain ' \
        'the expected filename.'


@then('The response body of "GET" "/claims/<claim_id>/edi/download" should contain non-empty content')
def validate_edi_file_content_in_response(context):
    response_content = context.response.content
    assert response_content and len(response_content) > 0, \
        'The response body of "GET" "/claims/<claim_id>/edi/download" contains empty content.'


@then('The response body of "GET" "/claims/<claim_id>/edi/download" should contain error message for the non-existent Claim ID parameter')
def validate_edi_file_error_message(context):
    context.execute_steps('then The response body of "GET" "/claims/<claim_id>/edi/download" should contain data '
                          'specified in "{}" json file in the "claims" directory'
                          .format("get_claim_edi_response_non_existent_claim_id.json"))


@when('I send a "POST" request to the endpoint "/claims/filter-options" with "{scenario_type}" in the payload')
def get_claims_filter_options(context, scenario_type):
    if scenario_type == "no data":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/claims/filter-options" with "{}" json file in the "claims" '
                              'directory'.format("claims_request_empty_payload.json"))
    elif scenario_type == "incorrect data types of properties":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/claims/filter-options" with "{}" json file in the "claims" '
                              'directory'.format("post_claims_filter_options_incorrect_data_types.json"))
    elif scenario_type == "incorrect value of field property":
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/claims/filter-options" with "{}" json file in the "claims" '
                              'directory'.format("post_claims_filter_options_incorrect_field.json"))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/claims/filter-options" should contain error message for "{scenario_type}" in the payload')
def validate_filter_options_error_message(context, scenario_type):
    response_json = context.response_json
    if scenario_type == "no data":
        validate_zod_errors_request_body_validations(endpoint='POST /claims/filter-options', response_json=response_json,
                                                     expected_errors={
                                                         "field": "Invalid option"
                                                     })
    elif scenario_type == "incorrect data types of properties":
        validate_zod_errors_request_body_validations(endpoint='POST /claims/filter-options', response_json=response_json,
                                                     expected_errors={
                                                         "field": "Invalid option",
                                                         "search": "Invalid input: expected string, received number",
                                                         "organizationIds": "Invalid input: expected array, received string"
                                                     })
    elif scenario_type == "incorrect value of field property":
        validate_zod_errors_request_body_validations(endpoint='POST /claims/filter-options', response_json=response_json,
                                                     expected_errors={
                                                         "field": "Invalid option"
                                                     })
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@when('I send a "POST" request to the endpoint "/claims/filter-options" with non-existent Organization ID in the payload')
def get_claims_filter_options_with_non_existent_organization_id(context):
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/claims/filter-options" with "{}" json file in the "claims" '
                          'directory'.format("post_claims_filter_options_non_existent_organization_id.json"))


@then('The response body of "POST" "/claims/filter-options" should contain empty array for non-existent Organization ID')
def validate_empty_filter_options_response(context):
    context.execute_steps('then The response body of "POST" "/claims/filter-options" should contain data '
                          'specified in "{}" json file in the "claims" directory'
                          .format("post_claims_filter_options_response_non_existent_organization_id.json"))


@when('I send a "POST" request to the endpoint "/claims" with Organization ID in the payload')
def get_claims_with_organization_id(context):
    json_data = load_test_data(test_data_dir="claims",
                               json_file_name="post_claims_request_basic_success.json")
    organization_id = context.mock_claim_details_list[0]["organization_id"]
    json_data["organizationIds"] = [organization_id]
    context.global_variables["claim_details"] = {
        "organization_id": organization_id
    }
    send_request(context=context, end_point_name="/claims", json_payload=json_data,
                 http_method="POST")


@then('The claims returned by "POST" "/claims" API should contain the supplied Organization ID')
def validate_organization_id_in_claims_response(context):
    response_json = context.response_json
    assert "docs" in response_json and len(response_json["docs"]) > 0, \
        'No claims found in the response of "POST" "/claims" endpoint to verify the supplied Organization ID.'
    claims = response_json["docs"]
    organization_id = context.global_variables["claim_details"]["organization_id"]
    for claim in claims:
        assert claim["organization_id"] == organization_id, \
            'Claim found with different Organization ID "{}" in the response of "POST" "/claims" endpoint.' \
                .format(claim["organization_id"])


@when('I send a "POST" request to the endpoint "/claims/filter-options" with Organization ID in the payload')
def get_claims_filter_options_with_organization_id(context):
    json_data = {"field": "payer", "search": "", "organizationIds": []}
    organization_id = context.mock_claim_details_list[0]["organization_id"]
    json_data["organizationIds"] = [organization_id]
    context.global_variables["claim_details"] = {
        "organization_id": organization_id
    }
    send_request(context=context, end_point_name="/claims/filter-options", json_payload=json_data,
                 http_method="POST")


@then('The response body of "POST" "/claims/filter-options" API should contain filter options')
def validate_filter_options_in_response(context):
    response_json = context.response_json
    assert "options" in response_json and len(response_json["options"]) > 0, \
        ('No filter options found in the response of "POST" "/claims/filter-options" endpoint '
         'if the Organization ID is supplied in the payload.')


@when('I send a "POST" request to the endpoint "/claims/filter-options" with "{scenario_type}" of the Patient Name in the payload')
def get_claims_filter_options_with_patient_name_variations(context, scenario_type):
    json_data = {"field": "patientName", "search": None, "organizationIds": []}
    patient_first_name = context.mock_claim_details_list[0]["patient"]["firstname"]
    patient_last_name = None
    for claim_detail in context.mock_claim_details_list:
        if "lastname" in claim_detail["patient"] and claim_detail["patient"]["lastname"]:
            patient_last_name = claim_detail["patient"]["lastname"]
            break
    assert patient_last_name, "No last name found in existing claims for testing."
    full_name = patient_first_name + " " + patient_last_name
    partial_first_name = patient_first_name[0:len(patient_first_name) // 2]
    partial_last_name = patient_last_name[0:len(patient_last_name) // 2]
    context.global_variables["claim_details"] = {
        "first_name": patient_first_name,
        "last_name": patient_last_name,
        "full_name": full_name,
        "partial_first_name": partial_first_name,
        "partial_last_name": partial_last_name
    }
    if scenario_type == "full name":
        json_data["search"] = full_name
    elif scenario_type == "full name with space":
        json_data["search"] = " " + patient_first_name + " " + patient_last_name + " "
    elif scenario_type == "full name in upper case":
        json_data["search"] = full_name.upper()
    elif scenario_type == "full name in lower case":
        json_data["search"] = full_name.lower()
    elif scenario_type == "first name":
        json_data["search"] = patient_first_name
    elif scenario_type == "last name":
        json_data["search"] = patient_last_name
    elif scenario_type == "partial first name":
        json_data["search"] = partial_first_name
    elif scenario_type == "partial last name":
        json_data["search"] = partial_last_name
    elif scenario_type == "empty name":
        json_data["search"] = ""
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {} of Patient Name'.format(scenario_type))
    send_request(context=context, end_point_name="/claims/filter-options", json_payload=json_data,
                 http_method="POST")


@then('The response body of "POST" "/claims/filter-options" API should contain filter options by Patient Name for the "{scenario_type}" supplied in the payload')
def validate_filter_options_by_patient_name(context, scenario_type):
    response_json = context.response_json
    assert "field" in response_json and response_json["field"] == "patientName", \
        ('The response field in the response of "POST" "/claims/filter-options" endpoint is not "patientName" '
         'to verify Patient Name by - {}.').format(scenario_type)
    if scenario_type == "empty name":
        assert "options" in response_json and len(response_json["options"]) > 0, \
            ('No filter options found in the response of "POST" "/claims/filter-options" for the '
             'empty string supplied for the  Patient Name field.')
    else:
        assert "options" in response_json and len(response_json["options"]) > 0, \
            ('No filter options found in the response of "POST" "/claims/filter-options" endpoint to verify '
             'Patient Name by - {}.').format(scenario_type)
        if scenario_type in ["full name", "full name with space", "full name in upper case",
                             "full name in lower case"]:
            full_name = context.global_variables["claim_details"]["full_name"]
            for filter_option in response_json["options"]:
                assert full_name.lower() in filter_option.lower(), \
                    ('Filter options does not contain the full name of Patient "{}" in the '
                     'response of "POST" "/claims/filter-options" endpoint.').format(full_name)
        elif scenario_type == "first name":
            first_name = context.global_variables["claim_details"]["first_name"]
            for filter_option in response_json["options"]:
                assert first_name.lower() in filter_option.lower(), \
                    ('Filter options does not contain the first name of Patient "{}" in the '
                     'response of "POST" "/claims/filter-options" endpoint.').format(first_name)
        elif scenario_type == "last name":
            last_name = context.global_variables["claim_details"]["last_name"]
            for filter_option in response_json["options"]:
                assert last_name.lower() in filter_option.lower(), \
                    ('Filter options does not contain the last name of Patient "{}" in the '
                     'response of "POST" "/claims/filter-options" endpoint.').format(last_name)
        elif scenario_type == "partial first name":
            partial_first_name = context.global_variables["claim_details"]["partial_first_name"]
            for filter_option in response_json["options"]:
                assert partial_first_name.lower() in filter_option.lower(), \
                    ('Filter options does not contain the partial first name of Patient "{}" in the '
                     'response of "POST" "/claims/filter-options" endpoint.').format(partial_first_name)
        elif scenario_type == "partial last name":
            partial_last_name = context.global_variables["claim_details"]["partial_last_name"]
            for filter_option in response_json["options"]:
                assert partial_last_name.lower() in filter_option.lower(), \
                    ('Filter options does not contain the partial last name of Patient "{}" in the '
                     'response of "POST" "/claims/filter-options" endpoint.').format(partial_last_name)
        else:
            raise NotImplementedError('Step is not implemented for Scenario - {} of Patient Name'
                                      .format(scenario_type))


@when('I send a "POST" request to the endpoint "/claims/filter-options" with "{scenario_type}" of the Payer Name in the payload')
def get_claims_filter_options_with_payer_name_variations(context, scenario_type):
    json_data = {"field": "payer", "search": None, "organizationIds": []}
    payer_name = context.mock_claim_details_list[0]["payer"]["name"]
    partial_name = payer_name[0:len(payer_name) // 2]
    context.global_variables["claim_details"] = {
        "full_name": payer_name,
        "partial_name": partial_name,
    }
    if scenario_type == "full name":
        json_data["search"] = payer_name
    elif scenario_type == "full name with space":
        json_data["search"] = " " + payer_name + " "
    elif scenario_type == "full name in upper case":
        json_data["search"] = payer_name.upper()
    elif scenario_type == "full name in lower case":
        json_data["search"] = payer_name.lower()
    elif scenario_type == "partial name":
        json_data["search"] = partial_name
    elif scenario_type == "empty name":
        json_data["search"] = ""
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {} of Payer Name'.format(scenario_type))
    send_request(context=context, end_point_name="/claims/filter-options", json_payload=json_data,
                 http_method="POST")


@then('The response body of "POST" "/claims/filter-options" API should contain filter options by Payer Name for the "{scenario_type}" supplied in the payload')
def validate_filter_options_by_payer_name(context, scenario_type):
    response_json = context.response_json
    assert "field" in response_json and response_json["field"] == "payer", \
        ('The response field in the response of "POST" "/claims/filter-options" endpoint is not "payer" '
         'to verify Payer Name by - {}.').format(scenario_type)
    if scenario_type == "empty name":
        assert "options" in response_json and len(response_json["options"]) > 0, \
            ('No filter options found in the response of "POST" "/claims/filter-options" for the '
             'empty string supplied for the  Payer Name field.')
    else:
        assert "options" in response_json and len(response_json["options"]) > 0, \
            ('No filter options found in the response of "POST" "/claims/filter-options" '
             'endpoint to verify Payer Name by - {}.').format(scenario_type)
        if scenario_type in ["full name", "full name with space", "full name in upper case",
                             "full name in lower case"]:
            full_name = context.global_variables["claim_details"]["full_name"]
            for filter_option in response_json["options"]:
                assert full_name.lower() in filter_option.lower(), \
                    ('Filter options does not contain the full name of Payer "{}" in the response of '
                     '"POST" "/claims/filter-options" endpoint.').format(full_name)
        elif scenario_type == "partial name":
            partial_name = context.global_variables["claim_details"]["partial_name"]
            for filter_option in response_json["options"]:
                assert partial_name.lower() in filter_option.lower(), \
                    ('Filter options does not contain the partial name of Payer "{}" in the '
                     'response of "POST" "/claims/filter-options" endpoint.').format(partial_name)
        else:
            raise NotImplementedError('Step is not implemented for Scenario - {} of Payer Name'.format(scenario_type))


@when('I send a "POST" request to the endpoint "/claims/filter-options" with "{scenario_type}" of the Claim Status in the payload')
def send_request_with_claim_status_filter_options(context, scenario_type):
    json_data = {"field": "claimStatus", "search": None, "organizationIds": []}
    claim_status = context.mock_claim_details_list[0]["status"]
    claim_status_partial = claim_status[0:len(claim_status) // 2]
    context.global_variables["claim_details"] = {
        "claim_status": claim_status,
        "claim_status_partial": claim_status_partial,
    }
    if scenario_type == "full status":
        json_data["search"] = claim_status
    elif scenario_type == "full status with space":
        json_data["search"] = " " + claim_status + " "
    elif scenario_type == "full status in upper case":
        json_data["search"] = claim_status.upper()
    elif scenario_type == "partial status":
        json_data["search"] = claim_status_partial
    elif scenario_type == "empty status":
        json_data["search"] = ""
    elif scenario_type == "invalid status":
        json_data["search"] = "invalid_status_value"
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {} of Claim Status'.format(scenario_type))
    send_request(context=context, end_point_name="/claims/filter-options", json_payload=json_data,
                 http_method="POST")


@then('The response body of "POST" "/claims/filter-options" API should contain filter options by Claim Status for the "{scenario_type}" supplied in the payload')
def validate_filter_options_by_claim_status(context, scenario_type):
    response_json = context.response_json
    assert "field" in response_json and response_json["field"] == "claimStatus", \
        ('The response field in the response of "POST" "/claims/filter-options" endpoint is not "claimStatus" '
         'to verify Claim Status by - {}.').format(scenario_type)
    if scenario_type == "empty status":
        assert "options" in response_json and len(response_json["options"]) > 0, \
            ('No filter options found in the response of "POST" "/claims/filter-options" for the '
             'empty string supplied for the  Claim Status field.')
    elif scenario_type == "invalid status":
        assert "options" in response_json and len(response_json["options"]) == 0, \
            ('Filter options found in the response of "POST" "/claims/filter-options" for the '
             'invalid Claim Status value supplied in the payload.')
    else:
        assert "options" in response_json and len(response_json["options"]) > 0, \
            ('No filter options found in the response of "POST" "/claims/filter-options" endpoint to verify '
             'Claim Status by - {}.').format(scenario_type)
        if scenario_type in ["full status", "full status with space", "full status in upper case"]:
            claim_status = context.global_variables["claim_details"]["claim_status"]
            for filter_option in response_json["options"]:
                assert claim_status.lower() in filter_option.lower(), \
                    ('Filter options does not contain the full Status of Claim "{}" in the '
                     'response of "POST" "/claims/filter-options" endpoint.').format(claim_status)
        elif scenario_type == "partial status":
            claim_status_partial = context.global_variables["claim_details"]["claim_status_partial"]
            for filter_option in response_json["options"]:
                assert claim_status_partial.lower() in filter_option.lower(), \
                    ('Filter options does not contain the partial Status of Claim "{}" in the '
                     'response of "POST" "/claims/filter-options" endpoint.').format(claim_status_partial)
        else:
            raise NotImplementedError('Step is not implemented for Scenario - {} of Claim Status'
                                      .format(scenario_type))


@when('I send a "POST" request to the endpoint "/claims/filter-options" with "{scenario_type}" of the Denial Codes in the payload')
def send_request_with_denial_codes_filter_options(context, scenario_type):
    json_data = {"field": "denialCodes", "search": None, "organizationIds": []}
    denial_code = None
    for claim_detail in context.mock_claim_details_list:
        if claim_detail.get("denialCodes"):
            denial_code = claim_detail["denialCodes"][0]
            break
    assert denial_code, "No denial code found in existing claims for testing."

    denial_code_partial = denial_code[0:len(denial_code) // 2]
    context.global_variables["claim_details"] = {
        "denial_code": denial_code,
        "denial_code_partial": denial_code_partial,
    }
    if scenario_type == "full code" and denial_code:
        json_data["search"] = denial_code
    elif scenario_type == "full code with space" and denial_code:
        json_data["search"] = " " + denial_code + " "
    elif scenario_type == "full code in lower case" and denial_code:
        json_data["search"] = denial_code.lower()
    elif scenario_type == "partial code" and denial_code_partial:
        json_data["search"] = denial_code_partial
    elif scenario_type == "empty code":
        json_data["search"] = ""
    elif scenario_type == "invalid code":
        json_data["search"] = "invalid_denial_code"
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {} of Denial Codes'.format(scenario_type))
    send_request(context=context, end_point_name="/claims/filter-options", json_payload=json_data,
                 http_method="POST")


@then('The response body of "POST" "/claims/filter-options" API should contain filter options by Denial Codes for the "{scenario_type}" supplied in the payload')
def validate_filter_options_by_denial_codes(context, scenario_type):
    response_json = context.response_json
    assert "field" in response_json and response_json["field"] == "denialCodes", \
        ('The response field in the response of "POST" "/claims/filter-options" endpoint is not "denialCodes" '
         'to verify Denial Codes by - {}.').format(scenario_type)
    if scenario_type == "empty code":
        assert "options" in response_json and len(response_json["options"]) > 0, \
            ('No filter options found in the response of "POST" "/claims/filter-options" for the '
             'empty string supplied for the Denial Codes field.')
    elif scenario_type == "invalid code":
        assert "options" in response_json and len(response_json["options"]) == 0, \
            ('Filter options found in the response of "POST" "/claims/filter-options" for the '
             'invalid Denial Code value supplied in the payload.')
    else:
        assert "options" in response_json and len(response_json["options"]) > 0, \
            ('No filter options found in the response of "POST" "/claims/filter-options" endpoint to verify '
             'Denial Code by - {}.').format(scenario_type)
        if scenario_type in ["full code", "full code with space", "full code in lower case"]:
            denial_code = context.global_variables["claim_details"]["denial_code"]
            for filter_option in response_json["options"]:
                assert denial_code.lower() in filter_option.lower(), \
                    ('Filter options does not contain the full Denial Code of Claim "{}" in the '
                     'response of "POST" "/claims/filter-options" endpoint.').format(denial_code)
        elif scenario_type == "partial code":
            denial_code_partial = context.global_variables["claim_details"]["denial_code_partial"]
            for filter_option in response_json["options"]:
                assert denial_code_partial.lower() in filter_option.lower(), \
                    ('Filter options does not contain the partial Denial Code of Claim "{}" in the '
                     'response of "POST" "/claims/filter-options" endpoint.').format(denial_code_partial)
        else:
            raise NotImplementedError('Step is not implemented for Scenario - {} of Denial Code'.format(scenario_type))


@when('I send a "POST" request to the endpoint "/claims/filter-options" with "{scenario_type}" of the Patient ID in the payload')
def send_request_with_patient_id_filter_options(context, scenario_type):
    json_data = {"field": "patientId", "search": None, "organizationIds": []}
    patient_id = context.mock_claim_details_list[0]["patient"]["id"]
    context.global_variables["claim_details"] = {
        "patient_id": patient_id,
    }
    if scenario_type == "valid ID":
        json_data["search"] = patient_id
    elif scenario_type == "ID with space":
        json_data["search"] = " " + patient_id + " "
    elif scenario_type == "empty ID":
        json_data["search"] = ""
    elif scenario_type == "invalid ID":
        json_data["search"] = "invalid_patient_ID"
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {} of Patient ID'.format(scenario_type))
    send_request(context=context, end_point_name="/claims/filter-options", json_payload=json_data,
                 http_method="POST")


@then('The response body of "POST" "/claims/filter-options" API should contain filter options by Patient ID for the "{scenario_type}" supplied in the payload')
def validate_filter_options_by_patient_id(context, scenario_type):
    response_json = context.response_json
    assert "field" in response_json and response_json["field"] == "patientId", \
        ('The response field in the response of "POST" "/claims/filter-options" endpoint is not "patientId" '
         'to verify Patient ID by - {}.').format(scenario_type)
    if scenario_type == "empty ID":
        assert "options" in response_json and len(response_json["options"]) > 0, \
            ('No filter options found in the response of "POST" "/claims/filter-options" for the '
             'empty string supplied for the Patient ID field.')
    elif scenario_type == "invalid ID":
        assert "options" in response_json and len(response_json["options"]) == 0, \
            ('Filter options found in the response of "POST" "/claims/filter-options" for the '
             'invalid Patient ID value supplied in the payload.')
    else:
        assert "options" in response_json and len(response_json["options"]) > 0, \
            ('No filter options found in the response of "POST" "/claims/filter-options" endpoint to verify '
             'Patient ID by - {}.').format(scenario_type)
        if scenario_type in ["valid ID", "ID with space"]:
            patient_id = context.global_variables["claim_details"]["patient_id"]
            for filter_option in response_json["options"]:
                assert patient_id.lower() in filter_option.lower(), \
                    ('Filter options does not contain the Patient ID of Claim "{}" in the '
                     'response of "POST" "/claims/filter-options" endpoint.').format(patient_id)
        else:
            raise NotImplementedError('Step is not implemented for Scenario - {} of Patient ID'
                                      .format(scenario_type))


@when('I send a "POST" request to the endpoint "/claims/filter-options" with "{scenario_type}" of the Claim ID in the payload')
def send_request_with_claim_id_filter_options(context, scenario_type):
    json_data = {"field": "id", "search": None, "organizationIds": []}
    claim_id = context.mock_claim_details_list[0]["id"]
    context.global_variables["claim_details"] = {
        "claim_id": claim_id,
    }
    if scenario_type == "valid ID":
        json_data["search"] = claim_id
    elif scenario_type == "ID with space":
        json_data["search"] = " " + claim_id + " "
    elif scenario_type == "empty ID":
        json_data["search"] = ""
    elif scenario_type == "invalid ID":
        json_data["search"] = "invalid_claim_ID"
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {} of Claim ID'.format(scenario_type))
    send_request(context=context, end_point_name="/claims/filter-options", json_payload=json_data,
                 http_method="POST")


@then('The response body of "POST" "/claims/filter-options" API should contain filter options by Claim ID for the "{scenario_type}" supplied in the payload')
def validate_filter_options_by_claim_id(context, scenario_type):
    response_json = context.response_json
    assert "field" in response_json and response_json["field"] == "id", \
        ('The response field in the response of "POST" "/claims/filter-options" endpoint is not "id" '
         'to verify Claim ID by - {}.').format(scenario_type)
    if scenario_type == "empty ID":
        assert "options" in response_json and len(response_json["options"]) > 0, \
            ('No filter options found in the response of "POST" "/claims/filter-options" for the '
             'empty string supplied for the Claim ID field.')
    elif scenario_type == "invalid ID":
        assert "options" in response_json and len(response_json["options"]) == 0, \
            ('Filter options found in the response of "POST" "/claims/filter-options" for the '
             'invalid Claim ID value supplied in the payload.')
    else:
        assert "options" in response_json and len(response_json["options"]) > 0, \
            ('No filter options found in the response of "POST" "/claims/filter-options" endpoint to verify '
             'Claim ID by - {}.').format(scenario_type)
        if scenario_type in ["valid ID", "ID with space"]:
            claim_id = context.global_variables["claim_details"]["claim_id"]
            for filter_option in response_json["options"]:
                assert claim_id.lower() in filter_option.lower(), \
                    ('Filter options does not contain the Claim ID of Claim "{}" in the '
                     'response of "POST" "/claims/filter-options" endpoint.').format(claim_id)
        else:
            raise NotImplementedError('Step is not implemented for Scenario - {} of Claim ID'
                                      .format(scenario_type))


@when('I send a "POST" request to the endpoint "/claims/filter-options" with "{scenario_type}" of the Encounter ID in the payload')
def send_request_with_encounter_id_filter_options(context, scenario_type):
    json_data = {"field": "encounterId", "search": None, "organizationIds": []}
    encounter_id = context.mock_claim_details_list[0]["encounter"]["id"]
    context.global_variables["claim_details"] = {
        "encounter_id": encounter_id,
    }
    if scenario_type == "valid ID":
        json_data["search"] = encounter_id
    elif scenario_type == "ID with space":
        json_data["search"] = " " + encounter_id + " "
    elif scenario_type == "empty ID":
        json_data["search"] = ""
    elif scenario_type == "invalid ID":
        json_data["search"] = "invalid_encounter_ID"
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {} of Encounter ID'.format(scenario_type))
    send_request(context=context, end_point_name="/claims/filter-options", json_payload=json_data,
                 http_method="POST")


@then('The response body of "POST" "/claims/filter-options" API should contain filter options by Encounter ID for the "{scenario_type}" supplied in the payload')
def validate_filter_options_by_encounter_id(context, scenario_type):
    response_json = context.response_json
    assert "field" in response_json and response_json["field"] == "encounterId", \
        ('The response field in the response of "POST" "/claims/filter-options" endpoint is not "encounterId" '
         'to verify Encounter ID by - {}.').format(scenario_type)
    if scenario_type == "empty ID":
        assert "options" in response_json and len(response_json["options"]) > 0, \
            ('No filter options found in the response of "POST" "/claims/filter-options" for the '
             'empty string supplied for the Encounter ID field.')
    elif scenario_type == "invalid ID":
        assert "options" in response_json and len(response_json["options"]) == 0, \
            ('Filter options found in the response of "POST" "/claims/filter-options" for the '
             'invalid Encounter ID value supplied in the payload.')
    else:
        assert "options" in response_json and len(response_json["options"]) > 0, \
            ('No filter options found in the response of "POST" "/claims/filter-options" endpoint to verify '
             'Encounter ID by - {}.').format(scenario_type)
        if scenario_type in ["valid ID", "ID with space"]:
            encounter_id = context.global_variables["claim_details"]["encounter_id"]
            for filter_option in response_json["options"]:
                assert encounter_id.lower() in filter_option.lower(), \
                    ('Filter options does not contain the Encounter ID of Claim "{}" in the '
                     'response of "POST" "/claims/filter-options" endpoint.').format(encounter_id)
        else:
            raise NotImplementedError('Step is not implemented for Scenario - {} of Encounter ID'
                                      .format(scenario_type))
