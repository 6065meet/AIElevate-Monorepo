import type { DataTable } from '@badeball/cypress-cucumber-preprocessor'
import { Before, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import DashboardPage from '../../../pages/dashboardpage'
import LoginPage from '../../../pages/loginpage'
import UserManagmentPage from '../../../pages/usermanagementpage'

const loginPage = new LoginPage()
const usermanagmentPage = new UserManagmentPage()
const dashboardPage = new DashboardPage()

Before({ tags: '@usermanagement' }, () => {
  cy.session(
    'internal-login-session',
    () => {
      loginPage.visit()
      loginPage.clickContinueWithInternalLogin()
      loginPage.createUserAndEnterUserEmail()
      loginPage.clickInternalContinueWithEmail()
      dashboardPage.verifyPageLoaded()
    },
    {
      // User Management specs share the `internal-login-session` cache with
      // other internal-login features. Validate the restored session before
      // every scenario so Cypress rebuilds it if a prior spec left us at `/`,
      // the auth cookie expired, or the app failed to redirect to Dashboard.
      validate() {
        dashboardPage.visit()
        cy.url().should('include', '/dashboard')
      }
    }
  )
})

When('I click on the Accounts section link', () => {
  usermanagmentPage.clickAccountsSection()
})

Then('I should see the breadcrumb Accounts', () => {
  usermanagmentPage.verifyBreadcrumbVisible()
})

Then('I should see the Accounts title', () => {
  usermanagmentPage.verifyAccountsTitleVisible()
})

Then('I should see the instruction text on the page', () => {
  usermanagmentPage.verifyInstructionTextVisible()
})

Then('I should see the Total Accounts tab', () => {
  usermanagmentPage.verifyTotalAccountsTabVisible()
})

Then('I should see the Accounts DataGrid record count', () => {
  usermanagmentPage.verifyAccountsDataGridRecordCountVisible()
})

Then('I should see account rows in the Accounts DataGrid', () => {
  usermanagmentPage.verifyAccountsDataGridRowsVisible()
})

Then('I should see the sort indicator next to the Email column', () => {
  usermanagmentPage.verifySortIndicatorForEmail()
})

Then('I should see the sort indicator next to the Role column', () => {
  usermanagmentPage.verifySortIndicatorForRole()
})

Then('I should see the sort indicator next to the Last Sign-In column', () => {
  usermanagmentPage.verifySortIndicatorForLastSignIn()
})

Then('I should see the sort indicator next to the Authentication Type column', () => {
  usermanagmentPage.verifySortIndicatorForAuthType()
})

When('I click the Add Filter button', () => {
  usermanagmentPage.clickAddFilterButton()
})

Then('I should see the filter options:', (dataTable: DataTable) => {
  const expectedFilters = dataTable.raw().flat()
  usermanagmentPage.verifyFilterOptions(expectedFilters)
})

Then('I should see the Column Settings button', () => {
  usermanagmentPage.verifyColumnSettingsButtonVisible()
})

Then('I should see the column headers are sticky after scrolling', () => {
  usermanagmentPage.verifyColumnHeadersAreSticky()
})

Then('I should see the email column is non-empty and shows valid email addresses', () => {
  usermanagmentPage.verifyEmailColumnIsNonEmpty()
})

Then('I should see the checkbox at the start of row {int}', (rowIndex: number) => {
  usermanagmentPage.verifyCheckboxVisibility(rowIndex)
})

Then('I should see the checkbox is unchecked at the beginning of row {int}', (rowIndex: number) => {
  usermanagmentPage.verifyCheckboxUnchecked(rowIndex)
})

Then(
  'I should see the checkbox gets checked after clicking it in row {int}',
  (rowIndex: number) => {
    usermanagmentPage.verifyCheckboxChecked(rowIndex)
  }
)

Then('I should see the Select-All checkbox in the table header', () => {
  usermanagmentPage.verifyHeaderSelectAllCheckboxVisible()
})

Then('user should see that it has role {string}', (expectedRole: string) => {
  cy.viewport(1280, 900)
  usermanagmentPage.verifyUserRole(expectedRole)
})

Then('I should see a valid last sign-in date and time', () => {
  usermanagmentPage.verifyLastSignInDateTime()
})

When('I open the Edit modal for row {int}', (rowIndex: string) => {
  usermanagmentPage.openEditModalForRow(rowIndex)
})

Then('the modal title should be {string}', (expectedTitle: string) => {
  usermanagmentPage.verifyEditModalTitle(expectedTitle)
})

Then('the email field in the modal should be visible and have a value', () => {
  usermanagmentPage.verifyEmailFieldHasValue()
})

Then('the role field in the modal should be visible and have a value', () => {
  usermanagmentPage.verifyRoleFieldHasValue()
})

When('I click on save button from edit user modal', () => {
  usermanagmentPage.clickOnSaveChangesButton()
})

Then('verify that email address textbox should be disabled', () => {
  usermanagmentPage.verifyDisabledEmailAddressTextbox()
})

Then('verify that modal should be closed', () => {
  usermanagmentPage.verifyFilterDialogClosed()
})

When('I click on cancel button from edit user modal', () => {
  usermanagmentPage.clickOnCancelButton()
})

Then(
  'verify that {string} error message should be displayed below email address textbox',
  (message: string) => {
    usermanagmentPage.verifyEmailErrorMessage(message)
  }
)

When('I click the kabob menu', () => {
  usermanagmentPage.clickKabobMenu()
})

When('I click on Add users button', () => {
  usermanagmentPage.clickAddUserButton()
})

When('I enter email address {string}', (emailAddressText: string) => {
  usermanagmentPage.enterEmailAddressInAddUserModal(emailAddressText)
})

When('I press TAB key', () => {
  usermanagmentPage.pressTabKey()
})

Then(
  'I should see error under email address text box {string}',
  (duplicateEmailValidation: string) => {
    usermanagmentPage.verifyEmailAddressValidationInAddUserModal(duplicateEmailValidation)
  }
)

When('I click the Column Settings button', () => {
  usermanagmentPage.clickColumnSettingsButton()
})

Then('the Column Settings options section should be visible', () => {
  usermanagmentPage.verifyColumnSettingsOptionsVisible()
})

When('I click on the Cancel button in the modal', () => {
  usermanagmentPage.clickCancelButtonInModal()
})

Then('the Add User modal should not be visible', () => {
  usermanagmentPage.verifyAddUserModalNotVisible()
})

When('I sort the Email column in {string} order', (order: 'ascending' | 'descending') => {
  const times = order === 'ascending' ? 0 : 1
  usermanagmentPage.clickEmailHeaderToSort(times)
})

Then('the Email column should be sorted in {string} order', (order: 'ascending' | 'descending') => {
  const sortDirection = order === 'ascending' ? 'asc' : 'desc'
  usermanagmentPage.verifyEmailColumnSorted(sortDirection)
})

When('I multi-select users by checkbox', () => {
  usermanagmentPage.selectMultipleUser()
})

Then('I should see Action button', () => {
  usermanagmentPage.verifyActionButtonVisible()
})

Then('I should see selection counter with number of selected users next to Action button', () => {
  usermanagmentPage.verifyUserSelectionLabel()
})

When('I click on delete button from action menu', () => {
  usermanagmentPage.clickOnActionButton()
  usermanagmentPage.clickOnDeleteButtonFromActionMenu()
})

Then('I should see Delete Users modal with message {string}', (deleteMessage: string) => {
  usermanagmentPage.verifyDeleteUserMessage(deleteMessage)
})

Then('I should see the cancel button', () => {
  usermanagmentPage.verifyCancelButtonFromModal()
})

When('I click the export option', () => {
  usermanagmentPage.clickExportOption()
})

Then('the CSV export option should be visible', () => {
  usermanagmentPage.verifyCSVExportOptionVisible()
})

When('I select the {string} role from dropdown', (role: string) => {
  usermanagmentPage.selectRole(role)
})

When('I select the {string} status from dropdown', (status: string) => {
  usermanagmentPage.selectStatus(status)
})

When('I click on Add User button', () => {
  usermanagmentPage.clickOnAddUserModalButton()
})

Then('verify that {string} toast notification should be displayed', (message: string) => {
  usermanagmentPage.verifyToastMessage(message)
})

When('I apply the admin email filter', () => {
  usermanagmentPage.applyAdminEmailFilterWithUser()
})

When('I apply the user 2 email filter', () => {
  usermanagmentPage.applyUser2EmailFilterWithUser()
})

Then('verify that created user should be displayed into the list', () => {
  usermanagmentPage.verifyEmailAddressForCreatedUser()
})

When('I click on delete user button', () => {
  usermanagmentPage.clickOnDeleteUserButtonFromModal()
})

Then(
  'verify that No results found message should be displayed after entering deleted email address {string}',
  (email: string) => {
    usermanagmentPage.validateNoResultFoundMessage(email)
  }
)

When('I click on the Authentication Type dropdown', () => {
  usermanagmentPage.clickAuthTypeDropdown()
})

When('I click the Select All button', () => {
  usermanagmentPage.clickSelectAll()
})

When('I click the Clear All button', () => {
  usermanagmentPage.clickClearAll()
})

Then('the Microsoft and Magic Link checkboxes should be selected', () => {
  usermanagmentPage.verifyMicrosoftCheckboxChecked()
  usermanagmentPage.verifyMagicLinkCheckboxChecked()
})

Then('the Microsoft and Magic Link checkboxes should not be selected', () => {
  usermanagmentPage.verifyMicrosoftCheckboxUnchecked()
  usermanagmentPage.verifyMagicLinkCheckboxUnchecked()
})

When('I click on Select All button', () => {
  usermanagmentPage.clickSelectAll()
})

When('I click on Clear All button', () => {
  usermanagmentPage.clickClearAll()
})

When('I check the {string} filter checkbox', (label: string) => {
  usermanagmentPage.checkFilter(label)
})

When('I uncheck the {string} filter checkbox', (label: string) => {
  usermanagmentPage.uncheckFilter(label)
})

Then('the {string} tab should be visible', (label: string) => {
  usermanagmentPage.verifyFilterTabVisible(label)
})

Then('the {string} tab should not be visible', (label: string) => {
  usermanagmentPage.verifyFilterTabNotVisible(label)
})

When('verify that {string} filter should be displayed', (filter: string) => {
  usermanagmentPage.verifyAuthenticationFilterVisible(filter)
})

When('I click on Authentication Type filter option', () => {
  usermanagmentPage.clickOnAuthenticactionTypeFilter()
})

When('I select {string} in authentication filter', (type: string) => {
  usermanagmentPage.clickOnAuthenticactionTypeFilter()
  usermanagmentPage.applyAuthenticationFilter(type)
})

Then('verify that {string} authentication type should be displayed in list', (option: string) => {
  usermanagmentPage.verifyAuthenticationTypeInGrid(option)
})

When('I enter {string} in authentication type filter textbox', (type: string) => {
  usermanagmentPage.enterAuthenticationType(type)
})

Then(
  'verify that No results found message should be displayed after entering incorrect authentication type',
  () => {
    usermanagmentPage.verifyNoResultFoundLabel()
  }
)

When('I click on close icon', () => {
  usermanagmentPage.clickOnClearButton()
})

Then('verify that text should be removed', () => {
  usermanagmentPage.verifyTextRemovedFromTextbox()
})

When('verify that {string} filter option is visible', (filterOption: string) => {
  usermanagmentPage.verifyLastSignInFilterIsVisible(filterOption)
})

When('I click on select all button after applying filter {string}', (email: string) => {
  usermanagmentPage.applyEmailFilterWithSelectAll(email)
})

When('I click on edit button from action menu', () => {
  usermanagmentPage.clickOnActionButton()
  usermanagmentPage.clickOnEditButtonFromActionMenu()
})

When('I click on clear all button to remove the email filter', () => {
  usermanagmentPage.clearAllEmailFilter()
})

Then('verify that all users should be displayed', () => {
  usermanagmentPage.verifyAllUsers()
})

Then('verify that Role filter should be displayed in the filter options', () => {
  usermanagmentPage.verifyRoleFilterVisible()
})

When('I click on Role filter option', () => {
  usermanagmentPage.clickOnRoleFilter()
})

When('I select {string} in role filter', (role: string) => {
  usermanagmentPage.selectRoleInRoleFilter(role)
})

Then('verify that {string} role should be displayed in list', (role: string) => {
  usermanagmentPage.verifyRoleInGrid(role)
})

When('I enter {string} in role filter textbox', (role: string) => {
  usermanagmentPage.enterRoleType(role)
})

Then(
  'verify that {string} message should be displayed after entering incorrect role',
  (message: string) => {
    usermanagmentPage.verifyNoResultFoundMessageForRoleFilter(message)
  }
)

Then('verify that text should be removed from role filter textbox', () => {
  usermanagmentPage.verifyTextRemovedFromRoleTextbox()
})

Then(
  'verify that I should see the {string} option after selecting {string}',
  (option: string, key: string) => {
    usermanagmentPage.clickOnLastSignInFilter()
    usermanagmentPage.verifyLastSignInOption(option, key)
  }
)

Then('the status field in the modal should be visible and have a value', () => {
  usermanagmentPage.verifyStatusFieldHasValue()
})

Then('verify that {string} status should be displayed in list', (status: string) => {
  usermanagmentPage.verifyStatus(status)
})

When('I click on csv option to download the file', () => {
  usermanagmentPage.clickOnCSVOption()
})

Then('verify that column header should be present', () => {
  usermanagmentPage.verifyCSVDownloadFile()
})

When('user create an account and assign the {string} role', (role: string) => {
  loginPage.createInternalUser(`role_${role}`)
})

When('user apply the email filter with recently created user', () => {
  usermanagmentPage.applyEmailFilterWithInternalCreatedUser()
})

When('I enter email address with recently created user', () => {
  usermanagmentPage.enterDuplicateEmail()
})

When('I enter email address with random alphabets', () => {
  usermanagmentPage.enterEmailWithRandomAlphabets()
})

When(
  'user create an account with {string} and assign the {string} role',
  (prefix: string, role: string) => {
    loginPage.createInternalUser(`role_${role}`, prefix)
  }
)
