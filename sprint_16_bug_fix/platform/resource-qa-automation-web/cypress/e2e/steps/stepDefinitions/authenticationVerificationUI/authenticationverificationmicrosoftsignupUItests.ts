import {When, Then, Before, Given,After} from '@badeball/cypress-cucumber-preprocessor';
import LoginPage from '../../../pages/loginpage';
import AuthenticationPage from 'cypress/e2e/pages/authenticationpage';
import UserManagmentPage from 'cypress/e2e/pages/usermanagementpage';

const loginPage = new LoginPage();
const authenticationPage = new AuthenticationPage();
const usermanagmentPage = new UserManagmentPage();

Before({ tags: '@authenticationmicrosoftsignup' },() => {
  // ensure no cached sessions are restored
  cy.then(Cypress.session.clearAllSavedSessions);
  cy.then(Cypress.session.clearCurrentSessionData);

  // optional extra hard reset
  cy.clearCookies();
  cy.clearLocalStorage();
  cy.clearAllSessionStorage();
});

Given('I created the session and logged into the system', ()=> {
    cy.session('microsoft-login-session', () => {
    loginPage.visit();
    loginPage.clickMicrosoftLoginButton();
    loginPage.loginWithMicrosoftEntraID();
  });
});

Then('verify that Sign up toggle button should be off', ()=> {
    authenticationPage.verifySignUpToggleDisabled();
});

When('I logged in with existing account', ()=> {
  loginPage.clickMicrosoftLoginButton();
  loginPage.loginWithExistingMicrosoftEntraID();
});

Then('verify that Sign up toggle button should be on', ()=> {
    authenticationPage.verifySignUpToggleEnabled();
});

Then('verify that url contains {string}', (url: string)=> {
  authenticationPage.validateUrl(url);
});

Then('verify that in accounts tab user {string} should not be present',(email: string)=> {
  usermanagmentPage.clickAccountsSection();
  usermanagmentPage.removeUserIfPresentInAccountsTab(email);
});