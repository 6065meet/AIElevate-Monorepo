@ai.claim.service
Feature: API Tests for Claim Service

  Scenario Outline: Verify that POST /api/v1/claims/<claim_id>/notes endpoint returns status code 422 when a request is sent with invalid payload
    When I send a "POST" request to the endpoint "/api/v1/claims/<claim_id>/notes" with "<scenario_type>" in the payload
    Then The response status code should be "422"
    And The response body of "POST" "/api/v1/claims/<claim_id>/notes" should contain error message for "<scenario_type>" in the payload

    @AI-6642
    Examples:
      | scenario_type |
      | no data       |

    @AI-8134
    Examples:
      | scenario_type                               |
      | missing mandatory properties of noteContent |
    
    @AI-8135
    Examples:
      | scenario_type                     |
      | incorrect data type of properties |

    @AI-6650
    Examples:
      | scenario_type                       |
      | date properties in incorrect format |

  @AI-8133
  Scenario: Verify that POST /api/v1/claims/<claim_id>/notes endpoint returns status code 503 when a request is sent with invalid Connection ID
    When I send a "POST" request to the endpoint "/api/v1/claims/<claim_id>/notes" with invalid Connection ID in the payload
    Then The response status code should be "503"
    And The response body of "POST" "/api/v1/claims/<claim_id>/notes" should contain error message for invalid Connection ID in the payload


  @AI-6646 @create_claim_notes_enabled_organization
  Scenario: Verify that POST /api/v1/claims/<claim_id>/notes endpoint returns status code 404 when a request is sent with non-existent Claim ID
    When I send a "POST" request to the endpoint "/api/v1/claims/<claim_id>/notes" with non-existent Claim ID
    Then The response status code should be "404"
    And The response body of "POST" "/api/v1/claims/<claim_id>/notes" should contain error message for the non-existent Claim ID

  @AI-6641 @sanity
  Scenario: Verify that POST /api/v1/claims/<claim_id>/notes endpoint returns status code 201 when a request is sent with valid Claim ID
    Given I have claims
    When I send a "POST" request to the endpoint "/api/v1/claims/<claim_id>/notes" with valid Claim ID
    Then The response status code should be "201"
    And The response body of "POST" "/api/v1/claims/<claim_id>/notes" should contain success message

  @sanity
  Scenario: Verify that the /health endpoint of the Claim Service returns status code 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/health"
    Then The response status code should be "200"
    And The response body of "GET" "/health" should contain a field "status" with value "Healthy"
