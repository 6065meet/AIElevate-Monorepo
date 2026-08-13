# @usermanagement
# Feature: UserManagement UI Verification

#   Background:
#     Given I am on the Dashboard page

#   Scenario: Verify Accounts section link is visible
#     When I click on the Config link in the left panel
#     Then I should see the Accounts section link
  
#   Scenario: Verify breadcrumb after navigating to Accounts page
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then I should see the breadcrumb Accounts

#   Scenario: Verify Accounts title is visible on the page
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then I should see the Accounts title
  
#   Scenario: Verify instruction text is visible on the Accounts page
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then I should see the instruction text on the page

#   @beta
#   Scenario: Confirm Add User button is visible on the Accounts page on right side
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then I should see the Add User button

#   Scenario: Validate visibility of the Total Accounts tab
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then I should see the Total Accounts tab
  
#   Scenario: Ensure the Previous button is displayed and accessible
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then I should see the Previous button

#   Scenario: Verify that the Next button is present and visible
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then I should see the Next button
  
#   Scenario: Verify sort button is present next to Email column
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then I should see the sort indicator next to the Email column
  
#   Scenario: Verify sort button is present next to Role column
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then I should see the sort indicator next to the Role column

  
#   Scenario: Verify sort button is present next to Last Sign-In column
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then I should see the sort indicator next to the Last Sign-In column

#   Scenario: Verify sort button is present next to Authentication Type column
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then I should see the sort indicator next to the Authentication Type column

#   Scenario: Verify Previous button is disabled on the first page
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then the Previous button should be disabled on the first page

#   Scenario: Verify selecting 10 rows per page updates the dropdown
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I select "10" rows per page
#     Then the rows per page dropdown should show "10"

#   Scenario: Verify selecting 25 rows per page updates the dropdown
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I select "25" rows per page
#     Then the rows per page dropdown should show "25"

#   Scenario: Verify selecting 50 rows per page updates the dropdown
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I select "50" rows per page
#     Then the rows per page dropdown should show "50"

#   Scenario: Verify selecting 100 rows per page updates the dropdown
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I select "100" rows per page
#     Then the rows per page dropdown should show "100"

#   @beta
#   Scenario: Verify Rows dropdown options are visible
#     When I click on the Config link in the left panel
#     And I should see the Accounts section link
#     And I click on the Accounts section link
#     And I open the Rows dropdown
#     Then I should see the following Rows options:
#       | option |
#       | 10     |
#       | 25     |
#       | 50     |
#       | 100    |

#   @beta
#   Scenario: Verify I can click + icon to add more filters
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click the Add Filter button
#     Then I should see the filter options:
#       | Authentication Type |
#       | Role                |
#       | Last Sign In        |

#   Scenario: Verify visibility of Column Settings button
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then I should see the Column Settings button

#   @beta
#   Scenario: Verify Column Settings options are visible
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click the Column Settings button
#     Then the Column Settings options section should be visible

#   Scenario: Verify Email option is disabled
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click the Column Settings button
#     Then the Email option checkbox should be disabled

#   Scenario: Verify Reset to Default button is visible
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click the Column Settings button
#     Then the Reset to Default button should be visible

#   @beta
#   Scenario: Verify column headers are sticky after scrolling
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then I should see the column headers are sticky after scrolling
  
#   Scenario: Verify Email column is non-empty and shows valid email addresses
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then I should see the email column is non-empty and shows valid email addresses
  
#   Scenario: Verify Select-All checkbox is visible in the table header
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then I should see the Select-All checkbox in the table header

#   Scenario: Verify if checkbox present at the begining of row in table rows
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then I should see the checkbox at the start of row 0
  
#   Scenario: Verify if checkbox is unchecked by default at the begining of row in table rows
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then I should see the checkbox is unchecked at the beginning of row 0

#   @beta
#   Scenario: Verify if checkbox is checked by after clicking on it
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then I should see the checkbox gets checked after clicking it in row 0

#   @beta
#   Scenario: Verify user roles are displayed correctly
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I select "25" rows per page
#     Then I should see that user with email "automation_user2@ailevatetest.onmicrosoft.com" has role "Contributor"

#   @beta
#   Scenario: Validate last sign-in datetime in the first row
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then I should see a valid last sign-in date and time in row 1

#   Scenario: Verify if the Edit option is present in row 1
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then the Edit option should be present in row 1 menu

#   Scenario: Verify if the Delete option is present in row 1
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then the Delete option should be present in row 1 menu

#   Scenario: Verify Edit User Account modal opens
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I open the Edit modal for row 1
#     Then the modal title should be "Edit User Account"

#   Scenario: Verify email field is present and has a value
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I open the Edit modal for row 1
#     Then the email field in the modal should be visible and have a value

