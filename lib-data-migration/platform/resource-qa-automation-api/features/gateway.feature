@service.ai.gateway
Feature: API Tests for Gateway Service. This also includes scenarios which require interactions with multiple services.

  @AI-5425 @create_connection_with_gateway
  Scenario: Verify that newly created connection exist in response of GET "/data/api/v1/data/indices/connections/docs" endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs?size=1000"
    Then The "GET" "/data/api/v1/data/indices/connections/docs" endpoint should return code "200"
    And The response body of "GET" "/data/api/v1/data/indices/connections/docs" should contain id of the created connection

  @AI-5432
  Scenario: Verify that "main_connection_configurations" exist in response of GET "/data/api/v1/data/indices" endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices"
    Then The "GET" "/data/api/v1/data/indices" endpoint should return code "200"
    And The response body of "GET" "/data/api/v1/data/indices" should contain "main_connection_configurations" index

  @AI-5791 @create_organization
  Scenario: Verify that status is healthy in the response of GET "/data/api/v1/data/indices/organizations/docs" endpoint and error is null in the response of GET "/data/api/v1/data/indices/connections/docs" endpoint for a valid organization
    When I send a "GET" request to the endpoint "/connection-manager/api/v1/test-connection/<organization_id>/<connection_id>" with valid Connection id and Organization id
    Then The "GET" "/connection-manager/api/v1/test-connection/<organization_id>/<connection_id>" endpoint should return code "200"
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/organizations/docs?size=1000"
    Then The "GET" "/data/api/v1/data/indices/organizations/docs" endpoint should return code "200"
    And The response body of "GET" "/data/api/v1/data/indices/organizations/docs" should contain status as "healthy" for the valid organization
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs?size=1000"
    Then The "GET" "/data/api/v1/data/indices/connections/docs" endpoint should return code "200"
    And The response body of "GET" "/data/api/v1/data/indices/connections/docs" should contain error as null for the valid organization
