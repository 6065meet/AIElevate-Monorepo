@retry_on_failure
Feature: API Tests for KPIs

  @intensive @AI-7375 @organization_with_mock_claims
  Scenario: Verify that POST /kpi/revenue_recollection_rate endpoint returns status code 200 when a request is sent with basic payload
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/revenue_recollection_rate" with basic payload
    Then The response status code should be "200"
    And The response body of KPI endpoint "POST" "/kpi/revenue_recollection_rate" should matched with the basic schema

  @intensive @AI-7375 @organization_with_mock_claims
  Scenario Outline: Verify that POST /kpi/revenue_recollection_rate endpoint returns status code 200 when a request is sent with valid payload and invalid Organization ID
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/revenue_recollection_rate" with "<organization_data>" Organization ID in the payload
    Then The response status code should be "200"
    And The response body of KPI endpoint "POST" "/kpi/revenue_recollection_rate" should matched with the basic schema for the "<organization_data>" Organization ID

    Examples:
      | organization_data       |
      | empty                   |
      | invalid Organization ID |

  @intensive @AI-7375 @organization_with_mock_claims
  Scenario: Verify that POST /kpi/revenue_recollection_rate endpoint returns comparisonValue when a request is sent with comparison property
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/revenue_recollection_rate" with comparison property in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/kpi/revenue_recollection_rate" should contain comparisonValue

  @intensive @AI-7375 @organization_with_mock_claims
  Scenario Outline: Verify that POST /kpi/revenue_recollection_rate endpoint returns chartData when a request is sent with series property
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/revenue_recollection_rate" with "<series_type>" series property in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/kpi/revenue_recollection_rate" should contain chartData

    Examples:
      | series_type    |
      | empty          |
      | group by payer |

  @intensive @AI-7375 @organization_with_mock_claims
  Scenario: Verify that POST /kpi/revenue_recollection_rate endpoint returns breakdownData when a request is sent with breakdown property
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/revenue_recollection_rate" with breakdown property in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/kpi/revenue_recollection_rate" should contain breakdownData

  @AI-7375 @organization_with_mock_claims
  Scenario Outline: Verify that POST /kpi/revenue_recollection_rate endpoint returns status code 200 when a request is sent with valid payload and valid operation
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/revenue_recollection_rate" with valid payload and "<operation_type>" operation
    Then The response status code should be "200"
    And The response body of KPI endpoint "POST" "/kpi/revenue_recollection_rate" should matched with the schema

    Examples:
      | operation_type |
      | summation      |
      | average        |

  @intensive @AI-7379
  Scenario Outline: Verify that POST /kpi/revenue_recollection_rate endpoint returns 400 when a request is sent with invalid payload
    When I send a "POST" request to the KPI endpoint "/kpi/revenue_recollection_rate" with "<scenario_type>" in the payload
    Then The response status code should be "400"
    And The response body of KPI endpoint "POST" "/kpi/revenue_recollection_rate" should contain validation message for "<scenario_type>" in the payload

    Examples:
      | scenario_type                       |
      | no data                             |
      | incorrect data type of properties   |
      | incorrect value of properties       |
      | incorrect range of date properties  |
      | invalid date properties             |

  @intensive @AI-7376 @organization_with_mock_claims
  Scenario: Verify that POST /kpi/accounts_receivable endpoint returns status code 200 when a request is sent with basic payload
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/accounts_receivable" with basic payload
    Then The response status code should be "200"
    And The response body of KPI endpoint "POST" "/kpi/accounts_receivable" should matched with the basic schema

  @intensive @AI-7376 @organization_with_mock_claims
  Scenario Outline: Verify that POST /kpi/accounts_receivable endpoint returns status code 200 when a request is sent with valid payload and invalid Organization ID
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/accounts_receivable" with "<organization_data>" Organization ID in the payload
    Then The response status code should be "200"
    And The response body of KPI endpoint "POST" "/kpi/accounts_receivable" should matched with the basic schema for the "<organization_data>" Organization ID

    Examples:
      | organization_data       |
      | empty                   |
      | invalid Organization ID |

  @intensive @AI-7376 @organization_with_mock_claims
  Scenario: Verify that POST /kpi/accounts_receivable endpoint returns comparisonValue when a request is sent with comparison property
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/accounts_receivable" with comparison property in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/kpi/accounts_receivable" should contain comparisonValue

  @intensive @AI-7376 @organization_with_mock_claims
  Scenario Outline: Verify that POST /kpi/accounts_receivable endpoint returns chartData when a request is sent with series property
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/accounts_receivable" with "<series_type>" series property in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/kpi/accounts_receivable" should contain chartData

    Examples:
      | series_type    |
      | empty          |
      | group by payer |
    
  @intensive @AI-7376 @organization_with_mock_claims
  Scenario: Verify that POST /kpi/accounts_receivable endpoint returns breakdownData when a request is sent with breakdown property
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/accounts_receivable" with breakdown property in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/kpi/accounts_receivable" should contain breakdownData

  @AI-7376 @organization_with_mock_claims
  Scenario Outline: Verify that POST /kpi/accounts_receivable endpoint returns status code 200 when a request is sent with valid payload and valid operation
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/accounts_receivable" with valid payload and "<operation_type>" operation
    Then The response status code should be "200"
    And The response body of KPI endpoint "POST" "/kpi/accounts_receivable" should matched with the schema

    Examples:
      | operation_type |
      | summation      |
      | average        |

  @intensive @AI-7379
  Scenario Outline: Verify that POST /kpi/accounts_receivable endpoint returns 400 when a request is sent with invalid payload
    When I send a "POST" request to the KPI endpoint "/kpi/accounts_receivable" with "<scenario_type>" in the payload
    Then The response status code should be "400"
    And The response body of KPI endpoint "POST" "/kpi/accounts_receivable" should contain validation message for "<scenario_type>" in the payload

    Examples:
      | scenario_type                       |
      | no data                             |
      | incorrect data type of properties   |
      | incorrect value of properties       |
      | incorrect range of date properties  |
      | invalid date properties             |

  @intensive @AI-7377 @organization_with_mock_claims
  Scenario: Verify that POST /kpi/write_off_ratio endpoint returns status code 200 when a request is sent with basic payload
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/write_off_ratio" with basic payload
    Then The response status code should be "200"
    And The response body of KPI endpoint "POST" "/kpi/write_off_ratio" should matched with the basic schema

  @intensive @AI-7377 @organization_with_mock_claims
  Scenario Outline: Verify that POST /kpi/write_off_ratio endpoint returns status code 200 when a request is sent with valid payload and invalid Organization ID
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/write_off_ratio" with "<organization_data>" Organization ID in the payload
    Then The response status code should be "200"
    And The response body of KPI endpoint "POST" "/kpi/write_off_ratio" should matched with the basic schema for the "<organization_data>" Organization ID

    Examples:
      | organization_data       |
      | empty                   |
      | invalid Organization ID |

  @intensive @AI-7377 @organization_with_mock_claims
  Scenario: Verify that POST /kpi/write_off_ratio endpoint returns comparisonValue when a request is sent with comparison property
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/write_off_ratio" with comparison property in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/kpi/write_off_ratio" should contain comparisonValue

  @intensive @AI-7377 @organization_with_mock_claims
  Scenario Outline: Verify that POST /kpi/write_off_ratio endpoint returns chartData when a request is sent with series property
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/write_off_ratio" with "<series_type>" series property in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/kpi/write_off_ratio" should contain chartData

    Examples:
      | series_type    |
      | empty          |
      | group by payer |

  @intensive @AI-7377 @organization_with_mock_claims
  Scenario: Verify that POST /kpi/write_off_ratio endpoint returns breakdownData when a request is sent with breakdown property
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/write_off_ratio" with breakdown property in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/kpi/write_off_ratio" should contain breakdownData

  @AI-7377 @organization_with_mock_claims
  Scenario Outline: Verify that POST /kpi/write_off_ratio endpoint returns status code 200 when a request is sent with valid payload and valid operation
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/write_off_ratio" with valid payload and "<operation_type>" operation
    Then The response status code should be "200"
    And The response body of KPI endpoint "POST" "/kpi/write_off_ratio" should matched with the schema

    Examples:
      | operation_type |
      | summation      |
      | average        |

  @intensive @AI-7379
  Scenario Outline: Verify that POST /kpi/write_off_ratio endpoint returns 400 when a request is sent with invalid payload
    When I send a "POST" request to the KPI endpoint "/kpi/write_off_ratio" with "<scenario_type>" in the payload
    Then The response status code should be "400"
    And The response body of KPI endpoint "POST" "/kpi/write_off_ratio" should contain validation message for "<scenario_type>" in the payload

    Examples:
      | scenario_type                       |
      | no data                             |
      | incorrect data type of properties   |
      | incorrect value of properties       |
      | incorrect range of date properties  |
      | invalid date properties             |
  
  @intensive @AI-11183 @organization_with_mock_claims
  Scenario: Verify that POST /kpi/potential_revenue endpoint returns status code 200 when a request is sent with basic payload
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/potential_revenue" with basic payload
    Then The response status code should be "200"
    And The response body of KPI endpoint "POST" "/kpi/potential_revenue" should matched with the basic schema

  @intensive @AI-11183 @organization_with_mock_claims
  Scenario Outline: Verify that POST /kpi/potential_revenue endpoint returns status code 200 when a request is sent with basic payload with invalid Organization ID
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/potential_revenue" with "<organization_data>" Organization ID in the payload
    Then The response status code should be "200"
    And The response body of KPI endpoint "POST" "/kpi/potential_revenue" should matched with the basic schema for the "<organization_data>" Organization ID

    Examples:
      | organization_data       |
      | empty                   |
      | invalid Organization ID |

  @intensive @AI-11183 @organization_with_mock_claims
  Scenario: Verify that POST /kpi/potential_revenue endpoint returns comparisonValue when a request is sent with comparison property
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/potential_revenue" with comparison property in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/kpi/potential_revenue" should contain comparisonValue

  @intensive @AI-11183 @organization_with_mock_claims
  Scenario Outline: Verify that POST /kpi/potential_revenue endpoint returns chartData when a request is sent with series property
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/potential_revenue" with "<series_type>" series property in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/kpi/potential_revenue" should contain chartData

    Examples:
      | series_type    |
      | empty          |
      | group by payer |

  @intensive @AI-11183 @organization_with_mock_claims
  Scenario: Verify that POST /kpi/potential_revenue endpoint returns breakdownData when a request is sent with breakdown property
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/potential_revenue" with breakdown property in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/kpi/potential_revenue" should contain breakdownData

  @AI-11183 @organization_with_mock_claims
  Scenario Outline: Verify that POST /kpi/potential_revenue endpoint returns status code 200 when a request is sent with valid payload and valid operation
    Given I have mock claims
    When I send a "POST" request to the KPI endpoint "/kpi/potential_revenue" with valid payload and "<operation_type>" operation
    Then The response status code should be "200"
    And The response body of KPI endpoint "POST" "/kpi/potential_revenue" should matched with the schema

    Examples:
      | operation_type |
      | summation      |
      | average        |

  @intensive @AI-7379
  Scenario Outline: Verify that POST /kpi/potential_revenue endpoint returns 400 when a request is sent with invalid payload
    When I send a "POST" request to the KPI endpoint "/kpi/potential_revenue" with "<scenario_type>" in the payload
    Then The response status code should be "400"
    And The response body of KPI endpoint "POST" "/kpi/potential_revenue" should contain validation message for "<scenario_type>" in the payload

    Examples:
      | scenario_type                       |
      | no data                             |
      | incorrect data type of properties   |
      | incorrect value of properties       |
      | incorrect range of date properties  |
      | invalid date properties             |

  @AI-7110
  Scenario: Verify that POST /kpi/claims_resolved endpoint returns 400 when a request is sent with invalid KPI name
    When I send a "POST" request to the endpoint "/kpi/claims_resolved" which has invalid KPI name
    Then The response status code should be "400"
    And The response body of "POST" "/kpi/claims_resolved" should contain validation message for invalid KPI name

  @AI-7387 @organization_with_mock_claims
  Scenario: Verify that POST /kpi/welcome endpoint returns 200 when a request is sent with valid payload
    Given I have mock claims
    When I send a "POST" request to the endpoint "/kpi/welcome" with valid payload
    Then The response status code should be "200"
    And The response body of "POST" "/kpi/welcome" should matched with the schema

  @intensive @AI-11146 @organization_with_mock_claims
  Scenario Outline: Verify that POST /kpi/welcome endpoint returns 200 when a request is sent with valid payload and invalid Organization ID
    Given I have mock claims
    When I send a "POST" request to the endpoint "/kpi/welcome" with "<organization_data>" Organization ID in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/kpi/welcome" should matched with the schema

    Examples:
      | organization_data       |
      | empty                   |
      | invalid Organization ID |

  @intensive @AI-11146
  Scenario Outline: Verify that POST /kpi/welcome endpoint returns 400 when a request is sent with invalid payload
    When I send a "POST" request to the endpoint "/kpi/welcome" with "<scenario_type>" in the payload
    Then The response status code should be "400"
    And The response body of "POST" "/kpi/welcome" should contain validation message for "<scenario_type>" in the payload

    Examples:
      | scenario_type                       |
      | no data                             |
      | incorrect data type of properties   |
      | incorrect value of properties       |
      | incorrect range of date properties  |
      | invalid date properties             |

  @AI-9202 @organization_with_mock_claims
  Scenario: Verify that POST /kpi/denied_claims_expanded endpoint returns status code 200 when a request is sent with basic payload
    Given I have mock claims
    When I send a "POST" request to the endpoint "/kpi/denied_claims_expanded" with valid payload
    Then The response status code should be "200"
    And The response body of endpoint "POST" "/kpi/denied_claims_expanded" should matched with the schema

  @intensive @AI-9202 @get_claims_by_date_range
  Scenario: Verify that POST /kpi/denied_claims_expanded endpoint returns buckets with correct structure
    Given I have mock claims
    When I send a "POST" request to the endpoint "/kpi/denied_claims_expanded" with valid date range and organization ID in the payload
    Then The response status code should be "200"
    Then bucketLabel are breakdown where end date of each bucket is one second less than start date of next bucket for "POST" "/kpi/denied_claims_expanded" API
    And Each bucket should contain 1 to 5 payers with "amount" and "deniedClaims" properties for "POST" "/kpi/denied_claims_expanded" API

  @intensive @AI-9202 @organization_with_mock_claims
  Scenario Outline: Verify that POST /kpi/denied_claims_expanded endpoint returns status code 200 when a request is sent with valid payload and invalid Organization ID
    Given I have mock claims
    When I send a "POST" request to the endpoint "/kpi/denied_claims_expanded" with "<organization_data>" Organization ID in the payload
    Then The response status code should be "200"
    And The response body of endpoint "POST" "/kpi/denied_claims_expanded" should matched with the schema for the "<organization_data>" Organization ID

    Examples:
      | organization_data       |
      | empty                   |
      | invalid Organization ID |
  
  @intensive @AI-9203
  Scenario Outline: Verify that POST /kpi/denied_claims_expanded endpoint returns 400 when a request is sent with invalid payload
    When I send a "POST" request to the endpoint "/kpi/denied_claims_expanded" with "<scenario_type>" in the payload
    Then The response status code should be "400"
    And The response body of endpoint "POST" "/kpi/denied_claims_expanded" should contain validation message for "<scenario_type>" in the payload

    Examples:
      | scenario_type                       |
      | no data                             |
      | incorrect data type of properties   |
      | incorrect value of properties       |
      | incorrect range of date properties  |
      | invalid date properties             |

  @intensive @AI-9833 @organization_with_mock_claims
  Scenario: Verify that POST kpi/denial_code endpoint returns status code 200 when a request is sent with basic payload
    Given I have mock claims
    When I send a "POST" request to the endpoint "/kpi/denial_code" with basic payload
    Then The response status code should be "200"
    And The response body of endpoint "POST" "/kpi/denial_code" should matched with the basic schema

  @intensive @AI-9833 @organization_with_mock_claims
  Scenario Outline: Verify that POST /kpi/denial_code endpoint returns status code 200 when a request is sent with basic payload and invalid Organization ID
    Given I have mock claims
    When I send a "POST" request to the endpoint "/kpi/denial_code" with "<organization_data>" Organization ID in the payload
    Then The response status code should be "200"
    And The response body of endpoint "POST" "/kpi/denial_code" should matched with the basic schema for the "<organization_data>" Organization ID

    Examples:
    | organization_data       |
    | empty                   |
    | invalid Organization ID |

  @AI-9833 @organization_with_mock_claims
  Scenario: Verify that POST /kpi/denial_code endpoint returns status code 200 when a request is sent with basic payload  group by payer property
    Given I have mock claims
    When I send a "POST" request to the endpoint "/kpi/denial_code" with group by payer property in the payload
    Then The response status code should be "200"
    And The response body of "POST" "/kpi/denial_code" should matched with the schema

  @intensive
  Scenario Outline: Verify that POST /kpi/denial_code endpoint returns 400 when a request is sent with invalid payload
    When I send a "POST" request to the endpoint "/kpi/denial_code" with "<scenario_type>" in the payload
    Then The response status code should be "400"
    And The response body of endpoint "POST" "/kpi/denial_code" should contain validation message for "<scenario_type>" in the payload
  
    @AI-9064
    Examples:
      | scenario_type                       |
      | no data                             |
      | incorrect data type of properties   |

    @AI-9834
    Examples:
      | scenario_type                       |
      | incorrect value of properties       |
      | incorrect range of date properties  |
      | invalid date properties             |
      | invalid Top N value                 |
