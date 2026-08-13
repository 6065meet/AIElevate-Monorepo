import { Given, When, Then, Before } from '@badeball/cypress-cucumber-preprocessor';
import LoginPage from '../../../pages/loginpage';
import DashboardPage from '../../../pages/dashboardpage';
import ClaimsPage from 'cypress/e2e/pages/claimspage';

const loginPage = new LoginPage();
const claimsPage = new ClaimsPage();
const dashboardPage = new DashboardPage();

Before({ tags: '@claimsautomation' }, () => {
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

Given('I click on claims link', () => {
  claimsPage.clickOnClaimFlowLink();
});

Then('I should see the {string} page header', (pageTitle: string) => {
  claimsPage.verifyClaimsPage(pageTitle);
});

When('I apply filter for the ehr connection', () => {
  claimsPage.applyEhrConnectionFilter();
});

Then('verify that claims related to that ehr connection should be displayed', () => {
  claimsPage.verifyTotalClaimsCount();
});

When('I apply filter for the ehr connection {string}', (connectioName: string) => {
  claimsPage.applyEhrConnectionFilterWithName(connectioName);
});

When('I click on {string} after applying {string} filter', (claimId: string, claimFilter: string) => {
  claimsPage.applyClaimFilter(claimId, claimFilter);
  claimsPage.clickOnClaimId(claimId);
});

Then('verify that {string} should be displayed in claim interface', (claimId: string) => {
  claimsPage.verifyClaimIdInsideInterface(claimId);
});

Then('verify that patient ID {string} should be displayed in claim interface', (patientId: string) => {
  claimsPage.verifyPatientIdInsideInterface(patientId);
});

Then('each claim entry should display the total cost {string} of the treatment associated with that claim', (totalAmount: string) => {
  claimsPage.verifyTotalBilledAmountInsideInterface(totalAmount);
});

When('I enter the {string} in search textbox', (searchText: string) => {
  claimsPage.enterSearchText(searchText);
});

Then('verify that encounter id {string} should be displayed in list', (encounterId: string) => {
  claimsPage.verifyEncounterId(encounterId);
});

Then('verify that claim id {string} should be displayed in list', (claimId: string)=> {
  claimsPage.verifyClaimId(claimId);
});

Then('verify that patient id {string} should be displayed in list', (patientId: string)=> {
  claimsPage.verifyPatientId(patientId);
});

Then('verify that patient name {string} should be displayed in list', (patientName: string)=> {
  claimsPage.verifyPatientName(patientName);
});

Then('verify that payer {string} should be displayed in list', (payer: string)=> {
  claimsPage.verifyPayer(payer);
});

Then('verify that ehr status should be displayed in list', ()=> {
  claimsPage.verifyEhrStatus();
});

Then('verify that search textbox should be displayed', ()=> {
  claimsPage.verifySearchTextbox();
});

Then('verify that {string} search placeholder text should be displayed', (searchPlaceholder: string)=> {
  claimsPage.verifySearchPlaceholder(searchPlaceholder);
});

Then('verify that magnifying glass icon should be displayed', ()=> {
  claimsPage.verifyMagnifyingGlassIcon();
});
