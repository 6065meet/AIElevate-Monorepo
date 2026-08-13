@service.ai.data @retry_on_failure
Feature: API Tests for Data Service
  
  @AI-2322
  Scenario: Verify that the GET /api/v1/data/indices endpoint returns status code 200
    When I send a "GET" request to the endpoint "/api/v1/data/indices"
    Then The response status code should be "200"
    And The response body of "GET" "/api/v1/data/indices" should contain list of indices
    And The response body of "GET" "/api/v1/data/indices" should matched with the schema

  @AI-2324
  Scenario: Verify that the GET /api/v1/data/indices/connections/docs endpoint returns status code 200 and response body returns connection documents
    When I send a "GET" request to the endpoint "/api/v1/data/indices/connections/docs"
    Then The response status code should be "200"
    And The response body of "GET" "/api/v1/data/indices/connections/docs" should matched with the schema

  @AI-2325
  Scenario: Verify the format of name of indices returned by /api/v1/data/indices endpoint
    When I send a "GET" request to the endpoint "/api/v1/data/indices"
    Then The response status code should be "200"
    Then The response body of "GET" "/api/v1/data/indices" should contain list of indices
    And Each index name in the response body of "GET" "/api/v1/data/indices" should be in lowercase without spaces


  @AI-2327 @delayed_assertion 
  Scenario: Verify that POST /api/v1/data/indices/connections endpoint return code 201 and created connection is reflected in GET /api/v1/data/indices/connections/docs endpoint
    When I send a "POST" request to the endpoint "/api/v1/data/indices/connections" with valid payload to create a connection
    Then The response status code should be "201" on creating a connection with valid payload
    And The response of "POST" "/api/v1/data/indices/connections" endpoint should contain doc_id, index, version and result fields
    And The result field should be set to "created" in the response of "POST" "/api/v1/data/indices/connections" endpoint
    And The version field should be "1" in the response of "POST" "/api/v1/data/indices/connections" endpoint
    When I send a "GET" request to the endpoint "/api/v1/data/indices/connections/docs?size=1000"
    Then The response status code should be "200" on getting list of the connections
    And The response body of "GET" "/api/v1/data/indices/connections/docs" should contain details of newly created connection
    When I send a "DELETE" request to the endpoint "/api/v1/data/indices/connections/<connection_id>" with valid connection ID
    Then The response status code should be "200" on deleting the connection

  @intensive @AI-2328
  Scenario Outline: Verify that POST /api/v1/data/indices/connections endpoint returns code 422 on supplying invalid payload
    When I send a "POST" request to the endpoint "/api/v1/data/indices/connections" with "<scenario_type>" in the payload
    Then The response status code should be "422"
    And The response body of "POST" "/api/v1/data/indices/connections" endpoint should contain error message for "<scenario_type>" in the payload

    Examples:
      | scenario_type                            |
      | no data                                  |
      | incorrect type of document_body property |

  @AI-2328
  Scenario: Verify that POST /api/v1/data/indices/connections endpoint returns code 400 on supplying empty document_body
    When I send a "POST" request to the endpoint "/api/v1/data/indices/connections" with "empty document_body" in the payload
    Then The response status code should be "400"
    And The response body of "POST" "/api/v1/data/indices/connections" endpoint should contain error message for "empty document_body" in the payload

  @AI-2330 @create_connection_backend
  Scenario: Verify that PUT /api/v1/data/indices/connections/<connection_id> endpoint returns code 400 on supplying empty payload
    When I send a "PUT" request to the endpoint "/api/v1/data/indices/connections/<connection_id>" with empty payload
    Then The response status code should be "400"
    And The response body of "PUT" "/api/v1/data/indices/connections/<connection_id>" endpoint should contain error message for the empty payload
  
  @AI-2330 @AI-2331 @create_connection_backend
  Scenario: Verify that PUT /api/v1/data/indices/connections/<connection_id> endpoint returns code 200 and updates the connection details on supplying valid payload
    When I send a "PUT" request to the endpoint "/api/v1/data/indices/connections/<connection_id>" with valid payload to update the connection
    Then The response status code should be "200"
    And The response of "PUT" "/api/v1/data/indices/connections/<connection_id>" should contain success message
    When I send a "GET" request to the endpoint "/api/v1/data/indices/connections/docs/<connection_id>" to get the details of the connection
    Then The response status code should be "200"
    And The response body of "GET" "/api/v1/data/indices/connections/docs/<connection_id>" should contain updated details of the connection

  @AI-2332 @create_connection_backend
  Scenario: Verify that DELETE /api/v1/data/indices/connections/<connection_id> endpoint returns code 200 on deleting the connection and the deleted connection should not be reflected in GET /api/v1/data/indices/connections/docs endpoint
    When I send a "DELETE" request to the endpoint "/api/v1/data/indices/connections/<connection_id>" with valid connection ID to delete the connection
    Then The response status code should be "200"
    And The response body of "DELETE" "/api/v1/data/indices/connections/<connection_id>" endpoint should contain success message
    When I send a "GET" request to the endpoint "/api/v1/data/indices/connections/docs?size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/api/v1/data/indices/connections/docs" should not contain details of deleted connection

  @AI-2333
  Scenario: Verify that DELETE /api/v1/data/indices/connections/<connection_id> endpoint returns code 404 on deleting connection with non-existent connection ID
    When I send a "DELETE" request to the endpoint "/api/v1/data/indices/connections/<connection_id>" with non-existent connection ID to delete the connection
    Then The response status code should be "404"
    And The response body of "DELETE" "/api/v1/data/indices/connections/<connection_id>" endpoint should contain error message for non-existent connection ID

  @AI-2335 @create_connection_backend
  Scenario: Verify that DELETE /api/v1/data/indices/nonexistent_index/<connection_id> endpoint returns code 404 on deleting connection with non-existent index name
    When I send a "DELETE" request to the endpoint "/api/v1/data/indices/nonexistent_index/<connection_id>" with valid connection ID
    Then The response status code should be "404"
    And The response body of "DELETE" "/api/v1/data/indices/nonexistent_index/<connection_id>" endpoint should contain error message for non-existent index name

  @AI-2341 @create_connection_backend
  Scenario: Verify that POST /api/v1/data/indices/nonexistent_index/search endpoint returns code 404 for non-existent index name
    When I send a "POST" request to the endpoint "/api/v1/data/indices/nonexistent_index/search" with non-existent connection ID
    Then The response status code should be "404"
    And The response body of "POST" "/api/v1/data/indices/nonexistent_index/search" endpoint should contain error message for non-existent index name

  @AI-2341 @create_connection_backend
  Scenario: Verify that POST /api/v1/data/indices/nonexistent_index/search/field endpoint returns code 404 for non-existent index name
    When I send a "POST" request to the endpoint "/api/v1/data/indices/nonexistent_index/search/field" with non-existent connection ID
    Then The response status code should be "404"
    And The response body of "POST" "/api/v1/data/indices/nonexistent_index/search/field" endpoint should contain error message for non-existent index name

  @AI-2342 @create_connection_backend
  Scenario: Verify that GET /api/v1/data/indices/nonexistent_index/docs/<doc_id> endpoint returns code 404 for non-existent index name
    When I send a "GET" request to the endpoint "/api/v1/data/indices/nonexistent_index/docs/<doc_id>" with non-existent connection ID
    Then The response status code should be "404"
    And The response body of "GET" "/api/v1/data/indices/nonexistent_index/docs/<doc_id>" endpoint should contain error message for non-existent index name

  @AI-2343
  Scenario: Verify that GET /api/v1/data/indices/connections/docs/<doc_id> endpoint returns code 404 for non-existent document ID
    When I send a "GET" request to the endpoint "/api/v1/data/indices/connections/docs/123456789abcdef"
    Then The response status code should be "404"
    And The response body of "GET" "/api/v1/data/indices/connections/docs/123456789abcdef" endpoint should contain error message for non-existent document ID

  @sanity @AI-2344
  Scenario: Verify that GET /health endpoint of the Data Service returns status code 200
    When I send a "GET" request to the endpoint "/health"
    Then The response status code should be "200"
    And The response body of "GET" "/health" should contain a field "status" with value "Healthy" 

  @sanity @organization_with_mock_claims
  Scenario: Verify that GET /api/v1/data/indices/claims/docs/<doc_id> endpoint returns status code 200 and response body has KPI objects for claims retuned by POST /claims endpoint
    Given I have mock claims
    Then The "GET" "/api/v1/data/indices/claims/docs/<doc_id>" endpoint returns status code 200 and response body has KPI objects for claims retuned by POST /claims endpoint

  @sanity @organization_with_mock_claims
  Scenario: Verify that claims returned by POST /claims API are available in the GET /api/v1/data/indices/claims/docs/<doc_id> endpoint with recommendation field and proper organization_id in the response body
    Given I have mock claims
    Then The "GET" "/api/v1/data/indices/claims/docs/<doc_id>" endpoint returns status code 200 and response body has recommendation field and proper organization_id for claims retuned by POST /claims endpoint

  @sanity @create_organization @AI-10887
  Scenario: Verify that POST /api/v1/sql/run endpoint returns status code 200 for a valid sql connection
    When I send a "POST" request to the endpoint "/api/v1/sql/run" with valid payload to run SQL query on a valid SQL connection
    Then The response status code should be "200"
    And The response body of "POST" "/api/v1/sql/run" should contain details

  @intensive @AI-10887
  Scenario Outline: Verify that POST /api/v1/sql/run endpoint returns status code 422 for invalid payload
    When I send a "POST" request to the endpoint "/api/v1/sql/run" with "<scenario_type>" in the payload
    Then The response status code should be "422"
    And The response body of "POST" "/api/v1/sql/run" should contain error message for "<scenario_type>" in the payload

    Examples:
      | scenario_type                     |
      | no data                           |
      | incorrect data type of properties |
      | big integer values                |
      | zero integer values               |

  @AI-10887
  Scenario: Verify that POST /api/v1/sql/run endpoint returns status code 404 for invalid connection ID
    When I send a "POST" request to the endpoint "/api/v1/sql/run" with invalid connection ID in the payload
    Then The response status code should be "404"
    And The response body of "POST" "/api/v1/sql/run" should contain error message for invalid connection ID in the payload

  @AI-10887 @create_organization
  Scenario: Verify that POST /api/v1/sql/run endpoint returns status code 500 for invalid sql query
    When I send a "POST" request to the endpoint "/api/v1/sql/run" with invalid sql query in the payload
    Then The response status code should be "500"
    And The response body of "POST" "/api/v1/sql/run" should contain error message for invalid sql query in the payload

  @AI-10889 @create_organization
  Scenario: Verify that POST /api/v1/sql/run endpoint returns status code 400 for the update query
    When I send a "POST" request to the endpoint "/api/v1/sql/run" with sql update operation in the payload
    Then The response status code should be "400"
    And The response body of "POST" "/api/v1/sql/run" should contain validation message for sql update operation in the payload

  @AI-10889 @create_organization
  Scenario: Verify that POST /api/v1/sql/run endpoint returns entries as per the value set in the limit parameter
    When I send a "POST" request to the endpoint "/api/v1/sql/run" with limit parameter in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/api/v1/sql/run" should not contain number of entries more than value set in the limit parameter of the payload
