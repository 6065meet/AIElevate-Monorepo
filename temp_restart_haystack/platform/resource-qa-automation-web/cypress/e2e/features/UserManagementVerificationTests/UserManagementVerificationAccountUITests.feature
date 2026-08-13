@usermanagement
Feature: UserManagement UI Verification

  Background:
    Given I am on the Dashboard page
    When I click on the Config link in the left panel
    And I click on the Accounts section link

  @stable
  Scenario: Verify components on Accounts section page
    Then I should see the Accounts title
    And I should see the instruction text on the page
    And I should see the Total Accounts tab

  @stable
  Scenario: Verify breadcrumb after navigating to Accounts page
    Then I should see the breadcrumb Accounts

  @stable
  Scenario: Ensure the Previous and Next button is displayed and previous button is disabled on first page
    Then I should see the Previous button
    And the Previous button should be disabled on the first page
    And I should see the Next button

  @stable
  Scenario: Verify sort button is present for each column
    Then I should see the sort indicator next to the Email column
    Then I should see the sort indicator next to the Role column
    Then I should see the sort indicator next to the Last Sign-In column
    Then I should see the sort indicator next to the Authentication Type column

  @stable
  Scenario: Verify selecting "<row>" rows per page updates the dropdown
    When I select "<row>" rows per page
    Then the rows per page dropdown should show "<row>"

    Examples:
      | row |
      | 10  |
      | 25  |
      | 50  |
      | 100 |

  @stable
  Scenario: Verify I can click + icon to add more filters
    When I click the Add Filter button
    Then I should see the filter options:
      | Authentication Type |
      | Role                |
      | Last Sign In        |

  @stable
  Scenario: Verify Column Settings dialog and header column
    Then I should see the Column Settings button
    When I click the Column Settings button
    Then the Column Settings options section should be visible
    Then the Email option checkbox should be disabled
    Then the Reset to Default button should be visible
    Then I should see the column headers are sticky after scrolling
    Then I should see the Select-All checkbox in the table header

  @stable
  Scenario: Verify Email column is non-empty and shows valid email addresses
    Then I should see the email column is non-empty and shows valid email addresses
    And I should see the checkbox at the start of row 0
    And I should see the checkbox is unchecked at the beginning of row 0

  @stable
  Scenario: Verify if checkbox is checked by after clicking on it
    Then I should see the checkbox gets checked after clicking it in row 0

  @stable
  Scenario: Verify user roles are displayed correctly
    When I click on the Accounts section link
    And I apply the email filter with email "test@gmail.com"
    Then I should see that user with email "test@gmail.com" has role "Contributor"

  @stable
  Scenario: Validate last sign-in datetime in the first row
    When I apply the email filter with email "automationdefaultroletest@ailevatetest.onmicrosoft.com"
    Then I should see a valid last sign-in date and time

  @stable
  Scenario: Verify Edit User Account modal fields
    When I open the Edit modal for row 1
    Then the modal title should be "Edit User Account"
    And the email field in the modal should be visible and have a value
    And the role field in the modal should be visible and have a value
    And the status field in the modal should be visible and have a value

  @stable
  Scenario: Verify CSV option is visible after clicking export in kabob menu
    When I click the kabob menu
    And I click the export option
    Then the CSV export option should be visible

  @stable
  Scenario: Verify user roles are displayed correctly for "<role>"
    When I apply the email filter with email "<user>"
    And I should see that user with email "<user>" has role "<role>"

    Examples:
      | user                                               | role          |
      | automationcontributor@ailevatetest.onmicrosoft.com | Contributor   |
      | automationadmin@ailevatetest.onmicrosoft.com       | Administrator |
      | automationviewer@ailevatetest.onmicrosoft.com      | Viewer        |

  @AI-4276 @stable
  Scenario: Verify I cannot add user with invalid email address in the system
    And I click on Add users button
    And I enter email address "automationadmin"
    And I press TAB key
    Then I should see error under email address text box "Please enter a valid email address."

  @AI-4277 @stable
  Scenario: Verify I cannot add user with existing email address in the system
    And I click on Add users button
    And I enter email address "automationadmin@ailevatetest.onmicrosoft.com"
    And I press TAB key
    Then I should see error under email address text box "This email is already associated with an account."

  @stable
  Scenario: Verify clicking Cancel button closes Add User modal
    When I click on Add users button
    And I click on the Cancel button in the modal
    Then the Add User modal should not be visible

  @AI-3689 @beta
  Scenario: Verify Email column is sorted in "<order>" order
    And I sort the Email column in "<order>" order
    Then the Email column should be sorted in "<order>" order

    Examples:
      | order     |
      | ascending |

  @AI-4265 @stable
  Scenario: As a tester, verify I can see Actions button when one or more user is selected by checkbox
    And I multi-select users by checkbox
    Then I should see Action button
    And I should see selection counter with number of selected users next to Action button

  @AI-4269 @stable
  Scenario: verify I see Delete User modal when I click Delete from Actions dropdown
    When I multi-select users by checkbox
    Then I should see Action button
    When I click on delete button from action menu
    Then I should see Delete Users modal with message "This action will permanently remove the users from the platform and cannot be undone. If the users sign in again via email link or another method, their account will be automatically recreated. Are you sure you want to continue?"

  @AI-4274 @stable
  Scenario: verify clicking on Add User with "<role>" role will add user and toast notification is triggered to confirm
    When verify that in accounts tab user "AutomationAddDelete_<emailRole>_user@ailevate.com" should not be present
    And I click on Add users button
    And I enter email address "AutomationAddDelete_<role>_user@ailevate.com"
    And I select the "<role>" role from dropdown
    And I select the "Enabled" status from dropdown
    And I click on Add User button
    Then verify that "Successfully Added User" toast notification should be displayed

    Examples:
      | role        | emailRole   |
      | No Access   | NoAccess    |
      | Viewer      | Viewer      |
      | Contributor | Contributor |
      | Admin       | Admin       |

  @AI-4274 @AI-8689 @stable
  Scenario: verify after adding user it should be displayed into the list with "<role>" role
    When I apply the email filter with email "AutomationAddDelete_<emailRole>_user@ailevate.com"
    Then verify that created user "AutomationAddDelete_<emailRole>_user@ailevate.com" should be displayed into the list
    And verify that "<role>" should be displayed into the list
    And verify that "Enabled" status should be displayed in list

    Examples:
      | role          | emailRole   |
      | No Access     | NoAccess    |
      | Viewer        | Viewer      |
      | Contributor   | Contributor |
      | Administrator | Admin       |

  @stable
  Scenario: verify that user should be updated with "<role>" role after performing edit operation
    When I apply the email filter with email "AutomationAddDelete_<emailRole>_user@ailevate.com"
    And I open the Edit modal for row 0
    Then the modal title should be "Edit User Account"
    When I select the "<role>" role from dropdown
    And I select the "Enabled" status from dropdown
    And I click on save button from edit user modal
    Then verify that "Changes Saved" toast notification should be displayed

    Examples:
      | role        | emailRole   |
      | No Access   | NoAccess    |
      | Viewer      | Viewer      |
      | Contributor | Contributor |
      | Admin       | Admin       |

  @stable
  Scenario: verify that user should not be able to update the email address in edit mode
    When I apply the email filter with email "AutomationAddDelete_viewer_user@ailevate.com"
    And I open the Edit modal for row 0
    Then the modal title should be "Edit User Account"
    And verify that email address textbox should be disabled

  @stable
  Scenario: Verify that modal should be closed after clicking on save button
    When I apply the email filter with email "AutomationAddDelete_viewer_user@ailevate.com"
    And I open the Edit modal for row 0
    Then the modal title should be "Edit User Account"
    When I select the "Viewer" role from dropdown
    And I select the "Enabled" status from dropdown
    And I click on save button from edit user modal
    Then verify that modal should be closed

  @stable
  Scenario: Verify that modal should be closed after clicking on cancel button
    And I click on the Accounts section link
    When I apply the email filter with email "AutomationAddDelete_viewer_user@ailevate.com"
    And I open the Edit modal for row 0
    Then the modal title should be "Edit User Account"
    When I click on cancel button from edit user modal
    Then verify that modal should be closed

  @stable
  Scenario: Verify the validation message while trying to add already exist user
    And I click on Add users button
    And I enter email address "AutomationAddDelete_viewer_user@ailevate.com"
    And I select the "Contributor" role from dropdown
    Then verify that "This email is already associated with an account." error message should be displayed below email address textbox

  @AI-4270 @stable
  Scenario: verify that users should be deleted after performing delete operation
    When I click on select all button after applying filter "automationadd"
    And I multi-select users by checkbox
    Then I should see Action button
    And I click on delete button from action menu
    When I click on delete user button
    Then verify that "Users Deleted" toast notification should be displayed

  @AI-4270 @stable
  Scenario: verify that after deleting user it should not be displayed into the list
    Then verify that No results found message should be displayed after entering deleted email address "AutomationAddDelete_viewer_user@ailevate.com"

  @stable
  Scenario: Verify checkboxes are selected after clicking Select All
    When I click on the Authentication Type dropdown
    And I click the Select All button
    Then the Microsoft and Magic Link checkboxes should be selected

  @stable
  Scenario: Verify checkboxes are cleared after clicking Clear All
    When I click on the Authentication Type dropdown
    And I click the Select All button
    And I click the Clear All button
    Then the Microsoft and Magic Link checkboxes should not be selected

  @stable
  Scenario: Verify "<tab_name>" tab disappears after unselecting Role filter
    When I click the Add Filter button
    And I uncheck the "<tab_name>" filter checkbox
    Then the "<tab_name>" tab should not be visible

    Examples:
      | tab_name            |
      | Authentication Type |
      | Role                |

  @stable
  Scenario: Verify "<tab_name>" tab appears after selecting Role filter
    When I click the Add Filter button
    And I check the "<tab_name>" filter checkbox
    Then the "<tab_name>" tab should be visible

    Examples:
      | tab_name            |
      | Authentication Type |
      | Role                |

  @AI-8057 @stable
  Scenario: Verify that user should be able to apply the "<authentication_type>" Authentication type filter
    When verify that "Authentication Type" filter should be displayed
    And I select "<authentication_type>" in authentication filter
    Then verify that "<authentication_type>" authentication type should be displayed in list

    Examples:
      | authentication_type |
      | Microsoft           |
      | Magic Link          |

  @AI-8057 @stable
  Scenario: Verify that No result found message should be displayed if authentication type is not found
    Then verify that "Authentication Type" filter should be displayed
    When I click on Authentication Type filter option
    And I enter "dsadad" in authentication type filter textbox
    Then verify that No results found message should be displayed after entering incorrect authentication type

  @AI-8057 @stable
  Scenario: Verify that user is able to clear the entered authentication search text
    When verify that "Authentication Type" filter should be displayed
    And I click on Authentication Type filter option
    And I enter "dsadad" in authentication type filter textbox
    And I click on close icon
    Then verify that text should be removed

  @AI-8020 @stable
  Scenario: Verify that Revenue Recovery - Accounts title should be displayed
    Then verify that "Revenue Recovery - Accounts" page title should be displayed

  @AI-8020 @stable
  Scenario: Verify that Revenue Recovery - Add a User title should be displayed
    And I click on Add users button
    Then verify that "Revenue Recovery - Add a User" page title should be displayed

  @AI-8020 @stable
  Scenario: Verify that Revenue Recovery - Edit User Account title should be displayed
    And I open the Edit modal for row 1
    Then verify that "Revenue Recovery - Edit User Account" page title should be displayed

  @AI-5825 @stable
  Scenario: Verify Last Sign-in filter has "<Date Filter>" date Picker component
    When verify that "Last Sign In" filter option is visible
    Then verify that I should see the "<Date Filter>" option after selecting "<option>"

    Examples:
      | Date Filter     | option       |
      | Last 7 Days     | last-7-days  |
      | Current Month   | this-month   |
      | Last Month      | last-month   |
      | Current Quarter | this-quarter |
      | Last Quarter    | last-quarter |
      | Custom Range    | custom       |

  @AI-8063 @stable
  Scenario: Verify that user is able to edit the bulk users
    When verify that in accounts tab user "bulkuserassign1@ailevate.com" should not be present
    And verify that in accounts tab user "bulkuserassign2@ailevate.com" should not be present
    And I click on Add users button
    And I enter email address "bulkuserassign1@ailevate.com"
    And I select the "Contributor" role from dropdown
    And I select the "Enabled" status from dropdown
    And I click on Add User button
    Then verify that "Successfully Added User" toast notification should be displayed
    When I click on Add users button
    And I enter email address "bulkuserassign2@ailevate.com"
    And I select the "Contributor" role from dropdown
    And I select the "Enabled" status from dropdown
    And I click on Add User button
    Then verify that "Successfully Added User" toast notification should be displayed
    When I click on select all button after applying filter "bulkuserassign"
    And I multi-select users by checkbox
    And I click on edit button from action menu
    And I select the "Viewer" role from dropdown
    And I select the "Enabled" status from dropdown
    And I click on save button from edit user modal
    Then verify that "User Accounts Updated" toast notification should be displayed

  @AI-8064 @stable
  Scenario: Verify I should be able to clear selected user Email role filter
    When I click on select all button after applying filter "bulkuserassign"
    And I click on clear all button to remove the email filter
    Then verify that all users should be displayed

  @AI-8062 @stable
  Scenario: Verify that user is able to remove the bulk users
    When I click on select all button after applying filter "bulkuserassign"
    And I multi-select users by checkbox
    And I click on delete button from action menu
    And I click on delete user button
    Then verify that "Users Deleted" toast notification should be displayed

  @AI-8061 @stable
  Scenario: Verify that user is able to apply the "<role>" filter
    When verify that Role filter should be displayed in the filter options
    And I click on Role filter option
    And I select "<role>" in role filter
    Then verify that "<role>" role should be displayed in list

    Examples:
      | role          |
      | Contributor   |
      | Administrator |
      | Viewer        |
      | No Access     |

  @AI-8061 @stable
  Scenario: Verify that No result found message should be displayed if role is not found
    When verify that Role filter should be displayed in the filter options
    And I click on Role filter option
    And I enter "dsadad" in role filter textbox
    Then verify that "No results found" message should be displayed after entering incorrect role

  @AI-8061 @stable
  Scenario: Verify that user is able to clear the entered role search text
    When verify that Role filter should be displayed in the filter options
    And I click on Role filter option
    And I enter "dsadad" in role filter textbox
    And I click on close icon
    Then verify that text should be removed from role filter textbox

  @AI-8733 @stable
  Scenario: Verify that default role should be assigend to new user
    When I apply the email filter with email "automationdefaultroletest@ailevatetest.onmicrosoft.com"
    Then verify that "Contributor" should be displayed into the list

  @stable
  Scenario: Verify that user should be able to download the csv file
    When I click the kabob menu
    And I click the export option
    Then the CSV export option should be visible
    When I click on csv option to download the file
    Then verify that column header should be present