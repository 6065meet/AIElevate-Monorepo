Feature: API Tests for Organization

  @AI-4961
  # These scenarios are failing due to AI-8374 : Organization is created in lowercase only through API endpoint POST /organizations/create and Frequency field is not mandatory anymore - closed. Default frequency : daily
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

  @AI-4913
  Scenario: Verify that the /organizations/create API creates an organization when a POST request is sent with valid payload
    When I send a "POST" request to the endpoint "/organizations/create" with valid payload
    Then The "POST" "/organizations/create" endpoint should return code "200"
    And The response body of "POST" "/organizations/create" should contain id of an organization created
    When I send a "GET" request to the endpoint "/organizations/all"
    Then The "GET" "/organizations/all" endpoint should return code "200"
    And The response body of "GET" "/organizations/all" should contain id of an organization created above

  @AI-4961 @create_organization
  # Bug : AI-5401 : Duplicate Organization should not be allowed through API. This bug is fixed. Now it is failing due to AI-8374 (Organization name is saved in lower-case). - closed.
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
    When I send a "GET" request to the endpoint "/organizations/<organization_id>" with valid organization_id
    Then The "GET" "/organizations/<organization_id>" endpoint should return code "200"
    And The response body of "GET" "/organizations/<organization_id>" should contain the updated details of the organization updated above
  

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

  @AI-5674
  # This scenario is failing due to AI-7997 : PUT /organizations/{org_id} should throw 404 for non-existing Org ID - fixed
  Scenario: Verify that the /organizations/<id> API returns status 400 when a PUT request is sent with invalid organization_id
    When I send a "PUT" request to the endpoint "/organizations/abcdefxyz" with invalid organization_id
    Then The "PUT" "/organizations/<id>" endpoint should return code "404"
    And The response body of "PUT" "/organizations/<id>" should contain an error message indicating the organization does not exist

  @AI-5640 @create_organization
  Scenario Outline: Verify that the /organizations/<id> API returns status 400 when a PUT request is sent with valid organization_id and invalid payload
  When I send a "PUT" request to the endpoint "/organizations/<id>" with valid organization_id and "<scenario_type>" in the payload
  Then The "PUT" "/organizations/<id>" endpoint should return code "400"
  And The response body of "PUT" "/organizations/<id>" should contain validation messages for the "<scenario_type>" in the payload

  Examples:
    | scenario_type                  |
    | no data                        |
    | incorrect data types of fields |
    | incorrect values               |

  @AI-5784
  Scenario: Verify that the /organizations/status-check API returns status code 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/organizations/status-check"
    Then The "GET" "/organizations/status-check" endpoint should return code "200"
    And The response body of "GET" "/organizations/status-check" should matched with the schema

  @AI-5806 @delayed_assertion 
  Scenario: Verify that the GET /organizations/status-check API updates value of totalOrganizations on creating new organization
    When I send a "GET" request to the endpoint "/organizations/status-check"
    Then The "GET" "/organizations/status-check" endpoint should return code "200" and response should have totalOrganizations parameter
    When I send a "POST" request to the endpoint "/organizations/create" with valid payload to create another organization
    And I send a "GET" request to the endpoint "/organizations/status-check"
    Then The "GET" "/organizations/status-check" endpoint should return code "200" and response should have totalOrganizations parameter increased by 1
    When I send a "DELETE" request to the endpoint "/organizations/<id>" with valid organization_id to delete additional organization
    Then The "DELETE" "/organizations/<id>" endpoint should return code "200" on deleting additional organization

  @AI-5804 @AI-5807 @create_organization
  # Bug ID : AI-9438 : POST /connections/test-connection and GET /connections/test-connection/organization_id/connection_id APIs started reporting response code 500 instead of 401/502 in case of incorrect user/password or host/port - Fixed
  Scenario Outline: Verify that the response of GET /organizations/status-check API updates value of errorCount on resolving errored connection
    When I send a "GET" request to the endpoint "/organizations/status-check"
    Then The "GET" "/organizations/status-check" endpoint should return code "200"
    And The response of "GET" "/organizations/status-check" should have errorCount parameter
    When I send a "PUT" request to the endpoint "/connections/<connection_id>" with correct connection_id and config object with "<scenario_type>" in the payload
    Then The "PUT" "/connections/<connection_id>" endpoint should return code "200"
    When I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with correct organization_id and id of errored connection
    Then The "GET" "/connections/test-connection/<organization_id>/<connection_id>" endpoint should return code "<response_code>"
    When I send a "GET" request to the endpoint "/organizations/status-check"
    Then The "GET" "/organizations/status-check" endpoint should return code "200"
    And The response of "GET" "/organizations/status-check" should have errorCount parameter increased by 1
    And The response of "GET" "/organizations/status-check" should have hasErrors set to True
    When I send a "PUT" request to the endpoint "/connections/<connection_id>" with correct connection_id and payload
    Then The "PUT" "/connections/<connection_id>" endpoint should return code "200"
    When I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with correct organization_id and connection_id
    Then The "GET" "/connections/test-connection/<organization_id>/<connection_id>" endpoint should return code "200"
    When I send a "GET" request to the endpoint "/organizations/status-check"
    Then The "GET" "/organizations/status-check" endpoint should return code "200"
    And The response of "GET" "/organizations/status-check" should have errorCount parameter decreased by 1

    Examples:
      | scenario_type      | response_code | 
      | incorrect user     | 401           |
      | incorrect password | 401           |
      | incorrect host     | 502           |
      | incorrect port     | 502           |

  @AI-5504
  # Bug ID : AI-9438 : POST /connections/test-connection and GET /connections/test-connection/organization_id/connection_id APIs started reporting response code 500 instead of 401/502 in case of incorrect user/password or host/port - Fixed
  Scenario Outline: Verify that status is error in the response of GET "/organizations/all" endpoint for an organization with errored connection
    When I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with correct organization_id and id of errored connection
    Then The "GET" "/connections/test-connection/<organization_id>/<connection_id>" endpoint should return code "<response_code>"
    When I send a "GET" request to the endpoint "/organizations/all"
    Then The "GET" "/organizations/all" endpoint should return code "200"
    And The response body of "GET" "/organizations/all" should contain error status for the organization with errored connection
    
    @create_errored_connection_organization_incorrect_host
    Examples:
      | scenario_type  | response_code |
      | incorrect host | 502           |

    @create_errored_connection_organization_incorrect_port
    Examples:
      | scenario_type  | response_code |
      | incorrect port | 502           |

    @create_errored_connection_organization_incorrect_user
    Examples:
      | scenario_type  | response_code |
      | incorrect user | 401           |

    @create_errored_connection_organization_incorrect_password
    Examples:
      | scenario_type      | response_code |
      | incorrect password | 401           |

  @AI-9716 @create_organization
  Scenario: Verify that the /organizations/all API returns status code 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/organizations/all"
    Then The "GET" "/organizations/all" endpoint should return code "200"
    And The response body of "GET" "/organizations/all" should matched with the schema

  @AI-9716 @create_organization
  Scenario: Verify that the /organizations/all API contains details of organization created
    When I send a "GET" request to the endpoint "/organizations/all"
    Then The "GET" "/organizations/all" endpoint should return code "200"
    And The response body of "GET" "/organizations/all" should contain details of newly created organization

  @AI-9719 @create_organization
  Scenario: Verify that the /organizations/<organization_id> API returns status code 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/organizations/<organization_id>" with valid organization_id
    Then The "GET" "/organizations/<organization_id>" endpoint should return code "200"
    And The response body of "GET" "/organizations/<organization_id>" should matched with the schema

  @AI-9719 @create_organization
  Scenario: Verify that the /organizations/<organization_id> API contains details of organization created
    When I send a "GET" request to the endpoint "/organizations/<organization_id>" with valid organization_id
    Then The "GET" "/organizations/<organization_id>" endpoint should return code "200"
    And The response body of "GET" "/organizations/<organization_id>" should contain details of newly created organization

  @AI-9719
  Scenario: Verify that the /organizations/<organization_id> API returns status 404 when a GET request is sent with non-existent organization_id
    When I send a "GET" request to the endpoint "/organizations/abcdefxyz"
    Then The "GET" "/organizations/<organization_id>" endpoint should return code "404"
    And The response body of "GET" "/organizations/<organization_id>" should contain error message for the non-existent organization_id supplied
  
  @AI-9717 @create_organization
  Scenario: Verify that the /organizations/ehr-vendors API returns status code 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/organizations/ehr-vendors"
    Then The "GET" "/organizations/ehr-vendors" endpoint should return code "200"
    And The response body of "GET" "/organizations/ehr-vendors" should matched with the schema

  @create_organization
  Scenario Outline: Verify that claim notes status can be updated from POST /organizations/<organization_id>/notes endpoint
    When I send a "POST" request to the endpoint "/organizations/<organization_id>/notes" to "<scenario_type>" valid organization_id
    Then The "POST" "/organizations/<organization_id>/notes" endpoint should return code "200"
    And The response body of "POST" "/organizations/<organization_id>/notes" should have notesEnabled field with "<claim_notes_value>" value
    When I send a "GET" request to the endpoint "/organizations/<organization_id>" with valid organization_id
    Then The "GET" "/organizations/<organization_id>" endpoint should return code "200"
    And The response body of "GET" "/organizations/<organization_id>" should have notes field with "<claim_notes_value>" value

    @AI-7002
    Examples:
      | scenario_type      | claim_notes_value |
      | enable claim notes | true              |

    @AI-7003
    Examples:
      | scenario_type       | claim_notes_value |
      | disable claim notes | false             |

  @AI-7004
  Scenario: Verify that the /organizations/<organization_id>/notes API returns status 404 when a POST request is sent with non-existent organization_id
    When I send a "POST" request to the endpoint "/organizations/<organization_id>/notes" with non-existent organization_id
    Then The "POST" "/organizations/<organization_id>/notes" endpoint should return code "404"
    And The response body of "POST" "/organizations/<organization_id>/notes" should contain error message for the non-existent organization_id supplied

  @AI-7006 @create_organization
  Scenario Outline: Verify that the /organizations/<organization_id>/notes API returns status 400 when a POST request is sent with valid organization_id and invalid payload
    When I send a "POST" request to the endpoint "/organizations/<organization_id>/notes" with valid organization_id and "<scenario_type>" in the payload
    Then The "POST" "/organizations/<organization_id>/notes" endpoint should return code "400"
    And The response body of "POST" "/organizations/<organization_id>/notes" should contain validation messages for the "<scenario_type>" in the payload

    Examples:
      | scenario_type                            | 
      | no data                                  |
      | incorrect data types of enabled property |

  @AI-7080
  Scenario: Verify that the /organizations/create API returns status 400 when a POST request is sent with valid organization_id and non-boolean value for the claim notes property
    When I send a "POST" request to the endpoint "/organizations/create"  with valid organization_id and non-boolean value for the claim notes property
    Then The "POST" "/organizations/create" endpoint should return code "400"
    And The response body of "POST" "/organizations/create" should contain error message for the non-boolean value for the claim notes property

  @AI-7080 @create_organization
  Scenario: Verify that the /organizations/<organization_id> API returns status 400 when a PUT request is sent with valid organization_id and non-boolean value for the claim notes property
    When I send a "PUT" request to the endpoint "/organizations/<organization_id>"  with valid organization_id and non-boolean value for the claim notes property
    Then The "PUT" "/organizations/<organization_id>" endpoint should return code "400"
    And The response body of "PUT" "/organizations/<organization_id>" should contain error message for the non-boolean value for the claim notes property

  Scenario Outline: Verify that the POST /organizations/create API accepts claim notes status and it is reflected in the response of GET /organizations/<organization_id> API
    Given I have sent a request to create an organization with claim notes "<scenario_type>" in the payload
    Then The "POST" "/organizations/create" endpoint should return code "200" for creating an organization request with claim notes "<scenario_type>" in the payload
    And The response body of "POST" "/organizations/create" should have notes field with "<claim_notes_value>" value
    When I send a "GET" request to the endpoint "/organizations/<organization_id>" with valid organization_id
    Then The "GET" "/organizations/<organization_id>" endpoint should return code "200"
    And The response body of "GET" "/organizations/<organization_id>" should have notes field with "<claim_notes_value>" value
    
    @AI-7038 @create_claim_notes_enabled_organization
    Examples:
      | scenario_type | claim_notes_value |
      | enabled       | true              |

    @AI-7038 @create_claim_notes_disabled_organization
    Examples:
      | scenario_type | claim_notes_value |
      | disabled      | false             |

  @beta @AI-10257 @create_organization
  # Bug ID : AI-10258 : Notes does not update in PUT /organizations/{id} endpoint
  Scenario: Verify that the PUT /organizations/<organization_id> API enables claim notes status when a valid boolean value is sent in the payload
    When I send a "PUT" request to the endpoint "/organizations/<organization_id>" to "enable" claim notes with valid organization_id
    Then The "PUT" "/organizations/<organization_id>" endpoint should return code "200"
    And The response body of "PUT" "/organizations/<organization_id>" should have notes field with "true" value
    When I send a "GET" request to the endpoint "/organizations/<organization_id>" with valid organization_id
    Then The "GET" "/organizations/<organization_id>" endpoint should return code "200"
    And The response body of "GET" "/organizations/<organization_id>" should have notes field with "true" value

  @beta @AI-10257 @create_claim_notes_enabled_organization
  # Bug ID : AI-10258 : Notes does not update in PUT /organizations/{id} endpoint
  Scenario: Verify that the PUT /organizations/<organization_id> API disables claim notes status when a valid boolean value is sent in the payload
    When I send a "PUT" request to the endpoint "/organizations/<organization_id>" to "disable" claim notes with valid organization_id
    Then The "PUT" "/organizations/<organization_id>" endpoint should return code "200"
    And The response body of "PUT" "/organizations/<organization_id>" should have notes field with "false" value
    When I send a "GET" request to the endpoint "/organizations/<organization_id>" with valid organization_id
    Then The "GET" "/organizations/<organization_id>" endpoint should return code "200"
    And The response body of "GET" "/organizations/<organization_id>" should have notes field with "false" value

  @AI-7037 @create_organization
  Scenario: Verify that the GET /organizations/all API returns claim notes with false status for an organization created with default claim notes status
    When I send a "GET" request to the endpoint "/organizations/all"
    Then The "GET" "/organizations/all" endpoint should return code "200"
    And The response body of "GET" "/organizations/all" should have notes field with "false" value for the organization

  @AI-7037 @create_claim_notes_disabled_organization
  Scenario: Verify that the GET /organizations/all API returns claim notes with false status for an organization created with claim notes disabled
    When I send a "GET" request to the endpoint "/organizations/all"
    Then The "GET" "/organizations/all" endpoint should return code "200"
    And The response body of "GET" "/organizations/all" should have notes field with "false" value for the organization

  @AI-7037 @create_claim_notes_enabled_organization
  Scenario: Verify that the GET /organizations/all API returns claim notes with true status for an organization created with claim notes enabled
    When I send a "GET" request to the endpoint "/organizations/all"
    Then The "GET" "/organizations/all" endpoint should return code "200"
    And The response body of "GET" "/organizations/all" should have notes field with "true" value for the organization

  @beta @AI-7037 @update_organization_to_disable_claim_notes
  # Bug ID : AI-10258 : Notes does not update in PUT /organizations/{id} endpoint
  Scenario: Verify that the GET /organizations/all API returns claim notes with false status for an organization updated with claim notes disabled
    When I send a "GET" request to the endpoint "/organizations/all"
    Then The "GET" "/organizations/all" endpoint should return code "200"
    And The response body of "GET" "/organizations/all" should have notes field with "false" value for the organization

  @beta @AI-7037 @update_organization_to_enable_claim_notes
  # Bug ID : AI-10258 : Notes does not update in PUT /organizations/{id} endpoint
  Scenario: Verify that the GET /organizations/all API returns claim notes with true status for an organization updated with claim notes enabled
    When I send a "GET" request to the endpoint "/organizations/all"
    Then The "GET" "/organizations/all" endpoint should return code "200"
    And The response body of "GET" "/organizations/all" should have notes field with "true" value for the organization

  @AI-7037 @add_organization_and_disable_claim_notes
  Scenario: Verify that the GET /organizations/all API returns claim notes with false status for an organization updated to disable claim notes using POST /organizations/<organization_id>/notes endpoint
    When I send a "GET" request to the endpoint "/organizations/all"
    Then The "GET" "/organizations/all" endpoint should return code "200"
    And The response body of "GET" "/organizations/all" should have notes field with "false" value for the organization

  @AI-7037 @add_organization_and_enable_claim_notes
  Scenario: Verify that the GET /organizations/all API returns claim notes with true status for an organization updated to enable claim notes using POST /organizations/<organization_id>/notes endpoint
    When I send a "GET" request to the endpoint "/organizations/all"
    Then The "GET" "/organizations/all" endpoint should return code "200"
    And The response body of "GET" "/organizations/all" should have notes field with "true" value for the organization
