Feature: API Tests for Security Configurations

  @AI-4142 @AI-4153 @security_configuration
  Scenario: Verify that the /security/config API returns status code 200 when a GET request is sent
    When I send a "GET" request to the endpoint "/security/config"
    Then The "GET" "/security/config" endpoint should return code "200"
    And The response body of "GET" "/security/config" should matched with the schema

  @AI-4145 @AI-4148 @security_configuration
  # Added security_configuration tag to remove the security configurations added by test at the end.
  Scenario: Verify that the /security/config API returns status code 200 and adds security configurations when a valid POST request is sent
    When I send a "POST" request to the endpoint "/security/config" to add security configuration with valid domain and IPs
    Then The "POST" "/security/config" endpoint should return code "200"
    And The response body of "POST" "/security/config" should contain success message
    When I send a "GET" request to the endpoint "/security/config"
    Then The "GET" "/security/config" endpoint should return code "200"
    And The response body of "GET" "/security/config" should contain domain and IPs set

  @AI-4146 @AI-5235 @security_configuration
  Scenario: Verify that the /security/config API returns status code 200 and updates security configurations when a valid POST request is sent
    When I send a "POST" request to the endpoint "/security/config" to update security configuration with valid domain and IPs
    Then The "POST" "/security/config" endpoint should return code "200"
    And The response body of "POST" "/security/config" should contain success message
    When I send a "GET" request to the endpoint "/security/config"
    Then The "GET" "/security/config" endpoint should return code "200"
    And The response body of "GET" "/security/config" should contain domain and IPs set

  @AI-5236 @security_configuration
  Scenario: Verify that the /security/config API returns status code 200 and removes security configurations when a POST request is sent with empty domainSettings and ipSettings
    When I send a "POST" request to the endpoint "/security/config" to remove security configurations
    Then The "POST" "/security/config" endpoint should return code "200"
    And The response body of "POST" "/security/config" should contain success message
    When I send a "GET" request to the endpoint "/security/config"
    Then The "GET" "/security/config" endpoint should return code "200"
    And The response body of "GET" "/security/config" should not contain domain and IPs removed

  Scenario Outline: Verify that the /security/config API returns status code 400 when POST request is sent with invalid payload
    When I send a "POST" request to the endpoint "/security/config" with "<scenario_type>" in the payload
    Then The "POST" "/security/config" endpoint should return code "400"
    And The response body of "POST" "/security/config" should contain error message for "<scenario_type>" in the payload

    @AI-5272
    Examples:
      | scenario_type                                          |
      | active flag of domainSettings having non-boolean value |
      | active flag of ipSettings having non-boolean value     |

    @AI-5219
    Examples:
      | scenario_type                         |
      | non-string value in the domains field |
      | non-string value in the ips field     |
      | without domains field                 |
      | without ips field                     |

  # @beta @sequential @AI-5233 @security_configuration_active_domain
  # Enabling this test-case will fail other test-case running in the pipeline in parallel mode which needs login.  
  # To overcome this problem, we can pick any-one from below options -
  #  1. Update test-data and user account of this test-case with active domain restriction other than ailevate.com and ailevatetest.onmicrosoft.com.
  #  2. Run this test-case in fully sequential mode, such that, no other tests run parallelly.
  # Scenario: Verify that the domain is restricted when active flag is set to True by using POST /security/config endpoint
  # When I login with user account having contributor role and non-whitelisted domain after adding domain restriction with active True
  # Then I should get alert message saying Access Restricted

  @beta @AI-5234 @security_configuration
  Scenario: Verify that the domain is not restricted when active flag is set to False by using POST /security/config endpoint
  When I login with user account having contributor role and non-whitelisted domain after adding domain restriction with active False
  Then I should not get alert message regarding domain restriction
