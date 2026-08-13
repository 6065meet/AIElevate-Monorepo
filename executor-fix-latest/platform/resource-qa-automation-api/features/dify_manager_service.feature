@service.ai.dify.manager
Feature: API Tests for Dify Manager Service
  
  @beta @AI-6912
  Scenario: Verify that the GET /api/v1/activities/claims/<claim_id> endpoint returns status code 200 when a request is sent with valid Claim ID
    Given I have claims
    When I send a "GET" request to the endpoint "/api/v1/activities/claims/<claim_id>" with valid Claim ID
    Then The "GET" "/api/v1/activities/<claim_id>" endpoint should return code "200"
    And The response body of "GET" "/api/v1/activities/<claim_id>" should contain ID of claim
    And The response body of "GET" "/api/v1/activities/<claim_id>" should matched with the schema

  @beta @AI-6700
  Scenario: Verify that the GET /api/v1/activities/claims/<claim_id> endpoint returns status code 404 when a request is sent with a non-existent Claim ID
    When I send a "GET" request to the endpoint "/api/v1/activities/claims/12345678"
    Then The "GET" "/api/v1/activities/<claim_id>" endpoint should return code "404"
    And The response body of "GET" "/api/v1/activities/<claim_id>" should contain error message for non-existent Claim ID
