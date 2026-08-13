import { Given, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import LoginWithEmailPage from '../../../pages/loginwithemailpage'

const loginWithEmailPage = new LoginWithEmailPage()

// ---------- Background ----------
Given('I am on the Login page of Revenue Recovery application', () => {
  loginWithEmailPage.visit()
})

Then('I should see {string}', (message: string) => {
  loginWithEmailPage.verifyEnterEmailTextVisible(message)
})

When('I click on Go back button', () => {
  loginWithEmailPage.clickGoBackButton()
})

Then('I should see the Continue with Email button disabled', () => {
  loginWithEmailPage.verifyContinueWithEmailButtonDisabled()
})

When('I enter a valid email', () => {
  loginWithEmailPage.enterEmail('automation_user1@ailevatetest.onmicrosoft.com')
})

// ---------- Manual Code Entry Block ----------
When('I click on Enter code manually instead', () => {
  loginWithEmailPage.clickEnterCodeManually()
})

Then('I should see the text "Input your code below to login to your account."', () => {
  loginWithEmailPage.verifyInputYourCodeTextVisible()
})

Then('I should see a code input box', () => {
  loginWithEmailPage.verifyInputCodeBoxVisible()
})

Then('I should see the Continue button disabled on the code entry screen', () => {
  loginWithEmailPage.verifyDisabledContinueButtonVisible()
})

// ---------- Magic Link Sent Block ----------
When('I click on Continue with Email button from login page', () => {
  loginWithEmailPage.clickContinueWithEmailFromLoginPage()
})

When('I click on Continue with Email button', () => {
  loginWithEmailPage.clickOnContinueWithEmailButton()
})

Then('I should see the {string} header', (header: string) => {
  loginWithEmailPage.verifyCheckYourEmailHeaderVisible(header)
})

Then('I should see an email icon', () => {
  loginWithEmailPage.verifyEmailIconVisible()
})

Then('I should see the text "We\'ve emailed a temporary login link to:"', () => {
  loginWithEmailPage.verifyLinkSentTextVisible()
})

Then('I should see a bold email displayed', () => {
  loginWithEmailPage.verifyEmailBoldVisible()
})

Then('I should see instruction to click the email link', () => {
  loginWithEmailPage.verifyClickLinkInstructionVisible()
})

When('I enter an invalid email', () => {
  loginWithEmailPage.enterEmail(loginWithEmailPage.getInvalidEmail())
})

Then('I should see an error message for invalid email', () => {
  loginWithEmailPage.verifyInvalidEmailErrorVisible()
})

// ---------- Back to Login Navigation ----------
When('I click on Back to Login button', () => {
  loginWithEmailPage.clickBackToLogin()
})

Then('I should be redirected to the login page', () => {
  cy.url().should('include', 'ailevate.com')
})

Then('I should see Continue with email button', () => {
  loginWithEmailPage.verifyContineWithEmailButtonShouldBePresent()
})

When('I enter the {string} code', (code: string) => {
  loginWithEmailPage.enterCode(code)
})

Then('verify that {string} error code message should be displayed', (message: string) => {
  loginWithEmailPage.verifyErrorMessageForInvalidCode(message)
})

Then('verify that continue button should be enabled', () => {
  loginWithEmailPage.verifyEnabledContinueButtonVisible()
})

Then('I press ENTER key', () => {
  loginWithEmailPage.pressEnterKey()
})

Then('verify that code box should be empty', () => {
  loginWithEmailPage.verifyEmptyCodeBox()
})

When('I enter the url {string}', (url: string) => {
  loginWithEmailPage.enterurl(url)
})

When('verify that {string} link expired text should be displayed', (text: string) => {
  loginWithEmailPage.verifyLinkExpiredText(text)
})

When('I click on Back to Login button from expiry card', () => {})
