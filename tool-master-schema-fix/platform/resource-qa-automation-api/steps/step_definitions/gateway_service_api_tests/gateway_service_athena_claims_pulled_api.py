# !/usr/bin/python3
"""
Test-cases for the Gateway Service endpoints to validate the Claims pulled by the POST /api/v1/executor/denied_claims/enqueue/<org_id> endpoint and other related functionalities.
"""

from behave import then, when

from helpers.api_requests import send_request
from helpers.json_utility import load_test_data


@then('The response body of "GET" "/data/api/v1/data/indices/executions/docs/<execution_id>" should "status" parameter with "running" value')
def verify_execution_status_running(context):
    json_response = context.response_json
    assert json_response.get("properties", {}).get("status", "").lower() == "running", \
        ("The 'status' parameter is not found or has an unexpected value in the response of the "
         "GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint for Organization ID: {}"
         .format(context.organization_id))


@then('The response body of "{endpoint}" should contain at least 1 record')
def verify_claim_processing_docs_for_the_athena_claims_pulled(context, endpoint):
    json_response = context.response_json
    assert "hits" in json_response and "hits" in json_response["hits"] and len(json_response["hits"]["hits"]) > 0, \
        ("hits with hits array is not found in the response of {} "
         "endpoint for Organization ID: {}".format(endpoint, context.organization_id))


@when('I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_processing/search" with proper Organization ID and Claim ID')
def get_claim_processing_by_organization_request(context):
    claim_details = context.claims_index_response
    assert claim_details, \
        "Claim details are not found. Please ensure that the claims are pulled successfully in the claims index."
    assert "hits" in claim_details and "hits" in claim_details["hits"] and len(claim_details["hits"]["hits"]) > 0, \
        ("hits with hits array is not found in the claim details for Organization ID: {}"
         .format(context.organization_id))
    claim_id = claim_details["hits"]["hits"][0]["_source"].get("id")
    assert claim_id, ("Claim ID is not found in the claim details for Organization ID: {}"
                      .format(context.organization_id))
    json_data = load_test_data(test_data_dir="gateway_service",
                               json_file_name="get_claim_processing_by_organization_id_claim_id.json")
    for query in json_data["query"]["bool"]["must"]:
        if "term" in query and "org_id.keyword" in query["term"]:
            query["term"]["org_id.keyword"] = context.organization_id
        elif "term" in query and "claim_id.keyword" in query["term"]:
            query["term"]["claim_id.keyword"] = claim_id
    send_request(context=context, end_point_name="/data/api/v1/data/indices/claim_processing/search",
                 json_payload=json_data, http_method="POST")


@then('The claim_processing record for Athena claim has "{parameter}" parameter inside "processing_result" object with "{parameter_value}" value')
def validate_claim_processing_docs_for_the_athena_claims_pulled(context, parameter, parameter_value):
    if parameter_value.lower() == "true":
        parameter_value = True
    json_response = context.response_json
    assert "hits" in json_response and "hits" in json_response["hits"] and len(json_response["hits"]["hits"]) > 0, \
        ("hits with hits array is not found in the response of the "
         "POST /data/api/v1/data/indices/claim_processing/search endpoint for Organization ID: {}"
         .format(context.organization_id))
    claim_processing_data = json_response["hits"]["hits"][0]["_source"]
    assert claim_processing_data.get("processing_result"), \
        ("The 'processing_result' object is not found in the response of the "
         "POST /data/api/v1/data/indices/claim_processing/search endpoint for Organization ID: {}"
         .format(context.organization_id))
    processing_result = claim_processing_data["processing_result"]
    assert parameter in processing_result and processing_result[parameter] == parameter_value, \
        ("The parameter '{}' with value '{}' is not found in the 'processing_result' object of the response of the "
         "POST /data/api/v1/data/indices/claim_processing/search endpoint for Organization ID: {}"
         .format(parameter, parameter_value, context.organization_id))


@then('The response body of "POST" "/data/api/v1/data/indices/master_schema/search" should contain documents for each claims pulled in the claims index')
def verify_master_schema_docs_for_the_athena_claims_pulled(context):
    claim_details = context.claims_index_response
    assert claim_details, \
        "Claim details are not found. Please ensure that the claims are pulled successfully in the claims index."
    assert "hits" in claim_details and "hits" in claim_details["hits"] and len(claim_details["hits"]["hits"]) > 0, \
        ("hits with hits array is not found in the claim details for Organization ID: {}"
         .format(context.organization_id))
    claim_guids = ([hit["_source"].get("source_claim_guid") for hit in claim_details["hits"]["hits"]
                    if "_source" in hit and "source_claim_guid" in hit["_source"]])
    assert claim_guids, ("Claim GUIDs are not found in the claim details for Organization ID: {}"
                         .format(context.organization_id))
    json_response = context.response_json
    assert "hits" in json_response and "hits" in json_response["hits"] and len(json_response["hits"]["hits"]) > 0, \
        ("hits with hits array is not found in the response of the "
         "POST /data/api/v1/data/indices/master_schema/search endpoint for Organization ID: {}"
         .format(context.organization_id))
    master_schema_claim_ids = ([hit["_source"].get("claim_id") for hit in json_response["hits"]["hits"]
                                if "_source" in hit and "claim_id" in hit["_source"]])
    assert master_schema_claim_ids, \
        ("Claim IDs are not found in the response of the "
         "POST /data/api/v1/data/indices/master_schema/search endpoint for Organization ID: {}"
         .format(context.organization_id))
    for claim_guid in claim_guids:
        assert claim_guid in master_schema_claim_ids, \
            ("Claim GUID '{}' from the claims index is not found in the response of the "
             "POST /data/api/v1/data/indices/master_schema/search endpoint for Organization ID: {}"
             .format(claim_guid, context.organization_id))


