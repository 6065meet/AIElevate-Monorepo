@service.ai.llm @retry_on_failure
Feature: API Tests for LLM Service

  @sanity
  Scenario: Verify that the /health endpoint of the LLM Service returns status code 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/health"
    Then The response status code should be "200"
    And The response body of "GET" "/health" should contain a field "status" with value "Healthy"

  @AI-12284
  Scenario: Verify that GET /metrics endpoint returns status code 200 and llm_throttle_adaptive_cap in the response 
    When I send a "GET" request to the endpoint "/metrics"
    Then The response status code should be "200"
    And The response body of "GET" "/metrics" should contain "llm_throttle_adaptive_cap" parameter

  @AI-12285
  Scenario: Verify that GET /throttle/status endpoint returns status code 200 and throttle parameters in the response 
    When I send a "GET" request to the endpoint "/throttle/status"
    Then The response status code should be "200"
    And The response body of "GET" "/throttle/status" should contain "state" parameter
    And The response body of "GET" "/throttle/status" should contain "current_cap" parameter
    And The response body of "GET" "/throttle/status" should contain "seconds_until_recovery" parameter
