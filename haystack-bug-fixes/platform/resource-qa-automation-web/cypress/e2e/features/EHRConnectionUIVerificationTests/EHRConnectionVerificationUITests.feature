@ehrconnectionautomation
Feature: EHR Connection Verification UI tests

    Background:
        Given I am on the Dashboard page

    @sanity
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
        Then verify that last updated column should not be empty for connection id "NAGoa5wBi6KT2J3y2Cty"

    @sanity @AI-5970 @AI-4922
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
        Then verify that I should see the loading animation
        And verify that domain or IP address field should not be editable
        And I should see the "Connection Success" message
        And I click on the Next button in the Create Organization dialog
        When I click on the Complete Setup button
        Then I should see the success toaster for organization creation
        And verify that created organization name should be displayed into the list

    @stable @AI-4985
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

    @stable
    Scenario: Verify user can "<text>" an organization
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I select the delete action
        Then I should see the Delete Organization dialog
        And I confirm delete by clicking Next in the dialog
        And the Delete Organization button should be disabled
        When I type "<text>" in the confirmation field
        Then the Delete Organization button should be enabled
        When I click the Delete Organization button
        Then I should see a success toast

        Examples:
            | text   |
            | delete |
            | DELETE |

    @AI-4683 @stable
    Scenario Outline: verify that "<organization connection id>" has "<status>" assigned
        When I click on the EHR Connection section link
        Then verify that status column should not be empty for connection id "<organization connection id>"

        Examples:
            | organization connection id | status  |
            | NAGoa5wBi6KT2J3y2Cty       | Healthy |

    @AI-4688 @stable
    Scenario:  verify connection status is displayed with a visual indicator
        When I click on the EHR Connection section link
        Then verify connection status is displayed with a visual indicator

    @AI-4681 @stable
    Scenario: verify that filter list of organizations
        When I click on the EHR Connection section link
        And I click on orgnization name dropdown
        And I enter "static - do not delete" in filter textbox
        Then verify that only "static - do not delete" should be displayed in list

    @AI-4681 @stable
    Scenario: verify the error message while search with incorrect organization name
        When I click on the EHR Connection section link
        And I click on orgnization name dropdown
        And I enter "sadadadasd" in filter textbox
        And verify that "No results found" error message should be displayed

    @stable
    Scenario: Verify user cannot delete organization with invalid confirmation text
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I select the delete action
        Then I should see the Delete Organization dialog
        And I confirm delete by clicking Next in the dialog
        And the Delete Organization button should be disabled
        When I type "ABCXYZ" in the confirmation field
        Then the Delete Organization button should be enabled
        When I click the Delete Organization button
        Then verify that "Invalid entry." error for invalid entry message should be displayed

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
        And I open the edit menu for "NAGoa5wBi6KT2J3y2Cty" ehr connection
        Then verify that "Revenue Recovery - Edit Organization" page title should be displayed

    @AI-8022 @stable
    Scenario: Verify that Revenue Recovery - Test Connection title should be displayed
        When I click on the EHR Connection section link
        And I select the Test connection action for connection "NAGoa5wBi6KT2J3y2Cty"
        Then verify that "Revenue Recovery - Test Connection" page title should be displayed

    @AI-5971 @stable
    Scenario: Verify that user is able to edit the EHR connection
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I click on edit option
        Then verify that edit EHR connection page should be opened
        When I enter organization name "Edit automation organization"
        And I select transfer frequency as "daily"
        And I click on the Next button in the Create Organization dialog
        And I enter domain or IP address "172.200.99.231"
        And I enter port "1433"
        And I enter database name "NGProd_small"
        And I enter username "sa"
        And I enter password for Create Organization
        And I click on the Test Connection button
        And I should see the "Connection Success" message
        And I click on the Next button in the Create Organization dialog
        Then verify that edit ehr connection field with value "Edit automation organization" should be displayed
        And verify that "Daily" transfer frequency should be displayed
        When I click on the Save changes button
        Then verify that edited ehr connection "Edit automation organization" should be displayed into the list

    @AI-4670 @stable
    Scenario: verify that user can re-test connections again after mitigating the failure
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I select admin "automationadmin@ailevatetest.onmicrosoft.com"
        And I select vendor as "nextgen"
        And I click on the Next button in the Create Organization dialog
        And the Connect to EHR System dialog should be displayed
        And I enter domain or IP address "172.200.99.232"
        And I enter port "1433"
        And I enter database name "NGProd_small"
        And I enter username "sa"
        And I enter password for Create Organization
        And I click on the Test Connection button and see the "Connection Error" message
        And I enter domain or IP address "172.200.99.231"
        And I enter port "1433"
        And I enter database name "NGProd_small"
        And I enter username "sa"
        And I enter password for Create Organization
        And I click on the Test Connection button
        And I should see the "Connection Success" message

    @AI-4669 @stable
    Scenario: Verify Connection fails when user is not authenticated
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I select admin "automationadmin@ailevatetest.onmicrosoft.com"
        And I select vendor as "nextgen"
        And I click on the Next button in the Create Organization dialog
        And the Connect to EHR System dialog should be displayed
        And I enter domain or IP address "172.200.99.232"
        And I enter port "1433"
        And I enter database name "NGProd_small"
        And I enter username "sa"
        And I enter password "asdasdad"
        And I click on the Test Connection button and see the "Connection Error" message
        Then verify that "We're unable to establish a connection. Please verify your inputs and try again, or contact support if the issue persists." error message should be displayed after connection failed

    @AI-5973 @stable
    Scenario: Verify every field of Connection details has to be valid before successful connection can be established
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I select admin "automationadmin@ailevatetest.onmicrosoft.com"
        And I select vendor as "nextgen"
        And I click on the Next button in the Create Organization dialog
        And the Connect to EHR System dialog should be displayed
        And I enter domain or IP address "172.200.99.231"
        And I enter port "1490"
        And I enter database name "NGProd_small"
        And I enter username "sa"
        And I enter password for Create Organization
        And I click on the Test Connection button and see the "Connection Error" message

    @AI-5973 @stable
    Scenario: Verify that for edit EHR connection every field of Connection details has to be valid before successful connection can be established
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I click on edit option
        Then verify that edit EHR connection page should be opened
        When I enter organization name "Edit automation organization"
        And I select transfer frequency as "daily"
        And I click on the Next button in the Create Organization dialog
        And I enter domain or IP address "172.200.99.231"
        And I enter port "1490"
        And I enter database name "NGProd_small"
        And I enter username "sa"
        And I enter password "asddjkadsk"
        And I click on the Test Connection button and see the "Connection Error" message

    @AI-5972 @stable
    Scenario: Verify user can Edit connection details from Test Connection workflow
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I select the Test connection option
        And I wait for loading animation should be disappear
        And I wait for 1 seconds
        And I click on edit button from test connection
        And I enter domain or IP address "172.200.99.231"
        And I enter port "1433"
        And I enter database name "NGProd_small"
        And I enter username "sa"
        And I enter password for Create Organization
        And I click on the Test Connection button
        Then I should see the "Connection Success" message
        When I click on the Save changes button from test connection
        Then verify that "Organization Changes Saved" toast notification should be displayed

    @AI-5444 @stable
    Scenario: Verify user can cancel the Test Connection workflow after connection success
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I select the Test connection option
        And I wait for loading animation should be disappear
        And I wait for 1 seconds
        And I click on edit button from test connection
        And I enter domain or IP address "172.200.99.231"
        And I enter port "1433"
        And I enter database name "NGProd_small"
        And I enter username "sa"
        And I enter password for Create Organization
        And I click on the Test Connection button
        Then I should see the "Connection Success" message
        When I click on cancel button to close the ehr modal
        Then verify that test connection dialog box should be closed

    @AI-5445 @stable
    Scenario: Verify user can close the dialog box from Test Connection workflow
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I select the Test connection option
        And I wait for loading animation should be disappear
        And I wait for 1 seconds
        And I click on edit button from test connection
        And I enter domain or IP address "172.200.99.232"
        And I enter port "1433"
        And I enter database name "NGProd_small"
        And I enter username "sa"
        And I enter password for Create Organization
        And I click on the Test Connection button and see the "Connection Error" message
        When I click on cancel button to close the ehr modal
        Then verify that test connection dialog box should be closed

    @AI-6453 @beta
    Scenario: Verify that Notes dialog should be closed after clicking on cancel button
        When I click on the EHR Connection section link
        And I click on kabob menu for EHR connection "NAGoa5wBi6KT2J3y2Cty"
        And I click on EHR Notes option
        And I click on cancel button from notes dialog box
        Then verify that notes dialog box should be closed

    @AI-6479 @sanity
    Scenario: Verify that Disable Ehr notes option should be displayed after enabling the ehr notes
        When I click on the EHR Connection section link
        And I click on kabob menu for EHR connection "NAGoa5wBi6KT2J3y2Cty"
        And I click on EHR Notes option
        And I click ehr note button
        And I click on kabob menu for EHR connection "NAGoa5wBi6KT2J3y2Cty"
        Then verify that "Disable EHR Notes" notes option should be displayed

    @AI-6480 @AI-6452 @AI-6453 @beta
    Scenario: Verify toggling EHR Note settings for an EHR system should not update it for another organization with same EHR system
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I click on kabob menu for EHR connection
        Then verify that "Enable EHR Notes" notes option should be displayed
        When I click on EHR Notes option
        Then verify that "Enable EHR Note Updates?" notes title should be displayed
        And verify that "Enabling EHR Note Updates will allow Revenue Recovery to automatically post AI-generated recommendations to your EHR System." notes desc should be displayed
        And verify that Enable EHR notes button should be displayed
        And verify that cancel button should be displayed in notes dialog box

    @AI-6454 @beta
    Scenario: Verify the disable notes components
       When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I click on kabob menu for EHR connection
        And I click on EHR Notes option
        And I click ehr note button
        And I click on kabob menu for EHR connection
        Then verify that "Disable EHR Notes" notes option should be displayed
        When I click on EHR Notes option
        Then verify that "Disable EHR Note Updates?" notes title should be displayed
        And verify that "Disabling EHR Note Updates will prevent Revenue Recovery from automatically posting AI-generated recommendations to your EHR System." notes desc should be displayed
        And verify that Disable EHR notes button should be displayed
        And verify that cancel button should be displayed in notes dialog box

    @AI-6479 @sanity
    Scenario: Verify that Enable Ehr notes option should be displayed after disabling the ehr notes
        When I click on the EHR Connection section link
        And I click on kabob menu for EHR connection "NAGoa5wBi6KT2J3y2Cty"
        And I click on EHR Notes option
        And I click ehr note button
        And I click on kabob menu for EHR connection "NAGoa5wBi6KT2J3y2Cty"
        Then verify that "Enable EHR Notes" notes option should be displayed

    @AI-5443 @stable
    Scenario: Verify that error message if user enter the invalid "<ip_address>" ip address
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I select the Test connection option
        And I wait for loading animation should be disappear
        And I wait for 1 seconds
        And I click on edit button from test connection
        And I enter domain or IP address "<ip_address>"
        And I click on the Test Connection button from test connection screen
        Then verify that "Invalid domain or IP address" error message should be displayed for ip address

        Examples:
            | ip_address      |
            | asdasd          |
            | 999.014.112.213 |

    @AI-5443 @stable
    Scenario: Verify that error message if user enter the space in ip address
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I select the Test connection option
        And I wait for loading animation should be disappear
        And I wait for 1 seconds
        And I click on edit button from test connection
        And I enter domain or IP address "  "
        And I click on the Test Connection button from test connection screen
        Then verify that "This field is required" error message should be displayed for ip address

    @AI-5443 @stable
    Scenario: Verify that error message if user enter the space in port number textbox
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I select the Test connection option
        And I wait for loading animation should be disappear
        And I wait for 1 seconds
        And I click on edit button from test connection
        And I enter domain or IP address "172.200.99.231"
        And I enter port " "
        And I click on the Test Connection button from test connection screen
        Then verify that "This field is required" error message should be displayed for port number

    @AI-5443 @stable
    Scenario: Verify that error message if user enter the incorrect "<username>" in username textbox
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I select the Test connection option
        And I wait for loading animation should be disappear
        And I wait for 1.3 seconds
        And I click on edit button from test connection
        And I enter domain or IP address "172.200.99.231"
        And I enter port "1433"
        And I enter username "<username>"
        And I click on the Test Connection button from test connection screen
        Then verify that "Please enter a valid username" error message should be displayed for username

        Examples:
            | username |
            | 12sdada  |
            | Shd@_##  |
            | asd##    |
            | asd123*  |

    @AI-5443 @stable
    Scenario: Verify that error message if user enter the space in username textbox
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I select the Test connection option
        And I wait for loading animation should be disappear
        And I wait for 1 seconds
        And I click on edit button from test connection
        And I enter domain or IP address "172.200.99.231"
        And I enter port "1433"
        And I enter username "  "
        And I click on the Test Connection button from test connection screen
        Then verify that "This field is required" error message should be displayed for username

    @AI-5443 @stable
    Scenario: Verify that error message if user enter the space in password textbox
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I select the Test connection option
        And I wait for loading animation should be disappear
        And I wait for 1 seconds
        And I click on edit button from test connection
        And I enter domain or IP address "172.200.99.231"
        And I enter port "1433"
        And I enter username "sa"
        And I enter password "  "
        And I click on the Test Connection button from test connection screen
        Then verify that "This field is required" error message should be displayed for password

    @AI-5441 @stable
    Scenario: Verify user can access inline link to Contact support when test connection has failed
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I select the Test connection option
        And I wait for loading animation should be disappear
        And I wait for 1 seconds
        And I click on edit button from test connection
        And I enter domain or IP address "172.200.99.238"
        And I enter port "1433"
        And I enter username "sa"
        And I enter password for Create Organization
        And I click on the Test Connection button and see the "Connection Error" message
        And I click on contact support link
        Then verify that contact support page should be opened

    @AI-5440 @stable
    Scenario: verify user can see Status code 401 when test connection has failed and reason Invalid username or password
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I select the Test connection option
        And I wait for loading animation should be disappear
        And I wait for 1 seconds
        And I click on edit button from test connection
        And I enter domain or IP address "172.200.99.231"
        And I enter port "1433"
        And I enter username "sa"
        And I enter password "asdasdad"
        And I click on the Test Connection button and see the "Connection Error" message
        Then I should see the "Status Code: 401" below the connection error
        When I click on error status code
        Then I should see the reason "Invalid username or password" below status code

    @AI-5440 @stable
    Scenario: verify user can see Status code 502 when test connection has failed and reason Connection timed out (host/port may be wrong)
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I select the Test connection option
        And I wait for loading animation should be disappear
        And I wait for 1 seconds
        And I click on edit button from test connection
        And I enter domain or IP address "172.200.99.236"
        And I enter port "1438"
        And I enter username "sa"
        And I enter password for Create Organization
        And I click on the Test Connection button and see the "Connection Error" message
        Then I should see the "Status Code: 502" below the connection error
        When I click on error status code
        Then I should see the reason "Connection timed out (host/port may be wrong)" below status code

    @AI-5438 @AI-5435 @AI-5436 @stable
    Scenario: Verify that user can re-test connection after connection failed from Test connection screen
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I select the Test connection option
        And I wait for loading animation should be disappear
        And I wait for 1 seconds
        And I click on edit button from test connection
        And I enter domain or IP address "172.200.99.236"
        And I enter port "1433"
        And I enter username "sa"
        And I enter password for Create Organization
        And I click on the Test Connection button and see the "Connection Error" message
        And I enter domain or IP address "172.200.99.231"
        And I click on the Test Connection button
        And I should see the "Connection Success" message

    @AI-5434 @AI-5431 @beta
    Scenario: Verify automatic test begins when Test Connection button is triggered
        When I click on the EHR Connection section link
        And I select the Test connection action for connection "NAGoa5wBi6KT2J3y2Cty"
        Then verify that I should see the loading animation
        When I wait for loading animation should be disappear
        Then I should see the "Connection Success" message

    @stable @AI-4951
    Scenario: Verify that hitting Cancel button does not save any data on Create organization modal
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I select admin "automationadmin@ailevatetest.onmicrosoft.com"
        And I select vendor as "nextgen"
        And I click on the Next button in the Create Organization dialog
        And the Connect to EHR System dialog should be displayed
        And I click on cancel button to close the ehr modal
        And I click on the Create Organization button
        Then verify that organization name textbox should be empty

    @AI-4937 @stable
    Scenario: Verify I can click Back button in any step in the modal to update data in previous modal page
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I select admin "automationadmin@ailevatetest.onmicrosoft.com"
        And I select vendor as "nextgen"
        And I click on the Next button in the Create Organization dialog
        And I click on back button to close ehr modal
        And I select transfer frequency as "daily"
        And I click on the Next button in the Create Organization dialog
        And I click on back button to close ehr modal
        Then verify that "Daily" frequency should be displayed as selected

    @AI-4935 @stable
    Scenario: Verify that after refershing the page it could not save the data in step 1
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I select admin "automationadmin@ailevatetest.onmicrosoft.com"
        And I select vendor as "nextgen"
        And I reload the page
        Then verify that organization name textbox should be empty

    @AI-4935 @stable
    Scenario: Verify that after refershing the page it could not save the data in step 2
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I select admin "automationadmin@ailevatetest.onmicrosoft.com"
        And I select vendor as "nextgen"
        And I click on the Next button in the Create Organization dialog
        And I enter domain or IP address "172.200.99.231"
        And I enter port "1433"
        And I enter database name "NGProd_small"
        And I enter username "sa"
        And I enter password for Create Organization
        And I click on the Test Connection button
        And I reload the page
        Then verify that organization name textbox should be empty
        When I enter organization name "automation organization"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I select admin "automationadmin@ailevatetest.onmicrosoft.com"
        And I select vendor as "nextgen"
        And I click on the Next button in the Create Organization dialog
        Then verify that domain or IP address textbox should be empty

    @AI-4929 @stable
    Scenario: Verify that verify I see error if Organization is not created successfully
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I click on the Complete Setup button with intercept the api
        Then verify that "Error Creating Organization" message should be displayed after connection failed
        And verify that "Something went wrong while creating the organization. Please try again or contact support if the issue persists." error message should be displayed after connection failed

    @stable @AI-4926
    Scenario: Verify I see step 3 after successfully establishing connection in step 2
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        Then verify that orgnization name field should not be editable in complete setup dialog
        And verify that description field should not be editable in complete setup dialog
        And verify that transfer frequency field should not be editable in complete setup dialog
        And verify that admin field should not be editable in complete setup dialog
        And verify that vendor field should not be editable in complete setup dialog
        And verify that domain or IP address field should not be editable in complete setup dialog
        And verify that port field should not be editable in complete setup dialog
        And verify that database name field should not be editable in complete setup dialog
        And verify that username field should not be editable in complete setup dialog
        And verify that password field should not be editable in complete setup dialog

    @AI-4921 @beta
    Scenario: Verify that error message should be displayed while enter the incorrect domain or IP address "<domain or IP address>"
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I select admin "automationadmin@ailevatetest.onmicrosoft.com"
        And I select vendor as "nextgen"
        And I click on the Next button in the Create Organization dialog
        And I enter domain or IP address "<domain or IP address>"
        And I click on the Test Connection button from test connection screen
        Then verify that "Invalid domain or IP address" error message should be displayed for ip address

        Examples:
            | domain or IP address  |
            | ..................... |
            | adadasdad             |
            | 999.014.112.213       |

    @AI-4902 @beta
    Scenario: Verify that user see user emails with functional X button in Assign or Create Admins field
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I select admin "automationadmin@ailevatetest.onmicrosoft.com"
        And I click on the X button in Assign or Create Admins field
        Then verify that selected admin email "automationadmin@ailevatetest.onmicrosoft.com" should be removed from the field

    @AI-4902 @beta
    Scenario: Verify that user is able to remove the email after clicking on X button in Assign or Create Admins field
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I select admin "automationadmin@ailevatetest.onmicrosoft.com"
        And I click on the X button in Assign or Create Admins field textbox
        Then verify that selected admin email "automationadmin@ailevatetest.onmicrosoft.com" should be removed from the field

    @AI-4901 @beta
    Scenario: Verify that user is able to create ehr connection with multiple admins and after that verify that all admin emails are displayed in EHR connection details page
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I select admin "automationadmin@ailevatetest.onmicrosoft.com"
        And I select admin "apiautomationadmin@ailevatetest.onmicrosoft.com"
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
        Then verify that both admin emails "automationadmin@ailevatetest.onmicrosoft.com" and "apiautomationadmin@ailevatetest.onmicrosoft.com" are displayed in the EHR connection details page
        And I click on the Complete Setup button
        Then I should see the success toaster for organization creation

    @AI-4900 @beta
    Scenario: Verify that user is able to create the new user if they don't present in the system
        When I click on the Config link in the left panel
        And I click on the Accounts section link
        And verify that in accounts tab user "ehradmin@ailevatetest.onmicrosoft.com" should not be present
        And I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I enter new admin account "ehradmin@ailevatetest.onmicrosoft.com"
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
        When I click on the Config link in the left panel
        And I click on the Accounts section link
        Then verify that created user "ehradmin@ailevatetest.onmicrosoft.com" should be displayed into the list

    @AI-4894 @beta
    Scenario: Verify my steps when Create organization modal is open
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        Then verify that create "Step 1" and "Create Organization" should be displayed below step number
        And verify that connect "Step 2" and "Connect to EHR System" should be displayed below step number
        And verify that confirm "Step 3" and "Confirm" should be displayed below step number

    @AI-4637 @beta
    Scenario: Verify that only admin role users should be displayed into the list
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter the "automationcontributor@ailevatetest.onmicrosoft.com" in the admin field search textbox
        Then verify that "0 total" should be displayed in the admin dropdown list

    @AI-5851 @AI-5841 @beta
    Scenario: Verify user has to Test Connection even after changes are edited and then reverted
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I click on edit option
        Then verify that edit EHR connection page should be opened
        When I enter organization name "Edit automation organization"
        And I select transfer frequency as "daily"
        And I click on the Next button in the Create Organization dialog
        And I enter domain or IP address "172.200.99.232"
        And I enter port "1433"
        And I enter database name "NGProd_small"
        And I enter username "sa"
        And I enter password for Create Organization
        And I enter domain or IP address "172.200.99.231"
        And I click on the Test Connection button
        And I should see the "Connection Success" message

    @AI-5849 @beta
    Scenario: Verify if username and password are updated, test connection must be through
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I click on edit option
        Then verify that edit EHR connection page should be opened
        When I enter organization name "Edit automation organization"
        And I select transfer frequency as "daily"
        And I click on the Next button in the Create Organization dialog
        And I enter domain or IP address "172.200.99.231"
        And I enter port "1433"
        And I enter database name "NGProd_small"
        And I enter username "saasd"
        And I enter password for Create Organization
        And I click on the Test Connection button and see the "Connection Error" message

    @AI-5840 @beta
    Scenario: verify user cannot move forward until connection test sends success
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I click on edit option
        Then verify that edit EHR connection page should be opened
        When I enter organization name "Edit automation organization"
        And I click on the Next button in the Create Organization dialog
        Then verify that next button should not be displayed until test connection sends success message

    @AI-5839 @beta
    Scenario: Verify user has to Test connection even if no edits were made in Step 2
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I click on edit option
        Then verify that edit EHR connection page should be opened
        When I enter organization name "Edit automation organization"
        And I click on the Next button in the Create Organization dialog
        Then verify that test connection button should be displayed even if there no changes were made in step 2
        And I enter password for Create Organization
        And I click on the Test Connection button
        And I should see the "Connection Success" message
        Then verify that next button should be displayed after successful test connection

    @AI-5838 @beta
    Scenario: Verify that error message if user enter the invalid "<ip_address>" ip address in edit Ehr test connection
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I click on edit option
        Then verify that edit EHR connection page should be opened
        And I click on the Next button in the Create Organization dialog
        And I enter domain or IP address "<ip_address>"
        And I click on the Test Connection button from test connection screen
        Then verify that "Invalid domain or IP address" error message should be displayed for ip address

        Examples:
            | ip_address      |
            | asdasd          |
            | 999.014.112.213 |

    @AI-5838 @beta
    Scenario: Verify that error message if user enter the space in ip address in edit Ehr test connection
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I click on edit option
        Then verify that edit EHR connection page should be opened
        And I click on the Next button in the Create Organization dialog
        And I enter domain or IP address "  "
        And I click on the Test Connection button from test connection screen
        Then verify that "This field is required" error message should be displayed for ip address

    @AI-5838 @beta
    Scenario: Verify that error message if user enter the space in port number textbox in edit Ehr test connection
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I click on edit option
        Then verify that edit EHR connection page should be opened
        When I enter organization name "Edit automation organization"
        And I click on the Next button in the Create Organization dialog
        And I enter domain or IP address "172.200.99.231"
        And I enter port " "
        And I click on the Test Connection button from test connection screen
        Then verify that "This field is required" error message should be displayed for port number

    @AI-5838 @beta
    Scenario: Verify that error message if user enter the incorrect "<username>" in username textbox in edit Ehr test connection
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I click on edit option
        Then verify that edit EHR connection page should be opened
        When I enter organization name "Edit automation organization"
        And I click on the Next button in the Create Organization dialog
        And I enter domain or IP address "172.200.99.231"
        And I enter port "1433"
        And I enter username "<username>"
        And I click on the Test Connection button from test connection screen
        Then verify that "Please enter a valid username" error message should be displayed for username

        Examples:
            | username |
            | 12sdada  |
            | Shd@_##  |
            | asd##    |
            | asd123*  |

    @AI-5838 @beta
    Scenario: Verify that error message if user enter the space in username textbox in edit Ehr test connection
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I click on edit option
        Then verify that edit EHR connection page should be opened
        When I enter organization name "Edit automation organization"
        And I click on the Next button in the Create Organization dialog
        And I enter domain or IP address "172.200.99.231"
        And I enter port "1433"
        And I enter username "  "
        And I click on the Test Connection button from test connection screen
        Then verify that "This field is required" error message should be displayed for username

    @AI-5838 @beta
    Scenario: Verify that error message if user enter the space in password textbox in edit Ehr test connection
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I click on edit option
        Then verify that edit EHR connection page should be opened
        When I enter organization name "Edit automation organization"
        And I click on the Next button in the Create Organization dialog
        And I enter domain or IP address "172.200.99.231"
        And I enter port "1433"
        And I enter username "sa"
        And I enter password "  "
        And I click on the Test Connection button from test connection screen
        Then verify that "This field is required" error message should be displayed for password

    @AI-5836 @beta
    Scenario: Verify fields in Step 2 Connect to EHR System is already populated with existing connection details 
     When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "automation organization"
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
        And I click on edit option
        Then verify that edit EHR connection page should be opened
        When I enter organization name "Edit automation organization"
        And I click on the Next button in the Create Organization dialog
        Then verify that domain or IP address field should be populated with "172.200.99.231"
        And verify that port field should be populated with "1433"
        And verify that database name field should be populated with "NGProd_small"
        And verify that username field should be populated with "sa"
        And verify that password field should not be auto populated and should be empty in edit Ehr connection test connection screen