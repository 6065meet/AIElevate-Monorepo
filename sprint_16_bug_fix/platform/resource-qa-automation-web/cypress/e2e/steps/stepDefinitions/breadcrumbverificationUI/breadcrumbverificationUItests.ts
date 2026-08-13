import { Given, When, Then, Before } from '@badeball/cypress-cucumber-preprocessor';
import LoginPage from '../../../pages/loginpage';
import DashboardPage from '../../../pages/dashboardpage';
import BreadcrumbPage from '../../../pages/breadcrumbpage';

const loginPage = new LoginPage();
const dashboardPage = new DashboardPage();
const breadcrumbPage = new BreadcrumbPage();

Before({ tags: '@breadcrumb' }, () => {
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

Then('the breadcrumb should be visible', () => {
  breadcrumbPage.verifyBreadcrumbVisible();
});

Then('the breadcrumb should remain sticky after I scroll to bottom', () => {
  breadcrumbPage.verifyBreadcrumbVisibleafterscroll();
});

When('I click on the Configuration button', () => {
  breadcrumbPage.clickConfiguration();
});

When('I click on the Magic Link option', () => {
  breadcrumbPage.clickMagicLink();
});

When('I minimize the screen', () => {
  breadcrumbPage.minimizeScreen();
});

When('I hover over the breadcrumb ellipses', () => {
  breadcrumbPage.hoverOverEllipses();
});

Then('the tooltip message should be shown', () => {
  breadcrumbPage.verifyTooltipShown();
});

Then('the breadcrumb should be truncated', () => {
  breadcrumbPage.verifyBreadcrumbTruncated();
});

When('I click on the breadcrumb ellipses', () => {
  breadcrumbPage.hoverOverEllipses();
});

Then('the truncated page names should be shown', () => {
  breadcrumbPage.verifyTruncatedPagesShown();
});
