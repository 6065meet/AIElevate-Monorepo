# !/usr/bin/python3
"""
Test-cases for the Gateway Service endpoints to validate the Claims pulled by the POST /api/v1/executor/denied_claims/enqueue/<org_id> endpoint and other related functionalities.
"""

from collections import defaultdict

from behave import then, when

from helpers.api_requests import send_request
from helpers.json_utility import load_test_data
from steps.common_api_steps import set_unique_date


@then('The response body of "POST" "/workflow/api/v1/workflows/compute/denied_claims_remediation" should contain success message with Execution ID')
def verify_post_denied_claims_remediation_success(context):
    json_response = context.denied_claims_remediation_response
    assert "answer" in json_response and "Denied claims remediation pipeline started" in json_response["answer"], \
        ("Success message is not found or does not match in the response of "
         "POST /workflow/api/v1/workflows/compute/denied_claims_remediation.")
    assert "execution_id" in json_response["answer"], \
        ("execution_id is not found in the response of "
         "POST /workflow/api/v1/workflows/compute/denied_claims_remediation.")


@then('A "GET" request to the endpoint "/data/api/v1/data/indices/executions/docs/<execution_id>" with valid Execution ID should return status code 200 and response body should contain execution for "denied_claims_remediation" workflow with proper Organization ID')
def verify_denied_claims_remediation_execution_in_main_executions_docs(context):
    json_response = context.get_execution_details_response
    assert "properties" in json_response, \
        ("properties is not found in the response of "
         "GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint")
    execution_properties = json_response["properties"]
    assert execution_properties.get("pipeline_name") == "denied_claims_remediation", \
        ("pipeline_name property of the execution from response of "
         "GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint does not match.")
    assert execution_properties.get("organization_id") == context.organization_id, \
        ("organization_id property of the execution from response of "
         "GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint does not match with "
         "the Organization ID used in the request body of "
         "POST /workflow/api/v1/workflows/compute/denied_claims_remediation endpoint.")


@then('A "POST" request to the endpoint "/data/api/v1/data/indices/claim_processing/search" with valid Organization ID should return status code 200 and response body should contain at least 1 record')
def verify_claim_processing_docs_for_the_claims_pulled(context):
    json_response = context.claim_processing_response
    assert "hits" in json_response and "hits" in json_response["hits"] and len(json_response["hits"]["hits"]) > 0, \
        ("hits with hits array is not found in the response of POST /data/api/v1/data/indices/claim_processing/search "
         "endpoint for Organization ID: {}".format(context.organization_id))


@then('A "POST" request to the endpoint "/data/api/v1/data/indices/master_schema/search" with valid Organization ID should return status code 200 and response body should contain data for at least 1 claim')
def verify_master_schema_docs_for_the_claims_pulled(context):
    json_response = context.master_schema_response
    assert ("hits" in json_response and "hits" in json_response["hits"]
            and len(json_response["hits"]["hits"]) > 0), \
        ("hits with hits array is not found in the response of POST /data/api/v1/data/indices/master_schema/search "
         "endpoint for Organization ID: {}".format(context.organization_id))


@then('A "POST" request to the endpoint "/data/api/v1/data/indices/claims/search" with valid Organization ID should return status code 200 and response body should contain data for at least 1 claim and the claim should have KPI objects')
def verify_claims_docs_for_the_claims_pulled(context):
    json_response = context.claims_index_response
    claim_data = json_response["hits"]["hits"][0].get("_source", {})
    assert claim_data, "Claim data is not found in the first hit of the response of POST "
    "/data/api/v1/data/indices/claims/search endpoint"
    claim_id = claim_data["id"]
    assert "write_off_ratio" in claim_data and claim_data["write_off_ratio"] is not None, \
        ('Response of "POST" "/data/api/v1/data/indices/claims/search" endpoint does not '
         'contain "write_off_ratio" field for claim id {}').format(claim_id)
    assert "accounts_receivable" in claim_data and claim_data["accounts_receivable"] is not None, \
        ('Response of "POST" "/data/api/v1/data/indices/claims/search" endpoint does not '
         'contain "accounts_receivable" field for claim id {}').format(claim_id)
    assert "revenue_recollection_rate" in claim_data and claim_data["revenue_recollection_rate"] is not None, \
        ('Response of "POST" "/data/api/v1/data/indices/claims/search" endpoint does not '
         'contain "revenue_recollection_rate" field for claim id {}').format(claim_id)
    assert "service_totals" in claim_data and claim_data["service_totals"] is not None, \
        ('Response of "POST" "/data/api/v1/data/indices/claims/search" endpoint does not '
         'contain "service_totals" field for claim id {}').format(claim_id)
    assert ("potential_amount" in claim_data["service_totals"] and
            claim_data["service_totals"]["potential_amount"] is not None), \
        ('Response of "POST" "/data/api/v1/data/indices/claims/search" endpoint does not '
         'contain "potential_amount" field under "service_totals" for claim id {}').format(claim_id)


