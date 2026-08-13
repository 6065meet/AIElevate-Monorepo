@common_organization
Feature: API Tests for Connections

  @AI-5974
  Scenario: Verify that the /connections/test-connection API returns status code 200 when a POST request with valid payload
    When I send a "POST" request to the endpoint "/connections/test-connection" with valid payload
    Then The "POST" "/connections/test-connection" endpoint should return code "200"
    And The response body of "POST" "/connections/test-connection" should contain success message

  @AI-5977
  # These scenarios are failing due to AI-8374 : Organization is created in lowercase only through API endpoint POST /organizations/create and Frequency field is not mandatory anymore - closed. Default frequency : daily
  Scenario Outline: Verify that the /connections/test-connection API returns status code 400 when a POST request with invalid payload
    When I send a "POST" request to the endpoint "/connections/test-connection" with "<scenario_type>" in the payload
    Then The "POST" "/connections/test-connection" endpoint should return code "400"
    And The response body of "POST" "/connections/test-connection" should contain validation messages for "<scenario_type>" in the payload
  
    Examples:
      | scenario_type                                        |
      | no data                                              |
      | incorrect data types of fields                       |
      | empty config object                                  |
      | config object having fields with incorrect data type |
      | incorrect values                                     |
  
  # For the validation message related to incorrect database, there is a ticket : AI-7985 - Closed
  # AI-9234 : POST test-connection endpoint started responding 200 instead of 400 in case of database is supplied with no claims - Fixed
  # Bug ID : AI-9438 : POST /connections/test-connection and GET /connections/test-connection/organization_id/connection_id APIs started reporting response code 500 instead of 401/502 in case of incorrect user/password or host/port - Fixed
  Scenario Outline: Verify that the /connections/test-connection API gives validation when POST request is sent with incorrect value of fields in the config object 
    When I send a "POST" request to the endpoint "/connections/test-connection" with "<scenario_type>" in the config object
    Then The "POST" "/connections/test-connection" endpoint should return code "<response_code>"
    And The response body of "POST" "/connections/test-connection" should contain validation message for "<scenario_type>" value in the config object

    @AI-5975
    Examples:
      | scenario_type      | response_code | 
      | incorrect user     | 401           |
      | incorrect password | 401           |

    @AI-5976 
    Examples:
      | scenario_type   | response_code | 
      | incorrect host  | 502           |
      | incorrect port  | 502           |
      | invalid port    | 400           |
      | master database | 400           |

  @AI-6013 @create_organization
  Scenario: Verify that the /connections/test-connection/<organization_id>/<connection_id> API returns status code 200 when a GET request is sent with correct organization_id and connection_id
    When I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with correct organization_id and connection_id
    Then The "GET" "/connections/test-connection/<organization_id>/<connection_id>" endpoint should return code "200"
    And The response body of "GET" "/connections/test-connection/<organization_id>/<connection_id>" should contain success message

  @AI-6014 @create_organization
  Scenario: Verify that the /connections/test-connection/<organization_id>/<connection_id> API returns status code 404 when a GET request is sent with correct organization_id and incorrect connection_id
    When I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with correct organization_id and incorrect connection_id
    Then The "GET" "/connections/test-connection/<organization_id>/<connection_id>" endpoint should return code "400"
    And The response body of "GET" "/connections/test-connection/<organization_id>/<connection_id>" should contain validation message for the incorrect connection_id

  @AI-6014 @create_organization
  Scenario: Verify that the /connections/test-connection/<organization_id>/<connection_id> API returns status code 404 when a GET request is sent with incorrect organization_id and correct connection_id
    When I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with incorrect organization_id and correct connection_id
    Then The "GET" "/connections/test-connection/<organization_id>/<connection_id>" endpoint should return code "404"
    And The response body of "GET" "/connections/test-connection/<organization_id>/<connection_id>" should contain validation message for the incorrect organization_id

  @AI-6015 @create_organization @delayed_assertion 
  # Bug ID : @AI-7917 : GET /connections/test-connection/{orgId}/{connectionId} endpoint is returning success code 200 even if connection ID is supplied of another organization. - Fixed
  Scenario: Verify that the /connections/test-connection/<organization_id>/<connection_id> API returns status code 502 when a GET request is sent with correct organization_id and connection_id of another organization
    When I send a "POST" request to the endpoint "/organizations/create" with valid payload to create another organization
    And I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with correct organization_id and connection_id of another organization
    Then The "GET" "/connections/test-connection/<organization_id>/<connection_id>" endpoint should return code "400" in case of connection_id is supplied of another organization
    And The response body of "GET" "/connections/test-connection/<organization_id>/<connection_id>" should contain validation message for the incorrect ids provided
    When I send a "DELETE" request to the endpoint "/organizations/<id>" with valid organization_id to delete additional organization
    Then The "DELETE" "/organizations/<id>" endpoint should return code "200" on deleting additional organization
  
  @create_organization
  # Bug ID : AI-9438 : POST /connections/test-connection and GET /connections/test-connection/organization_id/connection_id APIs started reporting response code 500 instead of 401/502 in case of incorrect user/password or host/port - Fixed
  Scenario Outline: Verify that the "/connections/test-connection/<organization_id>/<connection_id>" returns error when GET request is sent with an id of an errored connection
    When I send a "PUT" request to the endpoint "/connections/<connection_id>" with correct connection_id and config object with "<scenario_type>" in the payload
    Then The "PUT" "/connections/<connection_id>" endpoint should return code "200"
    When I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with correct organization_id and id of errored connection
    Then The "GET" "/connections/test-connection/<organization_id>/<connection_id>" endpoint should return code "<response_code>"
    And The response body of "GET" "/connections/test-connection/<organization_id>/<connection_id>" should contain error message for errored connection with "<scenario_type>" set

    @AI-6016
    Examples:
      | scenario_type      | response_code | 
      | incorrect user     | 401           |
      | incorrect password | 401           |

    @AI-6017 
    Examples:
      | scenario_type  | response_code | 
      | incorrect host | 502           |
      | incorrect port | 502           |

  @AI-6019 @create_organization
  # Bug ID : AI-9438 : POST /connections/test-connection and GET /connections/test-connection/organization_id/connection_id APIs started reporting response code 500 instead of 401/502 in case of incorrect user/password or host/port - Fixed
  # The "error" field in the response of "GET" "/connections/<connection_id>" is only updated after we call "GET" "/connections/test-connection/<organization_id>/<connection_id>" with respective connection_id and organization_id. Reference : AI-5858
  # For incorrect host, incorrect port related errored connections, it is taking too much time to get reflected in the error field of the response of "GET" "/connections/<connection_id>"
  Scenario Outline: Verify that the /connections/<connection_id> API returns error message in the error field when GET request is sent with an id of an errored connection
    When I send a "PUT" request to the endpoint "/connections/<connection_id>" with correct connection_id and config object with "<scenario_type>" in the payload
    Then The "PUT" "/connections/<connection_id>" endpoint should return code "200"
    When I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with correct organization_id and id of errored connection
    Then The "GET" "/connections/test-connection/<organization_id>/<connection_id>" endpoint should return code "<response_code>"
    When I send a "GET" request to the endpoint "/connections/<connection_id>" with id of an errored connection
    Then The "GET" "/connections/<connection_id>" endpoint should return code "200"
    And The response body of "GET" "/connections/<connection_id>" should contain error message in the "error" field for "<scenario_type>" value set in errored connection

    Examples:
      | scenario_type      | response_code | 
      | incorrect user     | 401           |
      | incorrect password | 401           |

  @AI-6019
  Scenario: Verify that the /connections/<connection_id> API returns status code 404 when GET request is sent inexistent connection_id
  When I send a "GET" request to the endpoint "/connections/<connection_id>" with inexistent connection_id
  Then The "GET" "/connections/<connection_id>" endpoint should return code "404"
  And The response body of "GET" "/connections/<connection_id>" should contain error message for inexistent connection_id

  @AI-6019 @create_organization
  # The "error" field in the response of "GET" "/connections/<connection_id>" is only updated after we call "GET" "/connections/test-connection/<organization_id>/<connection_id>" with respective connection_id and organization_id. Reference : AI-5858
  Scenario: Verify that the /connections/<connection_id> API returns no error in the error field when GET request is sent with an id of a healthy connection
    When I send a "PUT" request to the endpoint "/connections/<connection_id>" with correct connection_id and payload
    Then The "PUT" "/connections/<connection_id>" endpoint should return code "200"
    When I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with correct organization_id and connection_id
    Then The "GET" "/connections/test-connection/<organization_id>/<connection_id>" endpoint should return code "200"
    When I send a "GET" request to the endpoint "/connections/<connection_id>" with healthy connection_id
    Then The "GET" "/connections/<connection_id>" endpoint should return code "200"
    And The response body of "GET" "/connections/<connection_id>" should contain null value in the "error" field
    And The response body of "GET" "/connections/<connection_id>" should matched with the schema

  @AI-5844 @create_organization
  Scenario: Verified that the connection data modified using PUT "/connections/<connection_id>" API is reflected in the response of GET "/connections/<connection_id>" API call
    When I send a "PUT" request to the endpoint "/connections/<connection_id>" with correct connection_id and payload
    Then The "PUT" "/connections/<connection_id>" endpoint should return code "200"
    When I send a "GET" request to the endpoint "/connections/<connection_id>" with healthy connection_id
    Then The "GET" "/connections/<connection_id>" endpoint should return code "200"
    And The response body of "GET" "/connections/<connection_id>" should contain updated details of the connection

  @AI-5850 @create_organization
  Scenario Outline: Verified that the connection data modified using PUT "/connections/<connection_id>" API with errored connection having <scenario_type> is reflected in the response of GET "/connections/<connection_id>" API call
    When I send a "PUT" request to the endpoint "/connections/<connection_id>" with correct connection_id and config object with "<scenario_type>" in the payload
    Then The "PUT" "/connections/<connection_id>" endpoint should return code "200"
    When I send a "GET" request to the endpoint "/connections/<connection_id>" with id of an errored connection
    Then The "GET" "/connections/<connection_id>" endpoint should return code "200"
    And The response body of "GET" "/connections/<connection_id>" should contain updated details of the connection
    When I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with correct organization_id and id of errored connection
    Then The "GET" "/connections/test-connection/<organization_id>/<connection_id>" endpoint should return code "<response_code>"
    And The response body of "GET" "/connections/test-connection/<organization_id>/<connection_id>" should contain error message for errored connection with "<scenario_type>" set

    Examples:
      | scenario_type      | response_code | 
      | incorrect user     | 401           |
      | incorrect password | 401           |
      | incorrect host     | 502           |
      | incorrect port     | 502           |

  @AI-5853 @create_organization
  Scenario Outline: Verified that the connection data modified using PUT "/connections/<connection_id>" API on correcting errored connection having <scenario_type> is reflected in the response of GET "/connections/<connection_id>" API call
    When I send a "PUT" request to the endpoint "/connections/<connection_id>" with correct connection_id and config object with "<scenario_type>" in the payload
    Then The "PUT" "/connections/<connection_id>" endpoint should return code "200"
    When I send a "GET" request to the endpoint "/connections/<connection_id>" with id of an errored connection
    Then The "GET" "/connections/<connection_id>" endpoint should return code "200"
    And The response body of "GET" "/connections/<connection_id>" should contain updated details of the connection
    When I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with correct organization_id and id of errored connection
    Then The "GET" "/connections/test-connection/<organization_id>/<connection_id>" endpoint should return code "<response_code>"
    And The response body of "GET" "/connections/test-connection/<organization_id>/<connection_id>" should contain error message for errored connection with "<scenario_type>" set
    When I send a "PUT" request to the endpoint "/connections/<connection_id>" with correct connection_id and payload
    Then The "PUT" "/connections/<connection_id>" endpoint should return code "200"
    When I send a "GET" request to the endpoint "/connections/<connection_id>" with healthy connection_id
    Then The "GET" "/connections/<connection_id>" endpoint should return code "200"
    And The response body of "GET" "/connections/<connection_id>" should contain updated details of the connection
    When I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with correct organization_id and connection_id
    Then The "GET" "/connections/test-connection/<organization_id>/<connection_id>" endpoint should return code "200"
    And The response body of "GET" "/connections/test-connection/<organization_id>/<connection_id>" should contain success message

    Examples:
      | scenario_type      | response_code | 
      | incorrect user     | 401           |
      | incorrect password | 401           |
      | incorrect host     | 502           |
      | incorrect port     | 502           |
