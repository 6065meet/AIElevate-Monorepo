@retry_on_failure
Feature: API Tests for Login Methods

  @AI-2566
  Scenario: Verify that the GET /login_methods API returns status code 200 when a request is sent
    When I send a "GET" request to the endpoint "/login_methods"
    Then The response status code should be "200"
    And The response body of "GET" "/login_methods" should matched with the schema
    And The response body of "GET" "/login_methods" should contain "microsoft" login method
    And The response body of "GET" "/login_methods" should contain "email" login method
