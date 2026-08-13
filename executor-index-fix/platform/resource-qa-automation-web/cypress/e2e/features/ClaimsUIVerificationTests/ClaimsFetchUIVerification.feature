@claimsfetchautomation
Feature: Claims Fetch Verification UI tests

    Background:
        Given I am on the Dashboard page

    @ehrconnectioncreate
    Scenario: Verify user can fill Create Organization form with required details
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "Automation Organization"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I select start time as "00:00"
        And I select admin "automationadmin@ailevatetest.onmicrosoft.com"
        And I select vendor as "nextgen"
        And the Next button in the Create Organization dialog should be enabled
        And I click on the Next button in the Create Organization dialog
        And the Connect to EHR System dialog should be displayed
        And I enter domain or IP address "172.200.99.231"
        And I enter port "1433"
        And I enter database name "NGProd_small"
        And I enter username "sa"
        And I enter password for Create Organization
        And the Test Connection button should be enabled
        And I click on the Test Connection button
        And I should see the "Connection Success" message
        And the Next button in the Create Organization dialog should be enabled
        And I click on the Next button in the Create Organization dialog
        And the Confirm dialog should be displayed
        And I click on the Complete Setup button
        Then I should see the success toaster for organization creation

    @claimsfetch @beta
    Scenario: verify that user is able to see the claims for the specific ehr connection
        Given I click on claims link
        When I apply filter for the ehr connection
        Then verify that claims related to that ehr connection should be displayed
        And user deleted the created organization from api