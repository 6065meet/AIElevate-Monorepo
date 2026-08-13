import type { DataTable } from '@badeball/cypress-cucumber-preprocessor'
import { Before, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import UserManagmentPage from 'cypress/e2e/pages/usermanagementpage'
import DashboardPage from '../../../pages/dashboardpage'
import LoginPage from '../../../pages/loginpage'

const loginPage = new LoginPage()
const usermanagmentPage = new UserManagmentPage()
const dashboardPage = new DashboardPage()

Before({ tags: '@usermanagementrole' }, () => {
  cy.session('microsoft-login-session', () => {
    // ensure no cached sessions are restored
    cy.then(Cypress.session.clearAllSavedSessions)
    cy.then(Cypress.session.clearCurrentSessionData)

    // optional extra hard reset
    cy.clearCookies()
    cy.clearLocalStorage()
    cy.clearAllSessionStorage()
    loginPage.visit()
    loginPage.clickMicrosoftLoginButton()
    loginPage.loginWithMicrosoftEntraID()
    dashboardPage.verifyPageLoaded()
  })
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

When('I select email {string} from email dropdown', (email: string) => {
  usermanagmentPage.selectUserForRole(email)
})

When('I select the {string} from role dropdown', (role: string) => {
  usermanagmentPage.selectRoleForRolesPage(role)
})

When('I click on Add Role button', () => {
  usermanagmentPage.clickOnAddToRoleButton()
})

When('I click on accordion dropdown for the Contributor role', () => {
  usermanagmentPage.clickOnAccordionDropdown(3)
})

Then('verify that {string} user should be displayed into the list', (username: string) => {
  usermanagmentPage.verifyUserInList(username)
})

When('I click on {string} user from list', (username: string) => {
  usermanagmentPage.clickOnUserRoleFromList(username)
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

Then(
  'verify that removed user {string} should not be present into the list',
  (username: string) => {
    usermanagmentPage.verifyRemovedUserNotPresentInList(username)
  }
)

When('I enter the {string} in the search textbox', (email: string) => {
  usermanagmentPage.enterTextInEmailFilterTextbox(email)
})

Then('verify that only {string} should be displayed in the list', (email: string) => {
  usermanagmentPage.verifySearchSuggestion(email)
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
