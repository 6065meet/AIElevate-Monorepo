Feature: API Tests for User Management

  # Sanity Test
  @AI-8284 @AI-8731 @beta
  # Bug : AI-12607 :  The GET /user_management/roles API returns an incorrect user count when a user account with the role_internal role is present on the tenant
  Scenario: Verify that the /user_management/roles API returns status code 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/user_management/roles"
    Then The response status code should be "200"
    And The response body of "GET" "/user_management/roles" should matched with the schema
    And The response body of "GET" "/user_management/roles" should contain "role_admin" role
    And The response body of "GET" "/user_management/roles" should contain "role_contributor" role
    And The response body of "GET" "/user_management/roles" should contain "role_viewer" role
    And The response body of "GET" "/user_management/roles" should contain "role_no_access" role
    And The count of users based on roles match with data received by "GET" "/users/accounts" endpoint

  @AI-8285 @AI-8723 @retry_on_failure
  Scenario Outline: Verify that the /user_management/roles/users API fetches user details for a specified role in ascending sort order
    When I send a "POST" request to the endpoint "/user_management/roles/users" with ascending sort and "<role>" in the payload
    Then The response status code should be "200"
    And The response shows list of users with "<role>" in ascending order in the count of users given in page page_size

    Examples:
      | role             |
      | role_admin       |
      | role_contributor |
      | role_viewer      |
      | role_no_access   |

  @AI-8285 @AI-8723 @retry_on_failure
  Scenario Outline: Verify that the /user_management/roles/users API fetches user details for a specified role in descending sort order
    When I send a "POST" request to the endpoint "/user_management/roles/users" with descending sort and "<role>" in the payload
    Then The response status code should be "200"
    And The response shows list of users with "<role>" in descending order in the count of users given in page page_size

    Examples:
      | role             |
      | role_admin       |
      | role_contributor |
      | role_viewer      |
      | role_no_access   |
  
  
  Scenario Outline: Verify that the /user_management/roles/users API returns status code 400 when a POST request is sent with invalid payload
    When I send a "POST" request to the endpoint "/user_management/roles/users" with "<scenario_type>" in the payload
    Then The response status code should be "400"
    And The response body of "POST" "/user_management/roles/users" should contain error message for "<scenario_type>" in the payload
  
    @AI-8286
    Examples:
      | scenario_type |
      | no data       |

    @AI-8725
    Examples:
      | scenario_type                      |
      | incorrect data types of role field |
      | invalid value of role field        |
      | empty value of role field          |

  Scenario Outline: Verify that the /user_management/bulk/update API returns status code 400 when a POST request is sent with invalid payload
    When I send a "POST" request to the endpoint "/user_management/bulk/update" with "<scenario_type>" in the payload
    Then The response status code should be "400"
    And The response body of "POST" "/user_management/bulk/update" should contain error message for "<scenario_type>" in the payload
  
    @AI-8290
    Examples:
      | scenario_type                  |
      | no data                        |
      | incorrect data types of fields |

    @AI-8725
    Examples:
      | scenario_type                      |
      | incorrect data types of role field |
      | incorrect value of fields          |
      | empty value of role field          |

  @AI-8290
  Scenario Outline: Verify that the /user_management/bulk/delete API returns status code 400 when a POST request is sent with invalid payload
    When I send a "POST" request to the endpoint "/user_management/bulk/delete" with "<scenario_type>" in the payload
    Then The response status code should be "400"
    And The response body of "POST" "/user_management/bulk/delete" should contain error message for "<scenario_type>" in the payload
  
    Examples:
      | scenario_type                       |
      | no data                             |
      | incorrect data types of email field |
      | incorrect value of email field      |

  @AI-8287 @AI-8723 @create_multiple_user_accounts
  # Bug ID : AI-9333 : Error on creating user account - Fixed
  Scenario: Verify that the /user_management/bulk/update API returns status code 200 when a POST request is sent with valid payload
  When I send a "POST" request to the endpoint "/user_management/bulk/update" with valid payload having "role_contributor" role
  Then The response status code should be "200"
  And The response body of "POST" "/user_management/bulk/update" should contain success message for the number of users updated
  When I send a "GET" request to the endpoint "/users/accounts"
  Then The response status code should be "200"
  And The response body of "GET" "/users/accounts" should contain the updated role "role_contributor" for the users updated above
  When I send a "POST" request to the endpoint "/user_management/bulk/update" with valid payload having "role_viewer" role
  Then The response status code should be "200"
  And The response body of "POST" "/user_management/bulk/update" should contain success message for the number of users updated
  When I send a "GET" request to the endpoint "/users/accounts"
  Then The response status code should be "200"
  And The response body of "GET" "/users/accounts" should contain the updated role "role_viewer" for the users updated above
  When I send a "POST" request to the endpoint "/user_management/bulk/update" with valid payload having "role_admin" role
  Then The response status code should be "200"
  And The response body of "POST" "/user_management/bulk/update" should contain success message for the number of users updated
  When I send a "GET" request to the endpoint "/users/accounts"
  Then The response status code should be "200"
  And The response body of "GET" "/users/accounts" should contain the updated role "role_admin" for the users updated above
  When I send a "POST" request to the endpoint "/user_management/bulk/update" with valid payload having "role_no_access" role
  Then The response status code should be "200"
  And The response body of "POST" "/user_management/bulk/update" should contain success message for the number of users updated
  When I send a "GET" request to the endpoint "/users/accounts"
  Then The response status code should be "200"
  And The response body of "GET" "/users/accounts" should contain the updated role "role_no_access" for the users updated above

  @AI-8289 @create_multiple_user_accounts
  # Bug ID : AI-9104 : Bulk Delete User Accounts action throws an error - Fixed
  Scenario: Verify that the /user_management/bulk/delete API returns status code 200 when a POST request is sent with valid payload
  When I send a "POST" request to the endpoint "/user_management/bulk/delete" with valid payload to delete users
  Then The response status code should be "200"
  And The response body of "POST" "/user_management/bulk/delete" should contain success message for the number of users deleted
  When I send a "GET" request to the endpoint "/users/accounts"
  Then The response status code should be "200"
  And The response body of "GET" "/users/accounts" should not contain the deleted users
