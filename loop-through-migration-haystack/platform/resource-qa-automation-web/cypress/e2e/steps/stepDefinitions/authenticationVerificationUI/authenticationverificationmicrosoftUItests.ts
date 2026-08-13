import { Before, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import AuthenticationPage from 'cypress/e2e/pages/authenticationpage'
import DashboardPage from '../../../pages/dashboardpage'
import LoginPage from '../../../pages/loginpage'

const loginPage = new LoginPage()
const authenticationPage = new AuthenticationPage()
const dashboardPage = new DashboardPage()

Before({ tags: '@authenticationmicrosoft' }, () => {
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

Then('verify that authentication tab should be displayed', () => {
  authenticationPage.verifyAuthenticationTab()
})

When('I click on expand button if it is visible', () => {})

When('I click on collapse button', () => {
  authenticationPage.clickOnCloseButton()
})

When('I click on open button', () => {
  authenticationPage.clickOnOpenButton()
})

Then('verify that Authentication menu should be opened', () => {
  authenticationPage.verifyAuthenticationOpen()
})

Then('verify that Authentication menu should be collapsed', () => {
  authenticationPage.verifyAuthenticationMenuCollapsed()
})

Then(
  'verify that {string} option should be displayed inside the authentication menu',
  (text: string) => {
    authenticationPage.verifyAuthenticationLinks(text)
  }
)

When('I click on Microsoft link from authentication section', () => {
  authenticationPage.clickOnMSLinkFromAuthenticationSection()
})

Then('verify that {string} title should be displayed in microsoft page', (title: string) => {
  authenticationPage.verifyMicrosoftPageTitle(title)
})

Then('verify that {string} content should be displayed', (content: string) => {
  authenticationPage.verifyContentOnMSPage(content)
})

Then('verify that status column should be displayed with {string} status', (status: string) => {
  authenticationPage.verifyStatus(status)
})

Then('verify that protocol column should be displayed with OAuth status', () => {
  authenticationPage.verifyProtocol()
})

Then('verify that save button should be displayed', () => {
  authenticationPage.verifySaveButtonShouldBeDisplayed()
})

Then('verify that save button should be disabled', () => {
  authenticationPage.verifyDisabledSaveButton()
})

When('I click on Sign-Up toggle button', () => {
  authenticationPage.clickOnSignUpToggle()
})

Then('verify that save button should be enabled', () => {
  authenticationPage.verifySaveButtonEnabled()
})

Then('verify that {string} card should be displayed', (cardName: string) => {
  authenticationPage.verifyCard(cardName)
})

Then('verify that {string} should be displayed in general card', (option: string) => {
  authenticationPage.verifyOptionInGeneralCard(option)
})

When('user enter {string} in search textbox', (search: string) => {
  authenticationPage.enterSearchText(search)
})

Then('verify that {string} tab should be displayed', (search: string) => {
  authenticationPage.verifySearchedTab(search)
})

Then('verify that {string} message should be displayed in tab section', (message: string) => {
  authenticationPage.verifyErrorMessage(message)
})

Then('verify that Trash icon should be disabled', () => {
  authenticationPage.verifyDisabledTrashIcon()
})

When('I enter {string} as a group name', (groupName: string) => {
  authenticationPage.enterGroupName(groupName)
})

Then('verify that trash icon should be enabled', () => {
  authenticationPage.verifyEnabledTrashIcon()
})

When('I select {string} from group role dropdown', (groupRole: string) => {
  authenticationPage.clickOnGroupRole(groupRole)
})

When('I remove the text from group name textbox', () => {
  authenticationPage.removeGroupNameFromTextbox()
})

When('I click on save button', () => {
  authenticationPage.clickOnSaveButton()
})

Then('verify that group with name {string}', (createdRoleText: string) => {
  authenticationPage.verifyCreatedGroupRoleText(createdRoleText)
})

When('I click on trash icon to remove the added role', () => {
  authenticationPage.clickOnTrashIcon()
})

When('I click on remove role button', () => {
  authenticationPage.clickOnRemoveButton()
})

Then(
  'verify that group role has been removed and {string} should not be displayed',
  (text: string) => {
    authenticationPage.verifyDeletedGroupRoleText(text)
  }
)

Then('verify that Add group button should be disabled', () => {
  authenticationPage.verifyDisableAddGroupButton()
})

Then('verify that Add group button should be enabled', () => {
  authenticationPage.verifyEnableAddGroupButton()
})

Then('verify that {string} toast message is displayed', (message: string) => {
  authenticationPage.verifyToastMessage(message)
})

When('verify that {string} pop up should be displayed', (title: string) => {
  authenticationPage.verifyTitleOfConfirmationModal(title)
})

Then('verify that Leave Anyway button should be displayed', () => {
  authenticationPage.verifyLeaveAnywayButton()
})

Then('verify that back button should be displayed', () => {
  authenticationPage.verifyBackButton()
})

Then('verify that cancel button should be displayed in remove role dialog', () => {
  authenticationPage.verifyCancelForRemoveRole()
})

Then('verify that back button should be displayed in Leave anyway dialog', () => {
  authenticationPage.verifyBackButtonForLeaveAnywayDialog()
})

Then('verify that group with name {string} should be there', (groupName: string) => {
  authenticationPage.verifyCreatedGroupRoleText(groupName)
})

When('I click on back button', () => {
  authenticationPage.clickOnBackButton()
})

When('I click on leave anyway button', () => {
  authenticationPage.clickOnLeaveAnywayButton()
})

When('I click on back button from leave anyway popup', () => {
  authenticationPage.clickBackButtonForLeaveAnywayDialog()
})

Then('verify that group with name {string} should not be there', (groupName: string) => {
  authenticationPage.verifyDeletedGroupRoleText(groupName)
})

When('I click on auto login toggle button to turn off', () => {
  authenticationPage.verifyAutoLoginToggleDisabled()
})

When('I click on auto login toggle button to turn on', () => {
  authenticationPage.verifyAutoLoginToggleEnabled()
})

Then('Then verify that {string} subtitle text should be displayed', (subTitle: string) => {
  authenticationPage.verifyConfigurationMSSubtitle(subTitle)
})

When('I click on grant access and validate button', () => {
  authenticationPage.clickOnGrantAccessAndValidateButton()
})

Then(
  'verify that {string} subtitle should be displayed in grant access section',
  (subtitle: string) => {
    authenticationPage.verifyConfigurationMSSubtitle(subtitle)
  }
)

Then('verify that {string} dialog title should be displayed', (title: string) => {
  authenticationPage.verifyGrantAccessDialogTitle(title)
})

Then('verify that validate button should be disabled', () => {
  authenticationPage.verifyDisableValidateButton()
})

When('I click on cancel button from dialog', () => {
  authenticationPage.clickOnCancelButton()
})

Then('verify that dialog should be closed', () => {
  authenticationPage.validateDialogClose()
})

When('I reload the page', () => {
  authenticationPage.reloadPage()
})

Then('verify that my search bar should reset', () => {
  authenticationPage.validateResetTextbox()
})

When('I click on Microsoft link from authentication section after search', () => {
  authenticationPage.clickOnMSLinkFromAuthenticationSection()
})

Then('verify that toggle should be turned on for sign up', () => {
  authenticationPage.verifySignUpToggleOn()
})

Then('verify that toggle should be turned on for auto login', () => {
  authenticationPage.verifyAutoLoginToggleOn()
})

Then('Verify that {string} role should be displayed in dropdown', (role: string) => {
  authenticationPage.verifyRoleOptions(role)
})

Then('verify that {string} remove group modal title should be displayed', (modalTitle: string) => {
  authenticationPage.verifyRemoveGroupModalHeader(modalTitle)
})

Then(
  'verify that {string} remove group modal subtitle should be displayed',
  (modalSubtitle: string) => {
    authenticationPage.verifyRemoveGroupModalSubTitle(modalSubtitle)
  }
)

Then('verify that remove role button should be displayed', () => {
  authenticationPage.verifyRemoveGroupModalButton()
})

Then('verify that {string} description should be displayed for default role', (desc: string) => {
  authenticationPage.verifyDefaultRoleDesc(desc)
})

Then(
  'Verify that {string} role option should be displayed in default role dropdown',
  (role: string) => {
    authenticationPage.verifyDefaultRoleOption(role)
  }
)

When('I click on {string} role option from default role', (role: string) => {
  authenticationPage.clickRoleFromDefault(role)
})

Then('verify that user should not be logged out of the application', () => {
  authenticationPage.verifySaveButtonShouldBeDisplayed()
})

When('user click on X icon to clear the search text', () => {
  authenticationPage.clickOnXIcon()
})

Then('verify that search text should be removed from textbox', () => {
  authenticationPage.verifyEmptySearchTextbox()
})

Then('verify that microsoft new account header {string} should be displayed', (header: string) => {
  authenticationPage.verifyMicrosoftNewAccountHeader(header)
})

Then('verify that microsoft new account desc {string} should be displayed', (desc: string) => {
  authenticationPage.verifyMicrosoftNewAccountDesc(desc)
})

Then('microsoft activate new account toggle should be displayed', () => {
  authenticationPage.verifyMicrosoftActivateNewAccountToggle()
})

When('I click on microsoft new account toggle to turn it on', () => {
  authenticationPage.clickOnMicrosoftToggleOn()
})

When('I click on microsoft new account toggle to turn it off', ()=> {
  authenticationPage.clickOnActivateNewAccountToggleOff()
})