@when('A "GET" request to the endpoint "/data/api/v1/data/indices/claims/docs/<doc_id>" with valid Claim ID')
def send_get_claim_details_request(context):
    assert context.pulled_claim_backend_id and context.pulled_claim_backend_id is not None, \
        ("Backend claim ID of the claim pulled by the the POST "
         "/api/v1/executor/denied_claims/enqueue/<org_id> endpoint is not found.")
    claim_backend_id = context.pulled_claim_backend_id
    send_request(context=context, end_point_name="/data/api/v1/data/indices/claims/docs/{}".format(claim_backend_id),
                 http_method="GET")


@then('The response body of "GET" "/data/api/v1/data/indices/claims/docs/<doc_id>" endpoint should contain KPI objects for claim pulled by the POST /api/v1/executor/denied_claims/enqueue/<org_id> endpoint')
def verify_kpi_objects_in_claim_docs_response(context):
    assert context.pulled_claim_id and context.pulled_claim_id is not None, \
        ("Claim ID of the claim pulled by the the POST "
         "/api/v1/executor/denied_claims/enqueue/<org_id> endpoint is not found.")
    claim_id = context.pulled_claim_id
    json_response = context.response_json
    assert "properties" in json_response, \
        ("properties is not found in the response of GET /data/api/v1/data/indices/claims/docs/<doc_id> endpoint "
         "for claim pulled by the POST /api/v1/executor/denied_claims/enqueue/<org_id> endpoint")
    claim_data = json_response.get("properties")
    assert "write_off_ratio" in claim_data and claim_data["write_off_ratio"] is not None, \
        ('Response of "GET" "/data/api/v1/data/indices/claims/docs/<doc_id>" endpoint does not '
         'contain "write_off_ratio" field for claim id {}').format(claim_id)
    assert "accounts_receivable" in claim_data and claim_data["accounts_receivable"] is not None, \
        ('Response of "GET" "/data/api/v1/data/indices/claims/docs/<doc_id>" endpoint does not '
         'contain "accounts_receivable" field for claim id {}').format(claim_id)
    assert "revenue_recollection_rate" in claim_data and claim_data["revenue_recollection_rate"] is not None, \
        ('Response of "GET" "/data/api/v1/data/indices/claims/docs/<doc_id>" endpoint does not '
         'contain "revenue_recollection_rate" field for claim id {}').format(claim_id)
    assert "service_totals" in claim_data and claim_data["service_totals"] is not None, \
        ('Response of "GET" "/data/api/v1/data/indices/claims/docs/<doc_id>" endpoint does not '
         'contain "service_totals" field for claim id {}').format(claim_id)
    assert ("potential_amount" in claim_data["service_totals"] and
            claim_data["service_totals"]["potential_amount"] is not None), \
        ('Response of "GET" "/data/api/v1/data/indices/claims/docs/<doc_id>" endpoint does not '
         'contain "potential_amount" field under "service_totals" for claim id {}').format(claim_id)


@when('I send a "POST" request to the endpoint "/claim/api/v1/claims/<claim_id>/notes" with valid Claim ID')
def send_post_claim_notes_request_success(context):
    assert context.pulled_claim_id and context.pulled_claim_id is not None, \
        ("Claim ID of the claim pulled by the the POST "
         "/api/v1/executor/denied_claims/enqueue/<org_id> endpoint is not found.")
    claim_id = context.pulled_claim_id
    json_data = load_test_data(test_data_dir="claim_service",
                               json_file_name="post_claim_notes_request_mock_data.json")
    json_data["connectionId"] = context.connection_id
    json_data = set_unique_date(json_data)
    send_request(context=context, end_point_name="/claim/api/v1/claims/{}/notes".format(claim_id),
                 json_payload=json_data, http_method="POST")


@then('The response body of "POST" "/claim/api/v1/claims/<claim_id>/notes" should contain success message')
def verify_post_claim_notes_success(context):
    context.execute_steps('then The response body of "POST" "/claim/api/v1/claims/<claim_id>/notes" should contain ' \
                          'data specified in "{}" json file in the "claim_service" directory'
                          .format("post_claim_notes_response_success.json"))


