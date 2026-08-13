@ehrconnectionautomation
Feature: EHR Connection Verification UI tests

    Background:
        Given I am on the Dashboard page

    Scenario: Verify EHR Connection section link is visible
        Then I should see the EHR Connection section

    Scenario: Verify EHR Connection page loads after clicking section link
        When I click on the EHR Connection section link
        Then I should see the EHR Connection page title as "EHR Connection"

    Scenario: Verify Create Organization button is visible on EHR Connection page
        When I click on the EHR Connection section link
        Then I should see the Create Organization button

    Scenario: Verify EHR Connection page instructions
        When I click on the EHR Connection section link
        And I should see the page instructions as "View and manage EHR systems connected to your organizations."

    Scenario: Verify Create Organization dialog opens
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        Then I should see the Create Organization dialog

    Scenario: Verify Create Organization dialog title
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        Then I should see the Create Organization dialog title as "Create Organization"

    Scenario: Verify Create Organization dialog description
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        Then I should see the Create Organization dialog description as "Enter new organization details to start processing denied claims."

    Scenario: Verify Cancel button is visible in Create Organization dialog
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        Then I should see the Cancel button in the Create Organization dialog

    Scenario: Verify Next button is visible in Create Organization dialog
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        Then I should see the Next button in the Create Organization dialog

    Scenario: Verify Transfer Frequency dropdown options
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I click on the Transfer Frequency dropdown
        Then I should see the following Transfer Frequency options:
            | Hourly         |
            | Every 12 hours |
            | Daily          |

    @beta
    Scenario: Show validation error for Organization Name when only spaces are entered
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter a space in the Organization Name field
        And I click on the Next button in the Create Organization dialog
        Then I should see the Organization Name error as "Please enter a valid name"

    @beta @AI-4680
    Scenario: verify I can view all organizations
        When I click on the EHR Connection section link
        Then verify that I am able to see all the orgnization list

    @beta
    Scenario: Verify Rows Per Page selector is visible
        When I click on the EHR Connection section link
        Then I should see the Rows Per Page selector

    @beta
    Scenario: Verify dropdown list appears after clicking Rows Per Page
        When I click on the EHR Connection section link
        And I click the Rows Per Page selector
        Then I should see the Rows Per Page options list

    @beta
    Scenario: Verify selecting 25 rows per page updates the dropdown
        When I click on the EHR Connection section link
        And I click the Rows Per Page selector
        And I select "25" from the Rows Per Page options
        Then the Rows Per Page selector should display "25"

    @beta
    Scenario: Verify selecting 10 rows per page updates the dropdown
        When I click on the EHR Connection section link
        And I click the Rows Per Page selector
        And I select "10" from the Rows Per Page options
        Then the Rows Per Page selector should display "10"

    @beta
    Scenario: Verify selecting 50 rows per page updates the dropdown
        When I click on the EHR Connection section link
        And I click the Rows Per Page selector
        And I select "50" from the Rows Per Page options
        Then the Rows Per Page selector should display "50"

    @beta
    Scenario: Verify selecting 100 rows per page updates the dropdown
        When I click on the EHR Connection section link
        And I click the Rows Per Page selector
        And I select "100" from the Rows Per Page options
        Then the Rows Per Page selector should display "100"

    @beta @AI-4686
    Scenario: validate that frequency coulmn should not be empty
        When I click on the EHR Connection section link
        Then verify that frequncy column should not be empty

    @beta @AI-4687
    Scenario: validate that last updated column should not be empty
        When I click on the EHR Connection section link
        Then verify that last updated column should not be empty

    # @beta
    # Scenario: Verify user can fill Create Organization form with required details
    #     When I click on the EHR Connection section link
    #     And I click on the Create Organization button
    #     And I enter organization name "Automation Organization"
    #     And I enter description "Creating organization for Automation Testing"
    #     And I select transfer frequency as "hourly"
    #     And I select start time as "00:00"
    #     And I select admin "automationadmin@ailevatetest.onmicrosoft.com"
    #     And I select vendor as "nextgen"
    #     And the Next button in the Create Organization dialog should be enabled
    #     And I click on the Next button in the Create Organization dialog
    #     And the Connect to EHR System dialog should be displayed
    #     And I enter domain or IP address "cypress/fixtures/runtime/org.json"
    #     And I enter port "1433"
    #     And I enter database name "NGProd_small"
    #     And I enter username "sa"
    #     And I enter password for Create Organization
    #     And the Test Connection button should be enabled
    #     And I click on the Test Connection button
    #     And I should see the "Connection Success" message
    #     And the Next button in the Create Organization dialog should be enabled
    #     And I click on the Next button in the Create Organization dialog
    #     And the Confirm dialog should be displayed
    #     And I click on the Complete Setup button
    #     Then I should see the success toaster for organization creation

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

    @beta
    Scenario: Verify user sees duplication organization error when he fill Create Organization form with duplicate organization name
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "Automation Organization"
        And I enter description "Creating organization for Automation Testing"
        Then I should see error message "Invalid duplicate organization name"

    # commenting out until as it is failing in pipeline but running in local
    # @beta
    # Scenario: Verify user can "<text>" an organization
    #     When I click on the EHR Connection section link
    #     And I click on the Create Organization button
    #     And I enter organization name "automation organization"
    #     And I enter description "Creating organization for Automation Testing"
    #     And I select transfer frequency as "hourly"
    #     And I select start time as "00:00"
    #     And I select admin "automationadmin@ailevatetest.onmicrosoft.com"
    #     And I select vendor as "nextgen"
    #     And the Next button in the Create Organization dialog should be enabled
    #     And I click on the Next button in the Create Organization dialog
    #     And the Connect to EHR System dialog should be displayed
    #     And I enter domain or IP address "172.200.99.231"
    #     And I enter port "1433"
    #     And I enter database name "NGProd_small"
    #     And I enter username "sa"
    #     And I enter password for Create Organization
    #     And the Test Connection button should be enabled
    #     And I click on the Test Connection button
    #     And I should see the "Connection Success" message
    #     And the Next button in the Create Organization dialog should be enabled
    #     And I click on the Next button in the Create Organization dialog
    #     And the Confirm dialog should be displayed
    #     And I click on the Complete Setup button
    #     When I open the actions menu for organization
    #     And I select the 'Delete' action
    #     Then I should see the Delete Organization dialog
    #     And I confirm delete by clicking Next in the dialog
    #     And the Delete Organization button should be disabled
    #     When I type "<text>" in the confirmation field
    #     Then the Delete Organization button should be enabled
    #     When I click the Delete Organization button
    #     Then I should see a success toast

    #     Examples:
    #         | text   |
    #         | delete |
    #         | DELETE |

    @beta @AI-4683
    Scenario Outline: verify that "<organization>" has "<status>" assigned
        When I click on the EHR Connection section link
        Then verify that "<organization>" has "<status>" assigned

        Examples:
            | organization  | status  |
            | ailevate test | Healthy |

    @beta @AI-4688
    Scenario:  verify connection status is displayed with a visual indicator
        When I click on the EHR Connection section link
        Then verify connection status is displayed with a visual indicator

    @beta @AI-4688
    Scenario: verify that status column should not be empty
        When I click on the EHR Connection section link
        Then verify that status column should not be empty

    @beta @AI-4681
    Scenario: verify that filter list of organizations
        When I click on the EHR Connection section link
        And I click on orgnization name dropdown
        And I enter "Ailevate Test" in filter textbox
        And I select the filter organization
        Then verify that only "Ailevate Test" should be displayed in list

    @beta @AI-4681
    Scenario: verify the error message while search with incorrect organization name
        When I click on the EHR Connection section link
        And I click on orgnization name dropdown
        And I enter "sadadadasd" in filter textbox
        And verify that "No results found" error message should be displayed

    @beta
    Scenario: Create organization for other checks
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

    # @beta
    # Scenario: Verify user cannot delete organization with invalid confirmation text
    #     When I click on the EHR Connection section link
    #     And I click on the Create Organization button
    #     And I enter organization name "automation organization"
    #     And I enter description "Creating organization for Automation Testing"
    #     And I select transfer frequency as "hourly"
    #     And I select start time as "00:00"
    #     And I select admin "automationadmin@ailevatetest.onmicrosoft.com"
    #     And I select vendor as "nextgen"
    #     And the Next button in the Create Organization dialog should be enabled
    #     And I click on the Next button in the Create Organization dialog
    #     And the Connect to EHR System dialog should be displayed
    #     And I enter domain or IP address "172.200.99.231"
    #     And I enter port "1433"
    #     And I enter database name "NGProd_small"
    #     And I enter username "sa"
    #     And I enter password for Create Organization
    #     And the Test Connection button should be enabled
    #     And I click on the Test Connection button
    #     And I should see the "Connection Success" message
    #     And the Next button in the Create Organization dialog should be enabled
    #     And I click on the Next button in the Create Organization dialog
    #     And the Confirm dialog should be displayed
    #     And I click on the Complete Setup button
    #     When I open the actions menu for organization
    #     And I select the 'Delete' action
    #     Then I should see the Delete Organization dialog
    #     And I confirm delete by clicking Next in the dialog
    #     And the Delete Organization button should be disabled
    #     When I type "ABCXYZ" in the confirmation field
    #     And I click the Delete Organization button
    #     Then verify that "Invalid entry." error for invalid entry message should be displayed
    #     When I type "delete" in the confirmation field
    #     And I click the Delete Organization button
    #     Then I should see a success toast

    # @beta
    # Scenario: Verify upon refresh during delete organization does not get deleted
    #     When I click on the EHR Connection section link
    #     And I click on the Create Organization button
    #     And I enter organization name "automation organization"
    #     And I enter description "Creating organization for Automation Testing"
    #     And I select transfer frequency as "hourly"
    #     And I select start time as "00:00"
    #     And I select admin "automationadmin@ailevatetest.onmicrosoft.com"
    #     And I select vendor as "nextgen"
    #     And the Next button in the Create Organization dialog should be enabled
    #     And I click on the Next button in the Create Organization dialog
    #     And the Connect to EHR System dialog should be displayed
    #     And I enter domain or IP address "172.200.99.231"
    #     And I enter port "1433"
    #     And I enter database name "NGProd_small"
    #     And I enter username "sa"
    #     And I enter password for Create Organization
    #     And the Test Connection button should be enabled
    #     And I click on the Test Connection button
    #     And I should see the "Connection Success" message
    #     And the Next button in the Create Organization dialog should be enabled
    #     And I click on the Next button in the Create Organization dialog
    #     And the Confirm dialog should be displayed
    #     And I click on the Complete Setup button
    #     When I open the actions menu for organization
    #     And I select the 'Delete' action
    #     Then I should see the Delete Organization dialog
    #     And I confirm delete by clicking Next in the dialog
    #     And the Delete Organization button should be disabled
    #     And I refresh the page
    #     And I click on the EHR Connection section link
    #     And I open the actions menu for organization
    #     And I select the 'Delete' action
    #     Then I should see the Delete Organization dialog
    #     And I confirm delete by clicking Next in the dialog
    #     And the Delete Organization button should be disabled
    #     When I type "delete" in the confirmation field
    #     Then the Delete Organization button should be enabled
    #     When I click the Delete Organization button
    #     Then I should see a success toast

    @beta @AI-8022
    Scenario: Verify that Revenue Recovery - EHR Connection title should be displayed
        When I click on the EHR Connection section link
        Then verify that "Revenue Recovery - EHR Connection" page title should be displayed

    @beta @AI-8022
    Scenario: Verify that Revenue Recovery - Create Organization title should be displayed
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        Then verify that "Revenue Recovery - Create Organization" page title should be displayed

    @beta @AI-8022
    Scenario: Verify that Revenue Recovery - Edit Organization title should be displayed
        When I click on the EHR Connection section link
        And I open the edit menu for "ng_prod db" ehr connection
        Then verify that "Revenue Recovery - Edit Organization" page title should be displayed

    @beta @AI-8022
    Scenario: Verify that Revenue Recovery - Test Connection title should be displayed
        When I click on the EHR Connection section link
        And I open the test connection for "ng_prod db" ehr connection
        And I select the 'Test Connection' action
        Then verify that "Revenue Recovery - Test Connection" page title should be displayed