@then('And The response body of "POST" "/data/api/v1/data/indices/claim_encounters/search" should contain "service_count", "service_totals", "denied_services_count" and "denial_code_items" parameters')
def validate_claim_encounter_parameters(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"]) > 0), \
        ("hits with hits list is not found in the response of POST /data/api/v1/data/indices/claims/search "
            "endpoint for Organization ID: {}".format(context.organization_id))
    for claim in json_response["hits"]["hits"]:
        assert claim.get("_source"), \
        ("The '_source' field is not found or is empty in the claim_encounters document of the response of "
                     "POST /data/api/v1/data/indices/claim_encounters/search endpoint for Organization ID: {}"
                     .format(context.organization_id))
        claim_detail = claim["_source"]
        parameters = ["service_count", "service_totals", "denied_services_count", "denial_code_items"]
        for service_parameter in parameters:
            assert service_parameter in claim_detail, \
                ("The '{}' parameter is not found in the claim_encounters document of the response of "
                 "POST /data/api/v1/data/indices/claim_encounters/search endpoint for Organization ID: {}"
                 .format(service_parameter, context.organization_id))


@then('The response body of "POST" "/data/api/v1/data/indices/claims/search" should have recommendation for each claims pulled in the claims index')
def verify_claims_recommendations_for_the_athena_claims_pulled(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"]) > 0), \
        ("hits with hits list is not found in the response of POST /data/api/v1/data/indices/claims/search "
         "endpoint for Organization ID: {}".format(context.organization_id))
    for claim in json_response["hits"]["hits"]:
        assert "_source" in claim and claim["_source"].get("recommendation"), \
            ("The 'recommendation' field is not found or is empty in the claim document of the response of "
             "POST /data/api/v1/data/indices/claims/search endpoint for Organization ID: {}"
             .format(context.organization_id))


@then('The response body of "POST" "/data/api/v1/data/indices/claims/search" should have recommendation and enhanced recommendation for each services of claims pulled in the claims index')
def verify_claims_services_recommendations_for_the_athena_claims_pulled(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"]) > 0), \
        ("hits with hits list is not found in the response of POST /data/api/v1/data/indices/claims/search endpoint "
         "for Organization ID: {}".format(context.organization_id))
    for claim in json_response["hits"]["hits"]:
        assert "_source" in claim and "services" in claim["_source"] and isinstance(claim["_source"]["services"], list) and len(claim["_source"]["services"]) > 0, \
            ("The 'services' field is not found or is not a list in the claim document of the response of "
             "POST /data/api/v1/data/indices/claims/search endpoint for Organization ID: {}"
             .format(context.organization_id))
        for claim_service in claim["_source"]["services"]:
            assert claim_service.get("recommendation"), \
                ("The 'recommendation' field is not found in the service document of the claim in the response of "
                 "POST /data/api/v1/data/indices/claims/search endpoint for Organization ID: {}"
                 .format(context.organization_id))
            assert claim_service["recommendation"].get("enhanced_recommendation"), \
                ("The 'enhanced_recommendation' field is not found in the recommendation of the service document of "
                 "the claim in the response of POST /data/api/v1/data/indices/claims/search endpoint "
                 "for Organization ID: {}".format(context.organization_id))


@then('The response body of "POST" "/claim/api/v1/claims/<claim_id>/notes" should validation message for Athena claim ID')
def verify_athena_claim_id_validation(context):
    json_response = context.response_json
    assert json_response.get("detail"), \
        ("The 'error' field is not found in the response of the POST /claim/api/v1/claims/<claim_id>/notes endpoint "
         "for Organization ID: {}".format(context.organization_id))
    assert json_response["detail"] == "Claim note creation is not supported for athena connections", \
        ("The validation message for Athena claim ID is not found or has an unexpected value "
         "in the response of the POST /claim/api/v1/claims/<claim_id>/notes endpoint "
         "for Organization ID: {}".format(context.organization_id))
