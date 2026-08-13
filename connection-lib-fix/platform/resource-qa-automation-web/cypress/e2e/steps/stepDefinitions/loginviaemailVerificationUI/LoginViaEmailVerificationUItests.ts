import { Given, When, Then } from '@badeball/cypress-cucumber-preprocessor';
import LoginWithEmailPage from '../../../pages/loginwithemailpage';

const loginWithEmailPage = new LoginWithEmailPage();

// ---------- Background ----------
Given('I am on the Login page of Revenue Recovery application', () => {
  loginWithEmailPage.visit();
});

// ---------- Login Screen Verification ----------
When('I see authentication methods available', () => {
});

Then('I should see "Continue with email" method', () => {
  loginWithEmailPage.verifyContinueWithEmailButtonEnabled();
});

Then('I should see the Ailevate brand logo', () => {
  loginWithEmailPage.verifyBrandLogoVisible();
});

Then('I should see the title "Revenue Recovery"', () => {
  loginWithEmailPage.verifyRevenueRecoveryTitleVisible();
});

Then('I should see "Enter your email to receive your login link."', () => {
  loginWithEmailPage.verifyEnterEmailTextVisible();
});

Then('I should see a "Go Back" button', () => {
  loginWithEmailPage.verifyGoBackButtonVisible();
});

Then('I should see the "Continue with Email" button disabled', () => {
  loginWithEmailPage.verifyContinueWithEmailButtonDisabled();
});

When('I enter a valid email', () => {
  loginWithEmailPage.enterEmail('test@gmail.com');
});

Then('I should see the "Continue with Email" button enabled', () => {
  loginWithEmailPage.verifyContinueWithEmailButtonEnabled();
});

// ---------- Manual Code Entry Block ----------
When('I click on "Enter code manually instead"', () => {
  loginWithEmailPage.clickEnterCodeManually();
});

Then('I should see the text "Input your code below to login to your account."', () => {
  loginWithEmailPage.verifyInputYourCodeTextVisible();
});

Then('I should see a code input box', () => {
  loginWithEmailPage.verifyInputCodeBoxVisible();
});

Then('I should see the "Continue" button', () => {
  loginWithEmailPage.verifyContinueButtonVisible();
});

Then('I should see the "Continue" button disabled on the code entry screen', () => {
  loginWithEmailPage.verifyDisabledContinueButtonVisible();
});

// ---------- Magic Link Sent Block ----------
When('I click on "Continue with Email"', () => {
  loginWithEmailPage.clickContinueWithEmail();
});

Then('I should see the "Check your Email" header', () => {
  loginWithEmailPage.verifyCheckYourEmailHeaderVisible();
});

Then('I should see an email icon', () => {
  loginWithEmailPage.verifyEmailIconVisible();
});

Then('I should see the text "We\'ve emailed a temporary login link to:"', () => {
  loginWithEmailPage.verifyLinkSentTextVisible();
});

Then('I should see a bold email displayed', () => {
  loginWithEmailPage.verifyEmailBoldVisible();
});

Then('I should see instruction to click the email link', () => {
  loginWithEmailPage.verifyClickLinkInstructionVisible();
});

Then('I should see an option to "Enter code manually instead"', () => {
  loginWithEmailPage.verifyEnterCodeManuallyVisible();
});

Then('I should see a "Back to Login" option', () => {
  loginWithEmailPage.verifyBackToLoginVisible();
});

When('I enter an invalid email', () => {
  loginWithEmailPage.enterEmail(loginWithEmailPage.getInvalidEmail());
});

Then('I should see an error message for invalid email', () => {
  loginWithEmailPage.verifyInvalidEmailErrorVisible();
});

// ---------- Back to Login Navigation ----------
When('I click on "Back to Login"', () => {
  loginWithEmailPage.clickBackToLogin();
});

Then('I should be redirected to the login page', () => {
  cy.url().should('include', 'ailevate.com');
});


