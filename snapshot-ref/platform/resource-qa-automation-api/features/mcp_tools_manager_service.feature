@service.ai.mcp.tools.manager
Feature: API Tests for MCP Tools Manager Service.

  @beta @AI-5751 @create_mcp_tool
  Scenario: Verify that POST /api/v1/tools endpoint returns status code 200 when a request is sent with valid payload
    Then The response status code should be "200"
    And The response body of "POST" "/api/v1/tools" should contain tool ID