#   @beta
#   Scenario: Verify role field is present and has a value
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I open the Edit modal for row 1
#     Then the role field in the modal should be visible and have a value
  
#   Scenario: Verify Save Changes button is visible in Edit modal
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I open the Edit modal for row 1
#     Then the Save Changes button should be visible in the modal

#   Scenario: Verify Cancel button is visible in Edit modal
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I open the Edit modal for row 1
#     Then the Cancel button should be visible in the modal

#   Scenario: Verify kabob menu is visible
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then the kabob menu should be visible
  
#   Scenario: Verify export option is visible after clicking kabob menu
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click the kabob menu
#     Then the export option should be visible

#   @beta
#   Scenario: Verify user roles are displayed correctly for Contributor
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I select "25" rows per page
#     And the rows per page dropdown should show "25"
#     Then I should see that user with email "automationcontributor@ailevatetest.onmicrosoft.com" has role "Contributor"

#   @beta
#   Scenario: Verify user roles are displayed correctly for Administrator
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I select "25" rows per page
#     And the rows per page dropdown should show "25"
#     Then I should see that user with email "automationadmin@ailevatetest.onmicrosoft.com" has role "Administrator"

#   @AI-4276 
#   Scenario: Verify I cannot add user with invalid email address in the system
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click on Add users button
#     And I enter email address "automationadmin"
#     And I press TAB key
#     Then I should see error under email address text box "Please enter a valid email address."

#   @AI-4277 
#   Scenario: Verify I cannot add user with existing email address in the system
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click on Add users button
#     And I enter email address "automationadmin@ailevatetest.onmicrosoft.com"
#     And I press TAB key
#     Then I should see error under email address text box "This email is already associated with an account."

#   Scenario: Verify Add User modal opens after clicking Add User
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click on Add users button
#     Then I should see the Add User modal

#   Scenario: Verify Cancel button is visible in Add User modal
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click on Add users button
#     Then I should see the Cancel button inside the modal

#   Scenario: Verify clicking Cancel button closes Add User modal
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click on Add users button
#     And I click on the Cancel button in the modal
#     Then I should see the Add User button

#   @beta
#   Scenario: Verify user roles are displayed correctly for Viewer
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I select "25" rows per page
#     And the rows per page dropdown should show "25"
#     Then I should see that user with email "automationviewer@ailevatetest.onmicrosoft.com" has role "Viewer"

#   @AI-3689 @beta
#   Scenario: Verify Email column is sorted in ascending order
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I sort the Email column in "ascending" order
#     Then the Email column should be sorted in "ascending" order

#   @AI-3689  @beta
#   Scenario: Verify Email column is sorted in descending order
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I sort the Email column in "descending" order
#     Then the Email column should be sorted in "descending" order

#   @AI-4265 @beta
#   Scenario: As a tester, verify I can see Actions button when one or more user is selected by checkbox
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I multi-select users by checkbox
#     Then I should see Action button
#     And I should see selection counter with number of selected users next to Action button

#   @AI-6448  @beta
#   Scenario: Verify Email column expands when Last Sign-In column is hidden
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click Column Customization menu on Account List
#     And I get Email Column width
#     And I hide "Last Sign-In" column visibility from the Column Customization menu
#     Then The Email column width expands

#   @AI-4269 
#   Scenario: verify I see Delete User modal when I click Delete from Actions dropdown
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I multi-select users by checkbox
#     Then I should see Action button
#     When I click on delete button from action menu
#     Then I should see Delete Users modal with message "This action will permanently remove the users from the platform and cannot be undone. If the users sign in again via email link or another method, their account will be automatically recreated. Are you sure you want to continue?"

#   @AI-4269 
#   Scenario: verify I see cancel button from Delete User modal when I click Delete from Actions dropdown
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I multi-select users by checkbox
#     Then I should see Action button
#     When I click on delete button from action menu
#     Then I should see the cancel button

#   @AI-4269 
#   Scenario: verify I see delete user button from Delete User modal when I click Delete from Actions dropdown
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I multi-select users by checkbox
#     Then I should see Action button
#     When I click on delete button from action menu
#     Then I should see the delete user button

#   Scenario: Verify CSV option is visible after clicking export in kabob menu
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click the kabob menu
#     And I click the export option
#     Then the CSV export option should be visible

#   @AI-4274 @beta
#   Scenario: verify clicking on Add User will add user and toast notification is triggered to confirm
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click on Add users button
#     And I enter email address "AutomationAddDeleteUser_test@ailevate.com"
#     And I select the "Contributor" role from dropdown
#     And I click on Add User button
#     Then verify that "Successfully Added User" toast notification should be displayed

