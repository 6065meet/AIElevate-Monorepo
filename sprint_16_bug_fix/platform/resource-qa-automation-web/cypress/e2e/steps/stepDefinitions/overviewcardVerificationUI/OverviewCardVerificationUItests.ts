import { Given, When, Then, Before, } from '@badeball/cypress-cucumber-preprocessor';
import LoginPage from '../../../pages/loginpage';
import OverviewCardPage from '../../../pages/overviewcardpage';
import DashboardPage from '../../../pages/dashboardpage';

const loginPage = new LoginPage();
const overviewCardPage = new OverviewCardPage();
const dashboardPage = new DashboardPage();

Before({ tags: '@overviewcard' }, () => {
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

Then('I should see the Total Claims Resolved section', () => {
  overviewCardPage.verifyTotalClaimsResolvedSectionOnlyVisible();
});

Then('I should see the Manual Resolution text', () => {
  overviewCardPage.verifyManualResolutionVisible();
});

Then('I should see the AI Resolution text', () => {
  overviewCardPage.verifyAIResolutionVisible();
});

Then('I should see the AI Success Rate section', () => {
  overviewCardPage.verifyAISuccessRateSectionOnlyVisible();
});

Then('I should see the AI Success Rate chart', () => {
  overviewCardPage.verifyAISuccessRateChartVisible();
});

Then('I should see the Revenue Potential section', () => {
  overviewCardPage.verifyRevenuePotentialSectionVisible();
});

Then('I should see the Enable Full Automation button', () => {
  overviewCardPage.verifyEnableFullAutomationButtonVisible();
});

Then('I should see the Revenue Potential data section', () => {
  overviewCardPage.verifyRevenuePotentialDataSectionVisible();
});

Then('I should see the Write-off Ratio section', () => {
  overviewCardPage.verifyWriteOffRatioSectionVisible();
});

Then('I should see the Write-off Ratio graph', () => {
  overviewCardPage.verifyWriteOffRatioGraphVisible();
});

Then('I should see the AI and Manual icons for the Write-off Ratio graph', () => {
  overviewCardPage.verifyAILegendLabelVisible();
  overviewCardPage.verifyManualLegendLabelVisible();
});