@then('And The response body of "GET" "/data/api/v1/data/indices/plan_mappings/docs" should matched with the schema')
def validate_get_plan_mappings_schema(context):
    context.execute_steps('Then The response body of "GET" "/data/api/v1/data/indices/plan_mappings/docs" should ' \
                          'matched with the schema "{}" json file in the "gateway_service" directory'
                          .format("get_plan_mappings_response_schema.json"))


@when('I send a "POST" request to the endpoint "/data/api/v1/data/indices/master_schema/search" with proper Organization ID')
def send_post_master_schema_search_request(context):
    json_data = load_test_data(test_data_dir="gateway_service",
                               json_file_name="get_master_schema_by_organization_id.json")
    json_data["query"]["term"]["org_id"] = context.organization_id
    send_request(context=context, end_point_name="/data/api/v1/data/indices/master_schema/search",
                 json_payload=json_data, http_method="POST")


@then('And The response body of "POST" "/data/api/v1/data/indices/master_schema/search" should contain "policy_bot_enrichment" for each records')
def verify_policy_bot_enrichment_in_master_schema_search_response(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"]) > 0), \
        ("hits with hits list is not found in the response of POST /data/api/v1/data/indices/master_schema/search "
         "endpoint for Organization ID: {}".format(context.organization_id))
    for hit in json_response["hits"]["hits"]:
        claim_data = hit.get("_source", {})
        assert "policy_bot_enrichment" in claim_data, \
            ('Response of "POST" "/data/api/v1/data/indices/master_schema/search" endpoint does not contain '
             '"policy_bot_enrichment" field in the data for Organization ID: {}').format(context.organization_id)


@when('I send a "POST" request to the endpoint "/data/api/v1/data/indices/execution_steps/search" with valid Organization ID and "plan_mapping_bridge" as component name')
def send_post_execution_steps_search_request_with_plan_mapping_bridge_component(context):
    json_data = load_test_data(
        test_data_dir="gateway_service",
        json_file_name="get_execution_steps_by_organization_id_plan_mapping_bridge_component.json")
    for query in json_data["query"]["bool"]["must"]:
        if "term" in query and "organization_id.keyword" in query["term"]:
            query["term"]["organization_id.keyword"] = context.organization_id
    send_request(context=context, end_point_name="/data/api/v1/data/indices/execution_steps/search",
                 json_payload=json_data, http_method="POST")


@then('And The response body of "POST" "/data/api/v1/data/indices/execution_steps/search" should contain at-least 1 record with "plan_mapping_bridge" in the component name field')
def verify_plan_mapping_bridge_component_in_execution_steps_search_response(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"])) > 0, \
        ("hits with hits list is not found in the response of POST /data/api/v1/data/indices/execution_steps/search "
         "endpoint for Organization ID: {}".format(context.organization_id))
    found_plan_mapping_bridge_component = False
    for hit in json_response["hits"]["hits"]:
        execution_step_data = hit.get("_source", {})
        if ("component_name" in execution_step_data and execution_step_data["component_name"]
                and execution_step_data.get("component_name", "").lower() == "plan_mapping_bridge"):
            found_plan_mapping_bridge_component = True
            break
    assert found_plan_mapping_bridge_component, \
        ('Response of "POST" "/data/api/v1/data/indices/execution_steps/search" endpoint does not contain any record '
         'with "plan_mapping_bridge" as component name for Organization ID: {}').format(context.organization_id)


@when('I send a "POST" request to the endpoint "/data/api/v1/data/indices/claims/search" with proper Organization ID')
def send_post_claims_index_search_request(context):
    json_data = load_test_data(test_data_dir="gateway_service",
                               json_file_name="get_claims_by_organization_id.json")
    json_data["query"]["term"]["organization_id"] = context.organization_id
    send_request(context=context, end_point_name="/data/api/v1/data/indices/claims/search",
                 json_payload=json_data, http_method="POST")


