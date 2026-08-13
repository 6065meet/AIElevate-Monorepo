@unauthorized.requests @retry_on_failure
Feature: API calls with unauthorized requests

  @AI-4961
  Scenario: Verify that the /organizations/multiconnection/create API returns status 401 when a POST request is sent with invalid cookie
    When When I send a "POST" request to the endpoint "/organizations/multiconnection/create" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "POST" "/organizations/multiconnection/create" should contain the unauthorized access message

  @AI-5640
  Scenario: Verify that the /organizations/multiconnection/<id> API returns status 401 when a PUT request is sent with invalid cookie
    When When I send a "PUT" request to the endpoint "/organizations/multiconnection/<id>" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "PUT" "/organizations/multiconnection/<id>" should contain the unauthorized access message

  @AI-5977
  Scenario: Verify that the /connections/test-connection API returns status 401 when a POST request is sent with invalid cookie
    When When I send a "POST" request to the endpoint "/connections/test-connection" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "PUT" "/connections/test-connection" should contain the unauthorized access message

  @AI-3032
  Scenario: Verify that the /auth/email API returns status code 401 when a PUT request is sent with invalid cookie
    When I send a "PUT" request to the endpoint "/auth/email" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "PUT" "/auth/email" should contain the unauthorized access message

  @AI-8101
  Scenario: Verify that the /auth/microsoft API returns status code 401 when a PUT request is sent with invalid cookie
    When I send a "PUT" request to the endpoint "/auth/microsoft" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "PUT" "/auth/microsoft" should contain the unauthorized access message

  @AI-5274
  Scenario: Verify that the /security/config API returns status code 401 when a GET request is sent with invalid cookie
    When I send a "GET" request to the endpoint "/security/config" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "GET" "/security/config" should contain the unauthorized access message

  @AI-5274
  Scenario: Verify that the /security/config API returns status code 401 when a POST request is sent with invalid cookie
    When I send a "POST" request to the endpoint "/security/config" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "POST" "/security/config" should contain the unauthorized access message

  @AI-8290
  Scenario: Verify that the /user_management/bulk/update API returns status code 401 when a POST request is sent with invalid cookie
    When I send a "POST" request to the endpoint "/user_management/bulk/update" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "POST" "/user_management/bulk/update" should contain the unauthorized access message

  @AI-8290
  Scenario: Verify that the /user_management/bulk/delete API returns status code 401 when a POST request is sent with invalid cookie
    When I send a "POST" request to the endpoint "/user_management/bulk/delete" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "POST" "/user_management/bulk/delete" should contain the unauthorized access message
  
  @AI-8286
  Scenario: Verify that the /user_management/roles/users API returns status code 401 when a POST request is sent with invalid cookie
    When I send a "POST" request to the endpoint "/user_management/roles/users" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "POST" "/user_management/roles/users" should contain the unauthorized access message

  @AI-9713
    Scenario: Verify that the /users/list?type=offset&page=1&size=1000 API returns status code 401 when a GET request is sent with invalid cookie
    When I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "GET" "/users/list?type=offset&page=1&size=1000" should contain the unauthorized access message
  
  @AI-9713
    Scenario: Verify that the /users/<email> API returns status code 401 when a GET request is sent with invalid cookie
    When I send a "GET" request to the endpoint "/users/<email>" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "GET" "/users/<email>" should contain the unauthorized access message

  @AI-9713
  Scenario: Verify that the /users/<email> API returns status code 401 when a POST request is sent with invalid cookie
    When I send a "POST" request to the endpoint "/users/<email>" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "POST" "/users/<email>" should contain the unauthorized access message

  @AI-9713
  Scenario: Verify that the /users/<email> API returns status code 401 when a DELETE request is sent with invalid cookie
    When I send a "DELETE" request to the endpoint "/users/<email>" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "DELETE" "/users/<email>" should contain the unauthorized access message

  @AI-9715 @AI-14645
  Scenario: Verify that the /connections/test-connection/<organization_id>/<connection_id> API returns status code 401 when a GET request is sent with invalid cookie
    When I send a "GET" request to the endpoint "/connections/test-connection/<organization_id>/<connection_id>" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "GET" "/connections/test-connection/<organization_id>/<connection_id>" should contain the unauthorized access message

  @AI-9715
  Scenario: Verify that the /connections/<connection_id> API returns status code 401 when a GET request is sent with invalid cookie
    When I send a "GET" request to the endpoint "/connections/<connection_id>" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "GET" "/connections/<connection_id>" should contain the unauthorized access message

  @AI-9715
  Scenario: Verify that the /connections/<connection_id> API returns status code 401 when a PUT request is sent with invalid cookie
    When I send a "PUT" request to the endpoint "/connections/<connection_id>" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "PUT" "/connections/<connection_id>" should contain the unauthorized access message
  
  @AI-4960
  Scenario: Verify that the /organizations/<id> API returns status code 401 when a DELETE request is sent with invalid cookie
    When I send a "DELETE" request to the endpoint "/organizations/<id>" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "DELETE" "/organizations/<id>" should contain the unauthorized access message

  @AI-9716
  Scenario: Verify that the /organizations/all API returns status code 401 when a GET request is sent with invalid cookie
    When I send a "GET" request to the endpoint "/organizations/all" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "GET" "/organizations/all" should contain the unauthorized access message

  @AI-9719
  Scenario: Verify that the /organizations/<organization_id> API returns status code 401 when a GET request is sent with invalid cookie
    When I send a "GET" request to the endpoint "/organizations/<organization_id>" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "GET" "/organizations/<organization_id>" should contain the unauthorized access message

  @AI-9717
  Scenario: Verify that the /organizations/ehr-vendors API returns status code 401 when a GET request is sent with invalid cookie
    When I send a "GET" request to the endpoint "/organizations/ehr-vendors" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "GET" "/organizations/ehr-vendors" should contain the unauthorized access message

  @AI-9718
  Scenario: Verify that the /organizations/status-check API returns status code 401 when a GET request is sent with invalid cookie
    When I send a "GET" request to the endpoint "/organizations/status-check" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "GET" "/organizations/status-check" should contain the unauthorized access message

  @AI-9815
  Scenario: Verify that the /user_management/roles API returns status code 401 when a GET request is sent with invalid cookie
    When I send a "GET" request to the endpoint "/user_management/roles" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "GET" "/user_management/roles" should contain the unauthorized access message

  @AI-6523
  Scenario: Verify that the /claims API returns status code 401 when a POST request is sent with invalid cookie
    When I send a "POST" request to the endpoint "/claims" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "POST" "/claims" should contain the unauthorized access message

  @AI-9849
  Scenario: Verify that the /claims/<claim_id> API returns status code 401 when a GET request is sent with invalid cookie
    When I send a "GET" request to the endpoint "/claims/<claim_id>" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "GET" "/claims/<claim_id>" should contain the unauthorized access message

  @AI-7006
  Scenario: Verify that the /organizations/<organization_id>/notes API returns status code 401 when a POST request is sent with invalid cookie
    When I send a "POST" request to the endpoint "/organizations/<organization_id>/notes" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "POST" "/organizations/<organization_id>/notes" should contain the unauthorized access message

  @AI-10339
  Scenario: Verify that the /claims/feedback API returns status code 401 when a POST request is sent with invalid cookie
    When I send a "POST" request to the endpoint "/claims/feedback" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "POST" "/claims/feedback" should contain the unauthorized access message

  @AI-10426
  Scenario: Verify that the /claims/<claim_id>/edi/download API returns status code 401 when a GET request is sent with invalid cookie
    When I send a "GET" request to the endpoint "/claims/<claim_id>/edi/download" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "GET" "/claims/<claim_id>/edi/download" should contain the unauthorized access message

  @AI-6761
  Scenario: Verify that GET /claims/logs/<claim_id> endpoint returns status code 401 when a GET request is sent with invalid cookie
    When I send a "GET" request to the endpoint "/claims/logs/<claim_id>" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "GET" "/claims/logs/<claim_id>" should contain the unauthorized access message

  @AI-10427
  Scenario: Verify that the /claims/filter-options API returns status code 401 when a POST request is sent with invalid cookie
    When I send a "POST" request to the endpoint "/claims/filter-options" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "POST" "/claims/filter-options" should contain the unauthorized access message

  @AI-11146
  Scenario: Verify that the /kpi/welcome API returns status code 401 when a POST request is sent with invalid cookie
    When I send a "POST" request to the KPI endpoint "/kpi/welcome" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "POST" "/kpi/welcome" should contain the unauthorized access message

  @AI-7379
  Scenario: Verify that the /kpi/revenue_recollection_rate API returns status code 401 when a POST request is sent with invalid cookie
    When I send a "POST" request to the KPI endpoint "/kpi/revenue_recollection_rate" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "POST" "/kpi/revenue_recollection_rate" should contain the unauthorized access message

  @AI-7379
  Scenario: Verify that the /kpi/accounts_receivable API returns status code 401 when a POST request is sent with invalid cookie
    When I send a "POST" request to the KPI endpoint "/kpi/accounts_receivable" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "POST" "/kpi/accounts_receivable" should contain the unauthorized access message

  @AI-7379
  Scenario: Verify that the /kpi/write_off_ratio API returns status code 401 when a POST request is sent with invalid cookie
    When I send a "POST" request to the KPI endpoint "/kpi/write_off_ratio" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "POST" "/kpi/write_off_ratio" should contain the unauthorized access message

  @AI-7379
  Scenario: Verify that the /kpi/potential_revenue API returns status code 401 when a POST request is sent with invalid cookie
    When I send a "POST" request to the KPI endpoint "/kpi/potential_revenue" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "POST" "/kpi/potential_revenue" should contain the unauthorized access message

  @AI-9203
  Scenario: Verify that the /kpi/denied_claims_expanded API returns status code 401 when a POST request is sent with invalid cookie
    When I send a "POST" request to the KPI endpoint "/kpi/denied_claims_expanded" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "POST" "/kpi/denied_claims_expanded" should contain the unauthorized access message

  @AI-9834
  Scenario: Verify that the /kpi/denial_code API returns status code 401 when a POST request is sent with invalid cookie
    When I send a "POST" request to the endpoint "/kpi/denial_code" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "POST" "/kpi/denial_code" should contain the unauthorized access message

  @AI-14549
  Scenario: Verify that the /connections/test-connection/<connection_id> API returns status code 401 when a PATCH request is sent with invalid cookie
    When I send a "PATCH" request to the endpoint "/connections/test-connection/<connection_id>" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "PATCH" "/connections/test-connection/<connection_id>" should contain the unauthorized access message

  @AI-14887
  Scenario: Verify that the /connections/<connection_id> API returns status code 401 when a PATCH request is sent with invalid cookie
    When I send a "PATCH" request to the endpoint "/connections/<connection_id>" with an invalid authentication cookie
    Then The response status code should be "401"
    And The response body of "PATCH" "/connections/<connection_id>" should contain the unauthorized access message
