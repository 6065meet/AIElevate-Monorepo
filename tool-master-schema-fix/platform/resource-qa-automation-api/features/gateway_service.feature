@service.ai.gateway @retry_on_failure
Feature: API Tests for Gateway Service. This also includes scenarios which require interactions with multiple services.

  @AI-5425 @create_connection_backend
  Scenario: Verify that newly created connection exists in response of GET "/data/api/v1/data/indices/connections/docs" endpoint
    Given I have details of newly created connection
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs?size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/connections/docs" should contain details of the created connection

  @AI-5425
  Scenario: Verify that index starts with "main_connections_" exists in response of GET "/data/api/v1/data/indices" endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices" should contain index starts with "main_connections" name

  @AI-5432
  Scenario: Verify that "main_connection_configurations" exists in response of GET "/data/api/v1/data/indices" endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices" should contain index starts with "main_connection_configurations" name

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

  @intensive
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

  @AI-5495 @AI-14651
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
  Scenario Outline: Verify that password of connection of organization created by POST "/organizations/multiconnection/create" endpoint with <scenario_type>, is returned in plain text format by the GET endpoints of connection-manager service, and is not returned in plain text format by the GET "/data/api/v1/data/indices/connections/docs" endpoint of data service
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

  @beta @AI-6992 @AI-8113
  # Bug : AI-11089 : haystack_master_schema index does not have main prefix - Fixed
  # Bug : AI-12852 : plan_corpus_metadata index does not have proper prefix - Fixed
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

  @AI-8098 @organization_with_mock_claims
  Scenario: Verify that data returned from GET /data/api/v1/data/indices/<main_claims_index_name>/docs matched with data returned from GET /data/api/v1/data/indices/claims/docs
    Given I have mock claims
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices" has index starts with "main_claims_v" name
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/<main_claims_index_name>/docs?size=10" with main_claims index name
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/<main_claims_index_name>/docs" should return 10 or less claims
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/claims/docs?size=10"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/claims/docs" should return 10 or less claims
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

  @intensive_sequential @AI-8685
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

  @intensive_sequential @AI-8687 @get_default_authentication_configurations_for_microsoft_login
  Scenario: Verify that default authentication configurations for Microsoft login retrieved from GET /auth/microsoft are reflected in response of GET "/data/api/v1/data/indices/authentication_configurations/docs" endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/authentication_configurations/docs?size=10"
    Then The response status code should be "200"
    And The authentication configurations for Microsoft login retrieved from "GET" "/data/api/v1/data/indices/authentication_configurations/docs" should matched with the response of "GET" "/auth/microsoft" call

  @intensive_sequential @AI-8665 @get_default_authentication_configurations_for_email_login
  Scenario: Verify that default authentication configurations for Email login retrieved from GET /auth/email are reflected in response of GET "/data/api/v1/data/indices/authentication_configurations/docs" endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/authentication_configurations/docs?size=10"
    Then The response status code should be "200"
    And The authentication configurations for Email login retrieved from "GET" "/data/api/v1/data/indices/authentication_configurations/docs" should matched with the response of "GET" "/auth/email" call

  @intensive_sequential @AI-8666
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

  @intensive_sequential @AI-8934 @email_authentication_status_active
  Scenario: Verify that Email authentication status is reflected in response of GET "/data/api/v1/data/indices/authentication_configurations/docs" endpoint when Email authentication method is activated using PUT /auth/email API
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/authentication_configurations/docs?size=10"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/authentication_configurations/docs" should contain "active" with "true" status for Email authentication method

  @intensive_sequential @AI-8934 @email_authentication_status_inactive
  Scenario: Verify that Email authentication status is reflected in response of GET "/data/api/v1/data/indices/authentication_configurations/docs" endpoint when Email authentication method is deactivated using PUT /auth/email API
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/authentication_configurations/docs?size=10"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/authentication_configurations/docs" should contain "active" with "false" status for Email authentication method
  
  @intensive_sequential @AI-8934 @microsoft_authentication_status_active
  Scenario: Verify that Microsoft authentication status is reflected in response of GET "/data/api/v1/data/indices/authentication_configurations/docs" endpoint when Microsoft authentication method is activated using PUT /auth/microsoft API
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/authentication_configurations/docs?size=10"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/authentication_configurations/docs" should contain "active" with "true" status for Microsoft authentication method
  
  @intensive_sequential @AI-8934 @microsoft_authentication_status_inactive
  Scenario: Verify that Microsoft authentication status is reflected in response of GET "/data/api/v1/data/indices/authentication_configurations/docs" endpoint when Microsoft authentication method is deactivated using PUT /auth/microsoft API
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/authentication_configurations/docs?size=10"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/authentication_configurations/docs" should contain "active" with "false" status for Microsoft authentication method

  @sanity @AI-7380 @get_summation_of_revenue_recollection_rate_kpi
  Scenario: Verify that KPI "revenue_recollection_rate" with "sum" operation for claims within a date range returned by POST /kpi/revenue_recollection_rate endpoint matches with calculated value of revenue_recollection_rate from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    Given I have mock claims
    When I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims
    And The "summation" of "revenue_recollection_rate" from claims should be matched with the KPI value retrieved from "POST" "/kpi/revenue_recollection_rate" endpoint with "sum" operation for the same date range and organization ID

  @sanity @AI-7380 @get_average_of_revenue_recollection_rate_kpi
  Scenario: Verify that KPI "revenue_recollection_rate" with "average" operation for claims within a date range returned by POST /kpi/revenue_recollection_rate endpoint matches with calculated value of revenue_recollection_rate from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    Given I have mock claims
    When I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims
    And The "average" of "revenue_recollection_rate" from claims should be matched with the KPI value retrieved from "POST" "/kpi/revenue_recollection_rate" endpoint with "avg" operation for the same date range and organization ID

  @AI-7380 @get_revenue_recollection_rate_kpi_without_operation
  Scenario: Verify that KPI "revenue_recollection_rate" for claims within a date range but without operation property returned by POST /kpi/revenue_recollection_rate endpoint matches with calculated average value of revenue_recollection_rate from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    Given I have mock claims
    When I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims
    And The "average" of "revenue_recollection_rate" from claims should be matched with the KPI value retrieved from "POST" "/kpi/revenue_recollection_rate" endpoint with "default" operation for the same date range and organization ID

  @sanity @AI-7380 @get_summation_of_accounts_receivable_kpi
  Scenario: Verify that KPI "accounts_receivable" with "sum" operation for claims within a date range returned by POST /kpi/accounts_receivable endpoint matches with calculated value of accounts_receivable from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    Given I have mock claims
    When I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims
    And The "summation" of "accounts_receivable" from claims should be matched with the KPI value retrieved from "POST" "/kpi/accounts_receivable" endpoint with "sum" operation for the same date range and organization ID

  @sanity @AI-7380 @get_average_of_accounts_receivable_kpi
  Scenario: Verify that KPI "accounts_receivable" with "average" operation for claims within a date range returned by POST /kpi/accounts_receivable endpoint matches with calculated value of accounts_receivable from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    Given I have mock claims
    When I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims
    And The "average" of "accounts_receivable" from claims should be matched with the KPI value retrieved from "POST" "/kpi/accounts_receivable" endpoint with "avg" operation for the same date range and organization ID

  @AI-7380 @get_accounts_receivable_kpi_without_operation
  Scenario: Verify that KPI "accounts_receivable" for claims within a date range but without operation property returned by POST /kpi/accounts_receivable endpoint matches with calculated average value of accounts_receivable from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    Given I have mock claims
    When I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims
    And The "average" of "accounts_receivable" from claims should be matched with the KPI value retrieved from "POST" "/kpi/accounts_receivable" endpoint with "default" operation for the same date range and organization ID

  @sanity @AI-7380 @get_summation_of_write_off_ratio_kpi
  Scenario: Verify that KPI "write_off_ratio" with "sum" operation for claims within a date range returned by POST /kpi/write_off_ratio endpoint matches with calculated value of write_off_ratio from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    Given I have mock claims
    When I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims
    And The "summation" of "write_off_ratio" from claims should be matched with the KPI value retrieved from "POST" "/kpi/write_off_ratio" endpoint with "sum" operation for the same date range and organization ID

  @sanity @AI-7380 @get_average_of_write_off_ratio_kpi
  Scenario: Verify that KPI "write_off_ratio" with "average" operation for claims within a date range returned by POST /kpi/write_off_ratio endpoint matches with calculated value of write_off_ratio from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    Given I have mock claims
    When I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims
    And The "average" of "write_off_ratio" from claims should be matched with the KPI value retrieved from "POST" "/kpi/write_off_ratio" endpoint with "avg" operation for the same date range and organization ID

  @AI-7380 @get_write_off_ratio_kpi_without_operation
  Scenario: Verify that KPI "write_off_ratio" for claims within a date range but without operation property returned by POST /kpi/write_off_ratio endpoint matches with calculated average value of write_off_ratio from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    Given I have mock claims
    When I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims
    And The "average" of "write_off_ratio" from claims should be matched with the KPI value retrieved from "POST" "/kpi/write_off_ratio" endpoint with "default" operation for the same date range and organization ID

  @sanity @AI-7380 @get_summation_of_potential_revenue_kpi
  Scenario: Verify that KPI "potential_revenue" with "sum" operation for claims within a date range returned by POST /kpi/potential_revenue endpoint matches with calculated value of potential_revenue from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    Given I have mock claims
    When I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims
    And The "summation" of "potential_revenue" from claims should be matched with the KPI value retrieved from "POST" "/kpi/potential_revenue" endpoint with "sum" operation for the same date range and organization ID

  @sanity @AI-7380 @get_average_of_potential_revenue_kpi
  # Bug : AI-11396 : POST /kpi/{kpi} API is not returning proper value for the potential_revenue KPI with average operation - Fixed. Updated the automated test as per the calculation explained in this bug.
  Scenario: Verify that KPI "potential_revenue" with "average" operation for claims within a date range returned by POST /kpi/potential_revenue endpoint matches with calculated value of potential_revenue from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    Given I have mock claims
    When I send a POST request to the endpoint "/data/api/v1/data/indices/claims/search" with specific date range and organization ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claims/search" should return claims
    And The "average" of "potential_revenue" from claims should be matched with the KPI value retrieved from "POST" "/kpi/potential_revenue" endpoint with "avg" operation for the same date range and organization ID
  
  @AI-7380 @get_potential_revenue_kpi_without_operation
  # Bug : AI-11396 : POST /kpi/{kpi} API is not returning proper value for the potential_revenue KPI with average operation - Fixed. Updated the automated test as per the calculation explained in this bug.
  Scenario: Verify that KPI "potential_revenue" for claims within a date range but without operation property returned by POST /kpi/potential_revenue endpoint matches with calculated average value of potential_revenue from claims retrieved by POST "/data/api/v1/data/indices/claims/search" endpoint
    Given I have mock claims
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

  @AI-5751 @create_api_mcp_tool
  Scenario: Verify that new api tool added by POST /api/v1/tools endpoint of MCP Tools Manager service is listed in GET /data/api/v1/data/indices/tools/docs endpoint
    Then The response status code should be "200"
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/tools/docs?size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/tools/docs" should contain ID and name of newly created tool

  @AI-5837 @create_database_mcp_tool
  Scenario: Verify that new database tool added by POST /api/v1/tools endpoint of MCP Tools Manager service is listed in GET /data/api/v1/data/indices/tools/docs endpoint
    Then The response status code should be "200"
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/tools/docs?size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/tools/docs" should contain ID and name of newly created tool

  @AI-5759 @update_api_mcp_tool
  Scenario: Verify that data updated by PUT /api/v1/tools/<doc_id> endpoint for api tool type is reflected in response of GET /data/api/v1/data/indices/tools/docs/<doc_id> endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/tools/docs/<doc_id>" with valid tool ID
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/tools/docs/<doc_id>" should contain updated details of api tool

  @AI-5759 @update_database_mcp_tool
  Scenario: Verify that data updated by PUT /api/v1/tools/<doc_id> endpoint for database tool type is reflected in response of GET /data/api/v1/data/indices/tools/docs/<doc_id> endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/tools/docs/<doc_id>" with valid tool ID
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/tools/docs/<doc_id>" should contain updated details of database tool

  @AI-4881 @intensive @partially_update_mcp_tool_api
  Scenario: Verify that partial data updated by PUT /api/v1/tools/<doc_id> endpoint for api tool type is reflected in response of GET /data/api/v1/data/indices/tools/docs/<doc_id> endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/tools/docs/<doc_id>" with valid tool ID
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/tools/docs/<doc_id>" should contain updated fields of api tool
    And The response body of "GET" "/data/api/v1/data/indices/tools/docs/<doc_id>" should contain non-updated fields with existing values for api tool

  @AI-4881 @intensive @partially_update_mcp_tool_database
  Scenario: Verify that partial data updated by PUT /api/v1/tools/<doc_id> endpoint for database tool type is reflected in response of GET /data/api/v1/data/indices/tools/docs/<doc_id> endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/tools/docs/<doc_id>" with valid tool ID
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/tools/docs/<doc_id>" should contain updated fields of database tool
    And The response body of "GET" "/data/api/v1/data/indices/tools/docs/<doc_id>" should contain non-updated fields with existing values for database tool

  Scenario Outline: Verify that mcp tools data is not reflected in in response of GET /data/api/v1/data/indices/tools/docs/<doc_id> endpoint if <scenario_type> using bulk payload
    Then The response status code should be "422"
    And The response body of "<endpoint>" should contain validation message
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/tools/docs?size=1000"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/tools/docs" should not contain detail of "<scenario_type>" in bulk

  @AI-5115 @create_invalid_mcp_tool
  Examples:
    | endpoint           | scenario_type   |
    | POST /api/v1/tools | MCP tools added |

  @AI-5116 @update_existing_mcp_tool_invalid
  Examples:
    | endpoint                   | scenario_type     |
    | PUT /api/v1/tools/<doc_id> | MCP tools updated |

  @AI-5116 @upsert_mcp_tool_invalid
  Examples:
    | endpoint                   | scenario_type      |
    | PUT /api/v1/tools/<doc_id> | MCP tools upserted |

  @sanity
  Scenario: Verify that "main_executions" and "main_execution_steps" indices exist in response of GET "/data/api/v1/data/indices" endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices" should contain index starts with "main_executions" name
    And The response body of "GET" "/data/api/v1/data/indices" should contain index starts with "main_execution_steps" name

  @create_organization @AI-10887
  Scenario: Verify that POST /data/api/v1/sql/run endpoint returns status code 200 for a valid sql connection
    When I send a "POST" request to the endpoint "/data/api/v1/sql/run" with valid payload to run SQL query on a valid SQL connection
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/sql/run" should contain details

  @AI-12479
  Scenario: Verify that index starts with "main_plan_mappings" exists in response of GET "/data/api/v1/data/indices" endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices" should contain index starts with "main_plan_mappings" name

  @AI-12481
  Scenario: Verify that the GET /data/api/v1/data/indices/plan_mappings/mapping endpoint returns the mapping details of "main_plan_mapping" index when a request is sent with "main_plan_mapping" index name
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/plan_mappings/mapping"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/plan_mappings/mapping" should contain "mappings" object

  @AI-13191 @organization_with_mock_claims
  Scenario: Verify that service line updated of an mock existing claim using the PUT /claim/api/v1/claims endpoint is reflected in the response of POST /data/api/v1/data/indices/claim_services/search endpoint
    Given I have mock claims
    When I send a "PUT" request to the endpoint "/claim/api/v1/claims" to update service line of an existing mock claim
    Then The response status code should be "200"
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_services/search" with proper Organization ID and existing mock claim ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claim_services/search" should contain updated service line details

  @AI-13191 @organization_with_mock_claims
  Scenario: Verify that encounter updated of an existing mock claim using the PUT /claim/api/v1/claims endpoint is reflected in the response of POST /data/api/v1/data/indices/claim_encounters/search endpoint
    Given I have mock claims
    When I send a "PUT" request to the endpoint "/claim/api/v1/claims" to update encounter of an existing mock claim
    Then The response status code should be "200"
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_encounters/search" with proper Organization ID and existing mock claim ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claim_encounters/search" should contain updated encounter details

  @AI-13191 @organization_with_mock_claims
  Scenario: Verify that service line added in an existing mock claim using the PUT /claim/api/v1/claims endpoint is reflected in the response of POST /data/api/v1/data/indices/claim_services/search endpoint
    Given I have mock claims
    When I send a "PUT" request to the endpoint "/claim/api/v1/claims" to add a service line to an existing mock claim
    Then The response status code should be "200"
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_services/search" with proper Organization ID and existing mock claim ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claim_services/search" should contain details of service line added

  @AI-13191 @create_organization
  Scenario: Verify that new mock claim added with service line using the PUT /claim/api/v1/claims endpoint is reflected in the response of POST /data/api/v1/data/indices/claim_services/search endpoint
    When I send a "PUT" request to the endpoint "/claim/api/v1/claims" to add a mock claim with service line and encounter details
    Then The response status code should be "201"
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_services/search" with proper Organization ID and newly added mock claim claim ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claim_services/search" should contain details of service line which is added with mock claim

  @AI-13191 @create_organization
  Scenario: Verify that new mock claim added with encounter using the PUT /claim/api/v1/claims endpoint is reflected in the response of POST /data/api/v1/data/indices/claim_encounters/search endpoint
    When I send a "PUT" request to the endpoint "/claim/api/v1/claims" to add a mock claim with service line and encounter details
    Then The response status code should be "201"
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_encounters/search" with proper Organization ID and newly added mock claim claim ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claim_encounters/search" should contain details of encounter which is added with mock claim

  @AI-13193 @organization_with_mock_claims
  Scenario: Verify that the POST request to the endpoint /data/api/v1/data/indices/claim_services/search with claim ID in the payload returns service line of the queried claim
    Given I have mock claims
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_services/search" with proper Organization ID and existing mock claim ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claim_services/search" should contain service line ID of the mock claim queried

  @AI-13193 @organization_with_mock_claims
  Scenario: Verify that the POST request to the endpoint /data/api/v1/data/indices/claim_encounters/search with claim ID in the payload returns encounter of the queried claim
    Given I have mock claims
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_encounters/search" with proper Organization ID and existing mock claim ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claim_encounters/search" should encounter ID of the mock claim queried

  @AI-13195 @organization_with_mock_claims
  Scenario: Verify that duplicate documents are not added in claim_services and claim_encounters indices on upserting duplicate mock claim using the PUT /claim/api/v1/claims endpoint
    Given I have mock claims
    When I send a "PUT" request to the endpoint "/claim/api/v1/claims" to upsert a duplicate mock claim with a service line and encounter details
    Then The response status code should be "200"
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_services/search" with proper Organization ID and the mock claim ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claim_services/search" should contain one document for the the mock claim queried
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_encounters/search" with proper Organization ID and the mock claim ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claim_encounters/search" should contain one document for the the mock claim queried

  @AI-13196 @create_organization
  Scenario: Verify that the POST request to the endpoint /data/api/v1/data/indices/claim_services/search and POST /data/api/v1/data/indices/claim_encounters/search with claim ID in the payload returns multiple service lines and encounter of the queried claim
    When I send a "PUT" request to the endpoint "/claim/api/v1/claims" to add a mock claim with service lines and encounter details
    Then The response status code should be "201"
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_services/search" with proper Organization ID and newly upserted mock claim claim ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claim_services/search" should contain service line IDs of the mock claim queried
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_encounters/search" with proper Organization ID and newly upserted mock claim claim ID
    Then The response status code should be "200"
    And The response body of "POST" "/data/api/v1/data/indices/claim_encounters/search" should contain encounter ID of the mock claim queried

  @AI-13000 @create_organization
  Scenario: Verify that the DELETE /claim/api/v1/organizations/<organization_id> endpoint returns status code 200 when a request is sent with valid Organization ID
    When I send a "DELETE" request to the endpoint "/claim/api/v1/organizations/<organization_id>" with valid Organization ID
    Then The response status code should be "200"
    And The response body of "DELETE" "/claim/api/v1/organizations/<organization_id>" should contain success message

  @AI-13005 @create_organization
  Scenario: Verify that the DELETE /api/v1/organizations/<organization_id> endpoint successfully deletes the organization and its associated indices in case of claim processing endpoint is not called
    When I send a "DELETE" request to the endpoint "/claim/api/v1/organizations/<organization_id>" with valid Organization ID
    Then The response status code should be "200"
    And The response body of "DELETE" "/claim/api/v1/organizations/<organization_id>" should contain deleted Organization count as 1
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/organizations/docs/<organization_id>" with ID of deleted Organization
    Then The response status code should be "404"

  @AI-13005 @create_errored_connection_organization_incorrect_password
  Scenario: Verify that the DELETE /api/v1/organizations/<organization_id> endpoint successfully deletes the organization and its associated indices in case of claim processing endpoint is not called and the organization is in errored state
    When I send a "GET" request to the endpoint "/connection-manager/api/v1/test-connection/<organization_id>/<connection_id>" with valid Connection id and Organization id
    Then The response status code should be "401"
    When I send a "DELETE" request to the endpoint "/claim/api/v1/organizations/<organization_id>" with valid Organization ID
    Then The response status code should be "200"
    And The response body of "DELETE" "/claim/api/v1/organizations/<organization_id>" should contain deleted Organization count as 1
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/organizations/docs/<organization_id>" with ID of deleted Organization
    Then The response status code should be "404"

  @AI-13002 @AI-13249 @organization_with_mock_claims
  # Candidate for Sanity/Stable pipeline
  Scenario: Verify that the DELETE /api/v1/organizations/<organization_id> endpoint successfully deletes the organization and its associated indices in case of the organization has mock claims
    Given I have mock claims
    When I send a "DELETE" request to the endpoint "/claim/api/v1/organizations/<organization_id>" with valid Organization ID
    Then The response status code should be "200"
    And The response body of "DELETE" "/claim/api/v1/organizations/<organization_id>" should contain deleted Organization count as 1 and deleted claims, claim_services, claim_encounters counts more than 0
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/organizations/docs/<organization_id>" with ID of deleted Organization
    Then The response status code should be "404"
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claims/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/claims/search" should not contain any records for the deleted Organization
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_services/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/claim_services/search" should not contain any records for the deleted Organization
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_encounters/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/claim_encounters/search" should not contain any records for the deleted Organization

  @beta @AI-13002 @AI-13005 @AI-13249 @pull_claims_denied_claims_enqueue_organization_id_endpoint
  Scenario: Verify that the DELETE /api/v1/organizations/<organization_id> endpoint successfully deletes the organization and its associated indices in case of claim processing has been started for the organization
    When I send a "DELETE" request to the endpoint "/claim/api/v1/organizations/<organization_id>" with valid Organization ID
    Then The response status code should be "200"
    And The response body of "DELETE" "/claim/api/v1/organizations/<organization_id>" should contain deleted Organization count as 1 and deleted executions, execution_steps, claim_processing, master_schema, claims, claim_services, claim_encounters counts more than 0
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/organizations/docs/<organization_id>" with ID of deleted Organization
    Then The response status code should be "404"
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/executions/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/executions/search" should not contain any records for the deleted Organization
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/execution_steps/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/execution_steps/search" should not contain any records for the deleted Organization
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/execution_snapshots/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/execution_snapshots/search" should not contain any records for the deleted Organization
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_processing/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/claim_processing/search" should not contain any records for the deleted Organization
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/master_schema/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/master_schema/search" should not contain any records for the deleted Organization
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claims/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/claims/search" should not contain any records for the deleted Organization
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_services/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/claim_services/search" should not contain any records for the deleted Organization
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_encounters/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/claim_encounters/search" should not contain any records for the deleted Organization

  @AI-13003 @two_organizations_with_mock_claims
  Scenario: Verify that DELETE /api/v1/organizations/<organization_id> deletes the specified organization and its associated indices while leaving other newly added organization and their linked indices intact
    Given I have mock claims in the organizations
    When I send a "DELETE" request to the endpoint "/claim/api/v1/organizations/<organization_id>" with valid Organization ID to delete the Organization1
    Then The response status code should be "200"
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/organizations/docs/<organization_id>" with name of Organization2
    Then The response status code should be "200"
    And The response body of the "GET /data/api/v1/data/indices/organizations/docs/<organization_id>" endpoint should contain ID of the Organization2
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claims/search" with proper Organization ID of the Organization2
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/claims/search" should contain records for the Organization2
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_services/search" with proper Organization ID of the Organization2
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/claim_services/search" should contain records for the Organization2
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_encounters/search" with proper Organization ID of the Organization2
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/claim_encounters/search" should contain records for the Organization2

  @beta @AI-13719 @pull_claims_denied_claims_and_delete_organization
  Scenario: Verify that the DELETE /organizations/<organization_id> endpoint successfully deletes the organization and its associated indices in case of claim processing has been started for the organization
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/organizations/docs/<organization_id>" with ID of deleted Organization
    Then The response status code should be "404"
    Then The "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs/<connection_id>" with Connection IDs of deleted Organization should return status code 404 for the deleted Connections
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/executions/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/executions/search" should not contain any records for the deleted Organization
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/execution_steps/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/execution_steps/search" should not contain any records for the deleted Organization
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/execution_snapshots/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/execution_snapshots/search" should not contain any records for the deleted Organization
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_processing/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/claim_processing/search" should not contain any records for the deleted Organization
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/master_schema/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/master_schema/search" should not contain any records for the deleted Organization
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claims/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/claims/search" should not contain any records for the deleted Organization
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_services/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/claim_services/search" should not contain any records for the deleted Organization
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/claim_encounters/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/claim_encounters/search" should not contain any records for the deleted Organization

  @wait_till_build_corpus_ready @AI-12460 @beta
  Scenario: Verify that the POST /workflow/api/v1/workflows/compute/build_corpus endpoint returns status code 200 when a request is sent with fetch limit 1
    Then A "POST" request to the endpoint "/workflow/api/v1/workflows/compute/build_corpus" with fetch limit "1" should respond with status code "200" and success message with execution ID in response body
    And A "POST" request to the endpoint "/data/api/v1/data/indices/executions/docs/<execution_id>" with build corpus execution ID should respond with status code "200" and the status parameter with success value

  @AI-12462
  Scenario: Verify that index starts with "main_plan_corpus" exists in response of GET "/data/api/v1/data/indices" endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices" should contain index starts with "main_plan_corpus" name

  @AI-12463 @AI-12465
  Scenario: Verify that GET /data/api/v1/data/indices/plan_corpus/docs endpoint returns status code 200 with records of plan_corpus
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/plan_corpus/docs?size=10"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/plan_corpus/docs" should return atleast 1 record for the plan_corpus
    And The response body of "GET" "/data/api/v1/data/indices/plan_corpus/docs" should matched with the schema

  @AI-12464
  Scenario: Verify that GET /data/api/v1/data/indices/plan_corpus/mapping endpoint returns status code 200 with records of plan_corpus
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/plan_corpus/mapping"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/plan_corpus/mapping" should contain "mappings" object

  @beta @AI-11103 @AI-11104 @AI-11509 @organization_with_interrupted_execution
  # Moved test cases involving execution to the Beta pipeline.
  # Reason: On the Dev tenant, execution creation is taking significantly longer even after interrupting the current execution and cleaning up the queue.
  # This delay may be due to the large number of organizations present on the Dev tenant.
  Scenario: Verify that POST /data/api/v1/data/indices/executions/search endpoint returns one execution with start_time and end_time and the execution status is set to "interrupt_requested" or "interrupted" in the results of the GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint, if claim pulling was started and interrupted only once 
    Then The response body of "POST" "/data/api/v1/data/indices/executions/search" should have "start_time" parameter with non-empty value for the in-process execution
    And The response body of "POST" "/data/api/v1/data/indices/executions/search" should have "end_time" parameter with empty value for the in-process execution
    And The response body of "POST /data/api/v1/data/indices/executions/search" should the contain the execution record with started or dispatched or running status for the in-process execution
    And The response body of "POST" "/data/api/v1/data/indices/executions/search" should contain the execution record with interrupt_requested or interrupted status and "end_time" parameter with non-empty value for the interrupted execution
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/executions/docs/<execution_id>" with proper Execution ID
    Then The response status code should be "200"
    Then The response body of "GET /data/api/v1/data/indices/executions/docs/<execution_id>" should the contain the execution record with interrupt_requested or interrupted status

  @AI-12002
  Scenario: Verify that the GET /data/api/v1/data/indices/master_schema/mapping endpoint returns policy_bot_enrichment property in the response
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/master_schema/mapping"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/master_schema/mapping" should contain "policy_bot_enrichment" property

  @AI-12003
  Scenario: Verify that the GET /data/api/v1/data/indices/master_schema/mapping endpoint returns nested fields for the policy_bot_enrichment property in the response
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/master_schema/mapping"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/master_schema/mapping" should contain nested fields for the "policy_bot_enrichment" property

  @AI-12004
  Scenario: Verify that the GET /data/api/v1/data/indices/master_schema/mapping endpoint returns policy_bot_enrichment_timestamp property in the response
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/master_schema/mapping"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/master_schema/mapping" should "policy_bot_enrichment_timestamp" property with keyword type

  @beta @AI-11545 @AI-11548 @organization_with_wait_for_interrupted_execution
  # Moved test cases involving execution to the Beta pipeline.
  # Reason: On the Dev tenant, execution creation is taking significantly longer even after interrupting the current execution and cleaning up the queue.
  # This delay may be due to the large number of organizations present on the Dev tenant.
  Scenario: Verify that the POST /workflow/api/v1/executions/resume endpoint returns status code 200 and creates new execution when a request is sent with valid Execution ID
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/execution_snapshots/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/execution_snapshots/search" should contain record in case of execution is interrupted
    When I send a "POST" request to the endpoint "/workflow/api/v1/executions/resume" with valid Execution ID
    Then The response status code should be "200"
    And The response body of "POST" "/workflow/api/v1/executions/resume" should contain success message
    And The resumed execution is running
    And The response body of "POST" "/data/api/v1/data/indices/executions/search" should contain 2 records in case of the execution is resumed
    And The response body of "POST" "/data/api/v1/data/indices/executions/search" should contain a record for interrupted execution with "interrupted" status in case of execution is resumed
    And The response body of "POST" "/data/api/v1/data/indices/executions/search" should contain a record for resumed execution with "running" status

  @beta @AI-11592 @AI-11594 @AI-11597 @organization_with_wait_for_interrupted_execution
  # Moved test cases involving execution to the Beta pipeline.
  # Reason: On the Dev tenant, execution creation is taking significantly longer even after interrupting the current execution and cleaning up the queue.
  # This delay may be due to the large number of organizations present on the Dev tenant.
  Scenario: Verify that the POST /workflow/api/v1/executions/<execution_id>/restart endpoint returns status code 200 and creates new execution when a request is sent with valid Execution ID
    When I send a "POST" request to the endpoint "/data/api/v1/data/indices/execution_snapshots/search" with proper Organization ID
    Then The response status code should be "200"
    And The response body of "POST /data/api/v1/data/indices/execution_snapshots/search" should contain record in case of execution is interrupted
    When I send a "POST" request to the endpoint "/workflow/api/v1/executions/<execution_id>/restart" with valid Execution ID
    Then The response status code should be "200"
    And The response body of "POST" "/workflow/api/v1/executions/<execution_id>/restart" should contain success message
    And The restarted execution is running
    And The response body of "POST" "/data/api/v1/data/indices/executions/search" should contain 2 records in case of the execution is restarted
    And The response body of "POST" "/data/api/v1/data/indices/executions/search" should contain a record for interrupted execution with "interrupted" status in case of execution is restarted
    And The response body of "POST" "/data/api/v1/data/indices/executions/search" should contain a record for restarted execution with "running" status
    And The execution IDs of interrupted execution and restarted execution should be different in the response of "POST /data/api/v1/data/indices/executions/search" endpoint

  @athenahealth @create_api_oath2_connection_backend @athena_connection_wait @AI-14519 @AI-14651 @AI-14523 @AI-14524
  Scenario: Verify that the POST /connection-manager/api/v1/connections endpoint returns status code 200 for the API oath2 client credential connection
    Then The response status code should be "201" 
    And The response body of "POST" "/connection-manager/api/v1/connections" should contain Connection ID for the API oath2 client credential connection
    And The response body of "POST /connection-manager/api/v1/connections" should contain decrypted value for the client_secret parameter
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs/<connection_id>" with ID of the API oath2 client credential connection
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/connections/docs/<connection_id>" should not contain decrypted value for the client_secret parameter

  @athenahealth @athena_connection_wait @AI-14550 @AI-14651
  Scenario: Verify that the POST /connection-manager/api/v1/test-connection endpoint returns status code 200 for the API oath2 client credential connection
    When I send a "POST" request to the endpoint "/connection-manager/api/v1/test-connection" with the API oath2 client credential connection payload
    Then The response status code should be "200"
    And The response body of "POST" "/connection-manager/api/v1/test-connection" should contain success message for the API oath2 client credential connection

  @athenahealth @athena_connection_wait @AI-14550 @AI-14651
  Scenario: Verify that the POST /connection-manager/api/v1/test-connection endpoint returns status code 200 for the API oath2 client credential connection with test object
    When I send a "POST" request to the endpoint "/connection-manager/api/v1/test-connection" with the API oath2 client credential connection having with test object in the payload 
    Then The response status code should be "200"
    And The response body of "POST" "/connection-manager/api/v1/test-connection" should contain success message for the API oath2 client credential test connection

  @athenahealth @create_api_oath2_connection_backend @athena_connection_wait @AI-14650 @AI-14651 @AI-14523 @AI-14524
  Scenario: Verify that the PUT /connection-manager/api/v1/connections/<connection_id> endpoint returns status code 200 for the API oath2 client credential connection
    When I send a "PUT" request to the endpoint "/connection-manager/api/v1/connections/<connection_id>" with the API oath2 client credential connection payload and valid Connection ID
    Then The response status code should be "200"
    And The response body of "PUT" "/connection-manager/api/v1/connections/<connection_id>" should contain Connection ID in the response
    And The response body of "PUT /connection-manager/api/v1/connections/<connection_id>" should contain decrypted value for the client_secret parameter
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs/<connection_id>" with ID of the API oath2 client credential connection
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/connections/docs/<connection_id>" should not contain decrypted value for the client_secret parameter

  @athenahealth @create_api_oath2_connection_backend @athena_connection_wait @AI-14522 @AI-14651 @AI-14524
  Scenario: Verify that the GET /connection-manager/api/v1/connections endpoint returns status code 200 and the API oath2 client credential connection in the response
    When I send a "GET" request to the endpoint "/connection-manager/api/v1/connections?page=1&page_size=200&sort_by=created_at&sort_direction=desc&size=200"
    Then The response status code should be "200"
    And The response body of "GET" "/connection-manager/api/v1/connections" should contain ID of API oath2 client credential connection
    And The response body of "GET /connection-manager/api/v1/connections" should contain decrypted value for the client_secret parameter of the oath2 client credential connection
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs/<connection_id>" with ID of the API oath2 client credential connection
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/connections/docs/<connection_id>" should not contain decrypted value for the client_secret parameter

  @athenahealth @create_api_oath2_connection_backend @athena_connection_wait @AI-14522 @AI-14651 @AI-14524
  Scenario: Verify that the GET /connection-manager/api/v1/connections/<connection_id> endpoint returns status code 200 and the API oath2 client credential connection in the response
    When I send a "GET" request to the endpoint "/connection-manager/api/v1/connections/<connection_id>" with ID of API oath2 client credential connection
    Then The response status code should be "200"
    And The response body of "GET /connection-manager/api/v1/connections/<connection_id>" should contain decrypted value for the client_secret parameter
    And The response body of "GET" "/connection-manager/api/v1/connections/<connection_id>" should match the schema for API oath2 client credential connection
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs/<connection_id>" with ID of the API oath2 client credential connection
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/connections/docs/<connection_id>" should not contain decrypted value for the client_secret parameter

  @athenahealth @create_api_oath2_connection_organization @athena_connection_wait @AI-14568 @AI-14651
  Scenario: Verify that the GET /connection-manager/api/v1/test-connection/<organization_id>/<connection_id> endpoint returns status code 200 for the healthy API oath2 client credential connection
    When I send a "GET" request to the endpoint "/connection-manager/api/v1/test-connection/<organization_id>/<connection_id>" with Organization ID and Connection ID of the API oath2 client credential connection
    Then The response status code should be "200"
    Then The response body of "GET" "/connection-manager/api/v1/connections/<organization_id>/<connection_id>" should contain success message for the healthy API oath2 client credential connection
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/organizations/docs/<organization_id>" with ID of an organization having API oath2 client credential connection
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/organizations/docs/<organization_id>"  should contain status as "healthy" for an organization with healthy API oath2 client credential connection
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs/<connection_id>" with ID of the API oath2 client credential connection
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/connections/docs/<connection_id>" should contain error as null for the healthy API oath2 client credential connection

  @athenahealth @AI-14568 @AI-14651 @intensive
  Scenario Outline: Verify that the GET /connection-manager/api/v1/test-connection/<organization_id>/<connection_id> endpoint returns status code 401 for the API oath2 client credential connection with "<scenario_type>"
    When I send a "GET" request to the endpoint "/connection-manager/api/v1/test-connection/<organization_id>/<connection_id>" with Organization ID and Connection ID of the API oath2 client credential connection
    Then The response status code should be "400"
    Then The response body of "GET" "/connection-manager/api/v1/connections/<organization_id>/<connection_id>" should contain error message for the errored API oath2 client credential connection
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/organizations/docs/<organization_id>" with ID of an organization having API oath2 client credential connection
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/organizations/docs/<organization_id>"  should contain status as "error" for an organization having errored API oath2 client credential connection
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs/<connection_id>" with ID of the API oath2 client credential connection
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/connections/docs/<connection_id>" should contain error with proper error message for the errored API oath2 client credential connection

  @create_errored_api_connection_organization_incorrect_client_id @athena_connection_wait
  Examples:
    | scenario_type     |
    | invalid Client ID |

  @create_errored_api_connection_organization_incorrect_client_secret @athena_connection_wait
  Examples:
    | scenario_type         |
    | invalid Client Secret |

  @athenahealth @create_api_oath2_connection_backend @athena_connection_wait @AI-14651
  Scenario: Verify that the DELETE /connection-manager/api/v1/connections/<connection_id> endpoint returns status code 204 for the API oath2 client credential connection
    When I send a "DELETE" request to the endpoint "/connection-manager/api/v1/connections/<connection_id>" with ID of API oath2 client credential connection
    Then The response status code should be "204"

  @athenahealth @create_api_oath2_connection_organization @athena_connection_wait @AI-14538 @AI-14526 @AI-14554
  Scenario: Verify that the GET /data/api/v1/data/indices/organizations/docs/<organization_id> endpoint returns ehr_vendor_id as athena for the Athena Connection
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/organizations/docs/<organization_id>" with ID of the Organization
    Then The response status code should be "200"
    Then The response body of "GET" "/data/api/v1/data/indices/organizations/docs/<organization_id>" should contain "athena" value for the ehr_vendor_id parameter
    And The response body of "GET" "/data/api/v1/data/indices/organizations/docs/<organization_id>" should not contain "client_id" or "client_secret" parameters or parameter with name "token" for the Athena Connection
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs/<connection_id>" with ID of the Connection
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/connections/docs/<connection_id>" should contain "api" value for type field
    And The response body of "GET" "/data/api/v1/data/indices/connections/docs/<connection_id>" should contain details of Athena Connection

  @create_organization @AI-14537 @AI-14527
  Scenario: Verify that the GET /data/api/v1/data/indices/organizations/docs/<organization_id> endpoint returns ehr_vendor_id as nextgen for the NextGen Connection
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/organizations/docs/<organization_id>" with ID of the Organization
    Then The response status code should be "200"
    Then The response body of "GET" "/data/api/v1/data/indices/organizations/docs/<organization_id>" should contain "nextgen" value for the ehr_vendor_id parameter
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/connections/docs/<connection_id>" with ID of the Connection
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/connections/docs/<connection_id>" should contain "sql" value for type field

  @athenahealth @AI-14534 @AI-14617
  Scenario: Verify that the GET /data/api/v1/data/indices/ehr_vendors/docs endpoint returns athena in the ehr vendor list
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/ehr_vendors/docs?size=1000"
    Then The response status code should be "200"
    Then The response body of "GET" "/data/api/v1/data/indices/ehr_vendors/docs" should contain "athena" in the ehr vendor list
    And The response body of "GET" "/data/api/v1/data/indices/ehr_vendors/docs" should matched with the schema

  @beta @AI-14788 @wait_till_icd_ready
  Scenario: Verify that the POST /workflow/api/v1/workflows/compute/icd10_collection endpoint returns status code 200 when a request is sent current year for the fiscal_year parameter 
    Then A "POST" request to the endpoint "/workflow/api/v1/workflows/compute/icd10_collection" with fiscal_year as current year should respond with status code "200" and success message with execution ID in response body
    And A "POST" request to the endpoint "/data/api/v1/data/indices/executions/docs/<execution_id>" with ICD10 execution ID should respond with status code "200" and the status parameter with success value

  @AI-14790
  Scenario: Verify that the GET /data/api/v1/data/indices/icd10_codes/docs endpoint returns status code 200 and documents for icd10_codes
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/icd10_codes/docs?size=10"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/icd10_codes/docs" should return atleast 1 record for the icd10_codes
    And The response body of "GET" "/data/api/v1/data/indices/icd10_codes/docs" should matched with the schema

  @AI-14790
  Scenario: Verify that the GET /data/api/v1/data/indices/icd10_notes/docs endpoint returns status code 200 and documents for icd10_notes
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/icd10_notes/docs?size=10"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/icd10_notes/docs" should return atleast 1 record for the icd10_codes
    And The response body of "GET" "/data/api/v1/data/indices/icd10_notes/docs" should matched with the schema

  @AI-14790
  Scenario: Verify that the GET /data/api/v1/data/indices/icd10_rules/docs endpoint returns status code 200 and documents for icd10_rules
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/icd10_rules/docs?size=10"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/icd10_rules/docs" should return atleast 1 record for the icd10_codes
    And The response body of "GET" "/data/api/v1/data/indices/icd10_rules/docs" should matched with the schema

  @AI-14791
  Scenario: Verify that the GET /data/api/v1/data/indices/icd10_rules/docs endpoint returns status code 200 and documents for icd10_rules
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices/icd10_corpus_metadata/docs?size=10"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices/icd10_corpus_metadata/docs" should return atleast 1 record for the icd10_codes
    And The response body of "GET" "/data/api/v1/data/indices/icd10_corpus_metadata/docs" should matched with the schema

  @AI-14749
  Scenario: Verify that index starts with "main_org_field_mappings" exists in response of GET "/data/api/v1/data/indices" endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices" should contain index starts with "main_org_field_mappings" name

  @AI-14749
  Scenario: Verify that index starts with "main_ehr_lookup_definitions" exists in response of GET "/data/api/v1/data/indices" endpoint
    When I send a "GET" request to the endpoint "/data/api/v1/data/indices"
    Then The response status code should be "200"
    And The response body of "GET" "/data/api/v1/data/indices" should contain index starts with "main_ehr_lookup_definitions" name
