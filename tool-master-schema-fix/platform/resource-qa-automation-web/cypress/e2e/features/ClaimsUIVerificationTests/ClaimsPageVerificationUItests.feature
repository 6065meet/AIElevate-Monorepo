@claimsautomation
Feature: Claims Verification UI tests

    Background:
        Given I am on the Dashboard page
        And I click on claims link

    @beta
    Scenario: Verify claims page should be visible
        Then I should see the "Claim Flow" page header

    @AI-8021 @beta
    Scenario: Verify that Revenue Recovery - Claims title should be displayed
        Then verify that "Revenue Recovery - Claims" page title should be displayed

    @AI-8021 @AI-8743 @beta
    Scenario: Verify that Revenue Recovery - Claim ID: "<claim>" title should be displayed
        When user add the ehr conenction from api and add the claim into that ehr connection
        And I reload the page
        And I apply filter for the ehr connection which is created from api
        And I click on "<claim>" after applying claim filter
        Then verify that "Revenue Recovery - Claim Details" page title should be displayed

        Examples:
            | claim   |
            | 2458200 |

    @beta
    Scenario: Verify that user is able to search the "<claimId>"
        When I apply filter for the ehr connection which is created from api
        And I search with claim id "<claimId>"
        Then verify that "<claimId>" should be displayed in list

        Examples:
            | claimId |
            | 2458200 |

    @beta @AI-14663
    Scenario: Verify that user is able to apply the claim filter with "<claimId>"
        When I apply filter for the ehr connection which is created from api
        And I apply the claim id "<claimId>" filter
        Then verify that "<claimId>" should be displayed in list

        Examples:
            | claimId |
            | 2458200 |

    @beta @AI-14663
    Scenario: Verify that user is able to apply the Appeal status filter
        When I apply filter for the ehr connection which is created from api
        And I apply the appeal "created" status filter
        Then verify that "created" appeal status should be displayed into the list

    @beta @AI-14663
    Scenario: Verify that user is able to apply the potential revenue filter
        When I apply filter for the ehr connection which is created from api
        And I apply the potential revenue "0-15k" filter
        Then verify that "$140.00" revenue should be displayed into the list

    @beta @AI-13011
    Scenario: Verify the columns on claims tab
        When user click on column from right side grid
        Then verify that below columns should be displayed into the claims tab
            | Claim ID             |
            | Days Until Due       |
            | Appeal Deadline      |
            | Payer                |
            | Date of Service      |
            | Potential Revenue    |
            | Appeal Status        |
            | Denial Codes         |
            | # of Denied Services |
            | # of Services        |
            | Last Updated         |
            | Patient Name         |
            | Patient ID           |
            | Encounter ID         |
            | Organization         |

    @beta @AI-13100
    Scenario: Verify that clear all button should be displayed and disabled in filter dropdown
        When user open the filter dropdown
        Then verify that clear all filter button should be displayed and disabled

    @beta @AI-14760
    Scenario: Verify that user is able to navigate to the different tabs
        When user click on Encounters link
        Then verify that "Revenue Recovery - Encounters" page title should be displayed
        When user click on services tab
        Then verify that "Revenue Recovery - Services" page title should be displayed

    @beta @AI-14720
    Scenario: Verify that Recommendations should be displayed for the NextGen claims
        When I apply filter for the ehr connection which is created from api
        And I click on "2458200" after applying claim filter
        Then verify that "Recommended Actions" section should be displayed
        And verify that confidence score should be displayed

    @beta @AI-14720
    Scenario: Veriy that Recommendations should be displayed for the NextGen claims in services
        When user click on services tab
        When I apply filter for the ehr connection which is created from api
        And I apply the claim id "2458200" filter in services tab
        And I click on service id to view service page
        Then verify that "Recommended Actions" section should be displayed
        And verify that services confidence score should be displayed

    @beta @AI-13045
    Scenario: Verify that user is able to search with the "<procedureCode>" in services tab
        When I apply filter for the ehr connection which is created from api
        When user click on services tab
        And user enter "<procedureCode>" in search textbox of claim
        Then verify that "<procedureCode>" procedure code should be displayed into the list

        Examples:
            | procedureCode |
            | 93000         |

    @beta @AI-13045
    Scenario: Verify that user is able to search with the description in services tab
        When I apply filter for the ehr connection which is created from api
        When user click on services tab
        And user enter "EKG Global" in search textbox of claim
        Then verify that "EKG Global" description should be displayed into the list

    @beta @AI-13045
    Scenario: Verify that user is able to search with the denial code in services tab
        When I apply filter for the ehr connection which is created from api
        When user click on services tab
        And user enter "CO16" in search textbox of claim
        Then verify that "CO16" denial code should be displayed into the list

    @beta @AI-13045
    Scenario: Verify that No Service Available error message should be displayed
        When I apply filter for the ehr connection which is created from api
        And user click on services tab
        And user enter "CO16900" in search textbox of claim
        Then verify that "No Services Available" error message should be displayed in service list

    @beta @AI-13045
    Scenario: Verify that search textbox should be empty after refresh the page
        When I apply filter for the ehr connection which is created from api
        And user click on services tab
        And user enter "CO16900" in search textbox of claim
        And I reload the page
        Then verify that services search textbox should be empty

    @beta @AI-13046
    Scenario: Verify that clear all button should be displayed in filter in services tab
        When user open the filter dropdown
        Then verify that clear all filter button should be displayed and disabled

    @beta @AI-13046
    Scenario: Verify that calendar should be displayed in service start date and last updated date
        When I apply filter for the ehr connection which is created from api
        And user click on services tab
        When user open the filter dropdown
        And I click on service start date calendar icon
        Then verify that calendar should be opened
        When I click on last updated date calendar icon
        Then verify that calendar should be opened

    @beta @AI-14663
    Scenario: Verify that user is able to apply and clear the claim filter with "<claimId>" in services tab
        When I apply filter for the ehr connection which is created from api
        And user click on services tab
        And I apply the claim id "<claimId>" filter in services tab
        Then verify that "1 result" text should be displayed beside the filter button
        When user open the filter dropdown
        And user click on clear all filter button
        Then verify that count should be greater than 1

        Examples:
            | claimId |
            | 2458200 |

    @beta @AI-14663
    Scenario: Verify that after refersh the page filter should be applied
        When I apply filter for the ehr connection which is created from api
        And user click on services tab
        And I apply the claim id "2458200" filter in services tab
        Then verify that "1 result" text should be displayed beside the filter button
        When I reload the page
        Then verify that "1 result" text should be displayed beside the filter button

    @beta @AI-13212
    Scenario: Verify that user is able to search with encounter id
        When user click on Encounters link
        And I apply filter for the ehr connection which is created from api
        And user enter "4667389" in search textbox of claim
        Then verify that "4667389" encounter id should be displayed into the list

    @beta @AI-13212
    Scenario: Verify that encounter search box should be empty after refreshing the page
        When I apply filter for the ehr connection which is created from api
        And user click on Encounters link
        And user enter "4667389" in search textbox of claim
        And I reload the page
        Then verify that services search textbox should be empty

    @beta @AI-14497
    Scenario: Verify that user is able to apply and clear the potenial revenue filter in encounter tab
        When user click on Encounters link
        And I apply filter for the ehr connection which is created from api
        And I apply the potential revenue "0-15k" filter
        Then verify that "$140.00" revenue should be displayed into the list
        Then verify that "1 result" text should be displayed beside the filter button
        When user open the filter dropdown
        And user click on clear all filter button
        Then verify that count should be greater than 1

    @beta @AI-14497
    Scenario: Verify that calendar should be displayed in last updated date on encounter page
        When user click on Encounters link
        And I apply filter for the ehr connection which is created from api
        And user open the filter dropdown
        And I click on last updated date calendar icon
        Then verify that calendar should be opened

    @beta @AI-14663
    Scenario: Verify that after refersh the page filter should be applied in encounters page
        When user click on Encounters link
        And I apply filter for the ehr connection which is created from api
        And I apply the potential revenue "0-15k" filter
        Then verify that "1 result" text should be displayed beside the filter button
        When I reload the page
        Then verify that "1 result" text should be displayed beside the filter button