@retry_on_failure
Feature: API Tests for Auth

  @AI-3197
  Scenario: Verify that the /auth/email API returns status code 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/auth/email"
    Then The response status code should be "200"
    And The response body of "GET" "/auth/email" should matched with the schema 

  @AI-3196
  Scenario: Verify that the /auth/microsoft API returns status code 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/auth/microsoft"
    Then The response status code should be "200"
    And The response body of "GET" "/auth/microsoft" should matched with the schema

  @AI-3196
  Scenario: Verify that the /auth/<auth_method> API returns status code 400 when a GET request is sent with invalid authentication method
    When I send a "GET" request to the endpoint "/auth/invalid_auth_method"
    Then The response status code should be "400"
    And The response body of "GET" "/auth/invalid_auth_method" should contain error message for invalid authentication method

  @AI-3031
  # AI-8814 : Empty response on updating /auth/email and /auth/microsoft configurations with valid payload - Fixed
  Scenario: Verify that the /auth/email API returns status code 200 when a PUT request is sent with valid payload
    When I send a "PUT" request to the endpoint "/auth/email" with valid payload
    Then The response status code should be "200"
    And The response body of "PUT" "/auth/email" should contain success message

  # AI-8813 : Internal server error 500 on updating /auth/email and /auth/microsoft configurations with empty request body - Fixed
  @intensive
  Scenario Outline: Verify that the /auth/email API returns status code 400 when a PUT request is sent with invalid payload
    When I send a "PUT" request to the endpoint "/auth/email" with "<scenario_type>" in the payload
    Then The response status code should be "400"
    And The response body of "PUT" "/auth/email" should contain error message for "<scenario_type>" in the payload
  
    @AI-3033
    Examples:
      | scenario_type |
      | no data       |

    @AI-3032
    Examples:
      | scenario_type                  |
      | incorrect data types of fields |

    @AI-8668
    Examples:
      | scenario_type    |
      | incorrect values |

  @AI-8100
  # AI-8814 : Empty response on updating /auth/email and /auth/microsoft configurations with valid payload - Fixed
  Scenario: Verify that the /auth/microsoft API returns status code 200 when a PUT request is sent with valid payload
    When I send a "PUT" request to the endpoint "/auth/microsoft" with valid payload
    Then The response status code should be "200"
    And The response body of "PUT" "/auth/microsoft" should contain success message

  # AI-8814 : Empty response on updating /auth/email and /auth/microsoft configurations with valid payload - Fixed
  @intensive
  Scenario Outline: Verify that the /auth/microsoft API returns status code 400 when a PUT request is sent with invalid payload
    When I send a "PUT" request to the endpoint "/auth/microsoft" with "<scenario_type>" in the payload
    Then The response status code should be "400"
    And The response body of "PUT" "/auth/microsoft" should contain error message for "<scenario_type>" in the payload

    @AI-8101
    Examples:
      | scenario_type                  |
      | no data                        |
      | incorrect data types of fields |

    @AI-8686
    Examples:
      | scenario_type                   |
      | incorrect values                |
      | empty value for default_role_id |

  @AI-8101
  Scenario: Verify that the /auth/<auth_method> API returns status code 400 when a PUT request is sent with invalid authentication method
    When I send a "PUT" request to the endpoint "/auth/invalid_auth_method"
    Then The response status code should be "400"
    And The response body of "PUT" "/auth/invalid_auth_method" should contain error message for invalid authentication method

  @intensive @AI-6949
  Scenario Outline: Verify that the /auth/request-magic-link API returns status code 400 when a POST request is sent with invalid payload
    When I send a "POST" request to the endpoint "/auth/request-magic-link" with "<scenario_type>" in the payload
    Then The response status code should be "400"
    And The response body of "POST" "/auth/request-magic-link" should contain error message for "<scenario_type>" in the payload
    
    Examples:
      | scenario_type                 |
      | no data                       |
      | incorrect data types of email |
      | invalid email                 |
    
  @AI-6949 @create_user_account
  Scenario: Verify that the /auth/request-magic-link API returns status code 200 when a POST request is sent with valid payload
    When I send a "POST" request to the endpoint "/auth/request-magic-link" with valid payload
    Then The response status code should be "200"
    And The response body of "POST" "/auth/request-magic-link" should contain success message

  @intensive_sequential @AI-8933 @activate_email_and_microsoft_authentication
  Scenario: Verify that GET /auth/email endpoint API returns correct authentication status when Email authentication method is updated using PUT /auth/email API
    When I send a "GET" request to the endpoint "/auth/email"
    Then The response status code should be "200"
    And The response body of "GET" "/auth/email" should show the "active" with "true" status
    When I send "PUT" request to the endpoint "/auth/email" to deactivate Email authentication method
    Then The response status code should be "200"
    When I send a "GET" request to the endpoint "/auth/email"
    Then The response status code should be "200"
    And The response body of "GET" "/auth/email" should show the "active" with "false" status
    When I send a "GET" request to the endpoint "/auth/microsoft"
    Then The response status code should be "200"
    And The response body of "GET" "/auth/microsoft" should show the "active" with "true" status

  @intensive_sequential @AI-8933 @activate_email_and_microsoft_authentication
  Scenario: Verify that GET /auth/microsoft endpoint API returns correct authentication status when Microsoft authentication method is updated using PUT /auth/microsoft API
    When I send a "GET" request to the endpoint "/auth/microsoft"
    Then The response status code should be "200"
    And The response body of "GET" "/auth/microsoft" should show the "active" with "true" status
    When I send "PUT" request to the endpoint "/auth/microsoft" to deactivate Microsoft authentication method
    Then The response status code should be "200"
    When I send a "GET" request to the endpoint "/auth/microsoft"
    Then The response status code should be "200"
    And The response body of "GET" "/auth/microsoft" should show the "active" with "false" status
    When I send a "GET" request to the endpoint "/auth/email"
    Then The response status code should be "200"
    And The response body of "GET" "/auth/email" should show the "active" with "true" status

  @intensive_sequential @AI-8944 @activate_email_and_microsoft_authentication
  Scenario: Verify that Email and then Microsoft authentication methods cannot be deactivated at the same time
    When I send "PUT" request to the endpoint "/auth/email" to deactivate Email authentication method
    Then The response status code should be "200"
    When I send a "GET" request to the endpoint "/auth/email"
    Then The response status code should be "200"
    And The response body of "GET" "/auth/email" should show the "active" with "false" status
    When I send "PUT" request to the endpoint "/auth/microsoft" to deactivate Microsoft authentication method
    Then The response status code should be "400"
    And The response body of "PUT" "/auth/microsoft" should contain error message for deactivating both authentication methods

  @intensive_sequential @AI-8944 @activate_email_and_microsoft_authentication
  Scenario: Verify that Microsoft and then Email authentication methods cannot be deactivated at the same time
    When I send "PUT" request to the endpoint "/auth/microsoft" to deactivate Microsoft authentication method
    Then The response status code should be "200"
    When I send a "GET" request to the endpoint "/auth/microsoft"
    Then The response status code should be "200"
    And The response body of "GET" "/auth/microsoft" should show the "active" with "false" status
    When I send "PUT" request to the endpoint "/auth/email" to deactivate Email authentication method
    Then The response status code should be "400"
    And The response body of "PUT" "/auth/email" should contain error message for deactivating both authentication methods
