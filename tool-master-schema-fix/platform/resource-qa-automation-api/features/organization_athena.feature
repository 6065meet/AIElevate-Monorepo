@retry_on_failure @athenahealth
Feature: API Tests for Organization with AthenaHealth connection

  @AI-14625 @AI-14624 @create_api_oath2_connection_organization @athena_connection_wait
  Scenario: Verify that the POST /organizations/multiconnection/create endpoint returns status code 200 for the Athena connection
    Then The response status code should be "200" for the Organization creation endpoint called with Athena connection
    And The response body of "POST /organizations/multiconnection/create" should not contain decrypted value of client_secret parameter

  @AI-14640 @AI-14624 @create_admin_user_account @create_api_oath2_connection_organization @athena_connection_wait
  Scenario: Verify that the PUT /organizations/multiconnection/<organization_id> endpoint returns status code 200 for the Athena connection
    When I send a "PUT" request to the endpoint "/organizations/multiconnection/<organization_id>" with valid organization_id and valid payload for the Athena connection
    Then The response status code should be "200"
    And The response body of "PUT" "/organizations/multiconnection/<organization_id>" should contain the updated organization details for the Athena connection

  @AI-14643 @create_api_oath2_connection_organization @athena_connection_wait
  Scenario: Verify that the PATCH /connections/test-connection/<connection_id> endpoint returns status code 200 and a success message for the Athena connection
    When I send a "PATCH" request to the endpoint "/connections/test-connection/<connection_id>" with valid Athena Connection ID
    Then The response status code should be "200"
    And The response body of "PATCH" "/connections/test-connection/<connection_id>" should contain success message for the Athena connection

  @intensive @AI-14643 @create_api_oath2_connection_organization @athena_connection_wait
  Scenario Outline: Verify that the PATCH /connections/test-connection/<connection_id> endpoint returns validation message for the Athena connection having <scenario_type> in the payload
    When I send a "PATCH" request to the endpoint "/connections/test-connection/<connection_id>" with "<scenario_type>" in the payload and valid Athena Connection ID
    Then The response status code should be "<response_code>"
    And The response body of "PATCH" "/connections/test-connection/<connection_id>" should contain validation message for the Athena connection having "<scenario_type>" in the payload

    Examples:
      | scenario_type             | response_code | 
      | incorrect type            | 400           |
      | incorrect URL             | 400           |
      | incorrect token URL       | 400           |
      | incorrect client ID       | 400           |
      | incorrect client secret   | 400           |
      | incorrect Organization ID | 404           |

  @intensive @AI-14643 @create_api_oath2_connection_organization @athena_connection_wait
  Scenario: Verify that the PATCH /connections/test-connection/<connection_id> endpoint returns validation message on supplying ID of non-existent Connection ID
    When I send a "PATCH" request to the endpoint "/connections/test-connection/<connection_id>" with valid payload without Organization ID in it and non-existent Athena Connection ID
    Then The response status code should be "404"
    And The response body of "PATCH" "/connections/test-connection/<connection_id>" should contain validation message for the non-existent Athena Connection ID in case of Organization ID is not supplied

  @intensive @AI-14643 @create_api_oath2_connection_organization @athena_connection_wait
  Scenario: Verify that the PATCH /connections/test-connection/<connection_id> endpoint returns validation message on supplying ID of non-existent Connection ID
    When I send a "PATCH" request to the endpoint "/connections/test-connection/<connection_id>" with valid payload with Organization ID in it and non-existent Athena Connection ID
    Then The response status code should be "400"
    And The response body of "PATCH" "/connections/test-connection/<connection_id>" should contain validation message for the non-existent Athena Connection ID in case of Organization ID is supplied

  @AI-14624 @create_api_oath2_connection_organization @athena_connection_wait
  Scenario: Verify that the PATCH /connections/<connection_id> endpoint returns status code 200 for the Athena connection
    When I send a "PATCH" request to the endpoint "/connections/<connection_id>" with valid Athena Connection ID
    Then The response status code should be "200"
    And The response body of "PATCH" "/connections/<connection_id>" should contain ID of the Athena connection details updated

  @AI-14645 @create_api_oath2_connection_organization @athena_connection_wait
  Scenario: Verify that the GET /connections/test-connection/<organization_id>/<connection_id> endpoint returns status code 200 for valid Organization ID and valid Athena Connection ID
    When I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with valid Organization ID and valid Athena Connection ID
    Then The response status code should be "200"
    And The response body of "GET" "/connections/test-connection/<organization_id>/<connection_id>" should contain success message for the Athena connection
 
  @intensive @AI-14645 @create_api_oath2_connection_organization @athena_connection_wait
  Scenario: Verify that the GET /connections/test-connection/<organization_id>/<connection_id> endpoint returns status code 404 for non-existent Organization ID and valid Athena Connection ID
    When I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with non-existent Organization ID and valid Athena Connection ID
    Then The response status code should be "404"
    And The response body of "GET" "/connections/test-connection/<organization_id>/<connection_id>" should contain error message for the non-existent Organization ID
 
  @intensive @AI-14645 @create_api_oath2_connection_organization @athena_connection_wait
  Scenario: Verify that the GET /connections/test-connection/<organization_id>/<connection_id> endpoint returns status code 400 for valid Organization ID and non-existent Athena Connection ID
    When I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with valid Organization ID and non-existent Athena Connection ID
    Then The response status code should be "400"
    And The response body of "GET" "/connections/test-connection/<organization_id>/<connection_id>" should contain error message for the non-existent Athena Connection ID
