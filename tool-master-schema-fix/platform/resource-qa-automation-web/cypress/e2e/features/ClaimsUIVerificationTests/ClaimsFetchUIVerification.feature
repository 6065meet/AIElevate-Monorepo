@claimsfetchautomation
Feature: Claims Fetch Verification UI tests

    Background:
        Given I am on the Dashboard page

    @stable
    Scenario: verify that user is able to see the claims for the specific ehr connection
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "Claims Stable UI Automation Organization"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I select admin
        And I select vendor as "nextgen"
        And I click on the Next button in the Create Organization dialog
        And the Connect to EHR System dialog should be displayed
        And I enter domain or IP address
        And I enter port
        And I enter database name
        And I enter username
        And I enter password for Create Organization
        And I click on the Test Connection button
        Then verify that I should see the loading animation
        And verify that domain or IP address field should not be editable
        And I should see the "Connection Success" message
        And I click on the Next button in the Create Organization dialog
        And I enter the smb filepath
        And I enter the smb username
        And I enter the smb password
        And I click on the Test Connection button
        And I click on the Next button in the Create Organization dialog
        When I click on the Complete Setup button
        Then I should see the success toaster for organization creation
        When I click on X icon to close the toaster
        When I click on claims link
        And I wait for 3 seconds
        And I apply filter for the ehr connection
        And I clean up the claim pulling queue to fetch the new claims
        And I trigger the api to fetch the claims
        Then verify that claims related to that ehr connection should be displayed
        When I open the recently fetched claim
        And user deleted the created organization from api
        And I reload the page
        Then verify that claim not found page should be displayed