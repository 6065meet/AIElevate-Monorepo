@service.ai.gateway
Feature: API Tests for Gateway Service. This also includes scenarios which require interactions with multiple services.

  @AI-5425 @create_connection_backend
  Scenario: Verify that newly created connection exists in response of GET "/data/api/v1/data/indices/connections/docs" endpoint
    Given I have details of newly created connection
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs?size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/connections/docs" should contain details of the created connection

  @AI-5425
  Scenario: Verify that index starts with "main_connections_" exist in response of GET "/data/api/v1/data/indices" endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices" should contain index starts with "main_connections_" name

  @AI-5432
  Scenario: Verify that "main_connection_configurations" exists in response of GET "/data/api/v1/data/indices" endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices" should contain "main_connection_configurations" index

  @AI-5791 @create_organization
  Scenario: Verify that status is healthy in the response of GET "/data/api/v1/data/indices/organizations/docs" endpoint and error is null in the response of GET "/data/api/v1/data/indices/connections/docs" endpoint for a valid organization
    When I send a "GET" request to the endpoint "/connection-manager/api/v1/test-connection/<organization_id>/<connection_id>" with valid Connection id and Organization id
    Then The response status code should be "200"
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/organizations/docs?size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/organizations/docs" should contain status as "healthy" for the valid organization
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs?size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/connections/docs" should contain error as null for the valid connection

  Scenario Outline: Verify that status is error in the response of GET "/data/api/v1/data/indices/organizations/docs" endpoint and a proper error message in the response of GET "/data/api/v1/data/indices/connections/docs" endpoint for an organization with errored connection
    When I send a "GET" request to the endpoint "/connection-manager/api/v1/test-connection/<organization_id>/<connection_id>" with valid Connection id and Organization id
    Then The response status code should be "<response_code>"
    And The response body of "GET" "/connection-manager/connections/test-connection/<organization_id>/<connection_id>" should contain error message for errored connection with "<scenario_type>" set
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/organizations/docs?size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/organizations/docs" should contain status as "error" for the organization with errored connection
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs?size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/connections/docs" should contain error message for the errored connection with "<scenario_type>" set

    @AI-5792 @AI-7829 @create_errored_connection_organization_incorrect_host
    Examples:
      | scenario_type  | response_code |
      | incorrect host | 502           |

    @AI-5792 @AI-7829 @create_errored_connection_organization_incorrect_port
    Examples:
      | scenario_type  | response_code |
      | incorrect port | 502           |

    @AI-5792 @AI-7829 @create_errored_connection_organization_incorrect_user
    Examples:
      | scenario_type  | response_code |
      | incorrect user | 401           |

    @AI-5792 @AI-7829 @create_errored_connection_organization_incorrect_password
    Examples:
      | scenario_type      | response_code |
      | incorrect password | 401           |

    @AI-5792 @AI-7832 @create_errored_connection_organization_master_database
    Examples:
      | scenario_type   | response_code |
      | master database | 400           |

  @AI-5495
  Scenario: Verify that the response of GET "/connection-manager/api/v1/connection-settings" endpoint has same data as received from Elasticsearch
    When I send a "GET" request to the endpoint "/connection-manager/api/v1/connection-settings"
    Then The response status code should be "200"
    And The response body of "GET" "/connection-manager/api/v1/connection-settings" should have connection-settings data
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/connection_configurations/docs?size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/connection_configurations/docs" should contain connection-settings data same as received from "GET" "/connection-manager/api/v1/connection-settings" endpoint