#   @AI-4274 @beta
#   Scenario: verify after adding user it should be displayed into the list
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I apply the email filter with email "AutomationAddDeleteUser_test@ailevate.com"
#     Then verify that created user "automationadddeleteuser_test@ailevate.com" should be displayed into the list

#   @beta
#   Scenario: verify that user should be updated after performing edit operation
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     When I apply the email filter with email "AutomationAddDeleteUser_test@ailevate.com"
#     And I open the Edit modal for row 1
#     Then the modal title should be "Edit User Account"
#     When I select the "Viewer" role from dropdown
#     And I click on save button from edit user modal
#     Then verify that "Changes Saved" toast notification should be displayed

#   @beta
#   Scenario: verify that user should not be able to update the email address in edit mode
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     When I apply the email filter with email "AutomationAddDeleteUser_test@ailevate.com"
#     And I open the Edit modal for row 1
#     Then the modal title should be "Edit User Account"
#     And verify that email address textbox should be disabled

#   @beta
#   Scenario: Verify that modal should be closed after clicking on save button
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     When I apply the email filter with email "AutomationAddDeleteUser_test@ailevate.com"
#     And I open the Edit modal for row 1
#     Then the modal title should be "Edit User Account"
#     When I select the "Viewer" role from dropdown
#     And I click on save button from edit user modal
#     Then verify that modal should be closed
 
#   @beta
#   Scenario: Verify that modal should be closed after clicking on cancel button
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     When I apply the email filter with email "AutomationAddDeleteUser_test@ailevate.com"
#     And I open the Edit modal for row 1
#     Then the modal title should be "Edit User Account"
#     When I click on cancel button from edit user modal
#     Then verify that modal should be closed

#   Scenario: Verify the validation message while trying to add already exist user
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click on Add users button
#     And I enter email address "AutomationAddDeleteUser_test@ailevate.com"
#     And I select the "Contributor" role from dropdown
#     Then verify that "This email is already associated with an account." error message should be displayed below email address textbox

#   @AI-4270 @beta
#   Scenario: verify that user should be deleted after performing delete operation
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I apply the email filter with email "AutomationAddDeleteUser_test@ailevate.com"
#     And I multi-select users by checkbox
#     Then I should see Action button
#     And I click on delete button from action menu
#     Then I should see the delete user button
#     When I click on delete user button
#     Then verify that "Users Deleted" toast notification should be displayed

#   @AI-4270 @beta
#   Scenario: verify that after deleting user it should not be displayed into the list
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then verify that No results found message should be displayed after entering deleted email address "AutomationAddDeleteUser_test@ailevate.com"

#   Scenario: Verify Authentication Type dropdown options appear after click
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click on the Authentication Type dropdown
#     Then the authentication options menu should be visible

#   @beta
#   Scenario: Verify Select All button is visible in Authentication options
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click on the Authentication Type dropdown
#     Then I should see the Select All button

#   # Checkbox was changed, selector needs to be updated
#   @beta
#   Scenario: Verify checkboxes are selected after clicking Select All
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click on the Authentication Type dropdown
#     And I click the Select All button
#     Then the Microsoft and Magic Link checkboxes should be selected

#   # Checkbox was changed, selector needs to be updated
#   @beta
#   Scenario: Verify checkboxes are cleared after clicking Clear All
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click on the Authentication Type dropdown
#     And I click the Select All button
#     And I click the Clear All button
#     Then the Microsoft and Magic Link checkboxes should not be selected

#   @beta
#   Scenario: Verify Email Options section is visible after clicking Email dropdown
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click on the Email dropdown
#     Then the Email Options section should be visible

#   @beta
#   Scenario: Verify Authentication Type tab disappears after unselecting Role filter
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click the Add Filter button
#     And I uncheck the "Authentication Type" filter checkbox
#     Then the "Authentication Type" tab should not be visible

#   @beta
#   Scenario: Verify Authentication Type tab appears after selecting Role filter
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click the Add Filter button
#     And I check the "Authentication Type" filter checkbox
#     Then the "Authentication Type" tab should be visible

#   @beta
#   Scenario: Verify Role tab appears after selecting Role filter
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click the Add Filter button
#     And I check the "Role" filter checkbox
#     Then the "Role" tab should be visible

#   @beta
#   Scenario: Verify Role tab disappears after unselecting Role filter
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click the Add Filter button
#     And I uncheck the "Role" filter checkbox
#     Then the "Role" tab should not be visible

#   @beta
#   Scenario: Verify Last Sign In filter adds Last Sign In tab
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click the Add Filter button
#     And I check the "Last Sign In" filter checkbox
#     Then the "Custom Range" tab should be visible

#   @beta
#   Scenario: Verify Last Sign In tab disappears after unselecting Last Sign In filter
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click the Add Filter button
#     And I uncheck the "Last Sign In" filter checkbox
#     Then the "Last Sign In" tab should not be visible

