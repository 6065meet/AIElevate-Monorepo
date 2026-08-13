@unauthorized.requests
Feature: API calls with unauthorized requests

  @AI-4961
  Scenario: Verify that the /organizations/create API returns status 401 when a POST request is sent with invalid cookie
    When When I send a "POST" request to the endpoint "/organizations/create" with an invalid authentication cookie
    Then The "POST" "/organizations/create" endpoint should return code "401"
    And The response body of "POST" "/organizations/create" should contain the unauthorized access message

  @AI-5640
  Scenario: Verify that the /organizations/<id> API returns status 401 when a PUT request is sent with invalid cookie
    When When I send a "PUT" request to the endpoint "/organizations/<id>" with an invalid authentication cookie
    Then The "PUT" "/organizations/<id>" endpoint should return code "401"
    And The response body of "PUT" "/organizations/<id>" should contain the unauthorized access message

  @AI-5977
  Scenario: Verify that the /connections/test-connection API returns status 401 when a POST request is sent with invalid cookie
    When When I send a "POST" request to the endpoint "/connections/test-connection" with an invalid authentication cookie
    Then The "POST" "/connections/test-connection" endpoint should return code "401"
    And The response body of "PUT" "/connections/test-connection" should contain the unauthorized access message

  @AI-3032
  Scenario: Verify that the /auth/email API returns status code 401 when a PUT request is sent with invalid cookie
    When I send a "PUT" request to the endpoint "/auth/email" with an invalid authentication cookie
    Then The "PUT" "/auth/email" endpoint should return code "401"
    And The response body of "PUT" "/auth/email" should contain the unauthorized access message

  @AI-8101
  Scenario: Verify that the /auth/microsoft API returns status code 401 when a PUT request is sent with invalid cookie
    When I send a "PUT" request to the endpoint "/auth/microsoft" with an invalid authentication cookie
    Then The "PUT" "/auth/microsoft" endpoint should return code "401"
    And The response body of "PUT" "/auth/microsoft" should contain the unauthorized access message

  @AI-5274
  Scenario: Verify that the /security/config API returns status code 401 when a GET request is sent with invalid cookie
    When I send a "GET" request to the endpoint "/security/config" with an invalid authentication cookie
    Then The "GET" "/security/config" endpoint should return code "401"
    And The response body of "GET" "/security/config" should contain the unauthorized access message

  @AI-5274
  Scenario: Verify that the /security/config API returns status code 401 when a POST request is sent with invalid cookie
    When I send a "POST" request to the endpoint "/security/config" with an invalid authentication cookie
    Then The "POST" "/security/config" endpoint should return code "401"
    And The response body of "POST" "/security/config" should contain the unauthorized access message

  @AI-8290
  Scenario: Verify that the /user_management/bulk/update API returns status code 401 when a POST request is sent with invalid cookie
    When I send a "POST" request to the endpoint "/user_management/bulk/update" with an invalid authentication cookie
    Then The "POST" "/user_management/bulk/update" endpoint should return code "401"
    And The response body of "POST" "/user_management/bulk/update" should contain the unauthorized access message

  @AI-8290
  Scenario: Verify that the /user_management/bulk/delete API returns status code 401 when a POST request is sent with invalid cookie
    When I send a "POST" request to the endpoint "/user_management/bulk/delete" with an invalid authentication cookie
    Then The "POST" "/user_management/bulk/delete" endpoint should return code "401"
    And The response body of "POST" "/user_management/bulk/delete" should contain the unauthorized access message
  
  @AI-8286
  Scenario: Verify that the /user_management/roles/users API returns status code 401 when a POST request is sent with invalid cookie
    When I send a "POST" request to the endpoint "/user_management/roles/users" with an invalid authentication cookie
    Then The "POST" "/user_management/roles/users" endpoint should return code "401"
    And The response body of "POST" "/user_management/roles/users" should contain the unauthorized access message
  
