@service.ai.mcp.tools.manager
Feature: API Tests for MCP Tools Manager Service.

  @beta @AI-5751 @AI-5859 @create_api_mcp_tool
  Scenario: Verify that POST /api/v1/tools endpoint returns status code 200 when a request is sent with valid payload and api tool type
    Then The response status code should be "200"
    And The response body of "POST" "/api/v1/tools" should contain tool ID

  @beta
  Scenario Outline: Verify that POST /api/v1/tools endpoint returns status code 422 when a request is sent with invalid payload and api tool type
    When I send a "POST" request to the endpoint "/api/v1/tools" with "<scenario_type>" in the payload with api tool type
    Then The response status code should be "422"
    And The response body of "POST" "/api/v1/tools" should contain validation message for "<scenario_type>" in the payload with api tool type
  
    @AI-5817
    Examples:
      | scenario_type         |
      | missing name property |
      | empty name property   |

    @AI-5818
    Examples:
      | scenario_type     |
      | invalid tool type |

    @AI-5752
    Examples:
      | scenario_type          |
      | missing param property |

    @AI-5833
    Examples:
      | scenario_type                  |
      | missing method object          |
      | missing uri object             |
      | missing method and uri objects |
      | empty method object            |
      | empty uri object               |
      | empty method and uri objects   |
      | invalid method object          |
      | invalid uri object             |
      | invalid method and uri objects |

  @beta @AI-5756 @create_api_mcp_tool
  Scenario: Verify that GET /api/v1/tools/<doc_id> endpoint returns status code 200 when a request is sent with valid tool ID
    When I send a "GET" request to the endpoint "/api/v1/tools/<doc_id>" with valid tool ID
    Then The response status code should be "200"
    And The response body of "GET" "/api/v1/tools/<doc_id>" should contain tool name and parameters

  @beta @AI-5757 @create_api_mcp_tool
  Scenario: Verify that GET /api/v1/tools/<doc_id> endpoint returns status code 404  when a request is sent with non-existent tool ID
    When I send a "GET" request to the endpoint "/api/v1/tools/<doc_id>" with non-existent tool ID
    Then The response status code should be "404"
    And The response body of "GET" "/api/v1/tools/<doc_id>" should contain error message for non-existent tool ID

  @beta @AI-5837 @AI-5859 @create_database_mcp_tool
  Scenario: Verify that POST /api/v1/tools endpoint returns status code 200 when a request is sent with valid payload and database tool type
    Then The response status code should be "200"
    And The response body of "POST" "/api/v1/tools" should contain tool ID

  @beta @AI-5834
  Scenario Outline: Verify that POST /api/v1/tools endpoint returns status code 422 when a request is sent with invalid payload and database tool type
    When I send a "POST" request to the endpoint "/api/v1/tools" with "<scenario_type>" in the payload with database tool type
    Then The response status code should be "422"
    And The response body of "POST" "/api/v1/tools" should contain validation message for "<scenario_type>" in the payload with database tool type
  
    Examples:
      | scenario_type                   |
      | missing from object             |
      | missing select object           |
      | missing from and select objects |
      | empty from object               |
      | empty select object             |
      | empty from and select objects   |
      | invalid from object             |
      | invalid select object           |
      | invalid from and select objects |

  @beta @AI-5860 @create_api_dynamic_mcp_tool
  Scenario: Verify that POST /api/v1/tools endpoint returns status code 200 when a request is sent with valid payload having api tool type and dynamic true
    Then The response status code should be "200"
    And The response body of "POST" "/api/v1/tools" should contain tool ID

  @beta @AI-5860 @create_api_empty_value_dynamic_mcp_tool
  Scenario: Verify that POST /api/v1/tools endpoint returns status code 200 when a request is sent with valid payload having api tool type, dynamic true and empty value
    Then The response status code should be "200"
    And The response body of "POST" "/api/v1/tools" should contain tool ID

  @beta @AI-5861 @create_database_dynamic_mcp_tool
  Scenario: Verify that POST /api/v1/tools endpoint returns status code 200 when a request is sent with valid payload having database tool type and dynamic true
    Then The response status code should be "200"
    And The response body of "POST" "/api/v1/tools" should contain tool ID

  @beta @AI-5861 @create_database_empty_value_dynamic_mcp_tool
  Scenario: Verify that POST /api/v1/tools endpoint returns status code 200 when a request is sent with valid payload having database tool type, dynamic true and empty value
    Then The response status code should be "200"
    And The response body of "POST" "/api/v1/tools" should contain tool ID
