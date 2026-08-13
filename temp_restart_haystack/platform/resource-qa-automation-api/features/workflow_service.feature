@service.ai.workflow
Feature: API Tests for Workflow Service

  @sanity
  Scenario: Verify that the /health endpoint of the Workflow Service returns status code 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/health"
    Then The response status code should be "200"
    And The response body of "GET" "/health" should contain a field "status" with value "Healthy"
