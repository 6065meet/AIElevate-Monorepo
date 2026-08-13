# !/usr/bin/python3
"""
Test-cases for the Claims endpoints.
"""

from behave import when, then, given

from helpers.api_requests import send_request
from helpers.json_utility import load_test_data
from helpers.validate_claims_exist import claim_exist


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
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "POST" "/claims" should contain error message for "{scenario_type}" in the payload')
def validate_response_update_auth_email_invalid_payload(context, scenario_type):
    response_json = context.response.json()
    assert "error" in response_json, \
        ('Response of "POST" "/claims" does not contain "error" field in case of payload is supplied with {}.'
         .format(scenario_type))
    if scenario_type == "incorrect sorting field name":
        assert "sort.field: Invalid option" in response_json["error"], \
            ('Response of "POST" "/claims" does not contain proper error in case of payload is supplied with {}.'
             .format(scenario_type))
    elif scenario_type == "incorrect sorting order":
        assert "sort.order: Invalid option" in response_json["error"], \
            ('Response of "POST" "/claims" does not contain proper error in case of payload is supplied with {}.'
             .format(scenario_type))
    elif scenario_type == "incorrect data types of properties":
        assert "pageSize: Invalid input: expected number, received string" in response_json["error"], \
            ('Response of "POST" "/claims" does not contain proper error for pageSize property in case of '
             'payload is supplied with {}.'.format(scenario_type))
        assert "search: Invalid input: expected string, received number" in response_json["error"], \
            ('Response of "POST" "/claims" does not contain proper error for search property in case of '
             'payload is supplied with {}.'.format(scenario_type))
        assert "organizationIds: Invalid input: expected array, received string" in response_json["error"], \
            ('Response of "POST" "/claims" does not contain proper error for organizationIds property in case of '
             'payload is supplied with {}.'.format(scenario_type))
        assert "dateRange.start: Invalid input: expected string, received number" in response_json["error"], \
            ('Response of "POST" "/claims" does not contain proper error for start property of dateRange '
             'in case of payload is supplied with {}.'.format(scenario_type))
        assert "dateRange.end: Invalid input: expected string, received number" in response_json["error"], \
            ('Response of "POST" "/claims" does not contain proper error for end property of dateRange '
             'in case of payload is supplied with {}.'.format(scenario_type))
        assert "claimFilters.0.type: Invalid input" in response_json["error"], \
            ('Response of "POST" "/claims" does not contain proper error for type property of claimFilters '
             'in case of payload is supplied with {}.'.format(scenario_type))
    elif scenario_type == "incorrect values":
        assert "claimFilters.0.field: Invalid input" in response_json["error"], \
            ('Response of "POST" "/claims" does not contain proper error for field property of claimFilters '
             'in case of payload is supplied with {}.'.format(scenario_type))
        assert "dateRange.start: Invalid date" in response_json["error"], \
            ('Response of "POST" "/claims" does not contain proper error for start property of dateRange '
             'in case of payload is supplied with {}.'.format(scenario_type))
        assert "dateRange.end: Invalid date" in response_json["error"], \
            ('Response of "POST" "/claims" does not contain proper error for end property of dateRange '
             'in case of payload is supplied with {}.'.format(scenario_type))
    elif scenario_type == "incorrect values for terms filter":
        assert "claimFilters.0.field: Invalid option" in response_json["error"], \
            ('Response of "POST" "/claims" does not contain proper error for field property of claimFilters '
             'in case of payload is supplied with {}.'.format(scenario_type))
    elif scenario_type == "missing mandatory properties":
        assert "sort.field: Invalid option" in response_json["error"], \
            ('Response of "POST" "/claims" does not contain proper error for field property of sort '
             'in case of payload is supplied with {}.'.format(scenario_type))
        assert "dateRange.start: Invalid input: expected string, received undefined" in response_json["error"], \
            ('Response of "POST" "/claims" does not contain proper error for start property of dateRange '
             'in case of payload is supplied with {}.'.format(scenario_type))
        assert "dateRange.end: Invalid input: expected string, received undefined" in response_json["error"], \
            ('Response of "POST" "/claims" does not contain proper error for end property of dateRange '
             'in case of payload is supplied with {}.'.format(scenario_type))
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))


@then('The response body of "GET" "/claims/<claim_id>" should contain error message for non-existent Claim ID')
def validate_response_get_claim_with_invalid_id(context):
    context.execute_steps('then The response body of "GET" "/claims/<claim_id>" should contain data '
                          'specified in "{}" json file in the "claims" directory'
                          .format("get_claims_response_non_existent_claim_id.json"))


@given('I have claims in the application')
def claims_exist(context):
    claim_exist(context)
    assert context.claim_exist, "No claims exist in the environment for testing."


@when('I send a "GET" request to the endpoint "/claims/<claim_id>" with valid Claim ID')
def get_claim_details_valid_id(context):
    context.execute_steps('when I send a "GET" request to the endpoint "/claims/{}"'
                          .format(context.claim_id_list[0]))


