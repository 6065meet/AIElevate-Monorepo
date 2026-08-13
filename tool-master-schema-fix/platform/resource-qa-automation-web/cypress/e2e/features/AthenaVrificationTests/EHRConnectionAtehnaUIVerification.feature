@athenaehrautomation
Feature: Athena Health Ehr Verification UI tests

    Background:
        Given I am on the Dashboard page

    @athenahealth @stable @AI-14674 @AI-14618 @AI-14615 @AI-14603 @AI-14667
    Scenario: Verify that user is able to create, Edit and delete the EHR connection with Athena
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "UI Automation Organization"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I select admin
        And I select vendor as "athena"
        And I click on the Next button in the Create Organization dialog
        Then verify that "Connect to athenahealth API" title in step 2
        And verify that "Enter EHR system details to connect to the API." description in step 2
        And verify that "https://api.platform.athenahealth.com/v1/{practiceId}" placeholder should be displayed for the base url
        And I enter the base url
        And I enter client id
        And I enter client secret
        And I click on the Test Connection button
        And I should see the "Connection Success" message
        And I click on the Next button in the Create Organization dialog
        Then verify that organization name should not be editable
        And verify that base url in api connection should be disabled
        When I click on the Complete Setup button
        Then I should see the success toaster for organization creation
        When I search with recently created organization name
        And I open the edit menu for ehr connection
        And I click on edit details button from drawer
        When I enter organization name "Edit Stable UI Automation Organization"
        And I click on save changes button from drawer
        And I wait for loading animation should be disappear
        Then verify that edit ehr connection field with value "Edit Stable UI Automation Organization" should be displayed
        When I click on X button to close the ehr modal
        And I reload the page
        And I search with recently created organization name
        And I select the delete action
        Then I should see the Delete Organization dialog
        And I confirm delete by clicking Next in the dialog
        And the Delete Organization button should be disabled
        When I type "delete" in the confirmation field
        Then the Delete Organization button should be enabled
        When I click the Delete Organization button
        Then I should see a success toast

    @athenahealth @stable @AI-14602
    Scenario: Verify field has validation for invalid URL and empty fields in Step 2
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "UI Automation Organization"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I select admin
        And I select vendor as "athena"
        And I click on the Next button in the Create Organization dialog
        And I click on the Test Connection button
        Then verify that "Base URL is required" error message for the base url
        And verify that "This field is required" for the client id
        And verify that "This field is required" for the client secret
        When I click on X button to close the ehr modal
        And I click on discard changes button

    @athenahealth @stable @AI-14620 @AI-14671
    Scenario: Verify that user is able to hide and show the client secret
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "UI Automation Organization"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I select admin
        And I select vendor as "athena"
        And I click on the Next button in the Create Organization dialog
        And I enter the base url
        And I enter client id
        And I enter client secret
        And I click on show secret button
        Then verify that secret value should be visible
        When I click on show secret button
        Then verify that secret should be hidden
        When I click on X button to close the ehr modal
        Then verify that "Leave Organization Creation?" pop up should be displayed
        When I click on discard changes button

    @athenahealth @stable @AI-14605 @AI-14616 @AI-14623
    Scenario: Verify that user is able lock/unlock in api form
        When I click on the EHR Connection section link
        And I create Athena EHR from API
        And I reload the page
        And I search with recently created organization name
        And I open the edit menu for ehr connection
        And I click on edit button for the api connection
        Then verify that client secret is not in editable mode
        And verify that unlock icon should be displayed
        When I click on unlock icon
        And verify that lock icon should be displayed
        And verify that undo icon should be displayed
        When I click on undo icon
        Then verify that client secret is not in editable mode
        And verify that unlock icon should be displayed
        When I enter the base url
        And I click on the Test and save Connection button to save the api
        Then verify that I should see the loading animation
        And I should see the "Connection Success" message
        When I click on X button to close the ehr modal

    @athenahealth @beta @AI-14622
    Scenario: Verify editing API Connection details to incorrect configs
        When I click on the EHR Connection section link
        And I create Athena EHR from API
        And I reload the page
        And I search with recently created organization name
        And I open the edit menu for ehr connection
        And I click on edit button for the api connection
        And I enter the incorrect base url
        And I click on the Test and save Connection button to save the api
        Then I should see the "Connection Error" message
        And verify that Try Again button should be enabled
        When I click on view error details link
        Then verify that "API Connection Error Details" api error message should be displayed
        And verify that "NotFound: Endpoint not found" error message displayed inside the pop up
        And verify that copy error message btton should be displayed
        When I click on close buttton to close the error popup
        Then verify that error pop up should be closed
        When I click on X button to close the ehr modal
        And I click on discard changes button

    @athenahealth @beta @AI-14646
    Scenario: Verify that user is able to do the test connection from the kabob menu
        When I click on the EHR Connection section link
        And I create Athena EHR from API
        And I reload the page
        And I search with recently created organization name
        And I click on Test API connection option from kabob menu
        Then verify that "API Connection Successful" toast notification should be displayed

    @athenahealth @beta @AI-14646
    Scenario: Verify that user is able to do the test connection from the edit organization
        When I click on the EHR Connection section link
        And I create Athena EHR from API
        And I reload the page
        And I search with recently created organization name
        And I open the edit menu for ehr connection
        And I wait for 2 seconds
        And I click on test api connection option from the edit organization drawer
        Then verify that "API Connection Successful" toast notification should be displayed

    @athenahealth @beta @AI-14665
    Scenario: Verify that user is able to apply ther filter for the organization
        When I click on the EHR Connection section link
        And I create Athena EHR from API
        And I reload the page
        And I apply the filter for the organization
        And I wait for 2 seconds
        And verify that created organization name should be displayed into the list

    @athenahealth @beta @AI-14665
    Scenario: Verify that user is able to apply ther filter for the EHR system
        When I click on the EHR Connection section link
        And I create Athena EHR from API
        And I reload the page
        And I apply the "athenahealth" filter for the EHR system
        And I wait for 2 seconds
        And verify that "athenahealth" ehr system should be displayed into the list

    @athenahealth @beta @AI-14665
    Scenario: Verify that user is able to apply the filter for the description
        When I click on the EHR Connection section link
        And I create Athena EHR from API
        And I reload the page
        And I apply the "This is a test athena organization created by API/UI Automation" filter for the description
        And I wait for 2 seconds
        Then verify that created organization name should be displayed into the list

    @athenahealth @beta @AI-14665
    Scenario: Verify that user is able to apply the filter for the status
        When I click on the EHR Connection section link
        And I create Athena EHR from API
        And I reload the page
        And I apply the "healthy" filter for the status
        And I wait for 2 seconds
        Then verify that "healthy" status should be displayed