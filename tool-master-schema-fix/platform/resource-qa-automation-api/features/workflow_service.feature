@service.ai.workflow @retry_on_failure
Feature: API Tests for Workflow Service

  @sanity
  Scenario: Verify that the /health endpoint of the Workflow Service returns status code 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/health"
    Then The response status code should be "200"
    And The response body of "GET" "/health" should contain a field "status" with value "Healthy"

  @beta @wait_till_build_corpus_ready @AI-12460
  # Moved test cases involving execution to the Beta pipeline.
  # Reason: On the Dev tenant, execution creation is taking significantly longer even after interrupting the current execution and cleaning up the queue.
  # This delay may be due to the large number of organizations present on the Dev tenant.
  Scenario: Verify that the POST /api/v1/workflows/compute/build_corpus endpoint returns status code 200 when a request is sent with fetch limit 1
    Then A "POST" request to the endpoint "/api/v1/workflows/compute/build_corpus" with fetch limit "1" should respond with status code "200" and success message with execution ID in response body

  @beta @AI-11545 @organization_with_wait_for_interrupted_execution
  # Moved test cases involving execution to the Beta pipeline.
  # Reason: On the Dev tenant, execution creation is taking significantly longer even after interrupting the current execution and cleaning up the queue.
  # This delay may be due to the large number of organizations present on the Dev tenant.
  Scenario: Verify that the POST /api/v1/executions/resume endpoint returns status code 200 when a request is sent with valid Execution ID
    When I send a "POST" request to the endpoint "/api/v1/executions/resume" with valid Execution ID
    Then The response status code should be "200"
    And The response body of "POST" "/api/v1/executions/resume" should contain success message

  @intensive @AI-11554
  Scenario Outline: Verify that the POST /api/v1/executions/resume endpoint returns status code 422 when a request is sent with empty payload
    When I send a "POST" request to the endpoint "/api/v1/executions/resume" with "<scenario_type>" in the payload
    Then The response status code should be "422"
    And The response body of "POST" "/api/v1/executions/resume" should contain validation message for "<scenario_type>" in the payload

    Examples:
      | scenario_type                            |
      | no data                                  |
      | incorrect type of document_body property |

  @AI-11554
  Scenario: Verify that the POST /api/v1/executions/resume returns status code 404 when a request is sent with invalid Execution ID
    When I send a "POST" request to the endpoint "/api/v1/executions/resume" with "non existent Execution ID" in the payload
    Then The response status code should be "404"
    And The response body of "POST" "/api/v1/executions/resume" should contain validation message for "non existent Execution ID" in the payload

  @beta @AI-11592 @organization_with_wait_for_interrupted_execution
  # Moved test cases involving execution to the Beta pipeline.
  # Reason: On the Dev tenant, execution creation is taking significantly longer even after interrupting the current execution and cleaning up the queue.
  # This delay may be due to the large number of organizations present on the Dev tenant.
  Scenario: Verify that the POST /api/v1/executions/<execution_id>/restart endpoint returns status code 200 when a request is sent with valid Execution ID
    When I send a "POST" request to the endpoint "/api/v1/executions/<execution_id>/restart" with valid Execution ID
    Then The response status code should be "200"
    And The response body of "POST" "/api/v1/executions/<execution_id>/restart" should contain success message

  @AI-11593
  Scenario: Verify that the POST /api/v1/executions/<execution_id>/restart returns status code 404 when a request is sent with invalid Execution ID
    When I send a "POST" request to the endpoint "/api/v1/executions/<execution_id>/restart" with "non existent Execution ID" in the payload
    Then The response status code should be "404"
    And The response body of "POST" "/api/v1/executions/<execution_id>/restart" should contain validation message for "non existent Execution ID" in the payload

  @beta @AI-14786 @wait_till_icd_ready
  Scenario: Verify that the POST /api/v1/workflows/compute/icd10_collection endpoint returns status code 200 when a request is sent current year for the fiscal_year parameter 
    Then A "POST" request to the endpoint "/api/v1/workflows/compute/icd10_collection" with fiscal_year as current year should respond with status code "200" and success message with execution ID in response body
