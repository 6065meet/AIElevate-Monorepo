Feature: API Tests for Users

  @AI-5168
  Scenario: Verify that the /users/accounts API returns status 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/users/accounts"
    Then The "GET" "/users/accounts" endpoint should return code "200"
    And The response body of "GET" "/users/accounts" should matched with the schema

  @AI-5170
  Scenario: Verify that the /users/<email> API returns status 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/users/apiautomationadmin@ailevatetest.onmicrosoft.com"
    Then The "GET" "/users/<email>" endpoint should return code "200"
    And The response body of "GET" "/users/<email>" should matched with the schema

  @AI-5172
  Scenario: Verify that the /users/<email> API returns status 400 when a GET request is sent with a number/special characters in the email
    When I send a "GET" request to the endpoint "/users/13*++"
    Then The "GET" "/users/<email>" endpoint should return code "400"
    And The response body of "GET" "/users/<email>" should contain the respective validation message

  @AI-5173
  # Bug ID : AI-9333 : Error on creating user account - Fixed
  Scenario: Verify that the /users/<email> API returns status 200 when a POST request is sent to create the user with a valid email
    Given I have a non-existent email
    When  I send a "POST" request to the endpoint "/users/<email>" with valid payload to create the user
    Then The "POST" "/users/<email>" endpoint should return code "200"
    Then The response body of "POST" "/users/<email>" should contain success message for user account created

  @AI-5174
  # Bug ID : AI-8184 : POST /users/{email} allows to update the user account details with multiple roles - fixed
  Scenario Outline: Verify that the /users/<email> API returns status 400 when a POST request is sent with invalid payload
    When I send a "POST" request to the endpoint "/users/apiautomationadmin@ailevatetest.onmicrosoft.com" with "<scenario_type>" in the payload
    Then The "POST" "/users/<email>" endpoint should return code "400"
    And The response body of "POST" "/users/<email>" should contain the validation message for the "<scenario_type>" in the payload

    Examples:
      | scenario_type                          |
      | missing user field                     |
      | incorrect data type for user field     |
      | missing required fields of user object |
      | incorrect data types of fields         |
      | incorrect role                         |

  @AI-5175
  Scenario: Verify that the /users/<email> API returns status 200 when a POST request is sent to update the user
    When I send a "POST" request to the endpoint "/users/apiautomationadmin@ailevatetest.onmicrosoft.com" with valid payload
    Then The "POST" "/users/<email>" endpoint should return code "200"
    Then The response body of "POST" "/users/<email>" should contain success message for user account details updated

  @AI-5176
  # This test is failing because the /users/<email> API is returning 500 instead of 400 for the invalid email. Bug ID : AI-7360 - fixed
  Scenario: Verify that the /users/<email> API returns status 400 when a POST request is sent to update the user with invalid email
    When I send a "POST" request to the endpoint "/users/123+-" with valid payload
    Then The "POST" "/users/<email>" endpoint should return code "400"
    And The response body of "POST" "/users/<email>" should contain the respective validation message

  @AI-5177
  Scenario: Verify that the /users/<email> API returns status 400 when a DELETE request is sent with invalid email
    When I send a "DELETE" request to the endpoint "/users/123+-"
    Then The "DELETE" "/users/<email>" endpoint should return code "400"
    And The response body of "DELETE" "/users/<email>" should contain the respective validation message

  @AI-5178
  # Bug ID : AI-9333 : Error on creating user account - Fixed
  Scenario: Verify that the /users/<email> API returns status 404 when a DELETE request is sent with a non-existent email
    Given I have a non-existent email
    When I send a "DELETE" request to the endpoint "/users/<email>" with a non-existent email
    Then The "DELETE" "/users/<email>" endpoint should return code "404"
    And The response body of "DELETE" "/users/<email>" with a non-existent email should contain the respective validation message

  @AI-5179 @create_user_account
  # Bug ID : AI-9333 : Error on creating user account - Fixed
  Scenario: Verify that the /users/<email> API returns status 200 when a DELETE request is sent to delete the user with a valid email
    When I send a "DELETE" request to the endpoint "/users/<email>" to delete the user account
    Then The "DELETE" "/users/<email>" endpoint should return code "200"
    Then The response body of "DELETE" "/users/<email>" should contain success message
  
  @AI-5180
  Scenario: Verify that the /users/profile API returns status 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/users/profile"
    Then The "GET" "/users/profile" endpoint should return code "200"
    And The response body of "GET" "/users/profile" should matched with the schema

  @AI-5182
  # Bug ID : AI-9333 : Error on creating user account - Fixed
  Scenario: Verify that the /users/<email> API returns status 404 when a GET request is sent with a non-existent email
    Given I have a non-existent email
    When I send a "GET" request to the endpoint "/users/<email>" with a non-existent email
    Then The "GET" "/users/<email>" endpoint should return code "404"