@then('The response body of "POST" "/data/api/v1/data/indices/claims/search" should have service lines')
def validate_service_lines_claims(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and isinstance(json_response["hits"]["hits"], list)
            and len(json_response["hits"]["hits"])) > 0, \
        ("hits with hits list is not found in the response of POST /data/api/v1/data/indices/claims/search "
         "endpoint for Organization ID: {}".format(context.organization_id))
    context.global_variables["claims_services_id_mapping"] = defaultdict(list)
    for hit in json_response["hits"]["hits"]:
        claim_data = hit.get("_source", {})
        claim_id = claim_data.get("id", "N/A")
        assert ("services" in claim_data and isinstance(claim_data["services"], list) and
                len(claim_data["services"]) > 0), \
            ('Response of "POST" "/data/api/v1/data/indices/claims/search" endpoint does not contain "services" '
             'field with list of service lines for claim id {}').format(claim_id)
        for service in claim_data["services"]:
            assert ("id" in service and service["id"] is not None), \
                ('A service line in the "services" list of claim id {} does not contain "id" field or it is '
                 'null').format(claim_id)
            context.global_variables["claims_services_id_mapping"][claim_id].append(service["id"])


@when('I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_services/search" with proper Organization ID')
def get_claim_services_request(context):
    json_data = load_test_data(test_data_dir="gateway_service",
                               json_file_name="get_claim_services_by_organization_id.json")
    json_data["query"]["term"]["organization_id"] = context.organization_id
    send_request(context=context, end_point_name="/data/api/v1/data/indices/claim_services/search",
                 json_payload=json_data, http_method="POST")


@then('The response body of "POST" "/data/api/v1/data/indices/claim_services/search" should have the total number of service documents same as the total number of service lines generated for claims of the organization')
def validate_service_documents_claims(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"])) > 0, \
        ("hits with hits list is not found in the response of POST /data/api/v1/data/indices/claim_services/search "
         "endpoint for Organization ID: {}".format(context.organization_id))
    total_service_documents = len(json_response["hits"]["hits"])
    total_service_lines = sum(len(service_ids) for service_ids in
                              context.global_variables["claims_services_id_mapping"].values())
    assert total_service_documents == total_service_lines, \
        ("The total number of service documents ({}) does not match the total number of service lines ({}) "
         "for Organization ID: {}".format(total_service_documents, total_service_lines, context.organization_id))


@then('And The response body of "POST" "/data/api/v1/data/indices/claim_services/search" should contain service document for each service lines of each claims pulled in the claims index so far')
def validate_service_documents_for_each_service_line_claims(context):
    json_response = context.response_json
    claim_id_service_id_set = set()
    for hit in json_response["hits"]["hits"]:
        service_data = hit.get("_source", {})
        service_id = service_data.get("id", None)
        claim_id = service_data.get("claim_id", None)
        assert service_id is not None and claim_id is not None, \
            ('A service document in the response of "POST" "/data/api/v1/data/indices/claim_services/search" '
             'endpoint does not contain "id" or "claim_id" field or any of them is null')
        claim_id_service_id_set.add((claim_id, service_id))
    for claim_id, service_ids in context.global_variables["claims_services_id_mapping"].items():
        for service_id in service_ids:
            assert (claim_id, service_id) in claim_id_service_id_set, \
                ('Service document with id {} for claim id {} is not found in the response of "POST" '
                 '"/data/api/v1/data/indices/claim_services/search" endpoint').format(service_id, claim_id)


@then('And The response body of "POST" "/data/api/v1/data/indices/claim_services/search" should matched with the schema')
def validate_claim_services_search_schema(context):
    context.execute_steps('Then The response body of "POST" "/data/api/v1/data/indices/claim_services/search" ' \
                          'should matched with the schema "{0}" json file in the "gateway_service" directory'
                          .format("get_claim_services_response_schema.json"))


@then('The response body of "POST" "/data/api/v1/data/indices/claims/search" should have encounters')
def validate_encounters_claims(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"])) > 0, \
        ("hits with hits list is not found in the response of POST /data/api/v1/data/indices/claims/search "
         "endpoint for Organization ID: {}".format(context.organization_id))
    context.global_variables["claims_encounters_id_mapping"] = {}
    for hit in json_response["hits"]["hits"]:
        claim_data = hit.get("_source", {})
        claim_id = claim_data.get("id", "N/A")
        assert "encounter" in claim_data and isinstance(claim_data["encounter"], dict), \
            ('Response of "POST" "/data/api/v1/data/indices/claims/search" endpoint does not contain "encounter" '
             'field for claim id {}').format(claim_id)
        assert ("id" in claim_data["encounter"] and claim_data["encounter"]["id"] is not None), \
            ('An encounter of claim id {} does not contain "id" field or it is '
             'null').format(claim_id)
        context.global_variables["claims_encounters_id_mapping"][claim_id] = claim_data["encounter"]["id"]


