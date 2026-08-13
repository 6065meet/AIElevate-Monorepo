import { Given, When, Then, Before } from '@badeball/cypress-cucumber-preprocessor';
import LoginPage from '../../../pages/loginpage';
import DashboardPage from '../../../pages/dashboardpage';
import ClaimsPage from 'cypress/e2e/pages/claimspage';
import { claim } from '@/library-common-resources/schemas/claims/claim';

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

Then('verify that claim id {string} should be displayed in list', (claimId: string) => {
  claimsPage.verifyClaimId(claimId);
});

Then('verify that patient id {string} should be displayed in list', (patientId: string) => {
  claimsPage.verifyPatientId(patientId);
});

Then('verify that patient name {string} should be displayed in list', (patientName: string) => {
  claimsPage.verifyPatientName(patientName);
});

Then('verify that payer {string} should be displayed in list', (payer: string) => {
  claimsPage.verifyPayer(payer);
});

Then('verify that ehr status should be displayed in list', () => {
  claimsPage.verifyEhrStatus();
});

Then('verify that search textbox should be displayed', () => {
  claimsPage.verifySearchTextbox();
});

Then('verify that {string} search placeholder text should be displayed', (searchPlaceholder: string) => {
  claimsPage.verifySearchPlaceholder(searchPlaceholder);
});

Then('verify that magnifying glass icon should be displayed', () => {
  claimsPage.verifyMagnifyingGlassIcon();
});

Then('verify that X icon should be displayed', () => {
  claimsPage.verifyXIconInSearchTextbox();
});

When('I click on X icon', () => {
  claimsPage.clickOnXIcon();
});

Then('verify that claims search textbox should be empty', () => {
  claimsPage.verifyEmptySearchTextbox();
});

Then('verify that {string} error message should be displayed while no claims are present', (message: string) => {
  claimsPage.verifyNoClaimsMessage(message);
});

When('I click claim id sort indicator once', () => {
  claimsPage.clickOnClaimIdSortIndicator();
});

Then('verify that Sort order should be ascending for that column', () => {
  claimsPage.verifySortClaimId('asc');
});

When('I click claim id sort indicator twice', () => {
  claimsPage.clickOnClaimIdSortIndicator();
  cy.wait(500); // wait for sort animation
  claimsPage.clickOnClaimIdSortIndicator();
});

Then('verify that Sort order should be descending for that column', () => {
  claimsPage.verifySortClaimId('desc');
});

Then('verify that sort order should reset for that column', () => {
  claimsPage.verifySortingReset();
});

When('I refresh the claims page', ()=> {
  claimsPage.refershPage();
});

Then('verify that sort does not reset', ()=> {
  claimsPage.verifyUrlAfterSorting();
});

Then('verify that default sorting order is last updated', ()=> {
  claimsPage.verifyDefaultSorting();
});

Then('verify that each eligible claim should display the Potential Revenue value column', ()=> {
  claimsPage.verifyPotentialRevenue();
});

When('I click on claim {string}', (claimId: string) => {
    claimsPage.clickOnClaimId(claimId);
});

When('I click on X icon to close the claim detail page', ()=> {
  claimsPage.clickOnCloseIconToCloseClaimView();
});

Then('verify that I should return to the same scroll position and claim {string} should be displayed', (claimId: string)=> {
  claimsPage.verifyScrollPoisition(claimId);
})