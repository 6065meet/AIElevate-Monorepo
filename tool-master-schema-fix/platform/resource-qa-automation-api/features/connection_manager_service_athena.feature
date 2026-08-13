@service.ai.connection.manager @athenahealth @retry_on_failure
Feature: API Tests for Connection Manager Service with AthenaHealth connection

  @AI-14517
  Scenario: Verify that the /api/v1/connection-settings API returns configuration for API type connection
    When I send a "GET" request to the endpoint "/api/v1/connection-settings"
    Then The response status code should be "200"
    And The response body of "GET" "/api/v1/connection-settings" should include the configuration for API type connection

  @athena_connection_wait @AI-14519
  Scenario: Verify that the POST /api/v1/connections endpoint returns status code 200 for the API oath2 client credential connection
    When I send a "POST" request to the endpoint "/api/v1/connections" with the API oath2 client credential connection payload
    Then The response status code should be "201" and the response body of "POST" "/api/v1/connections" should match the schema for API oath2 client credential connection

  @athena_connection_wait @AI-14550
  Scenario: Verify that the POST /api/v1/test-connection endpoint returns status code 200 for the API oath2 client credential connection
    When I send a "POST" request to the endpoint "/api/v1/test-connection" with the API oath2 client credential connection payload
    Then The response status code should be "200"
    And The response body of "POST" "/api/v1/test-connection" should contain success message for the API oath2 client credential connection

  @athena_connection_wait @AI-14550
  Scenario: Verify that the POST /api/v1/test-connection endpoint returns status code 200 for the API oath2 client credential connection with test object
    When I send a "POST" request to the endpoint "/api/v1/test-connection" with the API oath2 client credential connection having with test object in the payload 
    Then The response status code should be "200"
    And The response body of "POST" "/api/v1/test-connection" should contain success message for the API oath2 client credential test connection

  @create_api_oath2_connection_backend @athena_connection_wait @AI-14650
  Scenario: Verify that the PUT /api/v1/connections/<connection_id> endpoint returns status code 200 for the API oath2 client credential connection
    When I send a "PUT" request to the endpoint "/api/v1/connections/<connection_id>" with the API oath2 client credential connection payload and valid Connection ID
    Then The response status code should be "200"
    Then The response body of "PUT" "/api/v1/connections/<connection_id>" should match the schema for API oath2 client credential connection

  @create_api_oath2_connection_backend @athena_connection_wait @AI-14522
  Scenario: Verify that the GET /api/v1/connections endpoint returns status code 200 and the API oath2 client credential connection in the response
    When I send a "GET" request to the endpoint "/api/v1/connections?page=1&page_size=200&sort_by=created_at&sort_direction=desc&size=200"
    Then The response status code should be "200"
    Then The response body of "GET" "/api/v1/connections" should contain ID of API oath2 client credential connection

  @create_api_oath2_connection_backend @athena_connection_wait @AI-14522
  Scenario: Verify that the GET /api/v1/connections/<connection_id> endpoint returns status code 200 and the API oath2 client credential connection in the response
    When I send a "GET" request to the endpoint "/api/v1/connections/<connection_id>" with ID of API oath2 client credential connection
    Then The response status code should be "200"
    Then The response body of "GET" "/api/v1/connections/<connection_id>" should match the schema for API oath2 client credential connection
