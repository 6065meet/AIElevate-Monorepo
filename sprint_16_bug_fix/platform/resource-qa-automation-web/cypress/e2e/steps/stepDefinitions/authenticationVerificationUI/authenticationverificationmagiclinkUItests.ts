import { When, Then, Before } from '@badeball/cypress-cucumber-preprocessor';
import LoginPage from '../../../pages/loginpage';
import AuthenticationPage from 'cypress/e2e/pages/authenticationpage';
import DashboardPage from '../../../pages/dashboardpage';

const loginPage = new LoginPage();
const authenticationPage = new AuthenticationPage();
const dashboardPage = new DashboardPage();

Before({ tags: '@authenticationmagiclink' }, () => {
  // ensure no cached sessions are restored
  cy.then(Cypress.session.clearAllSavedSessions);
  cy.then(Cypress.session.clearCurrentSessionData);

  // optional extra hard reset
  cy.clearCookies();
  cy.clearLocalStorage();
  cy.clearAllSessionStorage();
  cy.session('microsoft-login-session', () => {
    loginPage.visit();
    loginPage.clickMicrosoftLoginButton();
    loginPage.loginWithMicrosoftEntraID();
    dashboardPage.verifyPageLoaded();
  });
});

When('I click on Magic link from authentication section', () => {
  authenticationPage.clickOnMagicLink();
});