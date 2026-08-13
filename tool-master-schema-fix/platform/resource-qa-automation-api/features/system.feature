@retry_on_failure
Feature: API Tests for System

  @sanity @AI-1528
  Scenario: Verify that the /health API returns status code 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/health"
    Then The response status code should be "200"
    And The response body of "GET" "/health" should matched with the schema
    And The response body of "GET" "/health" should contain the key "status" with value "healthy"
    And The response body of "GET" "/health" should contain the key "service" with value "service-ux-api-webapp"
    And The response body of "GET" "/health" should contain the key "uptime" with a valid timestamp value
