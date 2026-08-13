import { When, Then, Before } from '@badeball/cypress-cucumber-preprocessor';
import LoginPage from '../../../pages/loginpage';
import AuthenticationPage from 'cypress/e2e/pages/authenticationpage';
import DashboardPage from '../../../pages/dashboardpage';

const loginPage = new LoginPage();
const authenticationPage = new AuthenticationPage();
const dashboardPage = new DashboardPage();

Before({ tags: '@authenticationstatus' }, () => {
  cy.session('microsoft-login-session', () => {
    // ensure no cached sessions are restored
    cy.then(Cypress.session.clearAllSavedSessions);
    cy.then(Cypress.session.clearCurrentSessionData);

    // optional extra hard reset
    cy.clearCookies();
    cy.clearLocalStorage();
    cy.clearAllSessionStorage();
    loginPage.visit();
    loginPage.clickMicrosoftLoginButton();
    loginPage.loginWithMicrosoftEntraID();
    dashboardPage.verifyPageLoaded();
  });
});

When('user click on Status link from authentication section', () => {
  authenticationPage.clickOnStatusLink();
});

Then('verify that {string} page should be opened', (pageHeader: string) => {
  authenticationPage.verifyStatusHeader(pageHeader);
});

Then('verify that user should see {string} path in my breadcrumb', (path: string) => {
  authenticationPage.verifyBreadCrumb(path);
});

Then("verify that {string} subtitle should be displayed", (subtitle: string) => {
  authenticationPage.verifySubTitle(subtitle);
});

Then('verify that {string} page title should be displayed', (title: string) => {
  authenticationPage.verifyStatusPageTitle(title);
});