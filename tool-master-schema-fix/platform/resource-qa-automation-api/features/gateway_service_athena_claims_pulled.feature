@service.ai.gateway @athenahealth @pull_athena_claims_denied_claims_enqueue_organization_id_endpoint @retry_on_failure @beta
Feature: API Tests for Gateway Service endpoints to validate the Athena Claims pulled by the POST /api/v1/executor/denied_claims/enqueue/<org_id> endpoint and other related functionalities. This includes scenarios which require actual claims data to be present in the environment. 
# Note : The @pull_athena_claims_denied_claims_enqueue_organization_id_endpoint fixture pulls Athena claim(s) into the system, so it may take more than 5 minutes to execute and validate all the steps. Please avoid running the test cases in this file too frequently.

  @AI-14610
  Scenario: Verify that the execution created by the POST /api/v1/executor/denied_claims/enqueue/<org_id> endpoint is set to the running status when the claim pulling process starts
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/executions/docs/<execution_id>" with proper Execution ID
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/executions/docs/<execution_id>" should "status" parameter with "running" value

  @AI-14561 @AI-14610
  Scenario: Verify that the Athena claims pulled in claim_processing index when calling the POST /api/v1/executor/denied_claims/enqueue/<org_id> endpoint for an Organization with Athena connection
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_processing/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claim_processing/search" should contain at least 1 record
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_processing/search" with proper Organization ID and Claim ID
    Then The response status code should be "200"
    And The claim_processing record for Athena claim has "master_schema_success" parameter inside "processing_result" object with "true" value
    And The claim_processing record for Athena claim has "final_status" parameter inside "processing_result" object with "completed" value

  @AI-14562 @AI-14611
  Scenario: Verify that the Athena claims pulled in master_schema index when calling the POST /api/v1/executor/denied_claims/enqueue/<org_id> endpoint for an Organization with Athena connection
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/master_schema/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/master_schema/search" should contain at least 1 record

  @AI-14611
  Scenario: Verify that document is present in master_schema index for each claims pulled in the claims index
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/master_schema/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/master_schema/search" should contain documents for each claims pulled in the claims index

  @AI-14612
  Scenario: Verify that the Athena claims pulled in claims index when calling the POST /api/v1/executor/denied_claims/enqueue/<org_id> endpoint for an Organization with Athena connection
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claims/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should contain at least 1 record

  @AI-14627
  Scenario: Verify that execution is created on calling the POST /api/v1/executor/denied_claims/enqueue/<org_id> endpoint for an Organization with Athena connection
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/executions/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/executions/search" should contain at least 1 record

  @AI-14629
  Scenario: Verify that execution steps are created on calling the POST /api/v1/executor/denied_claims/enqueue/<org_id> endpoint for an Organization with Athena connection
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/execution_steps/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/execution_steps/search" should contain at least 1 record

  @AI-14636
  Scenario: Verify that the POST /data/api/v1/data/indices/claim_services/search endpoint returns service document for claims pulled in the claims index for an Organization with Athena connection
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claims/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should have service lines
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_services/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claim_services/search" should have the total number of service documents same as the total number of service lines generated for claims of the organization
    And And The response body of "POST" "/data/api/v1/data/indices/claim_services/search" should contain service document for each service lines of each claims pulled in the claims index so far
    And And The response body of "POST" "/data/api/v1/data/indices/claim_services/search" should matched with the schema

  @AI-14637
  # Bug : AI-14882 : Claim_service details [recommendations,denial_codes,carc,rarc] are missing
  Scenario: Verify that the POST /data/api/v1/data/indices/claim_encounters/search endpoint returns encounter document for claims pulled in the claims index for an Organization with Athena connection
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claims/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should have encounters
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_encounters/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claim_encounters/search" should have the total number of encounter documents same as the the total number of encounters generated for claims of the organization
    And And The response body of "POST" "/data/api/v1/data/indices/claim_encounters/search" should contain encounter document for each claims pulled in the claims index so far
    And And The response body of "POST" "/data/api/v1/data/indices/claim_encounters/search" should contain "service_count", "service_totals", "denied_services_count" and "denial_code_items" parameters
    And And The response body of "POST" "/data/api/v1/data/indices/claim_encounters/search" should matched with the schema

  @AI-14639 @AI-14710
  # Bug : AI-14882 : Claim_service details [recommendations,denial_codes,carc,rarc] are missing
  Scenario: Verify that recommandation and enhanced recommndations are generated for the claims pulled in the claims index for an Organization with Athena connection
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claims/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should have recommendation for each claims pulled in the claims index
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should have recommendation and enhanced recommendation for each services of claims pulled in the claims index

  @AI-14726
  Scenario: Verify that POST /claim/api/v1/claims/<claim_id>/notes endpoint returns status code 400 when a request is sent with ID of an Athena claim
    When I send a "POST" request to the endpoint "/claim/api/v1/claims/<claim_id>/notes" with valid Claim ID
    Then The response status code should be "400"
    And The response body of "POST" "/claim/api/v1/claims/<claim_id>/notes" should validation message for Athena claim ID