@AI-5515 @AI-5516 @AI-5367
  Scenario Outline: Verify that password of connection created by POST "/connection-manager/api/v1/connections" endpoint with <scenario_type>, is returned in plain text format by the GET endpoints of connection-manager service, and is not returned in plain text format by the GET "/data/api/v1/data/indices/connections/docs" endpoint of data service
    Given I have password of newly created connection
    Then The response body of "POST" "/connection-manager/api/v1/connections" should contain password in plain text format
    When I send a "GET" request to the endpoint "/connection-manager/api/v1/connections?size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/connection-manager/api/v1/connections" should contain password in plain text format
    When I send a "GET" request to the endpoint "/connection-manager/api/v1/connections/<id>" with valid Connection id
    Then The response status code should be "200"
    And The response body of "GET" "/connection-manager/api/v1/connections/<id>" should contain password in plain text format
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs?size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/connections/docs" should not contain password in plain text format
    
    @create_connection_backend
    Examples:
      | scenario_type    |
      | correct password |

    @create_errored_connection_incorrect_password_with_gateway
    Examples:
      | scenario_type      |
      | incorrect password |
 
 @AI-5515 @AI-5516 @AI-5367 @create_connection_backend
 Scenario Outline: Verify that password of connection updated by PUT "/connection-manager/api/v1/connections/<id>" endpoint with <scenario_type>, is returned in plain text format by the GET endpoints of connection-manager service, and is not returned in plain text format by the GET "/data/api/v1/data/indices/connections/docs" endpoint of data service
    Given I have password of newly created connection
    When I send a "PUT" request to the endpoint "/connection-manager/api/v1/connections/<id>" with "<scenario_type>" in the payload
    Then The response status code should be "200"
    And The response body of "PUT" "/connection-manager/api/v1/connections/<id>" should contain password in plain text format
    When I send a "GET" request to the endpoint "/connection-manager/api/v1/connections?size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/connection-manager/api/v1/connections" should contain password in plain text format
    When I send a "GET" request to the endpoint "/connection-manager/api/v1/connections/<id>" with valid Connection id
    Then The response status code should be "200"
    And The response body of "GET" "/connection-manager/api/v1/connections/<id>" should contain password in plain text format
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs?size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/connections/docs" should not contain password in plain text format

    Examples:
      | scenario_type      |
      | correct password   |
      | incorrect password |

  @AI-5515 @AI-5516 @AI-5367
  Scenario Outline: Verify that password of connection of organization created by POST "/organizations/create" endpoint with <scenario_type>, is returned in plain text format by the GET endpoints of connection-manager service, and is not returned in plain text format by the GET "/data/api/v1/data/indices/connections/docs" endpoint of data service
    Given I have password of connection of newly created organization
    When I send a "GET" request to the endpoint "/connection-manager/api/v1/connections?size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/connection-manager/api/v1/connections" should contain password in plain text format
    When I send a "GET" request to the endpoint "/connection-manager/api/v1/connections/<id>" with valid Connection id
    Then The response status code should be "200"
    And The response body of "GET" "/connection-manager/api/v1/connections/<id>" should contain password in plain text format
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs?size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/connections/docs" should not contain password in plain text format
    
    @create_organization
    Examples:
      | scenario_type    |
      | correct password |

    @create_errored_connection_organization_incorrect_password
    Examples:
      | scenario_type      |
      | incorrect password |

  @AI-6703
  Scenario: Verify that index "main_claim_log_events" exists in response of GET "/data/api/v1/data/indices" endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices" should contain "main_claim_log_events" index

  @AI-7819
  Scenario: Verify claim has metadata "claim_id" and "workflow_id" in response of GET "/data/api/v1/data/indices/claim_log_events/docs" endpoint
    Given I have claims
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/claim_log_events/docs?size=10"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/claim_log_events/docs" should contain claims with claim_id and workflow_id in the metadata

  @AI-7843
  Scenario: Verify claim  has"input_output" object in response of GET "/data/api/v1/data/indices/claim_log_events/docs" endpoint
    Given I have claims
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/claim_log_events/docs?size=100"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/claim_log_events/docs" should contain claims with input_output object

  @beta @AI-6992
  # Bug : AI-11089 : haystack_master_schema index does not have main prefix - Fixed
  Scenario: Verify that Elasticsearch index name has either main_ or . as prefix in response of GET "/data/api/v1/data/indices" endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices" should contain indices with main_ or . prefix

  @AI-8087
  Scenario: Verify that index with name "claims" does not exist in response of GET "/data/api/v1/data/indices" endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices" should not contain "claims" index
    
  @AI-8097
  Scenario: Verify that index starts with name "main_claims_v" exists in response of GET "/data/api/v1/data/indices" endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices" should contain index starts with "main_claims_v" name

  @AI-8098
  Scenario: Verify that data returned from GET /data/api/v1/data/indices/<main_claims_index_name>/docs matched with data returned from GET /data/api/v1/data/indices/claims/docs
    Given I have claims
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices" has index starts with "main_claims_v" name
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/<main_claims_index_name>/docs?size=10" with main_claims index name
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/<main_claims_index_name>/docs" should return 10 claims
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/claims/docs?size=10"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/claims/docs" should return 10 claims
    And The results of "GET" "/data/api/v1/data/indices/<main_claims_index_name>/docs" endpoint should match with the results of "GET" "/data/api/v1/data/indices/claims/docs" endpoint
  
  @AI-8099
  Scenario: Verify that data returned from GET /data/api/v1/data/indices/<main_claims_index_name>/mapping matched with data returned from GET /data/api/v1/data/indices/claims/mapping
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices" has index starts with "main_claims_v" name
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/<main_claims_index_name>/mapping" with main_claims index name
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/<main_claims_index_name>/mapping" should return claim mapping
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/claims/mapping"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/claims/mapping" should return claim mapping
    And The results of "GET" "/data/api/v1/data/indices/<main_claims_index_name>/mapping" endpoint should match with the results of "GET" "/data/api/v1/data/indices/claims/mapping" endpoint

  Scenario Outline: Verify that claim notes status is reflected in response of GET "/data/api/v1/data/indices/organizations/docs" endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/organizations/docs?size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/organizations/docs" should contain claim_notes with "<claim_notes_value>" value for "<scenario_type>" scenario type

    @AI-7002 @create_claim_notes_enabled_organization
    Examples:
      | scenario_type                                    | claim_notes_value |
      | Organization is created with claim notes enabled | true              |

    @AI-7002 @add_organization_and_enable_claim_notes
    Examples:
      | scenario_type                          | claim_notes_value |
      | Enabled claim notes of an Organization | true              |

    @AI-7003 @create_organization
    Examples:
      | scenario_type                                                   | claim_notes_value |
      | Organization is created with default claim notes disabled value | false             |

    @AI-7003 @add_organization_and_disable_claim_notes
    Examples:
      | scenario_type                           | claim_notes_value |
      | Disabled claim notes of an Organization | false             |

  @beta @AI-8685 @retry_on_failure
  Scenario Outline: Verify that default role set for Microsoft login is reflected in response of GET "/data/api/v1/data/indices/authentication_configurations/docs" endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/authentication_configurations/docs?size=10"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/authentication_configurations/docs" should contain default role as "<default_role>" for Microsoft login

    @set_default_role_for_microsoft_login_to_admin
    Examples:
      | default_role |
      | role_admin   |

    @set_default_role_for_microsoft_login_to_contributor
    Examples:
      | default_role     |
      | role_contributor |

    @set_default_role_for_microsoft_login_to_viewer
    Examples:
      | default_role |
      | role_viewer  |

    @set_default_role_for_microsoft_login_to_no_access
    Examples:
      | default_role   |
      | role_no_access |

  @beta @AI-8687 @retry_on_failure @get_default_authentication_configurations_for_microsoft_login
  Scenario: Verify that default authentication configurations for Microsoft login retrieved from GET /auth/microsoft are reflected in response of GET "/data/api/v1/data/indices/authentication_configurations/docs" endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/authentication_configurations/docs?size=10"
    Then The response status code should be "200"
    And The authentication configurations for Microsoft login retrieved from "GET" "/data/api/v1/data/indices/authentication_configurations/docs" should matched with the response of "GET" "/auth/microsoft" call

  @AI-6640
  Scenario: Verify that POST /claim/api/v1/claims/<claim_id>/notes endpoint returns status code 201 when a request is sent with valid Claim ID
    Given I have claims
    When I send a "POST" request to the endpoint "/claim/api/v1/claims/<claim_id>/notes" with valid Claim ID
    Then The response status code should be "201"
    And The response body of "POST" "/claim/api/v1/claims/<claim_id>/notes" should contain success message

  @AI-8665 @get_default_authentication_configurations_for_email_login
  Scenario: Verify that default authentication configurations for Email login retrieved from GET /auth/email are reflected in response of GET "/data/api/v1/data/indices/authentication_configurations/docs" endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/authentication_configurations/docs?size=10"
    Then The response status code should be "200"
    And The authentication configurations for Email login retrieved from "GET" "/data/api/v1/data/indices/authentication_configurations/docs" should matched with the response of "GET" "/auth/email" call

  @AI-8666
  Scenario Outline: Verify that default role set for Email login is reflected in response of GET "/data/api/v1/data/indices/authentication_configurations/docs" endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/authentication_configurations/docs?size=10"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/authentication_configurations/docs" should contain default role as "<default_role>" for Email login

    @set_default_role_for_email_login_to_admin
    Examples:
      | default_role |
      | role_admin   |

    @set_default_role_for_email_login_to_contributor
    Examples:
      | default_role     |
      | role_contributor |

    @set_default_role_for_email_login_to_viewer
    Examples:
      | default_role |
      | role_viewer  |

    @set_default_role_for_email_login_to_no_access
    Examples:
      | default_role   |
      | role_no_access |

  @beta @AI-8934 @email_authentication_status_active @retry_on_failure
  Scenario: Verify that Email authentication status is reflected in response of GET "/data/api/v1/data/indices/authentication_configurations/docs" endpoint when Email authentication method is activated using PUT /auth/email API
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/authentication_configurations/docs?size=10"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/authentication_configurations/docs" should contain "active" with "true" status for Email authentication method

  @beta @AI-8934 @email_authentication_status_inactive @retry_on_failure
  Scenario: Verify that Email authentication status is reflected in response of GET "/data/api/v1/data/indices/authentication_configurations/docs" endpoint when Email authentication method is deactivated using PUT /auth/email API
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/authentication_configurations/docs?size=10"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/authentication_configurations/docs" should contain "active" with "false" status for Email authentication method
  
  @beta @AI-8934 @microsoft_authentication_status_active @retry_on_failure
  Scenario: Verify that Microsoft authentication status is reflected in response of GET "/data/api/v1/data/indices/authentication_configurations/docs" endpoint when Microsoft authentication method is activated using PUT /auth/microsoft API
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/authentication_configurations/docs?size=10"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/authentication_configurations/docs" should contain "active" with "true" status for Microsoft authentication method
  
  @beta @AI-8934 @microsoft_authentication_status_inactive @retry_on_failure
  Scenario: Verify that Microsoft authentication status is reflected in response of GET "/data/api/v1/data/indices/authentication_configurations/docs" endpoint when Microsoft authentication method is deactivated using PUT /auth/microsoft API
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/authentication_configurations/docs?size=10"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/authentication_configurations/docs" should contain "active" with "false" status for Microsoft authentication method

  @sanity @AI-7380 @get_summation_of_revenue_recollection_rate_kpi
  Scenario: Verify that KPI "revenue_recollection_rate" with "sum" operation for claims within a date range returned by POST /kpi/revenue_recollection_rate endpoint matches with calculated value of revenue_recollection_rate from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    When I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims
    And The "summation" of "revenue_recollection_rate" from claims should be matched with the KPI value retrieved from "POST" "/kpi/revenue_recollection_rate" endpoint with "sum" operation for the same date range and organization ID

  @sanity @AI-7380 @get_average_of_revenue_recollection_rate_kpi
  Scenario: Verify that KPI "revenue_recollection_rate" with "average" operation for claims within a date range returned by POST /kpi/revenue_recollection_rate endpoint matches with calculated value of revenue_recollection_rate from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    When I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims
    And The "average" of "revenue_recollection_rate" from claims should be matched with the KPI value retrieved from "POST" "/kpi/revenue_recollection_rate" endpoint with "avg" operation for the same date range and organization ID

  @AI-7380 @get_revenue_recollection_rate_kpi_without_operation
  Scenario: Verify that KPI "revenue_recollection_rate" for claims within a date range but without operation property returned by POST /kpi/revenue_recollection_rate endpoint matches with calculated average value of revenue_recollection_rate from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    When I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims
    And The "average" of "revenue_recollection_rate" from claims should be matched with the KPI value retrieved from "POST" "/kpi/revenue_recollection_rate" endpoint with "default" operation for the same date range and organization ID

  @sanity @AI-7380 @get_summation_of_accounts_receivable_kpi
  Scenario: Verify that KPI "accounts_receivable" with "sum" operation for claims within a date range returned by POST /kpi/accounts_receivable endpoint matches with calculated value of accounts_receivable from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    When I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims
    And The "summation" of "accounts_receivable" from claims should be matched with the KPI value retrieved from "POST" "/kpi/accounts_receivable" endpoint with "sum" operation for the same date range and organization ID

  @sanity @AI-7380 @get_average_of_accounts_receivable_kpi
  Scenario: Verify that KPI "accounts_receivable" with "average" operation for claims within a date range returned by POST /kpi/accounts_receivable endpoint matches with calculated value of accounts_receivable from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    When I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims
    And The "average" of "accounts_receivable" from claims should be matched with the KPI value retrieved from "POST" "/kpi/accounts_receivable" endpoint with "avg" operation for the same date range and organization ID

  @AI-7380 @get_accounts_receivable_kpi_without_operation
  Scenario: Verify that KPI "accounts_receivable" for claims within a date range but without operation property returned by POST /kpi/accounts_receivable endpoint matches with calculated average value of accounts_receivable from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    When I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims
    And The "average" of "accounts_receivable" from claims should be matched with the KPI value retrieved from "POST" "/kpi/accounts_receivable" endpoint with "default" operation for the same date range and organization ID

  @sanity @AI-7380 @get_summation_of_write_off_ratio_kpi
  Scenario: Verify that KPI "write_off_ratio" with "sum" operation for claims within a date range returned by POST /kpi/write_off_ratio endpoint matches with calculated value of write_off_ratio from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    When I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims
    And The "summation" of "write_off_ratio" from claims should be matched with the KPI value retrieved from "POST" "/kpi/write_off_ratio" endpoint with "sum" operation for the same date range and organization ID

  @sanity @AI-7380 @get_average_of_write_off_ratio_kpi
  Scenario: Verify that KPI "write_off_ratio" with "average" operation for claims within a date range returned by POST /kpi/write_off_ratio endpoint matches with calculated value of write_off_ratio from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    When I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims
    And The "average" of "write_off_ratio" from claims should be matched with the KPI value retrieved from "POST" "/kpi/write_off_ratio" endpoint with "avg" operation for the same date range and organization ID

  @AI-7380 @get_write_off_ratio_kpi_without_operation
  Scenario: Verify that KPI "write_off_ratio" for claims within a date range but without operation property returned by POST /kpi/write_off_ratio endpoint matches with calculated average value of write_off_ratio from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    When I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims
    And The "average" of "write_off_ratio" from claims should be matched with the KPI value retrieved from "POST" "/kpi/write_off_ratio" endpoint with "default" operation for the same date range and organization ID

  @sanity @AI-7380 @get_summation_of_potential_revenue_kpi
  Scenario: Verify that KPI "potential_revenue" with "sum" operation for claims within a date range returned by POST /kpi/potential_revenue endpoint matches with calculated value of potential_revenue from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    When I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims
    And The "summation" of "potential_revenue" from claims should be matched with the KPI value retrieved from "POST" "/kpi/potential_revenue" endpoint with "sum" operation for the same date range and organization ID

  @sanity @AI-7380 @get_average_of_potential_revenue_kpi
  # Bug : AI-11396 : POST /kpi/{kpi} API is not returning proper value for the potential_revenue KPI with average operation - Fixed. Updated the automated test as per the calculation explained in this bug.
  Scenario: Verify that KPI "potential_revenue" with "average" operation for claims within a date range returned by POST /kpi/potential_revenue endpoint matches with calculated value of potential_revenue from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    When I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims
    And The "average" of "potential_revenue" from claims should be matched with the KPI value retrieved from "POST" "/kpi/potential_revenue" endpoint with "avg" operation for the same date range and organization ID
  
  @AI-7380 @get_potential_revenue_kpi_without_operation
  # Bug : AI-11396 : POST /kpi/{kpi} API is not returning proper value for the potential_revenue KPI with average operation - Fixed. Updated the automated test as per the calculation explained in this bug.
  Scenario: Verify that KPI "potential_revenue" for claims within a date range but without operation property returned by POST /kpi/potential_revenue endpoint matches with calculated average value of potential_revenue from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    When I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims
    And The "average" of "potential_revenue" from claims should be matched with the KPI value retrieved from "POST" "/kpi/potential_revenue" endpoint with "default" operation for the same date range and organization ID

  @AI-2334
  Scenario: Verify that GET /data/api/v1/data/indices/<index>/docs API returns status code 200 when a request is sent with valid index
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs?size=10"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/connections/docs" should contain "docs" parameter
    And The "docs" of "GET" "/data/api/v1/data/indices/connections/docs" response should contain connection ID parameter for each connection document

  @AI-2334
  Scenario: Verify that GET /data/api/v1/data/indices/<index>/docs API returns status code 422 when a request is size parameter with value 10001
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/claims/docs?size=10001"
    Then The response status code should be "422"
    And The response body of "GET" "/data/api/v1/data/indices/claims/docs" should contain validation message for the size parameter

  @AI-2337
  Scenario: Verify that GET /data/api/v1/data/indices/<index>/docs API returns status code 404 when a request is sent with non-existent index
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/non_existing_index/docs?size=10"
    Then The response status code should be "404"
    And The response body of "GET" "/data/api/v1/data/indices/non_existing_index/docs" should contain validation message for non-existent index

  @AI-2336
  Scenario: Verify that GET /data/api/v1/data/indices/claims/docs/<doc_id> API returns status code 404 when a request is sent with non-existent document ID
  When I send a "GET" request to the endpoint "/data/api/v1/data/indices/claims/docs/123456789abcdef"
  Then The response status code should be "404"
  And The response body of "GET" "/data/api/v1/data/indices/claims/docs/123456789abcdef" should contain validation message for non-existent document ID

  @beta @AI-5751 @create_api_mcp_tool
  Scenario: Verify that new api tool added by POST /api/v1/tools endpoint of MCP Tools Manager service is listed in GET /data/api/v1/data/indices/tools/docs endpoint
    Then The response status code should be "200"
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/tools/docs?size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/tools/docs" should contain ID and name of newly created tool

  @beta @AI-5837 @create_database_mcp_tool
  Scenario: Verify that new database tool added by POST /api/v1/tools endpoint of MCP Tools Manager service is listed in GET /data/api/v1/data/indices/tools/docs endpoint
    Then The response status code should be "200"
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/tools/docs?size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/tools/docs" should contain ID and name of newly created tool

  @beta @AI-5759 @update_api_mcp_tool
  Scenario: Verify that data updated by PUT /api/v1/tools/<doc_id> endpoint for api tool type is reflected in response of GET /data/api/v1/data/indices/tools/docs/<doc_id> endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/tools/docs/<doc_id>" with valid tool ID
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/tools/docs/<doc_id>" should contain updated details of api tool

  @beta @AI-5759 @update_database_mcp_tool
  Scenario: Verify that PUT /api/v1/tools/<doc_id> endpoint returns status code 200 and updated database tool details when a request is sent with valid a payload and valid tool ID
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/tools/docs/<doc_id>" with valid tool ID
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/tools/docs/<doc_id>" should contain updated details of database tool

  @sanity
  Scenario: Verify that "main_executions" and "main_execution_steps" indices exist in response of GET "/data/api/v1/data/indices" endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices" should contain "main_executions" index
    And The response body of "GET" "/data/api/v1/data/indices" should contain "main_execution_steps" index

  # Sanity Test
  # Bug : AI-12376 : Deleting processing organization causes restarts in connection-manager
  # @beta @create_organization
  # Scenario: Verify that the claim pull process is triggered when calling the POST /workflow/api/v1/workflows/compute/denied_claims_remediation endpoint
  #   When I send a "POST" request to the endpoint "/workflow/api/v1/workflows/compute/denied_claims_remediation" with valid Organization ID and Connection ID
  #   Then The response status code should be "200"
  #   And The response body of "POST" "/data/api/v1/workflows/compute/denied_claims_remediation" should contain success message with Execution ID
  #   And A "GET" request to the endpoint "/data/api/v1/data/indices/executions/docs/<execution_id>" with valid Execution ID should return status code 200 and response body should contain execution for "denied_claims_remediation" workflow with proper Organization ID
  #   And A "POST" request to the endpoint "/data/api/v1/data/indices/claim_processing/search" with payload with valid Organization ID should return status code 200 and response body should contain at least 1 hit
  #   And A "POST" request to the endpoint "/data/api/v1/data/indices/master_schema/search" with payload with valid Organization ID should return status code 200 and response body should contain data for at least 1 claim
  #   And A "POST" request to the endpoint "/data/api/v1/data/indices/claims/search" with payload with valid Organization ID should return status code 200 and response body should contain data for at least 1 claim
