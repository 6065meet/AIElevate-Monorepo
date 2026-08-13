@retry_on_failure
Feature: API Tests for Users

  @AI-5168 @sanity
  Scenario: Verify that the /users/list?type=offset&page=1&size=1000 API returns status 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/users/list?type=offset&page=1&size=1000" should contain at-least one user account in the response
    And The user accounts in the response of "GET" "/users/list?type=offset&page=1&size=1000" should contain "email" field
    And The response body of "GET" "/users/list?type=offset&page=1&size=1000" should matched with the schema

  @AI-5170 @sanity @create_user_account
  Scenario: Verify that the /users/<email> API returns status 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/users/<email>" with proper email ID
    Then The response status code should be "200"
    And The response body of "GET" "/users/<email>" should contain "email" field with the email ID supplied in the request
    And The response body of "GET" "/users/<email>" should matched with the schema

  @AI-5172
  Scenario: Verify that the /users/<email> API returns status 400 when a GET request is sent with a number/special characters in the email
    When I send a "GET" request to the endpoint "/users/13*++"
    Then The response status code should be "400"
    And The response body of "GET" "/users/<email>" should contain the respective validation message

  @AI-5173 @sanity
  # Bug : AI-9333 : Error on creating user account - Fixed
  Scenario: Verify that the /users/<email> API returns status 200 when a POST request is sent to create the user with a valid email
    Given I have a non-existent email
    When  I send a "POST" request to the endpoint "/users/<email>" with valid payload to create the user
    Then The response status code should be "200"
    Then The response body of "POST" "/users/<email>" should contain success message for user account created and listed in the users accounts


  # Bug : AI-8184 : POST /users/{email} allows to update the user account details with multiple roles - fixed
  @intensive @create_user_account
  Scenario Outline: Verify that the /users/<email> API returns status 400 when a POST request is sent with invalid payload
    When I send a "POST" request to the endpoint "/users/<email>" with "<scenario_type>" in the payload
    Then The response status code should be "400"
    And The response body of "POST" "/users/<email>" should contain the validation message for the "<scenario_type>" in the payload

    @AI-5174
    Examples:
      | scenario_type                          |
      | missing user field                     |
      | incorrect data type for user field     |
      | missing required fields of user object |
      | incorrect data types of fields         |

    @AI-8725
    Examples:
      | scenario_type  |
      | incorrect role |
      | empty role     |

  @AI-5175 @create_user_account
  Scenario: Verify that the /users/<email> API returns status 200 when a POST request is sent to update the user
    When I send a "POST" request to the endpoint "/users/<email>" with valid payload
    Then The response status code should be "200"
    Then The response body of "POST" "/users/<email>" should contain success message for user account details updated

  @AI-5176 @create_user_account
  # Bug : AI-7360 : This test is failing because the /users/<email> API is returning 500 instead of 400 for the invalid email. - fixed
  Scenario: Verify that the /users/<email> API returns status 400 when a POST request is sent to update the user with invalid email
    When I send a "POST" request to the endpoint "/users/123+-" with valid payload
    Then The response status code should be "400"
    And The response body of "POST" "/users/<email>" should contain the respective validation message

  @AI-5177
  Scenario: Verify that the /users/<email> API returns status 400 when a DELETE request is sent with invalid email
    When I send a "DELETE" request to the endpoint "/users/123+-"
    Then The response status code should be "400"
    And The response body of "DELETE" "/users/<email>" should contain the respective validation message

  @AI-5178
  # Bug : AI-9333 : Error on creating user account - Fixed
  Scenario: Verify that the /users/<email> API returns status 404 when a DELETE request is sent with a non-existent email
    Given I have a non-existent email
    When I send a "DELETE" request to the endpoint "/users/<email>" with a non-existent email
    Then The response status code should be "404"
    And The response body of "DELETE" "/users/<email>" with a non-existent email should contain the respective validation message

  @AI-5179 @create_user_account @sanity
  # Bug : AI-9333 : Error on creating user account - Fixed
  Scenario: Verify that the /users/<email> API returns status 200 when a DELETE request is sent to delete the user with a valid email
    When I send a "DELETE" request to the endpoint "/users/<email>" to delete the user account
    Then The response status code should be "200"
    Then The response body of "DELETE" "/users/<email>" should contain success message and the user account should not be listed in the users accounts
  
  @AI-5180 @sanity
  Scenario: Verify that the /users/profile API returns status 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/users/profile"
    Then The response status code should be "200"
    And The response body of "GET" "/users/profile" should contain "email" field
    And The response body of "GET" "/users/profile" should matched with the schema

  @AI-5182
  # Bug : AI-9333 : Error on creating user account - Fixed
  Scenario: Verify that the /users/<email> API returns status 404 when a GET request is sent with a non-existent email
    Given I have a non-existent email
    When I send a "GET" request to the endpoint "/users/<email>" with a non-existent email
    Then The response status code should be "404"

  @AI-8723 @AI-8731 @create_no_access_user_account
  Scenario: Verify that POST /users/<email> API updates Role of the User Account
    When I send a "POST" request to the endpoint "/users/<email>" with valid email ID and payload to update role to "role_admin" of the user account
    Then The response status code should be "200"
    When I send a "GET" request to the endpoint "/users/<email>" with the email ID of the user account
    Then The response status code should be "200"
    And The response body of "GET" "/users/<email>" should contain "roles" field with "role_admin" value
    When I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/users/list?type=offset&page=1&size=1000" should contain "roles" field with "role_admin" value for the user account
    When I send a "POST" request to the endpoint "/users/<email>" with valid email ID and payload to update role to "role_no_access" of the user account
    Then The response status code should be "200"
    When I send a "GET" request to the endpoint "/users/<email>" with the email ID of the user account
    Then The response status code should be "200"
    And The response body of "GET" "/users/<email>" should contain "roles" field with "role_no_access" value
    When I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/users/list?type=offset&page=1&size=1000" should contain "roles" field with "role_no_access" value for the user account
    When I send a "POST" request to the endpoint "/users/<email>" with valid email ID and payload to update role to "role_contributor" of the user account
    Then The response status code should be "200"
    When I send a "GET" request to the endpoint "/users/<email>" with the email ID of the user account
    Then The response status code should be "200"
    And The response body of "GET" "/users/<email>" should contain "roles" field with "role_contributor" value
    When I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/users/list?type=offset&page=1&size=1000" should contain "roles" field with "role_contributor" value for the user account
    When I send a "POST" request to the endpoint "/users/<email>" with valid email ID and payload to update role to "role_viewer" of the user account
    Then The response status code should be "200"
    When I send a "GET" request to the endpoint "/users/<email>" with the email ID of the user account
    Then The response status code should be "200"
    And The response body of "GET" "/users/<email>" should contain "roles" field with "role_viewer" value
    When I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/users/list?type=offset&page=1&size=1000" should contain "roles" field with "role_viewer" value for the user account
