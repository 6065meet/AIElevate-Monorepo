import { Before, Given, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import AuthenticationPage from 'cypress/e2e/pages/authenticationpage'
import UserManagmentPage from 'cypress/e2e/pages/usermanagementpage'
import LoginPage from '../../../pages/loginpage'
import MagicLinkPage from 'cypress/e2e/pages/authenticationmagiclinkpage'

const loginPage = new LoginPage()
const authenticationPage = new AuthenticationPage()
const usermanagmentPage = new UserManagmentPage()
const magicLinkPage = new MagicLinkPage()

Before({ tags: '@authenticationmicrosoftsignup' }, () => {
  // ensure no cached sessions are restored
  cy.then(Cypress.session.clearAllSavedSessions)
  cy.then(Cypress.session.clearCurrentSessionData)

  // optional extra hard reset
  cy.clearCookies()
  cy.clearLocalStorage()
  cy.clearAllSessionStorage()
})

Given('I created the session and logged into the system', () => {
  cy.session('microsoft-login-session', () => {
    loginPage.visit()
    loginPage.clickMicrosoftLoginButton()
    loginPage.loginWithMicrosoftEntraID()
  })
})

Then('verify that Sign up toggle button should be off', () => {
  authenticationPage.verifySignUpToggleDisabled()
})

When('I logged in with existing account', () => {
  loginPage.clickMicrosoftLoginButton()
  loginPage.loginWithExistingMicrosoftEntraID()
})

Then('verify that Sign up toggle button should be on', () => {
  authenticationPage.verifySignUpToggleEnabled()
})

Then('verify that url contains {string}', (url: string) => {
  authenticationPage.validateUrl(url)
})

Then('verify that in accounts tab user {string} should not be present', (email: string) => {
  usermanagmentPage.clickAccountsSection()
  usermanagmentPage.removeUserIfPresentInAccountsTab(email)
})

Then('I should see the Accounts section link', () => {
  usermanagmentPage.verifyAccountSectionLink()
})

Then('I enter the deep link {string}', (endPoint: string) => {
  authenticationPage.enterUrl(endPoint)
})

Given('I visit the login page', () => {
  loginPage.visit()
})

When('I logged into the system with enabled status account', () => {
  loginPage.clickMicrosoftLoginButton()
  loginPage.loginWithEnableStatusMicrosoftEntraID()
})

Then('verify that continue with Microsoft button should not be displayed', () => {
  loginPage.verifyMicrosoftLoginButtonShouldNotBeVisible()
})

When(
  'I click on save button from edit user modal to save the disabled status email {string}',
  (email: string) => {
    usermanagmentPage.clickOnSaveChangesButtonWithAPIIntercept(email)
  }
)

Then('I should see the Microsoft login button after changing the status', () => {
  loginPage.verifyMicrosoftButtonAfterWait()
})

When('verify that activate new account toggle should be on', () => {
  authenticationPage.clickOnActivateNewAccountToggleOn()
})

When('verify that magic link activate new account toggle should be off', () => {
  magicLinkPage.clickOnMagicLinkActivateNewAccountToggleOff()
})

When('verify that activate new account toggle should be off', () => {
  authenticationPage.clickOnActivateNewAccountToggleOff()
})
