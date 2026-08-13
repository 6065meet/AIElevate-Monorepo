import { Before, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import AuthenticationPage from '../../../pages/authenticationpage'
import DashboardPage from '../../../pages/dashboardpage'
import LoginPage from '../../../pages/loginpage'
import LoginWithEmailPage from '../../../pages/loginwithemailpage'

const loginPage = new LoginPage()
const authenticationPage = new AuthenticationPage()
const dashboardPage = new DashboardPage()
const loginWithEmailPage = new LoginWithEmailPage()

Before({ tags: '@authenticationstatus' }, () => {
  // ensure no cached sessions are restored
  cy.then(Cypress.session.clearAllSavedSessions)
  cy.then(Cypress.session.clearCurrentSessionData)

  // extra hard reset
  cy.clearCookies()
  cy.clearLocalStorage()
  cy.clearAllSessionStorage()
  cy.session('internal-login-session', () => {
    loginPage.visit()
    loginPage.clickContinueWithInternalLogin()
    loginPage.createUserAndEnterUserEmail()
    loginPage.clickInternalContinueWithEmail()
    dashboardPage.verifyPageLoaded()
  })
})

When('user click on Status link from authentication section', () => {
  authenticationPage.clickOnStatusLink()
})

Then('verify that {string} page should be opened', (pageHeader: string) => {
  authenticationPage.verifyStatusHeader(pageHeader)
})

Then('verify that user should see {string} path in my breadcrumb', (path: string) => {
  authenticationPage.verifyBreadCrumb(path)
})

Then('verify that {string} subtitle should be displayed', (subtitle: string) => {
  authenticationPage.verifySubTitle(subtitle)
})

Then('verify that {string} page title should be displayed', (title: string) => {
  authenticationPage.verifyStatusPageTitle(title)
})

Then('verify that {string} option should be displayed in status tab', (card: string) => {
  authenticationPage.verifyCardText(card)
})

Then(
  'verify that {string} protocol option should be displayed for {string} card',
  (protocol: string, card: string) => {
    authenticationPage.verifyCardProtocolText(protocol, card)
  }
)

When('I click on toggle button to turn off the Email option', () => {
  authenticationPage.clickOnEmailToggleOff()
})

When('I click on toggle button to turn off the Email option and disable button', () => {
  authenticationPage.clickOnEmailToggleOffAndDisableButton()
})

Then('{string} message should be displayed in popup', (message: string) => {
  authenticationPage.verifyDisableDialogSubtitle(message)
})

Then('Disable button should be displayed to disable the option', () => {
  authenticationPage.verifyDisableButton()
})

Then('Cancel button should be displayed to close the popup', () => {
  authenticationPage.verifyBackButton()
})

When('I click on disable button', () => {
  authenticationPage.clickOnDisableButton()
})

Then('verify that Magic link option should not be displayed', () => {
  authenticationPage.verifyMagicLinkShouldNotBeDisplayed()
})

Then('verify that Continue with email option should not be visible', () => {
  loginWithEmailPage.verifyContineWithEmailButtonShouldNotBePresent()
})

Then('verify that {string} should be displayed in status page', (label: string) => {
  authenticationPage.verifyMicrosoftCardText(label)
})

Then('verify that {string} disable pop up should be displayed', (title: string) => {
  authenticationPage.verifyTitleOfDisableModal(title)
})

When('I click on toggle button to turn off the Microsoft option', () => {
  authenticationPage.clickOnMicrosoftToggleOff()
})

When('I click on toggle button to turn on the Email option', () => {
  authenticationPage.clickOnEmailToggleOn()
})

When('I click on cancel button to close the pop up', () => {
  authenticationPage.clickOnBackButton()
})

Then('verify that pop up should be closed', () => {
  authenticationPage.verifyClosePopup()
})

Then('verify that {string} toast description should be displayed', (message: string) => {
  authenticationPage.verifyToastDesc(message)
})

When('I click on {string} card from status page', (cardName: string) => {
  authenticationPage.clickOnCard(cardName)
})

Then('verify that Microsoft page should not be opened', () => {
  authenticationPage.verifyMicrosoftPageNotOpen()
})

Then('verify that Magic Link page should not be opened', () => {
  authenticationPage.verifyMagicLinkPageNotOpen()
  authenticationPage.verifyMagicLinkPageNotOpen()
})

Then(
  'verify that {string} option should be displayed in status tab for magic link',
  (text: string) => {
    authenticationPage.verifyMagicLinkCardText(text)
  }
)
