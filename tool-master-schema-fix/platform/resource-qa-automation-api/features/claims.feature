@retry_on_failure
Feature: API Tests for Claims

  @intensive
  Scenario Outline: Verify that the POST /claims endpoint returns status code 400 when a request is sent with incorrect payload
    When I send a "POST" request to the endpoint "/claims" with "<scenario_type>" in the payload
    Then The response status code should be "400"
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
      | missing mandatory properties       |
    
    @AI-10432
    # Bug : AI-10413 : POST /claims/filter-options API throws error code 500 for potentialAmount - Fixed
    Examples:
      | scenario_type                     |
      | incorrect values for terms filter |
      | incorrect values for range filter |

  @AI-8301 @organization_with_mock_claims
  Scenario Outline: Verify that the POST /claims endpoint filters claims as per claimFilters property
    Given I have mock claims
    When I send a "POST" request to the endpoint "/claims" with claimFilters TERMS property having "<term_type>" and RANGE property with potentialAmount in the payload
    Then The response status code should be "200"
    And The claims retuned by "POST" "/claims" endpoint should be filtered by the "<term_type>" and potentialAmount supplied in the payload

    Examples:
      | term_type    |
      | patient name |
      | payer        |
      | claim status |
      | patient ID   |
      | claim ID     |
      | encounter ID |
      | denial code  |

  @AI-8218 @organization_with_mock_claims
  Scenario: Verify that the POST /claims endpoint filters claims as per claimFilters property with patient first name and last name
    Given I have mock claims
    When I send a "POST" request to the endpoint "/claims" with claimFilters TERMS property having "patient first name and last name" in the payload
    Then The response status code should be "200"
    And The claims retuned by "POST" "/claims" endpoint should be filtered by the "patient first name and last name" supplied in the payload
  
  @AI-6286
  # Bug : AI-10371 : GET /claims/{id} API is throwing 500 error for the non-existent claim ID instead of 404 - Fixed
  Scenario: Verify that the GET /claims/<claim_id> endpoint returns status code 404 when a request is sent with a non-existent Claim ID
    When I send a "GET" request to the endpoint "/claims/123456789"
    Then The response status code should be "404"
    And The response body of "GET" "/claims/<claim_id>" should contain error message for non-existent Claim ID

  @AI-5917 @organization_with_mock_claims
  Scenario: Verify that the GET /claims/<claim_id> endpoint returns status code 200 when a request is sent with valid Claim ID
    Given I have mock claims
    When I send a "GET" request to the endpoint "/claims/<claim_id>" with valid Claim ID
    Then The response status code should be "200"
    And The response body of "GET" "/claims/<claim_id>" should contain ID of claim
    And The response body of "GET" "/claims/<claim_id>" should matched with the schema

  @AI-6648 @organization_with_mock_claims
  Scenario Outline: Verify that the POST /claims endpoint returns claims as per the string supplied in the search property
    Given I have mock claims
    When I send a "POST" request to the endpoint "/claims" with search property having "<scenario_type>" in the payload
    Then The response status code should be "200"
    And Any of the claims retuned by "POST" "/claims" endpoint should match the search criteria "<scenario_type>" supplied in the payload
    
    Examples:
      | scenario_type      |
      | claim ID           |
      | patient ID         |
      | encounter ID       |
      | denial code        |
      | first name         |
      | last name          |
      | payer name         |
      | status             |
      | with sort property |

    @intensive
    Examples:
      | scenario_type                        |
      | only wildcard character              |
      | partial claim ID                     |
      | claim ID with wildcard character     |
      | partial patient ID                   |
      | patient ID with wildcard character   |
      | partial encounter ID                 |
      | encounter ID with wildcard character |
      | partial denial code                  |
      | denial code with wildcard character  |
      | denial code in lower case            |
      | partial first name                   |
      | first name with wildcard character   |
      | first name in upper case             |
      | first name in lower case             |
      | partial last name                    |
      | last name with wildcard character    |
      | last name in upper case              |
      | last name in lower case              |
      | partial payer name                   |
      | payer name with wildcard character   |
      | payer name in upper case             |
      | payer name in lower case             |
      | partial status                       |
      | status with wildcard character       |
      | status in upper case                 |

  @AI-6141 @organization_with_mock_claims
  # Bug : AI-10196 : [Test Tenant] Claims are not sorted properly by potential amount - Fixed
  Scenario Outline: Verify that the POST /claims endpoint returns sorted claims as per the string supplied in the sort property
    Given I have mock claims
    When I send a "POST" request to the endpoint "/claims" with sort property having "<scenario_type>" in the "<order>" in the payload
    Then The response status code should be "200"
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

  @AI-10308 @create_claim_notes_enabled_organization @beta
  # This test requires actual NextGen claim exists in the environment OR needs mock agent logs for the mock claims.
  # Bug : AI-11789 : AI Agent logs are not displayed in Claims Details modal (for few claims) - Fixed
  Scenario: Verify that GET /claims/logs/<claim_id> endpoint returns status code 200 when a request is sent with valid Claim ID
    Given I have claims
    When I send a "GET" request to the endpoint "/claims/logs/<claim_id>" with valid Claim ID
    Then The response status code should be "200"
    And The response body of "GET" "/claims/logs/<claim_id>" should matched with the schema
    And The response body of "GET" "/claims/logs/<claim_id>" should contain ID of claim
    And The response body of "GET" "/claims/logs/<claim_id>" should contain "timestamp" property with a valid timestamp value

  @AI-10332
  # Bug : AI-10371 : [Test Tenant] GET /claims/{id} API is throwing 500 error for the non-existent claim ID instead of 404 - Fixed
  Scenario: Verify that GET /claims/logs/<claim_id> endpoint returns status code 400 when a request is sent with invalid Claim ID parameter
    When I send a "GET" request to the endpoint "/claims/logs/abc"
    Then The response status code should be "404"
    And The response body of "GET" "/claims/logs/<claim_id>" should contain error message for the invalid Claim ID parameter

  @AI-10333
  Scenario: Verify that GET /claims/logs/<claim_id> endpoint returns status code 404 when a request is sent with non-existent Claim ID parameter
    When I send a "GET" request to the endpoint "/claims/logs/123456789"
    Then The response status code should be "404"
    And The response body of "GET" "/claims/logs/<claim_id>" should contain error message for the non-existent Claim ID parameter

  @AI-10310 @organization_with_mock_claims
  Scenario Outline: Verify that the POST /claims/feedback endpoint returns status code 200 when a request is sent with valid payload
    Given I have mock claims
    When I send a "POST" request to the endpoint "/claims/feedback" with valid payload with "<feedback_type>" feedback type
    Then The response status code should be "200"
    And The response body of "POST" "/claims/feedback" should contain success message

    Examples:
      | feedback_type |
      | up            |
      | down          |

  @intensive
  Scenario Outline: Verify that the POST /claims/feedback endpoint returns status code 400 when a request is sent with incorrect payload
    When I send a "POST" request to the endpoint "/claims/feedback" with "<scenario_type>" in the payload
    Then The response status code should be "400"
    And The response body of "POST" "/claims/feedback" should contain error message for "<scenario_type>" in the payload

    @AI-10337
    Examples:
      | scenario_type                            |
      | no data                                  |
      | incorrect data types of properties       |
      | incorrect value of feedbackType property |
    
    @AI-10338
    Examples:
      | scenario_type                            |
      | missing comment property                 |
      | incorrect data types of comment property |

  @AI-10433 @organization_with_mock_claims @intensive
  # Bug : AI-10434 : Non-existing ClaimID and orgId/organizationIds are accepted in POST /claims/feedback and POST /claims/filter-options endpoints - Fixed
  Scenario Outline: Verify that the POST /claims/feedback endpoint returns status code 404 when a request is sent with non-existent ID n the payload
    Given I have mock claims
    When I send a "POST" request to the endpoint "/claims/feedback" with non-existent "<entity_id>" in the payload
    Then The response status code should be "404"
    And The response body of "POST" "/claims/feedback" should contain error message for non-existent "<entity_id>" in the payload

    Examples:
      | entity_id       |
      | Organization ID |
      | Claim ID        |
	  
  @AI-10309 @organization_with_mock_claims
  Scenario: Verify that GET /claims/<claim_id>/edi/download endpoint returns status code 200 when a GET request is sent with valid Claim ID
    Given I have mock claims
    When I send a "GET" request to the endpoint "/claims/<claim_id>/edi/download" with valid Claim ID
    Then The response status code should be "200"
    And The response header "Content-Type" of "GET" "/claims/<claim_id>/edi/download" should have "edi" in the value
    And The response header "Content-Disposition" of "GET" "/claims/<claim_id>/edi/download" should have "attachment" in the value
    And The response header "Content-Disposition" of "GET" "/claims/<claim_id>/edi/download" should have "filename" with "Claim_<claim_id>.edi" value
    And The response body of "GET" "/claims/<claim_id>/edi/download" should contain non-empty content

  @AI-10335
  # Bug : AI-10371 : [Test Tenant] GET /claims/{id} API is throwing 500 error for the non-existent claim ID instead of 404 - Fixed
  Scenario: Verify that GET /claims/<claim_id>/edi/download endpoint returns status code 404 when a GET request is sent with non-existent Claim ID
    When I send a "GET" request to the endpoint "/claims/123456789/edi/download"
    Then The response status code should be "404"
    And The response body of "GET" "/claims/<claim_id>/edi/download" should contain error message for the non-existent Claim ID parameter

  @intensive @AI-10427
  # Bug : AI-10434 : Non-existing ClaimID and orgId/organizationIds are accepted in POST /claims/feedback and POST /claims/filter-options endpoints - Fixed
  Scenario Outline: Verify that the POST /claims/filter-options endpoint returns status code 400 when a request is sent with incorrect payload
    When I send a "POST" request to the endpoint "/claims/filter-options" with "<scenario_type>" in the payload
    Then The response status code should be "400"
    And The response body of "POST" "/claims/filter-options" should contain error message for "<scenario_type>" in the payload

    Examples:
      | scenario_type                      |
      | no data                            |
      | incorrect data types of properties |
      | incorrect value of field property  |

  @AI-10427 @organization_with_mock_claims
  Scenario: Verify that POST /claims/filter-options endpoint returns status code 200 with empty array in response when a request is sent with non-existent Organization ID parameter
    Given I have mock claims
    When I send a "POST" request to the endpoint "/claims/filter-options" with non-existent Organization ID in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/claims/filter-options" should contain empty array for non-existent Organization ID

  @AI-10603 @organization_with_mock_claims @sanity
  Scenario: Verify that POST /claims endpoint filters claims by the Organization ID
    Given I have mock claims
    When I send a "POST" request to the endpoint "/claims" with Organization ID in the payload
    Then The response status code should be "200"
    And The claims returned by "POST" "/claims" API should contain the supplied Organization ID

  @AI-10603 @organization_with_mock_claims
  Scenario: Verify that POST /claims/filter-options endpoint returns filter-options on supplying payload with Organization ID
    Given I have mock claims
    When I send a "POST" request to the endpoint "/claims/filter-options" with Organization ID in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/claims/filter-options" API should contain filter options

  @AI-8296 @organization_with_mock_claims
  Scenario Outline: Verify that POST /claims/filter-options endpoint returns filter options by Patient Name
    Given I have mock claims
    When I send a "POST" request to the endpoint "/claims/filter-options" with "<scenario_type>" of the Patient Name in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/claims/filter-options" API should contain filter options by Patient Name for the "<scenario_type>" supplied in the payload

    Examples:
      | scenario_type |
      | full name     |
  
    @intensive
    Examples:
      | scenario_type           |
      | full name with space    |
      | full name in upper case |
      | full name in lower case |
      | first name              |
      | last name               |
      | partial first name      |
      | partial last name       |
      | empty name              |

  @AI-8216 @organization_with_mock_claims
  Scenario Outline: Verify that POST /claims/filter-options endpoint returns filter options by Payer Name
    Given I have mock claims
    When I send a "POST" request to the endpoint "/claims/filter-options" with "<scenario_type>" of the Payer Name in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/claims/filter-options" API should contain filter options by Payer Name for the "<scenario_type>" supplied in the payload

    Examples:
      | scenario_type |
      | full name     |

    @intensive
    Examples:
      | scenario_type           |
      | full name with space    |
      | full name in upper case |
      | full name in lower case |
      | partial name            |
      | empty name              |

  @AI-8297 @organization_with_mock_claims
  Scenario Outline: Verify that POST /claims/filter-options endpoint returns filter options by Claim Status
    Given I have mock claims
    When I send a "POST" request to the endpoint "/claims/filter-options" with "<scenario_type>" of the Claim Status in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/claims/filter-options" API should contain filter options by Claim Status for the "<scenario_type>" supplied in the payload

    Examples:
      | scenario_type |
      | full status   |

    @intensive
    Examples:
      | scenario_type             |
      | full status with space    |
      | full status in upper case |
      | partial status            |
      | empty status              |
      | invalid status            |

  @AI-10428 @organization_with_mock_claims
  Scenario Outline: Verify that POST /claims/filter-options endpoint returns filter options by Denial Codes
    Given I have mock claims
    When I send a "POST" request to the endpoint "/claims/filter-options" with "<scenario_type>" of the Denial Codes in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/claims/filter-options" API should contain filter options by Denial Codes for the "<scenario_type>" supplied in the payload

    Examples:
      | scenario_type |
      | full code     |

    @intensive
    Examples:
      | scenario_type           |
      | full code with space    |
      | full code in lower case |
      | partial code            |
      | empty code              |
      | invalid code            |

  @AI-8298 @organization_with_mock_claims
  Scenario Outline: Verify that POST /claims/filter-options endpoint returns filter options by Patient ID
    Given I have mock claims
    When I send a "POST" request to the endpoint "/claims/filter-options" with "<scenario_type>" of the Patient ID in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/claims/filter-options" API should contain filter options by Patient ID for the "<scenario_type>" supplied in the payload

    Examples:
      | scenario_type |
      | valid ID      |

    @intensive
    Examples:
      | scenario_type |
      | ID with space |
      | empty ID      |
      | invalid ID    |

  @AI-8299 @organization_with_mock_claims
  Scenario Outline: Verify that POST /claims/filter-options endpoint returns filter options by Claim ID
    Given I have mock claims
    When I send a "POST" request to the endpoint "/claims/filter-options" with "<scenario_type>" of the Claim ID in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/claims/filter-options" API should contain filter options by Claim ID for the "<scenario_type>" supplied in the payload

    Examples:
      | scenario_type |
      | valid ID      |

    @intensive
    Examples:
      | scenario_type |
      | ID with space |
      | empty ID      |
      | invalid ID    |

  @AI-8300 @organization_with_mock_claims
  Scenario Outline: Verify that POST /claims/filter-options endpoint returns filter options by Encounter ID
    Given I have mock claims
    When I send a "POST" request to the endpoint "/claims/filter-options" with "<scenario_type>" of the Encounter ID in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/claims/filter-options" API should contain filter options by Encounter ID for the "<scenario_type>" supplied in the payload

    Examples:
      | scenario_type |
      | valid ID      |

    @intensive
    Examples:
      | scenario_type |
      | ID with space |
      | empty ID      |
      | invalid ID    |
