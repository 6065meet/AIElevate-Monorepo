Feature: API Tests for Organization

  @beta @AI-4961
  # These scenarios are failing due to AI-8374 : Organization is created in lowercase only through API endpoint POST /organizations/create and Frequency field is not mandatory anymore
  Scenario Outline: Verify that the /organizations/create API returns status 400 when a POST request is sent with invalid payload
  When I send a "POST" request to the endpoint "/organizations/create" with "<scenario_type>" in the payload
  Then The "POST" "/organizations/create" endpoint should return code "400"
  And The response body of "POST" "/organizations/create" should contain validation messages for the "<scenario_type>" in the payload

  Examples:
    | scenario_type                                                         |
    | no data                                                               |
    | incorrect data types of fields                                        |
    | empty connection object                                               |
    | connection object having fields with incorrect data type              |
    | incorrect values                                                      |
    | incorrect increment value for the time field of the connection object |

  @AI-4913
  Scenario: Verify that the /organizations/create API creates an organization when a POST request is sent with valid payload
    When I send a "POST" request to the endpoint "/organizations/create" with valid payload
    Then The "POST" "/organizations/create" endpoint should return code "200"
    And The response body of "POST" "/organizations/create" should contain id of an organization created
    When I send a "GET" request to the endpoint "/organizations/all"
    Then The "GET" "/organizations/all" endpoint should return code "200"
    And The response body of "GET" "/organizations/all" should contain id of an organization created above

  @beta @AI-4961 @create_organization
  # Bug : AI-5401 : Duplicate Organization should not be allowed through API. This bug is fixed. Now it is failing due to AI-8374 (Organization name is saved in lower-case).
  Scenario: Verify that the /organizations/create API returns status 400 when a POST request is sent with an existing organization name in the payload
    When I send a "POST" request to the endpoint "/organizations/create" with valid payload having an existing organization name
    Then The "POST" "/organizations/create" endpoint should return code "400"
    And The response body of "POST" "/organizations/create" should contain validation message for the organization name

  @AI-5638 @create_organization
  Scenario: Verify that the /organizations/<id> API updates organization details when a PUT request is sent with valid organization_id and valid payload
    When I send a "PUT" request to the endpoint "/organizations/<id>" with valid organization_id and valid payload
    Then The "PUT" "/organizations/<id>" endpoint should return code "200"
    And The response body of "PUT" "/organizations/<id>" should contain the updated organization details
    When I send a "GET" request to the endpoint "/organizations/all"
    Then The "GET" "/organizations/all" endpoint should return code "200"
    And The response body of "GET" "/organizations/all" should contain the updated details of the organization updated above

  @AI-4822 @create_organization
  Scenario: Verify that the /organizations/<id> API deletes an organization when a DELETE request is sent with valid organization_id
    When I send a "DELETE" request to the endpoint "/organizations/<id>" with valid organization_id
    Then The "DELETE" "/organizations/<id>" endpoint should return code "200"
    And The response body of "DELETE" "/organizations/<id>" should contain success message for the organization deleted
    When I send a "GET" request to the endpoint "/organizations/all"
    Then The "GET" "/organizations/all" endpoint should return code "200"
    And The response body of "GET" "/organizations/all" should not contain id of an organization deleted above

  @AI-4960
  Scenario: Verify that the /organizations/<id> API returns status 404 when a DELETE request is sent with invalid organization_id
    When I send a "DELETE" request to the endpoint "/organizations/abcdefxyz"
    Then The "DELETE" "/organizations/<id>" endpoint should return code "404"
    And The response body of "DELETE" "/organizations/<id>" should contain an error message indicating the organization was not found

  @beta @AI-5674
  # This scenario is failing due to AI-7997 : PUT /organizations/{org_id} should throw 404 for non-existing Org ID
  Scenario: Verify that the /organizations/<id> API returns status 400 when a PUT request is sent with invalid organization_id
    When I send a "PUT" request to the endpoint "/organizations/abcdefxyz" with invalid organization_id
    Then The "PUT" "/organizations/<id>" endpoint should return code "404"
    And The response body of "PUT" "/organizations/<id>" should contain an error message indicating the organization does not exist

  @beta @AI-5640 @create_organization
  # These scenarios are failing because response structure is updated. Waiting for final conclusion on the response message structure decided.
  Scenario Outline: Verify that the /organizations/<id> API returns status 400 when a PUT request is sent with valid organization_id and invalid payload
  When I send a "PUT" request to the endpoint "/organizations/<id>" with valid organization_id and "<scenario_type>" in the payload
  Then The "POST" "/organizations/create" endpoint should return code "400"
  And The response body of "PUT" "/organizations/<id>" should contain validation messages for the "<scenario_type>" in the payload

  Examples:
    | scenario_type                  |
    | no data                        |
    | incorrect data types of fields |
    | incorrect values               |
