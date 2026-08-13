@service.ai.connection.manager
Feature: API Tests for Connection Manager Service
  
  @AI-5357
  Scenario: Verify that the /api/v1/connections/<id> API returns status code 404 when a GET request with non-existent Connection id
    When I send a "GET" request to the endpoint "/api/v1/connections/<id>" with non-existent Connection id
    Then The "GET" "/api/v1/connections/<id>" endpoint should return code "404"
    And The response body of "GET" "/api/v1/connections/<id>" should contain error message for non-existent Connection id

  Scenario Outline: Verify that the /api/v1/connections API returns status code 422 when a POST request is sent with invalid payload
    When I send a "POST" request to the endpoint "/api/v1/connections" with "<scenario_type>" in the payload
    Then The "POST" "/api/v1/connections" endpoint should return code "422"
    And The response body of "POST" "/api/v1/connections" should contain error message for "<scenario_type>" in the payload

    @AI-5361
    Examples:
      | scenario_type |
      | no data       |

    @AI-5360
    Examples:
      | scenario_type              |
      | missing frequency field    |
      | incorrect value of fields  |

    @AI-5379
    Examples:
      | scenario_type      |
      | missing name field |

    @AI-5380
    Examples:
      | scenario_type      |
      | missing type field |

    @AI-5381 @AI-5382
    Examples:
      | scenario_type             |
      | fields with empty strings |

    @AI-5383
    Examples:
      | scenario_type        |
      | missing config field |

    @AI-5384
    Examples:
      | scenario_type                                    |
      | port of config field with non-alphanumeric value |

  @AI-5489
  Scenario: Verify that the /api/v1/connections API returns status code 201 when a POST request is sent with a valid payload
    When I send a "POST" request to the endpoint "/api/v1/connections" with a valid payload
    Then The "POST" "/api/v1/connections" endpoint should return code "201" and the response body should match the schema

  @AI-5490 @create_connection_backend
  Scenario: Verify that the /api/v1/connections/<id> API returns status code 200 when a PUT request is sent with a valid payload and valid Connection id
    When I send a "PUT" request to the endpoint "/api/v1/connections/<id>" with a valid payload and valid connection id
    Then The "PUT" "/api/v1/connections/<id>" endpoint should return code "200" and the response body should match the schema

  @AI-5492 @create_connection_backend
  Scenario: Verify that the /api/v1/connections/<id> API returns status code 200 when a GET request is sent with valid Connection id
    When I send a "GET" request to the endpoint "/api/v1/connections/<id>" with valid Connection id
    Then The "GET" "/api/v1/connections/<id>" endpoint should return code "200" and the response body should match the schema

  @AI-5493 @create_connection_backend
  Scenario: Verify that the /api/v1/connections/<id> API returns status code 204 when a DELETE request is sent with valid Connection id
    When I send a "DELETE" request to the endpoint "/api/v1/connections/<id>" with valid Connection id
    Then The "DELETE" "/api/v1/connections/<id>" endpoint should return code "204"

  @AI-5366
  Scenario: Verify that the /api/v1/connections/<id> API returns status code 404 when a DELETE request is sent with non-existent Connection id
    When I send a "DELETE" request to the endpoint "/api/v1/connections/<id>" with non-existent Connection id
    Then The "DELETE" "/api/v1/connections/<id>" endpoint should return code "404"
    And The response body of "DELETE" "/api/v1/connections/<id>" should contain error message for non-existent Connection id

  @AI-5391 @create_connection_backend
  Scenario: Verify that the /api/v1/connections/<id> API returns status code 422 when a PUT request is sent with missing config object in the payload and valid Connection id
    When I send a "PUT" request to the endpoint "/api/v1/connections/<id>" with missing config object in the payload and valid Connection id
    Then The "PUT" "/api/v1/connections/<id>" endpoint should return code "422"
    And The response body of "PUT" "/api/v1/connections/<id>" should contain error message for missing config object in the payload

  @AI-5368 @create_connection_backend
  Scenario: Verify that the /api/v1/connections/<id> API returns password in plain text format when a GET request is sent with valid Connection id
    When I send a "GET" request to the endpoint "/api/v1/connections/<id>" with valid Connection id to check password masking
    Then The "GET" "/api/v1/connections/<id>" endpoint should return code "200"
    And The response body of "GET" "/api/v1/connections/<id>" should contain password in plain text format

  @AI-5424
  Scenario: Verify that the /api/v1/test-connection API returns status code 200 when a POST request is sent with a valid payload
    When I send a "POST" request to the endpoint "/api/v1/test-connection" with a valid payload
    Then The "POST" "/api/v1/test-connection" endpoint should return code "200"
    And The response body of "POST" "/api/v1/test-connection" should contain success message
  
  Scenario Outline: Verify that the /api/v1/test-connection API returns validation when a POST request is sent with incorrect data in the payload
    When I send a "POST" request to the endpoint "/api/v1/test-connection" with "<scenario_type>" in the payload
    Then The "POST" "/api/v1/test-connection" endpoint should return code "<response_code>"
    And The response body of "POST" "/api/v1/test-connection" should contain validation message for "<scenario_type>" in the payload

    @AI-5426
    Examples:
      | scenario_type  | response_code |
      | incorrect host | 502           |
      | incorrect port | 502           |
    
    @AI-5430
    Examples:
      | scenario_type | response_code |
      | no data       | 422           |

    @AI-5572
    Examples:
      | scenario_type      | response_code |
      | incorrect user     | 401           |
      | incorrect password | 401           |

  @AI-5427 @create_organization
  Scenario: Verify that the /api/v1/test-connection/<organization_id>/<connection_id> API returns status code 200 when a GET request is sent with valid Connection id
    When I send a "GET" request to the endpoint "/api/v1/test-connection/<organization_id>/<connection_id>" with valid Connection id
    Then The "GET" "/api/v1/test-connection/<organization_id>/<connection_id>" endpoint should return code "200"
    And The response body of "GET" "/api/v1/test-connection/<organization_id>/<connection_id>" should contain success message for valid Connection id

  @AI-5428 @create_organization
  Scenario: Verify that the /api/v1/test-connection/<organization_id>/<connection_id> API returns status code 404 when a GET request is sent with non-existent Connection id
    When I send a "GET" request to the endpoint "/api/v1/test-connection/<organization_id>/<connection_id>" with non-existent Connection id
    Then The "GET" "/api/v1/test-connection/<organization_id>/<connection_id>" endpoint should return code "404"
    And The response body of "GET" "/api/v1/test-connection/<organization_id>/<connection_id>" should contain error message for non-existent Connection id

  Scenario Outline: Verify that the /api/v1/test-connection API returns status code 422 when a POST request is sent with a invalid payload
    When I send a "POST" request to the endpoint "/api/v1/test-connection" with "<scenario_type>" in the payload to validate schema
    Then The "POST" "/api/v1/test-connection" endpoint should return code "422"
    And The response body of "POST" "/api/v1/test-connection" should contain schema validation message for "<scenario_type>" in the payload

    @AI-5429
    Examples:
      | scenario_type                            |
      | invalid data type of fields for sql type |
      | invalid data type of fields for api type |
      | invalid url format for api type          |

    @AI-5634
    Examples:
      | scenario_type           |
      | missing required fields |

    @AI-5639
    Examples:
      | scenario_type                                   |
      | missing values for required fields for sql type |
      | missing values for required fields for api type |
      | empty values for required fields for api type   |

    @AI-5642
    Examples:
      | scenario_type             |
      | incorrect connection type |

  @AI-5491 @create_connection_backend
  Scenario: Verify that the /api/v1/connections API returns status code 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/api/v1/connections?size=1"
    Then The "GET" "/api/v1/connections" endpoint should return code "200"
    And The response body of "GET" "/api/v1/connections" should matched with the schema

  @beta @AI-5579
  Scenario: Verify that the /api/v1/test-connection API returns status code 200 when a POST request is sent with valid payload for api type connection
    When I send a "POST" request to the endpoint "/api/v1/test-connection" with a valid payload for api type connection
    Then The "POST" "/api/v1/test-connection" endpoint should return code "200"
    And The response body of "POST" "/api/v1/test-connection" should contain success message for a valid api type request
    And The response body of "POST" "/api/v1/test-connection" should matched with the schema

  Scenario Outline: Scenario Outline name: Verify that the /api/v1/test-connection API returns status code 400 when a POST request is sent with empty token for api type connection
    When I send a "POST" request to the endpoint "/api/v1/test-connection" with "<scenario_type>" in the payload with api type
    Then The "POST" "/api/v1/test-connection" endpoint should return code "400"
    And The response body of "POST" "/api/v1/test-connection" should validation message for "<scenario_type>" in the payload with api type
    
    @AI-5574
    Examples:
      | scenario_type  |
      | empty token    |
      | missing Bearer |

    @AI-5746
    Examples:
      | scenario_type |
      | bad domain    |

  @AI-5351
  Scenario: Verify that the /health API returns status code 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/health"
    Then The "GET" "/health" endpoint should return code "200"
    And The response body of "GET" "/health" should contain "Healthy" status

  @AI-5437
  Scenario: Verify that the /api/v1/connection-settings API returns status code 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/api/v1/connection-settings"
    Then The "GET" "/api/v1/connection-settings" endpoint should return code "200"
    And The response body of "GET" "/api/v1/connection-settings" should matched with the schema
  
  @beta @AI-5491 @create_multiple_connections_backend
  Scenario: Verify that the GET /api/v1/connections endpoint returns data of 20 connections by default and data of 15 connections when size parameter is supplied with value 15
    When I send a "GET" request to the endpoint "/api/v1/connections"
    Then The "GET" "/api/v1/connections" endpoint should return code "200"
    And The response body of "GET" "/api/v1/connections" should return data of "20" connections
    When I send a "GET" request to the endpoint "/api/v1/connections?size=15"
    Then The "GET" "/api/v1/connections" endpoint should return code "200"
    And The response body of "GET" "/api/v1/connections" should return data of "15" connections
  
  @AI-7788
  Scenario: Verify that the POST /api/v1/test-connection endpoint returns porper message for a valid connections with no claims
    When I send a "POST" request to the endpoint "/api/v1/test-connection" with database having no claims
    Then The "POST" "/api/v1/test-connection" endpoint should return code "400"
    And The response body of "POST" "/api/v1/test-connection" should contain proper message for the provided database without claims