@when('I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_encounters/search" with proper Organization ID')
def get_claim_encounters_request(context):
    json_data = load_test_data(test_data_dir="gateway_service",
                               json_file_name="get_claim_encounters_by_organization_id.json")
    json_data["query"]["term"]["organization_id"] = context.organization_id
    send_request(context=context, end_point_name="/data/api/v1/data/indices/claim_encounters/search",
                 json_payload=json_data, http_method="POST")


@then('The response body of "POST" "/data/api/v1/data/indices/claim_encounters/search" should have the total number of encounter documents same as the the total number of encounters generated for claims of the organization')
def validate_encounter_documents_claims(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"])) > 0, \
        ("hits with hits list is not found in the response of POST /data/api/v1/data/indices/claim_encounters/search "
         "endpoint for Organization ID: {}".format(context.organization_id))
    total_encounter_documents = len(json_response["hits"]["hits"])
    total_encounters = len(context.global_variables["claims_encounters_id_mapping"].values())
    assert total_encounter_documents == total_encounters, \
        ("The total number of encounter documents ({}) does not match the total number of encounters ({}) "
         "for Organization ID: {}".format(total_encounter_documents, total_encounters, context.organization_id))


@then('And The response body of "POST" "/data/api/v1/data/indices/claim_encounters/search" should contain encounter document for each claims pulled in the claims index so far')
def validate_encounter_documents_for_each_claims(context):
    json_response = context.response_json
    claim_id_encounter_id_set = set()
    for hit in json_response["hits"]["hits"]:
        encounter_data = hit.get("_source", {})
        encounter_id = encounter_data.get("id", None)
        claim_id = encounter_data.get("claim_id", None)
        assert encounter_id is not None and claim_id is not None, \
            ('An encounter document in the response of "POST" "/data/api/v1/data/indices/claim_encounters/search" '
             'endpoint does not contain "id" or "claim_id" field or any of them is null')
        claim_id_encounter_id_set.add((claim_id, encounter_id))
    for claim_id, encounter_id in context.global_variables["claims_encounters_id_mapping"].items():
        assert (claim_id, encounter_id) in claim_id_encounter_id_set, \
            ('Encounter document with id {} for claim id {} is not found in the response of "POST" '
             '"/data/api/v1/data/indices/claim_encounters/search" endpoint').format(encounter_id, claim_id)


@then('And The response body of "POST" "/data/api/v1/data/indices/claim_encounters/search" should matched with the schema')
def validate_claim_encounters_search_schema(context):
    context.execute_steps('Then The response body of "POST" "/data/api/v1/data/indices/claim_encounters/search" ' \
                          'should matched with the schema "{0}" json file in the "gateway_service" directory'
                          .format("get_claim_encounters_response_schema.json"))


@then('The response body of "POST" "/data/api/v1/data/indices/executions/search" should have only 1 execution record')
def validate_execution_by_organization_id_response(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"])) == 1, \
        ("hits with hits list is not found in the response of POST /data/api/v1/data/indices/executions/search "
         "endpoint for Organization ID: {}".format(context.organization_id))


@then('The response body of "GET" "/api/v1/executions/<execution_id>" should contain proper Execution ID and Organization ID')
def validate_execution_details_by_execution_id_response(context):
    execution_details = context.get_execution_details_by_execution_id_response
    assert ("id" in execution_details and execution_details["id"]
            and execution_details["id"] == context.execution_id), \
        ('Response of GET /api/v1/executions/<execution_id> endpoint does not contain "id" field or '
         'it is does not have proper value')
    assert ("organization_id" in execution_details and execution_details["organization_id"]
            and execution_details["organization_id"] == context.organization_id), \
        ('Response of GET /api/v1/executions/<execution_id> endpoint does not contain "organization_id" field or '
         'it is does not have proper value')


@then('The response body of "GET" "/api/v1/executions/<execution_id>" should contain a "{parameter}" parameter with non-empty value')
def validate_parameter_in_execution_details_response(context, parameter):
    execution_details = context.get_execution_details_by_execution_id_response
    assert execution_details.get(parameter), \
        ('Response of GET /api/v1/executions/<execution_id> endpoint does not contain "{}" field or '
         'it is empty').format(parameter)


