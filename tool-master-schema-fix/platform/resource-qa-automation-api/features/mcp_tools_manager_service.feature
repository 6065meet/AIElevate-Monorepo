@service.ai.mcp.tools.manager @retry_on_failure
Feature: API Tests for MCP Tools Manager Service.

  @AI-5751 @AI-5859 @create_api_mcp_tool
  Scenario: Verify that POST /api/v1/tools endpoint returns status code 200 when a request is sent with valid payload and api tool type
    Then The response status code should be "200"
    And The response body of "POST" "/api/v1/tools" should contain tool ID

  @intensive
  Scenario Outline: Verify that POST /api/v1/tools endpoint returns status code 422 when a request is sent with invalid payload and api tool type
    When I send a "POST" request to the endpoint "/api/v1/tools" with "<scenario_type>" in the payload with api tool type
    Then The response status code should be "422"
    And The response body of "POST" "/api/v1/tools" should contain validation message for "<scenario_type>" in the payload with api tool type
  
    @AI-5817
    Examples:
      | scenario_type         |
      | missing name property |
      | empty name property   |

    @AI-4971
    Examples:
      | scenario_type                |
      | missing description property |
      | empty description property   |

    @AI-4876
    Examples:
      | scenario_type     |
      | missing tool type |
      | empty tool type   |
    
    @AI-5818
    Examples:
      | scenario_type     |
      | invalid tool type |

    @AI-5752
    Examples:
      | scenario_type          |
      | missing param property |

    @AI-4973
    Examples:
      | scenario_type        |
      | empty param property |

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

  @AI-5756 @create_api_mcp_tool
  Scenario: Verify that GET /api/v1/tools/<doc_id> endpoint returns status code 200 when a request is sent with valid tool ID
    When I send a "GET" request to the endpoint "/api/v1/tools/<doc_id>" with valid tool ID
    Then The response status code should be "200"
    And The response body of "GET" "/api/v1/tools/<doc_id>" should contain tool name and parameters

  @AI-5757 @create_api_mcp_tool
  Scenario: Verify that GET /api/v1/tools/<doc_id> endpoint returns status code 404  when a request is sent with non-existent tool ID
    When I send a "GET" request to the endpoint "/api/v1/tools/<doc_id>" with non-existent tool ID
    Then The response status code should be "404"
    And The response body of "GET" "/api/v1/tools/<doc_id>" should contain error message for non-existent tool ID

  @AI-5670 @AI-5859 @create_database_mcp_tool
  Scenario: Verify that POST /api/v1/tools endpoint returns status code 200 when a request is sent with valid payload and database tool type
    Then The response status code should be "200"
    And The response body of "POST" "/api/v1/tools" should contain tool ID

  @intensive @AI-5834
  Scenario Outline: Verify that POST /api/v1/tools endpoint returns status code 422 when a request is sent with invalid payload and database tool type
    When I send a "POST" request to the endpoint "/api/v1/tools" with "<scenario_type>" in the payload with database tool type
    Then The response status code should be "422"
    And The response body of "POST" "/api/v1/tools" should contain validation message for "<scenario_type>" in the payload with database tool type
  
    Examples:
      | scenario_type                   |
      | empty param property            |
      | missing from object             |
      | missing select object           |
      | missing from and select objects |
      | empty from object               |
      | empty select object             |
      | empty from and select objects   |
      | invalid from object             |
      | invalid select object           |
      | invalid from and select objects |

  @AI-5860 @create_api_dynamic_mcp_tool
  Scenario: Verify that POST /api/v1/tools endpoint returns status code 200 when a request is sent with valid payload having api tool type and dynamic true
    Then The response status code should be "200"
    And The response body of "POST" "/api/v1/tools" should contain tool ID

  @AI-5860 @create_api_empty_value_dynamic_mcp_tool
  Scenario: Verify that POST /api/v1/tools endpoint returns status code 200 when a request is sent with valid payload having api tool type, dynamic true and empty value
    Then The response status code should be "200"
    And The response body of "POST" "/api/v1/tools" should contain tool ID

  @AI-5861 @create_database_dynamic_mcp_tool
  Scenario: Verify that POST /api/v1/tools endpoint returns status code 200 when a request is sent with valid payload having database tool type and dynamic true
    Then The response status code should be "200"
    And The response body of "POST" "/api/v1/tools" should contain tool ID

  @AI-5861 @create_database_empty_value_dynamic_mcp_tool
  Scenario: Verify that POST /api/v1/tools endpoint returns status code 200 when a request is sent with valid payload having database tool type, dynamic true and empty value
    Then The response status code should be "200"
    And The response body of "POST" "/api/v1/tools" should contain tool ID

  @AI-5759 @create_api_mcp_tool
  Scenario: Verify that PUT /api/v1/tools/<doc_id> endpoint returns status code 200 and updated api tool details when a request is sent with valid a payload and valid tool ID
    Then The response status code should be "200"
    When I send a "PUT" request to the endpoint "/api/v1/tools/<doc_id>" with valid payload for api tool type
    Then The response status code should be "200"
    And The response body of "PUT" "/api/v1/tools/<doc_id>" should contain tool ID and updated details of api tool
    When I send a "GET" request to the endpoint "/api/v1/tools/<doc_id>" with valid tool ID
    Then The response status code should be "200"
    And The response body of "GET" "/api/v1/tools/<doc_id>" should contain updated details of api tool

  @AI-5759 @create_database_mcp_tool
  Scenario: Verify that PUT /api/v1/tools/<doc_id> endpoint returns status code 200 and updated database tool details when a request is sent with valid a payload and valid tool ID
    Then The response status code should be "200"
    When I send a "PUT" request to the endpoint "/api/v1/tools/<doc_id>" with valid payload for database tool type
    Then The response status code should be "200"
    And The response body of "PUT" "/api/v1/tools/<doc_id>" should contain tool ID and updated details of database tool
    When I send a "GET" request to the endpoint "/api/v1/tools/<doc_id>" with valid tool ID
    Then The response status code should be "200"
    And The response body of "GET" "/api/v1/tools/<doc_id>" should contain updated details of database tool

  @AI-5773 @delayed_assertion @create_organization
  Scenario: Verify that PUT /api/v1/tools/<doc_id> endpoint returns status code 200 and upsert api tool when a request is sent with valid a payload and non-existent tool ID
    When I send a "PUT" request to the endpoint "/api/v1/tools/<doc_id>" with valid payload for api tool type and non-existent tool ID
    Then The response status code should be "200" for upsert operation
    And The response body of "PUT" "/api/v1/tools/<doc_id>" should contain tool ID of upserted api tool
    When I send a "GET" request to the endpoint "/api/v1/tools/<doc_id>" with valid tool ID of upserted api tool
    Then The response status code should be "200" for upserted api tool
    And The response body of "GET" "/api/v1/tools/<doc_id>" should contain name of upserted api tool

  @AI-5773 @delayed_assertion @create_organization
  Scenario: Verify that PUT /api/v1/tools/<doc_id> endpoint returns status code 200 and upsert database tool when a request is sent with valid a payload and non-existent tool ID
    When I send a "PUT" request to the endpoint "/api/v1/tools/<doc_id>" with valid payload for database tool type and non-existent tool ID
    Then The response status code should be "200" for upsert operation
    And The response body of "PUT" "/api/v1/tools/<doc_id>" should contain tool ID of upserted database tool
    When I send a "GET" request to the endpoint "/api/v1/tools/<doc_id>" with valid tool ID of upserted database tool
    Then The response status code should be "200" for upserted database tool
    And The response body of "GET" "/api/v1/tools/<doc_id>" should contain name of upserted database tool

  @intensive @create_api_mcp_tool
  Scenario Outline: Verify that PUT /api/v1/tools/<doc_id> endpoint returns status code 422 when a request is sent with invalid payload
    When I send a "PUT" request to the endpoint "/api/v1/tools/<doc_id>" with "<scenario_type>" in the payload
    Then The response status code should be "422"
    And The response body of "PUT" "/api/v1/tools/<doc_id>" should contain validation message for "<scenario_type>" in the payload
  
    @AI-5762
    Examples:
      | scenario_type        |
      | missing param object |

    @AI-5769
    Examples:
      | scenario_type         |
      | missing name property |

    @AI-4974
    Examples:
      | scenario_type                |
      | missing description property |

    @AI-4885
    Examples:
      | scenario_type     |
      | missing tool type |
      | empty tool type   |
      | invalid tool type |

    @AI-4977
    Examples:
      | scenario_type                      |
      | empty param property api tool      |
      | empty param property database tool |

    @AI-5772
    Examples:
      | scenario_type                  |
      | empty properties api tool      |
      | empty properties database tool |

  @AI-5760
  Scenario Outline: Verify that DELETE /api/v1/tools/<doc_id> endpoint returns status code 200 when a request is sent with valid tool ID of "<tool_type>" type
    When I send a "DELETE" request to the endpoint "/api/v1/tools/<doc_id>" with valid tool ID
    Then The response status code should be "200"
    And The response body of "DELETE" "/api/v1/tools/<doc_id>" should contain success message

    @create_api_mcp_tool
    Examples:
      | tool_type |
      | api       |

    @create_database_mcp_tool
    Examples:
      | tool_type |
      | database  |

  @AI-5763
  Scenario: Verify that DELETE /api/v1/tools/<doc_id> endpoint returns status code 404 when a request is sent with non-existent tool ID
    When I send a "DELETE" request to the endpoint "/api/v1/tools/<doc_id>" with non-existent tool ID
    Then The response status code should be "404"
    And The response body of "DELETE" "/api/v1/tools/<doc_id>" should contain validation message for non-existent tool ID

  @AI-5812
  Scenario: Verify that GET /api/v1/tools endpoint returns status code 200 when a request is sent
    When I send a "GET" request to the endpoint "/api/v1/tools?size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/api/v1/tools" should contain list of tools

  @AI-5814 @get_tools_and_create_mcp_api_tool
  Scenario: Verify that GET /api/v1/tools endpoint returns newly added api tool
    When I send a "GET" request to the endpoint "/api/v1/tools?size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/api/v1/tools" should contain newly added tool
    And The response body of "GET" "/api/v1/tools" should contain existing tools

  @AI-5814 @get_tools_and_create_mcp_database_tool
  Scenario: Verify that GET /api/v1/tools endpoint returns newly added database tool
    When I send a "GET" request to the endpoint "/api/v1/tools?size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/api/v1/tools" should contain newly added tool
    And The response body of "GET" "/api/v1/tools" should contain existing tools

  @AI-5764 @beta
  Scenario: Verify that GET /api/v1/tools/export endpoint returns status code 200 and body with list of tools
    Given There are multiple non-automation tools available in the system
    When I send a "GET" request to the endpoint "/api/v1/tools/export"
    Then The response status code should be "200"
    And The response body of "GET" "/api/v1/tools/export" should contain list of tools

  @sanity
  Scenario: Verify that the /health endpoint of the MCP Tools Manager Service returns status code 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/health"
    Then The response status code should be "200"
    And The response body of "GET" "/health" should contain a field "status" with value "Healthy"