#   @AI-8057 
#   Scenario: Verify that user should be able to apply the "<authentication_type>" Authentication type filter
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And verify that "Authentication Type" filter should be displayed
#     And I click on Authentication Type filter option
#     And I select "<authentication_type>" in authentication filter
#     Then verify that "<authentication_type>" authentication type should be displayed in list

#     Examples:
#       | authentication_type |
#       | Microsoft           |
#       | Magic Link          |

#   @AI-8057 
#   Scenario: Verify that No result found message should be displayed if authentication type is not found
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And verify that "Authentication Type" filter should be displayed
#     And I click on Authentication Type filter option
#     And I enter "dsadad" in authentication type filter textbox
#     Then verify that No results found message should be displayed after entering incorrect authentication type

#   @AI-8057 
#   Scenario: Verify that user is able to clear the entered authentication search text
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And verify that "Authentication Type" filter should be displayed
#     And I click on Authentication Type filter option
#     And I enter "dsadad" in authentication type filter textbox
#     And I click on close icon
#     Then verify that text should be removed

#   @AI-8020 
#   Scenario: Verify that Revenue Recovery - Accounts title should be displayed
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     Then verify that "Revenue Recovery - Accounts" page title should be displayed

#   @AI-8020 
#   Scenario: Verify that Revenue Recovery - Add a User title should be displayed
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click on Add users button
#     Then verify that "Revenue Recovery - Add a User" page title should be displayed

#   @AI-8020 
#   Scenario: Verify that Revenue Recovery - Edit User Account title should be displayed
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I open the Edit modal for row 1
#     Then verify that "Revenue Recovery - Edit User Account" page title should be displayed

#   @AI-5825 
#   Scenario: Verify Last Sign-in filter has "<Date Filter>" date Picker component
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And verify that "Last Sign In" filter option is visible
#     Then verify that I should see the "<Date Filter>" option

#     Examples:
#       | Date Filter     |
#       | Last 7 Days     |
#       | Current Month   |
#       | Last Month      |
#       | Current Quarter |
#       | Last Quarter    |
#       | Custom Range    |

#   @beta @AI-8063
#   Scenario: Verify that user is able to edit the bulk users
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click on Add users button
#     And I enter email address "bulkuserassign1@ailevate.com"
#     And I select the "Contributor" role from dropdown
#     And I click on Add User button
#     Then verify that "Successfully Added User" toast notification should be displayed
#     When I click on Add users button
#     And I enter email address "bulkuserassign2@ailevate.com"
#     And I select the "Contributor" role from dropdown
#     And I click on Add User button
#     Then verify that "Successfully Added User" toast notification should be displayed
#     When I click on select all button after applying filter "bulkuserassign"
#     And I multi-select users by checkbox
#     And I click on edit button from action menu
#     And I select the "Viewer" role from dropdown
#     And I click on save button from edit user modal
#     Then verify that "User Accounts Updated" toast notification should be displayed

#   @beta @AI-8064
#   Scenario: Verify I should be able to clear selected user Email role filter
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click on select all button after applying filter "bulkuserassign"
#     And I click on clear all button to remove the email filter
#     Then verify that all users should be displayed

#   # this test is failed because of bug: AI-9104
#   @beta @AI-8062
#   Scenario: Verify that user is able to remove the bulk users
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And I click on select all button after applying filter "bulkuserassign"
#     And I multi-select users by checkbox
#     And I click on delete button from action menu
#     Then I should see the delete user button
#     When I click on delete user button
#     Then verify that "Users Deleted" toast notification should be displayed

#   @beta @AI-8061
#   Scenario: Verify that user is able to apply the "<role>" filter
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And verify that Role filter should be displayed in the filter options
#     And I click on Role filter option
#     And I select "<role>" in role filter
#     Then verify that "<role>" role should be displayed in list

#     Examples:
#       | role          |
#       | Contributor   |
#       | Administrator |
#       | Viewer        |
#       | No Access     |

#   @beta @AI-8061
#   Scenario: Verify that No result found message should be displayed if role is not found
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And verify that Role filter should be displayed in the filter options
#     And I click on Role filter option
#     And I enter "dsadad" in role filter textbox
#     Then verify that "No results found" message should be displayed after entering incorrect role

#   @beta @AI-8061
#   Scenario: Verify that user is able to clear the entered role search text
#     When I click on the Config link in the left panel
#     And I click on the Accounts section link
#     And verify that Role filter should be displayed in the filter options
#     And I click on Role filter option
#     And I enter "dsadad" in role filter textbox
#     And I click on close icon
#     Then verify that text should be removed from role filter textbox

