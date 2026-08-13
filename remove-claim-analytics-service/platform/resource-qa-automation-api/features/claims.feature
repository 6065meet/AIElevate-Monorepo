@claims_exist_in_application
Feature: API Tests for Claims
  
  Scenario Outline: Verify that the POST /claims endpoint returns status code 400 when a request is sent with incorrect payload
    When I send a "POST" request to the endpoint "/claims" with "<scenario_type>" in the payload
    Then The "POST" "/claims" endpoint should return code "400"
    And The response body of "POST" "/claims" should contain error message for "<scenario_type>" in the payload

    @AI-6142
    Examples:
      | scenario_type                |
      | incorrect sorting field name |

    @AI-6143
    Examples:
      | scenario_type           |
      | incorrect sorting order |

    @AI-6651
    Examples:
      | scenario_type                      |
      | incorrect data types of properties |
      | incorrect values                   |
      | incorrect values for terms filter  |
      | missing mandatory properties       |

  @beta @AI-6286
  # Bug : AI-10371 : GET /claims/{id} API is throwing 500 error for the non-existent claim ID instead of 404
  Scenario: Verify that the GET /claims/<claim_id> endpoint returns status code 404 when a request is sent with a non-existent Claim ID
    When I send a "GET" request to the endpoint "/claims/123456789"
    Then The "GET" "/claims/<claim_id>" endpoint should return code "404"
    And The response body of "GET" "/claims/<claim_id>" should contain error message for non-existent Claim ID

  @AI-5917 @get_claim_id_es
  Scenario: Verify that the GET /claims/<claim_id> endpoint returns status code 200 when a request is sent with valid Claim ID
    Given I have claims
    When I send a "GET" request to the endpoint "/claims/<claim_id>" with valid Claim ID
    Then The "GET" "/claims/<claim_id>" endpoint should return code "200"
    And The response body of "GET" "/claims/<claim_id>" should contain ID of claim
    And The response body of "GET" "/claims/<claim_id>" should matched with the schema

  @AI-6648
  Scenario Outline: Verify that the POST /claims endpoint returns claims as per the string supplied in the search property
    Given I have claims
    When I send a "POST" request to the endpoint "/claims" with search property having "<scenario_type>" in the payload
    Then The "POST" "/claims" endpoint should return code "200"
    And Any of the claims retuned by "POST" "/claims" endpoint should match the search criteria "<scenario_type>" supplied in the payload
    
    Examples:
      | scenario_type                            |
      | only wildcard character                  |
      | claim ID                                 |
      | partial claim ID                         |
      | claim ID with wildcard character         |
      | patient ID                               |
      | partial patient ID                       |
      | patient ID with wildcard character       |
      | encounter ID                             |
      | partial encounter ID                     |
      | encounter ID with wildcard character     |
      | denial code                              |
      | partial denial code                      |
      | denial code with wildcard character      |
      | denial code in lower case                |
      | first name                               |
      | partial first name                       |
      | first name with wildcard character       |
      | first name in upper case                 |
      | first name in lower case                 |
      | last name                                |
      | partial last name                        |
      | last name with wildcard character        |
      | last name in upper case                  |
      | last name in lower case                  |
      | payer name                               |
      | partial payer name                       |
      | payer name with wildcard character       |
      | payer name in upper case                 |
      | payer name in lower case                 |
      | status                                   |
      | partial status                           |
      | status with wildcard character           |
      | status in upper case                     |
      | with sort and organization ID properties |

  @beta @AI-6141
  # Bug : AI-10196 : [Test Tenant] Claims are not sorted properly by potential amount
  Scenario Outline: Verify that the POST /claims endpoint returns sorted claims as per the string supplied in the sort property
    Given I have claims
    When I send a "POST" request to the endpoint "/claims" with sort property having "<scenario_type>" in the "<order>" in the payload
    Then The "POST" "/claims" endpoint should return code "200"
    And The claims retuned by "POST" "/claims" endpoint should be sorted by the "<scenario_type>" sort criteria in the "<order>" as supplied in the payload

    Examples:
      | scenario_type      | order      |
      | claim ID           | ascending  |
      | claim ID           | descending |
      | encounter ID       | ascending  |
      | encounter ID       | descending |
      | patient ID         | ascending  |
      | patient ID         | descending |
      | patient name       | ascending  |
      | patient name       | descending |
      | payer name         | ascending  |
      | payer name         | descending |
      | potential amount   | ascending  |
      | potential amount   | descending |
      | claim last updated | ascending  |
      | claim last updated | descending |
      | claim status       | ascending  |
      | claim status       | descending |
