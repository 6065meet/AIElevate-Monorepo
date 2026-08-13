@service.ai.gateway @pulled_claim_denied_claims_enqueue_organization_id_endpoint @retry_on_failure @beta
Feature: API Tests for Gateway Service endpoints to validate the Claims pulled by the POST /api/v1/executor/denied_claims/enqueue/<org_id> endpoint and other related functionalities. This includes scenarios which require actual claims data to be present in the environment. 
# Note : The @pulled_claim_denied_claims_enqueue_organization_id_endpoint fixture pulls claim(s) into the system, so it may take more than 5 minutes to execute and validate all the steps. Please avoid running the test cases in this file too frequently.

  @AI-11402 @AI-11406 @AI-11407 @AI-9600 @AI-9601 @AI-11526
  Scenario: Verify that the claim pull process is triggered when calling the POST /api/v1/executor/denied_claims/enqueue/<org_id> endpoint and the claims stored in ES with KPI values
    Then A "GET" request to the endpoint "/data/api/v1/data/indices/executions/docs/<execution_id>" with valid Execution ID should return status code 200 and response body should contain execution for "denied_claims_remediation" workflow with proper Organization ID
    And A "POST" request to the endpoint "/data/api/v1/data/indices/claim_processing/search" with valid Organization ID should return status code 200 and response body should contain at least 1 record
    And A "POST" request to the endpoint "/data/api/v1/data/indices/master_schema/search" with valid Organization ID should return status code 200 and response body should contain data for at least 1 claim
    And A "POST" request to the endpoint "/data/api/v1/data/indices/claims/search" with valid Organization ID should return status code 200 and response body should contain data for at least 1 claim and the claim should have KPI objects
    When A "GET" request to the endpoint "/data/api/v1/data/indices/claims/docs/<doc_id>" with valid Claim ID
    Then The response status code should be "200" 
    And The response body of "GET" "/data/api/v1/data/indices/claims/docs/<doc_id>" endpoint should contain KPI objects for claim pulled by the POST /api/v1/executor/denied_claims/enqueue/<org_id> endpoint

  @AI-6640
  Scenario: Verify that POST /claim/api/v1/claims/<claim_id>/notes endpoint returns status code 201 when a request is sent with valid Claim ID
    When I send a "POST" request to the endpoint "/claim/api/v1/claims/<claim_id>/notes" with valid Claim ID
    Then The response status code should be "201"
    And The response body of "POST" "/claim/api/v1/claims/<claim_id>/notes" should contain success message
   
  @AI-12480
  Scenario: Verify that the /data/api/v1/data/indices/plan_mappings/docs endpoint returns status code 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/plan_mappings/docs"
    Then The response status code should be "200"
    And And The response body of "GET" "/data/api/v1/data/indices/plan_mappings/docs" should matched with the schema

  @AI-12482
  Scenario: Verify that the POST /data/api/v1/data/indices/master_schema/search endpoint returns policy_bot_enrichment in the response body when a request is sent with valid Organization ID
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/master_schema/search" with proper Organization ID
    Then The response status code should be "200"
    And And The response body of "POST" "/data/api/v1/data/indices/master_schema/search" should contain "policy_bot_enrichment" for each records

  @AI-12484
  Scenario: Verify that the POST /data/api/v1/data/indices/execution_steps/search endpoint returns plan_mapping_bridge in the response body when a request is sent with valid Organization ID and "plan_mapping_bridge" as component name
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/execution_steps/search" with valid Organization ID and "plan_mapping_bridge" as component name
    Then The response status code should be "200"
    And And The response body of "POST" "/data/api/v1/data/indices/execution_steps/search" should contain at-least 1 record with "plan_mapping_bridge" in the component name field

  @AI-13182 @AI-13183
  Scenario: Verify that the POST /data/api/v1/data/indices/claim_services/search endpoint returns service document for claims pulled in the claims index
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claims/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should have service lines
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_services/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claim_services/search" should have the total number of service documents same as the total number of service lines generated for claims of the organization
    And And The response body of "POST" "/data/api/v1/data/indices/claim_services/search" should contain service document for each service lines of each claims pulled in the claims index so far
    And And The response body of "POST" "/data/api/v1/data/indices/claim_services/search" should matched with the schema

  @AI-13182 @AI-13188
  Scenario: Verify that the POST /data/api/v1/data/indices/claim_encounters/search endpoint returns encounter document for claims pulled in the claims index
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claims/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should have encounters
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_encounters/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claim_encounters/search" should have the total number of encounter documents same as the the total number of encounters generated for claims of the organization
    And And The response body of "POST" "/data/api/v1/data/indices/claim_encounters/search" should contain encounter document for each claims pulled in the claims index so far
    And And The response body of "POST" "/data/api/v1/data/indices/claim_encounters/search" should matched with the schema

  @AI-11578
  Scenario: Verify that "POST" "/data/api/v1/data/indices/executions/search" endpoint returns exactly one execution record if claims have been pulled only once when the request is submitted with a proper Organization ID
  When I send a "POST" request to the endpoint "/data/api/v1/data/indices/executions/search" with proper Organization ID
  Then The response status code should be "200"
  And The response body of "POST" "/data/api/v1/data/indices/executions/search" should have only 1 execution record

  @AI-11579
  Scenario: Verify that the GET /api/v1/executions/<execution_id> endpoint returns status code 200 with Execution ID, status and start_time in the response when a request is sent with valid Execution ID
    Then The response body of "GET" "/api/v1/executions/<execution_id>" should contain proper Execution ID and Organization ID
    And The response body of "GET" "/api/v1/executions/<execution_id>" should contain a "status" parameter with non-empty value
    And The response body of "GET" "/api/v1/executions/<execution_id>" should contain a "start_time" parameter with non-empty value

  @AI-11580
  Scenario: Verify that the GET /api/v1/executions/<execution_id>/steps endpoint returns status code 200 with correct Execution ID for each steps returned in the response when a request is sent with valid Execution ID
    Then The response body of "GET" "/api/v1/executions/<execution_id>/steps" should contain proper Execution ID and Organization ID for each steps created so far

  @AI-11583
  Scenario: Verify that the GET /api/v1/executions/<execution_id>/steps/<step_id> endpoint returns status code 200 with Execution ID, status and timestamp in the response when a request is sent with valid Execution ID and Step ID
    Then The response body of "GET" "/api/v1/executions/<execution_id>/steps/<step_id>" should contain proper Execution ID and Organization ID
    And The response body of "GET" "/api/v1/executions/<execution_id>/steps/<step_id>" should contain a "status" parameter with non-empty value
    And The response body of "GET" "/api/v1/executions/<execution_id>/steps/<step_id>" should contain a "timestamp" parameter with non-empty value

  @AI-11583
  Scenario: Verify that the GET /api/v1/executions/<execution_id>/steps/<claim_guid> endpoint returns status code 200 with Execution ID, status and timestamp in the response when a request is sent with valid Claim GUID
    Then The response body of "GET" "/api/v1/executions/<execution_id>/steps/<claim_guid>" should contain a "execution_id" parameter with non-empty value for each steps
    And The response body of "GET" "/api/v1/executions/<execution_id>/steps/<claim_guid>" should contain a "status" parameter with non-empty value for each steps
    And The response body of "GET" "/api/v1/executions/<execution_id>/steps/<claim_guid>" should contain a "timestamp" parameter with non-empty value for each steps

  @AI-11098
  Scenario: Verify that "POST" "/data/api/v1/data/indices/executions/search" endpoint returns one execution with start_time for the execution if claim pulling was initiated only once
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/executions/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/executions/search" should have "start_time" parameter with non-empty value

  @AI-11099
  Scenario: Verify that "POST" "/data/api/v1/data/indices/executions/search" endpoint returns "organization_id" parameters with proper value
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/executions/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/executions/search" should contain "organization_id" parameter with proper value

 @AI-11099
  Scenario: Verify that "POST" "/data/api/v1/data/indices/execution_steps/search" endpoint returns "organization_id" parameters with proper value
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/execution_steps/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/execution_steps/search" should contain "execution_id" and "organization_id" parameters with proper values for each steps
    And The response body of "POST" "/data/api/v1/data/indices/execution_steps/search" should have "timestamp" parameter with non-empty value for each execution steps

  @AI-12005
  Scenario: Verify that the POST /data/api/v1/data/indices/master_schema/search endpoint returns policy_bot_enrichment with nested fields in the response
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/master_schema/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/master_schema/search" should contain "policy_bot_enrichment" and "policy_bot_enrichment_timestamp" properties for each records
  
  @AI-12006
  Scenario: Verify that the POST /data/api/v1/data/indices/execution_steps/search endpoint returns policy_enrichment component and status field in the response
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/execution_steps/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/execution_steps/search" should contain atleast one step with "policy_enrichment" component and status field

  @AI-12763
  Scenario: Verify that the POST /data/api/v1/data/indices/claims/search endpoint returns enhanced_recommendation with recommended_icd10_codes object for claims pulled so far
   When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claims/search" with proper Organization ID
   Then The response status code should be "200"
   And The response body should contain enhanced_recommendation with recommended_icd10_codes object for each services for the claims pulled so far

  @AI-12765
  Scenario: Verify that the POST /data/api/v1/data/indices/execution_steps/search endpoint returns icd10_analysis component and status field in the response
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/execution_steps/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/execution_steps/search" should contain atleast one step with "icd10_analysis" component and status field
