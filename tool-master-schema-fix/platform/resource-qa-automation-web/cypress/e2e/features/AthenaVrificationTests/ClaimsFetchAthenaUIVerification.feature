@athenaclaimsfetchautomation
Feature: Athena Claims Fetch Verification UI tests

    Background:
        Given I am on the Dashboard page

    @athenahealth @stable
    Scenario: Verify that user is able to see the claims for the Athena ehr connection
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "Claims UI Automation Organization"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I select admin
        And I select vendor as "athena"
        And I click on the Next button in the Create Organization dialog
        And I enter the base url
        And I enter client id
        And I enter client secret
        And I click on the Test Connection button
        And I should see the "Connection Success" message
        And I click on the Next button in the Create Organization dialog
        When I click on the Complete Setup button
        Then I should see the success toaster for organization creation
        When I click on claims link
        And I apply filter for the ehr connection
        And I clean up the claim pulling queue to fetch the new claims
        And I trigger the api to fetch the claims
        Then verify that claims related to that ehr connection should be displayed
        When I open the recently fetched claim
        And user deleted the created organization from api
        And I reload the page
        Then verify that claim not found page should be displayed