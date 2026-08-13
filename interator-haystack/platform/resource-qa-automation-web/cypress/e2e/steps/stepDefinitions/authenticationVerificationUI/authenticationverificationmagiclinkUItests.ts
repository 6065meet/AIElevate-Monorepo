import { Before, When, Then } from '@badeball/cypress-cucumber-preprocessor'
import DashboardPage from '../../../pages/dashboardpage'
import LoginPage from '../../../pages/loginpage'
import MagicLinkPage from 'cypress/e2e/pages/authenticationmagiclinkpage'

const loginPage = new LoginPage()
const magicLinkPage = new MagicLinkPage()
const dashboardPage = new DashboardPage()

Before({ tags: '@authenticationmagiclink' }, () => {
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

When('I click on Magic link from authentication section', () => {
  magicLinkPage.clickOnMagicLink()
})

When('I click on {string} role from default role dropdown', (role: string) => {
  magicLinkPage.selectRoleFromDropdown(role)
})

Then(
  'verify that I should see the {string} role as selected in default magic role dropdown',
  (role: string) => {
    magicLinkPage.verifySelectedRole(role)
  }
)

Then('I see {string} card', (cardTitle: string) => {
  magicLinkPage.verifyDefaultRoleTitle(cardTitle)
})

Then('I should see text {string}', (desc: string) => {
  magicLinkPage.verifyDefaultRoleDesc(desc)
})

When('I remove the content from email subject field', () => {
  magicLinkPage.removeEmailSubjectText()
})

When('I click on X to remove the subject from email subject field', () => {
  magicLinkPage.clickOnXIcon()
})

Then(
  'verify that {string} error message should be displayed after clearing the email subject textbox',
  (message: string) => {
    magicLinkPage.verifyErrorMessage(message)
  }
)

Then('I see {string} email subject card', (card: string) => {
  magicLinkPage.verifyCardText(card)
})

Then('I should see text {string} below the Email subject header', (desc: string) => {
  magicLinkPage.verifyDesc(desc)
})

Then('input field with default value {string}', (defaultText: string) => {
  magicLinkPage.verifyDefaultText(defaultText)
})

When('I enter the {string} in email subject field', (text: string) => {
  magicLinkPage.enterEmailSubject(text)
})

When('I drag the slider', () => {
  magicLinkPage.dragSilder()
})

Then('verify that {string} expire time should be displayed into the textbox', (time: string) => {
  magicLinkPage.verifyExpireTime(time)
})

Then('I see {string} expiry card', (card: string) => {
  magicLinkPage.verifyExpiryCardText(card)
})

Then('I should see text {string} as expiry card description', (cardDesc: string) => {
  magicLinkPage.verifyDescForExpiryTime(cardDesc)
})

Then('verify that slider minimum mark is 5 mins', () => {
  magicLinkPage.verifyMinimumTimeLabel()
})

Then('verify that slider maximum mark is 24 hours', () => {
  magicLinkPage.verifyMaximumTimeLabel()
})

Then('verify that {string} page header title should be displayed', (header: string) => {
  magicLinkPage.verifyHeader(header)
})

Then('verify that {string} header description should be displayed', (desc: string) => {
  magicLinkPage.verifyPageDesc(desc)
})

Then('verify that protocol column should be displayed with Ailevate status', () => {
  magicLinkPage.verifyProtocol()
})

Then(
  'verify that magic link status column should be displayed with {string} status',
  (status: string) => {
    magicLinkPage.verifyStatus(status)
  }
)
