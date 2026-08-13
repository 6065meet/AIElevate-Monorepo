import type { DataTable } from '@badeball/cypress-cucumber-preprocessor'
import { Before, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import DashboardPage from '../../../pages/dashboardpage'
import LoginPage from '../../../pages/loginpage'
import UserManagmentPage from '../../../pages/usermanagementpage'

const loginPage = new LoginPage()
const usermanagmentPage = new UserManagmentPage()
const dashboardPage = new DashboardPage()

Before({ tags: '@usermanagementrole' }, () => {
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

When('I click on roles section link', () => {
  usermanagmentPage.clickOnRolesLink()
})

Then('verify that {string} page should be displayed', (rolesLabel: string) => {
  usermanagmentPage.verifyRolesPage(rolesLabel)
})

Then('verify that following roles should be displayed:', (dataTable: DataTable) => {
  const roleData = dataTable.hashes()
  const roleNames = roleData.map(row => row['Roles'])
  const roleDescriptions = roleData.map(row => row['Description'])

  usermanagmentPage.verifyRolesOptions(roleNames)
  usermanagmentPage.verifyRolesDescription(roleDescriptions)
})

Then('verify that each role in the list should not be an empty', () => {
  usermanagmentPage.verifyUserAssigned()
})

When('I click the accordion dropdown for the Administrator role', () => {
  usermanagmentPage.clickOnAccordionDropdown(2)
})

Then('I should see a list of users assigned to the Administrator role', () => {
  usermanagmentPage.verifyListOfAdminstratorUsers()
})

Then('verify that assigned user count should be match with expanded user list count', () => {
  usermanagmentPage.verifyUserAssignedCountWithList()
})

When('I click on assign role button', () => {
  usermanagmentPage.clickOnAssignRole()
})

When('I select email which is recently created from email dropdown', () => {
  usermanagmentPage.selectUserForRole()
})

When('I select the {string} from role dropdown', (role: string) => {
  usermanagmentPage.selectRoleForRolesPage(role)
})

When('I click on Add Role button', () => {
  usermanagmentPage.clickOnAddToRoleButton()
})

When('I click on accordion dropdown for the no access role', () => {
  usermanagmentPage.clickOnAccordionDropdown(5)
})

Then('verify that recently created user should be displayed into the list', () => {
  usermanagmentPage.verifyUserInList()
})

When('I click on recently created user from role list', () => {
  usermanagmentPage.clickOnUserRoleFromList()
})

Then('verify that remove users option should be displayed', () => {
  usermanagmentPage.verifyRemoveUserButton()
})

When('I click on remove user button', () => {
  usermanagmentPage.clickOnRemoveUserButton()
})

When('I click on remove user button from pop up', () => {
  usermanagmentPage.clickOnRemoveUserButtonFromPopup()
})

When('verify that {string} label should be displayed', (removeUserLabel: string) => {
  usermanagmentPage.verifyRemoveUserPopup(removeUserLabel)
})

Then('verify that remove users button should be displayed', () => {
  usermanagmentPage.verifyRemoveUserButtonInPopup()
})

Then('verify that cancel button should be displayed', () => {
  usermanagmentPage.verifyCancelButtonFromModal()
})

Then('verify that removed user should not be present into the list', () => {
  usermanagmentPage.verifyRemovedUserNotPresentInList()
})

When('I enter the recently created user in the role search textbox', () => {
  usermanagmentPage.enterTextInEmailFilterTextbox()
})

Then('verify that only recently created user should be displayed in the list', () => {
  usermanagmentPage.verifySearchSuggestion()
})

Then('verify that No result found message should be displayed', () => {
  usermanagmentPage.verifyNoResultFoundLabel()
})

Then('verify that add to role button should be disabled', () => {
  usermanagmentPage.verifyAddToRoleButtonIsDisabled()
})

Then('verify that add to role button should be enabled', () => {
  usermanagmentPage.verifyAddToRoleButtonIsEnabled()
})

Then('verify that {string} button should be displayed', (roleButton: string) => {
  usermanagmentPage.verfiyAddToRoleButtonText(roleButton)
})

Then('verify that a loading animation or indicator should be displayed', () => {
  usermanagmentPage.verfiyLoadingState()
})

When('I enter the {string} in the search textbox', (search: string) => {
  usermanagmentPage.enterInvalidTextInEmailFilterTextbox(search)
})