@then('The response body of "GET" "/api/v1/executions/<execution_id>/steps" should contain proper Execution ID and Organization ID for each steps created so far')
def validate_execution_steps_response(context):
    execution_steps_details = context.get_execution_steps_by_execution_id_response
    assert isinstance(execution_steps_details, list) and len(execution_steps_details), \
        ("Response of GET /api/v1/executions/<execution_id>/steps endpoint returns empty list for "
         "the valid execution ID.")
    for execution_step_details in execution_steps_details:
        assert execution_step_details.get("id"), \
            ('Response of GET /api/v1/executions/<execution_id>/steps endpoint does not contain "id" field or '
             'it is empty')
        assert ("execution_id" in execution_step_details and execution_step_details["execution_id"]
                and execution_step_details["execution_id"] == context.execution_id), \
            ('Response of GET /api/v1/executions/<execution_id>/steps endpoint does not contain "execution_id" field '
             'or it is does not have proper value')
        assert ("organization_id" in execution_step_details and execution_step_details["organization_id"]
                and execution_step_details["organization_id"] == context.organization_id), \
            ('Response of GET /api/v1/executions/<execution_id>/steps endpoint does not contain "organization_id" field '
             'or it is does not have proper value')


@then('The response body of "GET" "/api/v1/executions/<execution_id>/steps/<step_id>" should contain proper Execution ID and Organization ID')
def validate_execution_step_details_response(context):
    execution_step_details = context.get_execution_step_details_response
    assert (execution_step_details.get("id")), \
        ('Response of GET /api/v1/executions/<execution_id>/steps/<step_id> endpoint does not contain "id" field or '
         'it is empty')
    assert ("execution_id" in execution_step_details and execution_step_details["execution_id"]
            and execution_step_details["execution_id"] == context.execution_id), \
        ('Response of GET /api/v1/executions/<execution_id>/steps/<step_id> endpoint does not contain '
         '"execution_id" field or it is does not have proper value')
    assert ("organization_id" in execution_step_details and execution_step_details["organization_id"]
            and execution_step_details["organization_id"] == context.organization_id), \
        ('Response of GET /api/v1/executions/<execution_id>/steps/<step_id> endpoint does not contain '
         '"organization_id" field or it is does not have proper value')


@then('The response body of "GET" "/api/v1/executions/<execution_id>/steps/<step_id>" should contain a "{parameter}" parameter with non-empty value')
def validate_parameter_in_step_details_response(context, parameter):
    execution_step_details = context.get_execution_step_details_response
    assert execution_step_details.get(parameter), \
        ('Response of GET /api/v1/executions/<execution_id>/steps/<step_id> endpoint does not contain "{}" field or '
         'it is empty').format(parameter)


@then('The response body of "GET" "/api/v1/executions/<execution_id>/steps/<claim_guid>" should contain a "{parameter}" parameter with non-empty value for each steps')
def validate_parameter_in_step_details_by_claim_guid_response(context, parameter):
    execution_step_details_by_claim_guid = context.get_execution_step_details_by_claim_id_response
    for execution_step_details in execution_step_details_by_claim_guid:
        assert (execution_step_details.get("id")), \
            ('Response of GET /api/v1/executions/<execution_id>/steps/<claim_guid> endpoint does not contain "id" field '
             'or it is empty')
        assert execution_step_details.get(parameter), \
            ('Response of GET /api/v1/executions/<execution_id>/steps/<claim_guid> endpoint does not contain "{}" field '
             'or it is empty').format(parameter)


@then('The response body of "POST" "/data/api/v1/data/indices/executions/search" should have "{parameter}" parameter with non-empty value')
def validate_execution_start_time_parameter(context, parameter):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"])) == 1, \
        ("hits with hits list is not found in the response of POST /data/api/v1/data/indices/executions/search "
         "endpoint for Organization ID: {}".format(context.organization_id))
    execution_details = json_response["hits"]["hits"][0].get("_source", {})
    assert parameter in execution_details and execution_details[parameter] and isinstance(execution_details[parameter], str), \
        "Parameter '{}' is not found or is empty in the execution details".format(parameter)


@then('The response body of "POST" "/data/api/v1/data/indices/executions/search" should contain "organization_id" parameter with proper value')
def validate_organization_id_parameter_in_execution_search_response(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"])) == 1, \
        ("hits with hits list is not found in the response of POST /data/api/v1/data/indices/executions/search "
         "endpoint for Organization ID: {}".format(context.organization_id))
    execution_details = json_response["hits"]["hits"][0].get("_source", {})
    assert ("organization_id" in execution_details and
            execution_details["organization_id"] == context.organization_id), \
        "Parameter 'organization_id' is not found or does not match the expected value in the execution details"