@then('The response body of "GET" "/claims/<claim_id>" should contain ID of claim')
def verify_claim_id_in_claim_details_response(context):
    response_json = context.response.json()
    assert "id" in response_json and response_json["id"] == context.claim_id_list[0], \
        "Claim ID in the response of GET /claims/<claim_id> does not match the requested Claim ID."


@then('The response body of "GET" "/claims/<claim_id>" should matched with the schema')
def validate_get_claim_details_schema(context):
    context.execute_steps('Then The response body of "GET" "/claims/<claim_id>" should matched with the '
                          'schema "{0}" json file in the "claims" directory'
                          .format("get_claim_details_response_schema.json"))


@when('I send a "POST" request to the endpoint "/claims" with search property having "{scenario_type}" in the payload')
def search_claims(context, scenario_type):
    json_data = load_test_data(test_data_dir="claims",
                               json_file_name="post_claims_request_basic_success.json")
    claim_id = context.claim_details_list[0]["id"]
    patient_id = context.claim_details_list[0]["patient"]["id"]
    encounter_id = context.claim_details_list[0]["encounter"]["id"]
    denial_code, last_name = None, None
    for claim_detail in context.claim_details_list:
        if "denialCodes" in claim_detail and claim_detail["denialCodes"]:
            denial_code = claim_detail["denialCodes"][0]
            break
    first_name = context.claim_details_list[0]["patient"]["firstname"]
    for claim_detail in context.claim_details_list:
        if "lastname" in claim_detail["patient"] and claim_detail["patient"]["lastname"]:
            last_name = claim_detail["patient"]["lastname"]
            break
    payer_name = context.claim_details_list[0]["payer"]["name"]
    status = context.claim_details_list[0]["status"]
    organization_id = context.claim_details_list[0]["organization_id"]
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
    elif scenario_type == "with sort and organization ID properties":
        json_data["search"] = payer_name[0:len(payer_name) // 2]
        json_data["sort"] = {
            "field": "payer",
            "order": "desc"
        }
        json_data["organizationIds"] = [organization_id]
    else:
        raise NotImplementedError('Step is not implemented for Scenario - {}'.format(scenario_type))
    send_request(context=context, end_point_name="/claims", json_payload=json_data,
                 http_method="POST")


@then('Any of the claims retuned by "POST" "/claims" endpoint should match the search criteria "{scenario_type}" supplied in the payload')
def validate_search_criteria_in_claims_response(context, scenario_type):
    response_json = context.response.json()
    assert "docs" in response_json and len(response_json["docs"]) > 0, \
        'No claims found in the response of "POST" "/claims" endpoint to verify search criteria - {}.'.format(scenario_type)
    claims = response_json["docs"]
    search_matched = False
    if scenario_type == "only wildcard character":
        if len(claims) > 0:
            search_matched = True
    elif scenario_type in ["claim ID", "partial claim ID", "claim ID with wildcard character"]:
        for claim in claims:
            if claim["id"] == context.global_variables["claim_details"]["id"]:
                search_matched = True
                break
    elif scenario_type in ["patient ID", "partial patient ID", "patient ID with wildcard character"]:
        for claim in claims:
            if claim["patient"]["id"] == context.global_variables["claim_details"]["patient_id"]:
                search_matched = True
                break
    elif scenario_type in ["encounter ID", "partial encounter ID", "encounter ID with wildcard character"]:
        for claim in claims:
            if claim["encounter"]["id"] == context.global_variables["claim_details"]["encounter_id"]:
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
            if claim["patient"]["firstname"] == context.global_variables["claim_details"]["first_name"]:
                search_matched = True
                break
    elif scenario_type in ["last name", "partial last name", "last name with wildcard character",
                           "last name in upper case", "last name in lower case"]:
        for claim in claims:
            if claim["patient"].get("lastname", "") == context.global_variables["claim_details"]["last_name"]:
                search_matched = True
                break
    elif scenario_type in ["payer name", "partial payer name", "payer name with wildcard character",
                           "payer name in upper case", "payer name in lower case"]:
        for claim in claims:
            if claim["payer"]["name"] == context.global_variables["claim_details"]["payer_name"]:
                search_matched = True
                break
    elif scenario_type in ["status", "partial status", "status with wildcard character", "status in upper case"]:
        for claim in claims:
            if claim["status"] == context.global_variables["claim_details"]["status"]:
                search_matched = True
                break
    elif scenario_type == "with sort and organization ID properties":
        payer_name_list = [claim["payer"]["name"] for claim in claims]
        for claim in claims:
            if (claim["payer"]["name"] == context.global_variables["claim_details"]["payer_name"] and
                    claim["organization_id"] == context.global_variables["claim_details"]["organization_id"]):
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
    response_json = context.response.json()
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
        potential_amount_list = [claim["potentialAmount"] for claim in claims]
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
