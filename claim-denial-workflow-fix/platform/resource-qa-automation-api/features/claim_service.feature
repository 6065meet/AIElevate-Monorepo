@ai.claim.service
Feature: API Tests for Claim Service

  Scenario Outline: Verify that POST /api/v1/claims/<claim_id>/notes endpoint returns status code 422 when a request is sent with invalid payload
    When I send a "POST" request to the endpoint "/api/v1/claims/<claim_id>/notes" with "<scenario_type>" in the payload
    Then The "POST" "/api/v1/claims/<claim_id>/notes" endpoint should return code "422"
    And The response body of "POST" "/api/v1/claims/<claim_id>/notes" should contain error message for "<scenario_type>" in the payload

    @AI-6642
    Examples:
      | scenario_type                               |
      | no data                                     |
      | missing mandatory properties of noteContent |
    
    @AI-6650
    Examples:
      | scenario_type                       |
      | incorrect data type of properties   |
      | date properties in incorrect format |