@then('The response body of "POST" "/data/api/v1/data/indices/execution_steps/search" should have "{parameter}" parameter with non-empty value for each execution steps')
def validate_parameter_in_execution_steps_search_response(context, parameter):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"])) > 0, \
        ("hits with hits list is not found in the response of POST /data/api/v1/data/indices/execution_steps/search "
         "endpoint for Organization ID: {}".format(context.organization_id))
    for hit in json_response["hits"]["hits"]:
        execution_step_details = hit.get("_source", {})
        assert (parameter in execution_step_details and execution_step_details[parameter] and
                isinstance(execution_step_details[parameter], str)), \
            ('Parameter "{}" is not found or is empty in an execution step details in the response of '
             'POST /data/api/v1/data/indices/execution_steps/search endpoint').format(parameter)


@then('The response body of "POST" "/data/api/v1/data/indices/execution_steps/search" should contain "execution_id" and "organization_id" parameters with proper values for each steps')
def validate_execution_id_and_organization_id_in_execution_steps_search_response(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"])) > 0, \
        ("hits with hits list is not found in the response of POST /data/api/v1/data/indices/execution_steps/search "
         "endpoint for Organization ID: {}".format(context.organization_id))
    for hit in json_response["hits"]["hits"]:
        execution_step_details = hit.get("_source", {})
        assert ("execution_id" in execution_step_details and execution_step_details["execution_id"]
                and execution_step_details["execution_id"] == context.execution_id), \
            ('Parameter "execution_id" is not found or does not match the expected value in an execution step details '
             'in the response of POST /data/api/v1/data/indices/execution_steps/search endpoint')
        assert ("organization_id" in execution_step_details and execution_step_details["organization_id"]
                and execution_step_details["organization_id"] == context.organization_id), \
            ('Parameter "organization_id" is not found or does not match the expected value in an execution step details '
             'in the response of POST /data/api/v1/data/indices/execution_steps/search endpoint')


@then('The response body of "POST" "/data/api/v1/data/indices/master_schema/search" should contain "policy_bot_enrichment" and "policy_bot_enrichment_timestamp" properties for each records')
def validate_policy_enrichment_properties_master_schema(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"]) > 0), \
        ("hits with hits list is not found in the response of POST /data/api/v1/data/indices/master_schema/search "
         "endpoint for Organization ID: {}".format(context.organization_id))
    for hit in json_response["hits"]["hits"]:
        claim_data = hit.get("_source", {})
        assert "policy_bot_enrichment" in claim_data, \
            ('Response of "POST" "/data/api/v1/data/indices/master_schema/search" endpoint does not contain '
             '"policy_bot_enrichment" field in the data for Organization ID: {}').format(context.organization_id)
        assert claim_data.get("policy_bot_enrichment_timestamp"), \
            ('Response of "POST" "/data/api/v1/data/indices/master_schema/search" endpoint does not contain '
             '"policy_bot_enrichment_timestamp" field or it is empty in the data for Organization ID: {}'
             .format(context.organization_id))
        if claim_data["policy_bot_enrichment"]:
            policy_bot_enrichment_details = claim_data["policy_bot_enrichment"]
            for policy_bot_enrichment_data in policy_bot_enrichment_details:
                assert "line_reference_id" in policy_bot_enrichment_data, \
                    ('Response of "POST" "/data/api/v1/data/indices/master_schema/search" endpoint does not contain '
                     '"line_reference_id" for the "policy_bot_enrichment" property in the data for Organization ID: {}'
                     .format(context.organization_id))
                assert "cpt" in policy_bot_enrichment_data, \
                    ('Response of "POST" "/data/api/v1/data/indices/master_schema/search" endpoint does not contain '
                     '"cpt" for the "policy_bot_enrichment" property in the data for Organization ID: {}'
                     .format(context.organization_id))
                assert "payer" in policy_bot_enrichment_data, \
                    ('Response of "POST" "/data/api/v1/data/indices/master_schema/search" endpoint does not contain '
                     '"payer" for the "policy_bot_enrichment" property in the data for Organization ID: {}'
                     .format(context.organization_id))
                assert "plan" in policy_bot_enrichment_data, \
                    ('Response of "POST" "/data/api/v1/data/indices/master_schema/search" endpoint does not contain '
                     '"plan" for the "policy_bot_enrichment" property in the data for Organization ID: {}'
                     .format(context.organization_id))
                assert "relevant_policies" in policy_bot_enrichment_data, \
                    ('Response of "POST" "/data/api/v1/data/indices/master_schema/search" endpoint does not contain '
                     '"relevant_policies" for the "policy_bot_enrichment" property in the data for Organization ID: {}'
                     .format(context.organization_id))


