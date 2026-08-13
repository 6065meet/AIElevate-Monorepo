import {Then, Before } from '@badeball/cypress-cucumber-preprocessor';
import LoginPage from '../../../pages/loginpage';
import DashboardPage from '../../../pages/dashboardpage';
import ClaimsPage from 'cypress/e2e/pages/claimspage';

const loginPage = new LoginPage();
const claimsPage = new ClaimsPage();
const dashboardPage = new DashboardPage();

Before({ tags: '@claimsfetchautomation' }, () => {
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


Then('verify that claims related to that ehr connection should be displayed', () => {
  claimsPage.verifyTotalClaimsCount();
});