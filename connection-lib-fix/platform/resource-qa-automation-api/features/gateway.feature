@service.ai.gateway
Feature: API Tests for Gateway Service. This also includes scenarios which require interactions with multiple services.

  @AI-5425 @create_connection_with_gateway
  Scenario: Verify that newly created connection exist in response of GET "/data/api/v1/data/indices/connections/docs" endpoint
    Given I have details of newly created connection
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs?size=1000"
    Then The "GET" "/data/api/v1/data/indices/connections/docs" endpoint should return code "200"
    And The response body of "GET" "/data/api/v1/data/indices/connections/docs" should contain details of the created connection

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
    And The response body of "GET" "/data/api/v1/data/indices/connections/docs" should contain error as null for the valid connection

  @AI-5792
  Scenario Outline: Verify that status is error in the response of GET "/data/api/v1/data/indices/organizations/docs" endpoint and a proper error message in the response of GET "/data/api/v1/data/indices/connections/docs" endpoint for an organization with errored connection
    When I send a "GET" request to the endpoint "/connection-manager/api/v1/test-connection/<organization_id>/<connection_id>" with valid Connection id and Organization id
    Then The "GET" "/connection-manager/connections/test-connection/<organization_id>/<connection_id>" endpoint should return code "<response_code>"
    And The response body of "GET" "/connection-manager/connections/test-connection/<organization_id>/<connection_id>" should contain error message for errored connection with "<scenario_type>" set
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/organizations/docs?size=1000"
    Then The "GET" "/data/api/v1/data/indices/organizations/docs" endpoint should return code "200"
    And The response body of "GET" "/data/api/v1/data/indices/organizations/docs" should contain status as "error" for the organization with errored connection
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs?size=1000"
    Then The "GET" "/data/api/v1/data/indices/connections/docs" endpoint should return code "200"
    And The response body of "GET" "/data/api/v1/data/indices/connections/docs" should contain error message for the errored connection with "<scenario_type>" set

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