@then('The response body of "POST" "/data/api/v1/data/indices/execution_steps/search" should contain atleast one step with "policy_enrichment" component and status field')
def validate_policy_enrichment_object_exist_in_execution_steps(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"]) > 0), \
        ("hits with hits list is not found in the response of POST /data/api/v1/data/indices/master_schema/search "
         "endpoint for Organization ID: {}".format(context.organization_id))
    found_policy_enrichment_component = False
    for hit in json_response["hits"]["hits"]:
        execution_step_data = hit.get("_source", {})
        if ("component_name" in execution_step_data and execution_step_data["component_name"]
                and execution_step_data.get("component_name", "").lower() == "policy_enrichment"):
            found_policy_enrichment_component = True
            assert execution_step_data.get("status"), \
                ('Response of "POST" "/data/api/v1/data/indices/execution_steps/search" endpoint does not contain '
                 '"status" field or it is empty for a record with "policy_enrichment" as component name for '
                 'Organization ID: {}').format(context.organization_id)
            break
    assert found_policy_enrichment_component, \
        ('Response of "POST" "/data/api/v1/data/indices/execution_steps/search" endpoint does not contain any record '
         'with "policy_enrichment" as component name for Organization ID: {}'.format(context.organization_id))


@then('The response body should contain enhanced_recommendation with recommended_icd10_codes object for each services for the claims pulled so far')
def verify_enhanced_recommendation_in_claims_search_response(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"]) > 0), \
        ("hits with hits list is not found in the response of POST /data/api/v1/data/indices/claims/search "
         "endpoint for Organization ID: {}".format(context.organization_id))
    for hit in json_response["hits"]["hits"]:
        claim_data = hit.get("_source", {})
        assert claim_data.get("services"), \
            ('Response of "POST" "/data/api/v1/data/indices/claims/search" endpoint does not contain '
             'services in the data for Organization ID: {}'.format(context.organization_id))
        for claim_service_data in claim_data["services"]:
            assert claim_service_data.get("recommendation"), \
                ('Response of "POST" "/data/api/v1/data/indices/claims/search" endpoint does not contain '
                 'recommendation for the claim services in the data for Organization ID: {}'
                 .format(context.organization_id))
            assert ("enhanced_recommendation" in claim_service_data["recommendation"] and
                    claim_service_data["recommendation"]["enhanced_recommendation"]), \
                ('Response of "POST" "/data/api/v1/data/indices/claims/search" endpoint does not contain '
                 'enhanced_recommendation for the claim services in the data for Organization ID: {}'
                 .format(context.organization_id))
            assert "recommended_icd10_codes" in claim_service_data["recommendation"]["enhanced_recommendation"], \
                ('Response of "POST" "/data/api/v1/data/indices/claims/search" endpoint does not contain '
                 'recommended_icd10_codes in enhanced_recommendation for the claims services in the data for '
                 'Organization ID: {}'.format(context.organization_id))


@then('The response body of "POST" "/data/api/v1/data/indices/execution_steps/search" should contain atleast one step with "icd10_analysis" component and status field')
def validate_icd10_analysis_object_exist_in_execution_steps(context):
    json_response = context.response_json
    assert ("hits" in json_response and "hits" in json_response["hits"] and
            isinstance(json_response["hits"]["hits"], list) and len(json_response["hits"]["hits"]) > 0), \
        ("hits with hits list is not found in the response of POST /data/api/v1/data/indices/master_schema/search "
         "endpoint for Organization ID: {}".format(context.organization_id))
    found_icd10_analysis_component = False
    for hit in json_response["hits"]["hits"]:
        execution_step_data = hit.get("_source", {})
        if ("component_name" in execution_step_data and execution_step_data["component_name"]
                and execution_step_data.get("component_name", "").lower() == "icd10_analysis"):
            found_icd10_analysis_component = True
            assert execution_step_data.get("status"), \
                ('Response of "POST" "/data/api/v1/data/indices/execution_steps/search" endpoint does not contain '
                 '"status" field or it is empty for a record with "icd10_analysis" as component name for '
                 'Organization ID: {}').format(context.organization_id)
            break
    assert found_icd10_analysis_component, \
        ('Response of "POST" "/data/api/v1/data/indices/execution_steps/search" endpoint does not contain any record '
         'with "icd10_analysis" as component name for Organization ID: {}'.format(context.organization_id))
