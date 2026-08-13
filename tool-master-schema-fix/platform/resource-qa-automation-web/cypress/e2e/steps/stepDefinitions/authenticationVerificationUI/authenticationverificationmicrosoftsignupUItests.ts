import { Before, Given, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import MagicLinkPage from '../../../pages/authenticationmagiclinkpage'
import AuthenticationPage from '../../../pages/authenticationpage'
import DashboardPage from '../../../pages/dashboardpage'
import LoginPage from '../../../pages/loginpage'
import UserManagmentPage from '../../../pages/usermanagementpage'

const loginPage = new LoginPage()
const authenticationPage = new AuthenticationPage()
const usermanagmentPage = new UserManagmentPage()
const magicLinkPage = new MagicLinkPage()
const dashboardPage = new DashboardPage()

Before({ tags: '@authenticationmicrosoftsignup' }, () => {
  // ensure no cached sessions are restored
  cy.then(Cypress.session.clearAllSavedSessions)
  cy.then(Cypress.session.clearCurrentSessionData)

  // extra hard reset
  cy.clearCookies()
  cy.clearLocalStorage()
  cy.clearAllSessionStorage()
})

Given('user logged into the system with internal user', () => {
  loginPage.visit()
  loginPage.clickContinueWithInternalLogin()
  loginPage.createUserAndEnterUserEmail()
  loginPage.clickInternalContinueWithEmail()
  dashboardPage.verifyPageLoaded()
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

Then('verify that url should not be contains {string}', (url: string) => {
  authenticationPage.validateUrlShouldNotInclude(url)
})

Then('verify that in accounts tab user should not be present', () => {
  usermanagmentPage.clickAccountsSection()
  usermanagmentPage.removeUserIfPresentInAccountsTab()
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

When('I search with email {string}', (email: string) => {
  usermanagmentPage.searchWithEmail(email)
})
