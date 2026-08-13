@ehrconnectionautomation
Feature: EHR Connection Verification UI tests

    Background:
        Given I am on the Dashboard page

    @stable
    Scenario: Verify EHR Connection page loads after clicking section link
        When I click on the EHR Connection section link
        Then I should see the EHR Connection page title as "EHR Connection"
        And I should see the page instructions as "View and manage EHR systems connected to your organizations."

    @stable
    Scenario: Verify Create Organization dialog title
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        Then I should see the Create Organization dialog title as "Create Organization"
        And I should see the Create Organization dialog description as "Enter new organization details to start processing denied claims."

    @stable
    Scenario: Verify Transfer Frequency "<option>" dropdown option
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I click on the Transfer Frequency dropdown
        Then I should see the following Transfer Frequency "<option>"
        Examples:
            | option         |
            | hourly         |
            | every 12 hours |
            | daily          |

    @stable
    Scenario: Show validation error for Organization Name when only spaces are entered
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter a space in the Organization Name field
        And I click on the Next button in the Create Organization dialog
        Then I should see the Organization Name error as "Please enter a valid name"

    @AI-4687 @stable
    Scenario: validate that last updated column should not be empty
        When I click on the EHR Connection section link
        Then verify that last updated column should not be empty for connection id "EfQ-EZsBZIuzliNcPpSv"

    @stable
    Scenario: Verify user can fill Create Organization form with required details
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "Automation Organization"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I select admin "automationadmin@ailevatetest.onmicrosoft.com"
        And I select vendor as "nextgen"
        And I click on the Next button in the Create Organization dialog
        And the Connect to EHR System dialog should be displayed
        And I enter domain or IP address "172.200.99.231"
        And I enter port "1433"
        And I enter database name "NGProd_small"
        And I enter username "sa"
        And I enter password for Create Organization
        And I click on the Test Connection button
        And I should see the "Connection Success" message
        And I click on the Next button in the Create Organization dialog
        And I click on the Complete Setup button
        Then I should see the success toaster for organization creation

    @stable
    Scenario: Verify user sees duplication organization error when he fill Create Organization form with duplicate organization name
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter duplicate organization name "static - do not delete"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I select admin "automationadmin@ailevatetest.onmicrosoft.com"
        And I select vendor as "nextgen"
        And I click on the Next button in the Create Organization dialog
        Then I should see error message "Invalid duplicate organization name"

    # @beta
    # Scenario: Verify user can "<text>" an organization
    #     When I click on the EHR Connection section link
    # And I click on the Create Organization button
    # And I enter organization name "automation organization"
    # And I enter description "Creating organization for Automation Testing"
    # And I select transfer frequency as "hourly"
    # And I select admin "automationadmin@ailevatetest.onmicrosoft.com"
    # And I select vendor as "nextgen"
    # And I click on the Next button in the Create Organization dialog
    # And the Connect to EHR System dialog should be displayed
    # And I enter domain or IP address "172.200.99.231"
    # And I enter port "1433"
    # And I enter database name "NGProd_small"
    # And I enter username "sa"
    # And I enter password for Create Organization
    # And I click on the Test Connection button
    # And I should see the "Connection Success" message
    # And I click on the Next button in the Create Organization dialog
    # And I click on the Complete Setup button
    # When I open the actions menu for organization
    # And I select the delete action
    # Then I should see the Delete Organization dialog
    # And I confirm delete by clicking Next in the dialog
    # And the Delete Organization button should be disabled
    # When I type "<text>" in the confirmation field
    # Then the Delete Organization button should be enabled
    # When I click the Delete Organization button
    # Then I should see a success toast

    # Examples:
    #     | text   |
    #     | delete |
    # | DELETE |

    @AI-4683 @stable
    Scenario Outline: verify that "<organization connection id>" has "<status>" assigned
        When I click on the EHR Connection section link
        Then verify that status column should not be empty for connection id "<organization connection id>"

        Examples:
            | organization connection id | status  |
            | EfQ-EZsBZIuzliNcPpSv       | Healthy |

    @AI-4688 @stable
    Scenario:  verify connection status is displayed with a visual indicator
        When I click on the EHR Connection section link
        Then verify connection status is displayed with a visual indicator

    @AI-4681 @beta
    Scenario: verify that filter list of organizations
        When I click on the EHR Connection section link
        And I click on orgnization name dropdown
        And I enter "static - do not delete" in filter textbox
        And I select the filter organization
        Then verify that only "static - do not delete" should be displayed in list

    @AI-4681 @stable
    Scenario: verify the error message while search with incorrect organization name
        When I click on the EHR Connection section link
        And I click on orgnization name dropdown
        And I enter "sadadadasd" in filter textbox
        And verify that "No results found" error message should be displayed

    # @beta
    # Scenario: Verify user cannot delete organization with invalid confirmation text
    #     When I click on the EHR Connection section link
    #     And I click on the Create Organization button
    #     And I enter organization name "automation organization"
    #     And I enter description "Creating organization for Automation Testing"
    #     And I select transfer frequency as "hourly"
    #     And I select admin "automationadmin@ailevatetest.onmicrosoft.com"
    #     And I select vendor as "nextgen"
    #     And I click on the Next button in the Create Organization dialog
    #     And the Connect to EHR System dialog should be displayed
    #     And I enter domain or IP address "172.200.99.231"
    #     And I enter port "1433"
    #     And I enter database name "NGProd_small"
    #     And I enter username "sa"
    #     And I enter password for Create Organization
    #     And I click on the Test Connection button
    #     And I should see the "Connection Success" message
    #     And I click on the Next button in the Create Organization dialog
    #     And I click on the Complete Setup button
    #     When I open the actions menu for organization
    #     And I select the 'Delete' action
    #     Then I should see the Delete Organization dialog
    #     And I confirm delete by clicking Next in the dialog
    #     And the Delete Organization button should be disabled
    #     When I type "ABCXYZ" in the confirmation field
    #     And I click the Delete Organization button
    #     Then verify that "Invalid entry." error for invalid entry message should be displayed

    @AI-8022 @stable
    Scenario: Verify that Revenue Recovery - EHR Connection title should be displayed
        When I click on the EHR Connection section link
        Then verify that "Revenue Recovery - EHR Connection" page title should be displayed

    @AI-8022 @stable
    Scenario: Verify that Revenue Recovery - Create Organization title should be displayed
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        Then verify that "Revenue Recovery - Create Organization" page title should be displayed

    @AI-8022 @stable
    Scenario: Verify that Revenue Recovery - Edit Organization title should be displayed
        When I click on the EHR Connection section link
        And I open the edit menu for "EfQ-EZsBZIuzliNcPpSv" ehr connection
        Then verify that "Revenue Recovery - Edit Organization" page title should be displayed

# @beta @AI-8022
# Scenario: Verify that Revenue Recovery - Test Connection title should be displayed
#     When I click on the EHR Connection section link
#     And I open the test connection for "automation organization_xdltp" ehr connection
#     And I select the 'Test Connection' action
#     Then verify that "Revenue Recovery - Test Connection" page title should be displayed
