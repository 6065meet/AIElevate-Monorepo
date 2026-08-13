@ehrconnectionautomation
Feature: EHR Connection Verification UI tests

    Background:
        Given I am on the Dashboard page

    @stable
    Scenario: Verify EHR Connection page loads after clicking section link
        When I click on the EHR Connection section link
        Then verify that url contains "/ehr-connection"
        And I should see the EHR Connection page title as "EHR Connection"
        And I should see the page instructions as "View and manage EHR systems connected to your organizations."

    @intensive
    Scenario: Verify Create Organization dialog title
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        Then I should see the Create Organization dialog title as "Create Organization"
        And I should see the Create Organization dialog description as "Enter new organization details to start processing denied claims."

    @intensive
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

    @intensive
    Scenario: Show validation error for Organization Name when only spaces are entered
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter a space in the Organization Name field
        And I click on the Next button in the Create Organization dialog
        Then I should see the Organization Name error as "Organization Name is required"

    @AI-4687 @intensive
    Scenario: validate that last updated column should not be empty
        When I click on the EHR Connection section link
        And I create EHR from API
        And I reload the page
        And I search with recently created organization name
        Then verify that last updated column should not be empty

    @sanity @AI-5970 @AI-4922
    Scenario: Verify user can fill Create Organization form with required details
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "Stable UI Automation"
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
        And I search with recently created organization name
        And verify that created organization name should be displayed into the list

    @AI-4985 @intensive
    Scenario: Verify user sees duplication organization error when he fill Create Organization form with duplicate organization name
        When I click on the EHR Connection section link
        And I create EHR from API
        And I reload the page
        And I search with recently created organization name
        And I click on the Create Organization button
        And I enter duplicate organization name
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I select admin
        And I select vendor as "nextgen"
        And I click on the Next button in the Create Organization dialog
        Then I should see error message "Invalid duplicate organization name"

    @stable
    Scenario: Verify user can "<text>" an organization
        When I click on the EHR Connection section link
        And I create EHR from API
        And I reload the page
        And I search with recently created organization name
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

    @AI-4683 @intensive
    Scenario Outline: verify that organization has healthy status assigned
        When I click on the EHR Connection section link
        And I create EHR from API
        And I reload the page
        And I search with recently created organization name
        Then verify that status column should not be empty

    @AI-4688 @intensive
    Scenario:  verify connection status is displayed with a visual indicator
        When I click on the EHR Connection section link
        And I create EHR from API
        And I reload the page
        And I search with recently created organization name
        Then verify connection status is displayed with a visual indicator

    @AI-4681 @beta
    Scenario: verify that filter list of organizations
        When I click on the EHR Connection section link
        And I create EHR from API
        And I reload the page
        And I click on orgnization name dropdown
        And I enter organization name in filter textbox
        Then verify that only "static - do not delete" should be displayed in list

    @AI-4681 @beta
    Scenario: verify the error message while search with incorrect organization name
        When I click on the EHR Connection section link
        And I click on orgnization name dropdown
        And I enter "sadadadasd" in filter textbox
        And verify that "No results found" error message should be displayed

    @intensive
    Scenario: Verify user cannot delete organization with invalid confirmation text
        When I click on the EHR Connection section link
        And I create EHR from API
        And I reload the page
        And I search with recently created organization name
        And I select the delete action
        Then I should see the Delete Organization dialog
        And I confirm delete by clicking Next in the dialog
        And the Delete Organization button should be disabled
        When I type "ABCXYZ" in the confirmation field
        Then the Delete Organization button should be disabled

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
        And I create EHR from API
        And I reload the page
        And I search with recently created organization name
        And I open the edit menu for ehr connection
        Then verify that "Revenue Recovery - Edit Organization" page title should be displayed

    @AI-5971 @stable
    Scenario: Verify that user is able to edit the EHR connection
        When I click on the EHR Connection section link
        And I create EHR from API
        And I reload the page
        And I search with recently created organization name
        And I open the edit menu for ehr connection
        And I click on edit details button from drawer
        When I enter organization name "Edit Stable UI Automation Organization"
        And I select transfer frequency as "daily"
        And I click on save changes button from drawer
        And I wait for loading animation should be disappear
        Then verify that edit ehr connection field with value "Edit Stable UI Automation Organization" should be displayed
        And verify that "Daily" transfer frequency should be displayed
        And I click on edit database button from drawer
        And I enter domain or IP address
        And I enter port
        And I enter database name
        And I enter username
        And I click on the Test and save Connection button
        And I should see the "Connection Success" message
        And I search with "Edit Stable UI Automation Organization" organization name
        Then verify that edited ehr connection "Edit Stable UI Automation Organization" should be displayed into the list

    @AI-4670 @intensive
    Scenario: verify that user can re-test connections again after mitigating the failure
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "Stable UI Automation"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I select admin
        And I select vendor as "nextgen"
        And I click on the Next button in the Create Organization dialog
        And the Connect to EHR System dialog should be displayed
        And I enter domain or IP address "172.200.99.232"
        And I enter port
        And I enter database name
        And I enter username
        And I enter password for Create Organization
        And I click on the Test Connection button and see the "Connection Error" message
        And I enter domain or IP address
        And I enter port
        And I enter database name
        And I enter username
        And I enter password for Create Organization
        And I click on the try again button
        And I should see the "Connection Success" message
        When I click on X button to close the ehr modal
        And I click on discard changes button

    @AI-4669 @beta
    Scenario: Verify Connection fails when user is not authenticated
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "Stable UI Automation"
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
        And I enter password "asdasdad"
        And I click on the Test Connection button and see the "Connection Error" message
        Then verify that "We're unable to establish a connection. Please verify your inputs and try again, or contact support if the issue persists." error message should be displayed after connection failed
        When I click on X button to close the ehr modal
        And I click on discard changes button

    @AI-5973 @intensive
    Scenario: Verify every field of Connection details has to be valid before successful connection can be established
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "Stable UI Automation"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I select admin
        And I select vendor as "nextgen"
        And I click on the Next button in the Create Organization dialog
        And the Connect to EHR System dialog should be displayed
        And I enter domain or IP address
        And I enter port "1490"
        And I enter database name
        And I enter username
        And I enter password for Create Organization
        And I click on the Test Connection button and see the "Connection Error" message
        When I click on X button to close the ehr modal
        And I click on discard changes button

    @AI-5973 @intensive
    Scenario: Verify that for edit EHR connection every field of Connection details has to be valid before successful connection can be established
        When I click on the EHR Connection section link
        And I create EHR from API
        And I reload the page
        And I search with recently created organization name
        And I open the edit menu for ehr connection
        And I click on edit database button from drawer
        And I enter domain or IP address
        And I enter port "1490"
        And I enter database name
        And I enter username
        And I click on password lock button
        And I enter password "asddjkadsk"
        And I click on the Test and save Connection button and see the "Connection Error" message
        When I click on X button to close the ehr modal
        And I click on discard changes button

    @AI-5444 @intensive
    Scenario: Verify user can cancel the Test Connection workflow after connection success
        When I click on the EHR Connection section link
        And I create EHR from API
        And I reload the page
        And I search with recently created organization name
        And I open the edit menu for ehr connection
        And I click on edit database button from drawer
        And I enter domain or IP address
        And I enter port
        And I enter database name
        And I enter username
        And I click on the Test and save Connection button
        Then I should see the "Connection Success" message
        When I click on edit database button from drawer
        And I click on cancel button to close the ehr modal
        Then verify that test connection dialog box should be closed

    @AI-6453 @intensive
    Scenario: Verify that Notes dialog should be closed after clicking on cancel button
        When I click on the EHR Connection section link
        And I create EHR from API
        And I reload the page
        And I search with recently created organization name
        And I click on kabob menu for EHR connection
        And I click on EHR Notes option
        And I click on cancel button from notes dialog box
        Then verify that notes dialog box should be closed

    @AI-6479 @sanity
    Scenario: Verify that Disable Ehr notes option should be displayed after enabling the ehr notes
        When I click on the EHR Connection section link
        And I create EHR from API
        And I reload the page
        And I search with recently created organization name
        And I click on kabob menu for EHR connection
        And I click on EHR Notes option
        And I click ehr note button
        And I click on kabob menu for EHR connection
        Then verify that "Disable EHR Notes" notes option should be displayed

    @AI-6480 @AI-6452 @AI-6453 @intensive
    Scenario: Verify toggling EHR Note settings for an EHR system should not update it for another organization with same EHR system
        When I click on the EHR Connection section link
        And I create EHR from API
        And I reload the page
        And I search with recently created organization name
        And I click on kabob menu for EHR connection
        Then verify that "Enable EHR Notes" notes option should be displayed
        When I click on EHR Notes option
        Then verify that "Enable EHR Note Updates?" notes title should be displayed
        And verify that "Enabling EHR Note Updates will allow Revenue Recovery to automatically post AI-generated recommendations to your EHR System." notes desc should be displayed
        And verify that Enable EHR notes button should be displayed
        And verify that cancel button should be displayed in notes dialog box

    @AI-6454 @intensive
    Scenario: Verify the disable notes components
        When I click on the EHR Connection section link
        And I create EHR from API
        And I reload the page
        And I search with recently created organization name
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
        And I create EHR from API
        And I reload the page
        And I search with recently created organization name
        And I click on kabob menu for EHR connection
        And I click on EHR Notes option
        And I click ehr note button
        And I click on kabob menu for EHR connection
        Then verify that "Disable EHR Notes" notes option should be displayed
        When I click on EHR Notes option
        And I click ehr note button
        And I click on kabob menu for EHR connection
        Then verify that "Enable EHR Notes" notes option should be displayed

    @AI-5443 @intensive
    Scenario: Verify that error message if user enter the space in ip address
        When I click on the EHR Connection section link
        And I create EHR from API
        And I reload the page
        And I search with recently created organization name
        And I open the edit menu for ehr connection
        And I click on edit database button from drawer
        And I enter domain or IP address "  "
        And I click on the Test and save Connection button
        Then verify that "Domain or IP Address is required" error message should be displayed for ip address
        When I click on X button to close the ehr modal
        And I click on discard changes button

    @AI-5443 @intensive
    Scenario: Verify that error message if user enter the space in port number textbox
        When I click on the EHR Connection section link
        And I create EHR from API
        And I reload the page
        And I search with recently created organization name
        And I open the edit menu for ehr connection
        And I click on edit database button from drawer
        And I enter domain or IP address
        And I enter port " "
        And I click on the Test and save Connection button
        Then verify that "Port is required" error message should be displayed for port number
        When I click on X button to close the ehr modal
        And I click on discard changes button

    @AI-5443 @intensive
    Scenario: Verify that error message if user enter the incorrect "<username>" in username textbox
        When I click on the EHR Connection section link
        And I create EHR from API
        And I reload the page
        And I search with recently created organization name
        And I open the edit menu for ehr connection
        And I click on edit database button from drawer
        And I enter domain or IP address
        And I enter port
        And I enter username "<username>"
        And I click on the Test and save Connection button
        And I should see the "Connection Error" message
        When I click on X button to close the ehr modal
        And I click on discard changes button

        Examples:
            | username |
            | 12sdada  |
            | Shd@_##  |
            | asd##    |
            | asd123*  |

    @AI-5443 @intensive
    Scenario: Verify that error message if user enter the space in username textbox
        When user disable the reload pop up
        When I click on the EHR Connection section link
        And I create EHR from API
        And I reload the page
        And I search with recently created organization name
        And I open the edit menu for ehr connection
        And I click on edit database button from drawer
        And I enter domain or IP address
        And I enter port
        And I enter username " "
        And I click on the Test and save Connection button
        Then verify that "Username is required" error message should be displayed for username
        When I click on X button to close the ehr modal
        And I click on discard changes button

    @AI-5443 @intensive
    Scenario: Verify that error message if user enter the space in password textbox
        When user disable the reload pop up
        When I click on the EHR Connection section link
        And I create EHR from API
        And I reload the page
        And I search with recently created organization name
        And I open the edit menu for ehr connection
        And I click on edit database button from drawer
        And I enter domain or IP address
        And I enter port
        And I enter username
        And I click on password lock button
        And I enter password "  "
        And I click on the Test and save Connection button
        Then verify that "This field is required" error message should be displayed for password
        When I click on X button to close the ehr modal
        And I click on discard changes button

    @AI-4951 @intensive
    Scenario: Verify that hitting Cancel button does not save any data on Create organization modal
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "Stable UI Automation"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I select admin
        And I select vendor as "nextgen"
        And I click on the Next button in the Create Organization dialog
        And the Connect to EHR System dialog should be displayed
        And I click on X button to close the ehr modal
        And I click on discard changes button
        And I click on the Create Organization button
        Then verify that organization name textbox should be empty

    @AI-4937 @intensive
    Scenario: Verify I can click Back button in any step in the modal to update data in previous modal page
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "Stable UI Automation"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I select admin
        And I select vendor as "nextgen"
        And I click on the Next button in the Create Organization dialog
        And I click on back button to close ehr modal
        And I select transfer frequency as "daily"
        And I click on the Next button in the Create Organization dialog
        And I click on back button to close ehr modal
        Then verify that "Daily" frequency should be displayed as selected
        And I click on X button to close the ehr modal
        And I click on discard changes button

    @AI-4929 @intensive
    Scenario: Verify that I see error if Organization is not created successfully
        When user disable the reload pop up
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "Stable UI Automation"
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
        Then I should see the "Connection Success" message
        And I click on the Next button in the Create Organization dialog
        And I enter the smb filepath
        And I enter the smb username
        And I enter the smb password
        And I click on the Test Connection button
        And I click on the Next button in the Create Organization dialog
        And I click on the Complete Setup button with intercept the api
        Then verify that "Failed to Create Organization" toast notification should be displayed
        And I click on X button to close the ehr modal
        And I click on discard changes button

    @AI-4902 @intensive
    Scenario: Verify that user see user emails with functional X button in Assign or Create Admins field
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I select admin
        And I click on the X button in Assign or Create Admins field
        Then verify that selected admin email should be removed from the field
        And I click on X button to close the ehr modal
        And I click on discard changes button

    @AI-4900 @intensive
    Scenario: Verify that user is able to create the new user if they don't present in the system
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter organization name "Stable UI Automation"
        And I enter description "Creating organization for Automation Testing"
        And I select transfer frequency as "hourly"
        And I enter newly created admin account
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
        And I should see the "Connection Success" message
        And I click on the Next button in the Create Organization dialog
        And I enter the smb filepath
        And I enter the smb username
        And I enter the smb password
        And I click on the Test Connection button
        And I click on the Next button in the Create Organization dialog
        When I click on the Complete Setup button
        Then I should see the success toaster for organization creation
        When I click on the Config link in the left panel
        And I click on the Accounts section link
        And user apply the email filter with recently created user
        Then verify that created user should be displayed into the list

    @AI-4894 @intensive
    Scenario: Verify my steps when Create organization modal is open
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        Then verify that create "Step 1" and "Create Organization" should be displayed below step number
        And verify that connect "Step 2" and "Connect to Database" should be displayed below step number
        And verify that confirm "Step 3" and "Confirm" should be displayed below step number

    @AI-4637 @intensive
    Scenario: Verify that only admin role users should be displayed into the list
        When user create an account and assign the "contributor" role
        When I click on the EHR Connection section link
        And I click on the Create Organization button
        And I enter the email in the admin field search textbox
        Then verify that "0 total" should be displayed in the admin dropdown list