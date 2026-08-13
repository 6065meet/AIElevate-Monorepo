@service.ai.executor @retry_on_failure
Feature: API Tests for the Executor Service

  @sanity
  Scenario: Verify that the /health endpoint of the Workflow Service returns status code 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/health"
    Then The response status code should be "200"
    And The response body of "GET" "/health" should contain a field "status" with value "ok"

  @beta @AI-11505 @AI-11509 @organization_with_execution
  # Moved test cases involving execution to the Beta pipeline.
  # Reason: On the Dev tenant, execution creation is taking significantly longer even after interrupting the current execution and cleaning up the queue.
  # This delay may be due to the large number of organizations present on the Dev tenant.
  Scenario: Verify that the POST /api/v1/executions/interrupt endpoint returns status code 200 when a request is sent with valid Execution ID and force parameter set to True
    When I send a "POST" request to the endpoint "/api/v1/executions/interrupt" with valid Execution ID and force parameter with "True" value
    Then The response status code should be "200"
    And The response body of "POST" "/api/v1/executions/interrupt" should contain success message for the forced interrupt

  @beta @AI-11509 @organization_with_execution
  # Moved test cases involving execution to the Beta pipeline.
  # Reason: On the Dev tenant, execution creation is taking significantly longer even after interrupting the current execution and cleaning up the queue.
  # This delay may be due to the large number of organizations present on the Dev tenant.
  Scenario: Verify that the POST /api/v1/executions/interrupt endpoint returns status code 200 when a request is sent with valid Execution ID and force parameter set to False
    When I send a "POST" request to the endpoint "/api/v1/executions/interrupt" with valid Execution ID and force parameter with "False" value
    Then The response status code should be "200"
    And The response body of "POST" "/api/v1/executions/interrupt" should contain success message for the non-forced interrupt

  @intensive @AI-11517
  Scenario Outline: Verify that the POST /api/v1/executions/interrupt endpoint returns status code 422 when a request is sent with empty payload
    When I send a "POST" request to the endpoint "/api/v1/executions/interrupt" with "<scenario_type>" in the payload
    Then The response status code should be "422"
    And The response body of "POST" "/api/v1/executions/interrupt" should contain validation message for "<scenario_type>" in the payload

    Examples:
      | scenario_type                            |
      | no data                                  |
      | incorrect type of document_body property |

  @AI-11517
  Scenario: Verify that the POST /api/v1/executions/interrupt endpoint returns status code 404 when a request is sent with invalid Execution ID
    When I send a "POST" request to the endpoint "/api/v1/executions/interrupt" with "non existent Execution ID" in the payload
    Then The response status code should be "404"
    And The response body of "POST" "/api/v1/executions/interrupt" should contain validation message for "non existent Execution ID" in the payload

  @AI-11579
  Scenario: Verify that the GET /api/v1/executions/<execution_id> endpoint returns status code 404 when a request is sent with non-existent Execution ID
    When I send a "GET" request to the endpoint "/api/v1/executions/<execution_id>" with non-existent Execution ID
    Then The response status code should be "404"
    And The response body of "GET" "/api/v1/executions/<execution_id>" should contain validation message for non existent Execution ID in the payload

  @intensive @AI-11583
  Scenario Outline: Verify that the GET /api/v1/executions/<execution_id>/steps/<step_id> endpoint returns status code 404 when a request is sent with non-existent IDs
    When I send a "GET" request to the endpoint "/api/v1/executions/<execution_id>/steps/<step_id>" with non-existent "<scenario_type>" in the request
    Then The response status code should be "404"
    And The response body of "GET" "/api/v1/executions/<execution_id>/steps/<step_id>" should contain validation message for "<scenario_type>" in the payload

    @organization_with_execution
    Examples:
    | scenario_type                               |
    | Valid Execution ID and non-existent Step ID |
    | non-existent Execution ID and valid Step ID |

    Examples:
    | scenario_type                                      |
    | non-existent Execution ID and non-existent Step ID |

  @AI-12035
  Scenario: Verify that the GET /api/v1/executions/steps/<claim_guid> endpoint returns status code 404 when a request is sent with non-existent Claim GUID
    When I send a "GET" request to the endpoint "/api/v1/executions/steps/<claim_guid>" with non-existent Claim GUID
    Then The response status code should be "200"
    And The response body of "GET" "/api/v1/executions/steps/<claim_guid>" should contain empty array

  @beta @AI-11599 @organization_with_restarted_execution
  # Moved test cases involving execution to the Beta pipeline.
  # Reason: On the Dev tenant, execution creation is taking significantly longer even after interrupting the current execution and cleaning up the queue.
  # This delay may be due to the large number of organizations present on the Dev tenant.
  Scenario: Verify that the GET /api/v1/executions endpoint returns interrupted and restarted executions
    When I send a "GET" request to the endpoint "/api/v1/executions?page=1&page_size=100&sort_by=start_time&sort_direction=desc&size=100"
    Then The response status code should be "200"
    And The response body of "GET" "/api/v1/executions" should contain ID of an interrupted execution with status parameter
    And The response body of "GET" "/api/v1/executions" should contain ID of a restarted execution with status parameter
    And The execution IDs of interrupted execution and restarted execution should be different in the response of  "GET /api/v1/executions" endpoint
