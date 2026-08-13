import { When, Then, Before, After} from '@badeball/cypress-cucumber-preprocessor';
import LoginPage from '../../../pages/loginpage';
import DashboardPage from '../../../pages/dashboardpage';
import EhrConnectionPage from 'cypress/e2e/pages/ehrconnectionautomationpage';
import type { DataTable } from '@badeball/cypress-cucumber-preprocessor';

const loginPage = new LoginPage();
const ehrConnectionPage = new EhrConnectionPage();
const dashboardPage = new DashboardPage();

Before({ tags: '@ehrconnectionautomation' }, () => {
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

Then('I should see the EHR Connection section', () => {
  ehrConnectionPage.verifyEHRConnectionSectionVisible();
});

When('I click on the EHR Connection section link', () => {
  ehrConnectionPage.clickEHRConnectionSection();
});

Then('I should see the EHR Connection page title as {string}', (expectedTitle: string) => {
  ehrConnectionPage.verifyEHRConnectionUrl();
  ehrConnectionPage.verifyEHRConnectionTitle(expectedTitle);
});

Then('I should see the Create Organization button', () => {
  ehrConnectionPage.verifyCreateOrganizationButtonVisible();
});

Then('I should see the page instructions as {string}', (expectedText: string) => {
  ehrConnectionPage.verifyPageInstructions(expectedText);
});

When('I click on the Create Organization button', () => {
  ehrConnectionPage.clickCreateOrganizationButton();
});

Then('I should see the Create Organization dialog', () => {
  ehrConnectionPage.verifyCreateOrganizationDialogVisible();
});

Then('I should see the Create Organization dialog title as {string}', (expectedTitle: string) => {
  ehrConnectionPage.verifyCreateOrganizationDialogTitle(expectedTitle);
});

Then('I should see the Create Organization dialog description as {string}', (expectedDescription: string) => {
  ehrConnectionPage.verifyCreateOrganizationDialogDescription(expectedDescription);
});

Then('I should see the Cancel button in the Create Organization dialog', () => {
  ehrConnectionPage.verifyCancelButtonVisible();
});

Then('I should see the Next button in the Create Organization dialog', () => {
  ehrConnectionPage.verifyNextButtonVisible();
});

When('I click on the Transfer Frequency dropdown', () => {
  ehrConnectionPage.clickTransferFrequencyDropdown();
});

Then('I should see the following Transfer Frequency options:', (dataTable: DataTable) => {
  const expectedOptions = dataTable.raw().flat();
  ehrConnectionPage.verifyTransferFrequencyOptions(expectedOptions);
});

When('I enter a space in the Organization Name field', () => {
  ehrConnectionPage.enterInvalidOrganizationName();
});

Then('I should see the Organization Name error as {string}', (expectedMessage: string) => {
  ehrConnectionPage.verifyOrganizationNameError(expectedMessage);
});

When('I move focus to the Description field', () => {
  ehrConnectionPage.focusDescriptionField();
});

Then('verify that I am able to see all the orgnization list', () => {
  ehrConnectionPage.verifyListOfOrgnization();
});

When("I click the Rows Per Page selector", () => {
  ehrConnectionPage.clickRowsPerPageTrigger();
});

Then("I should see the Rows Per Page options list", () => {
  ehrConnectionPage.verifyListboxVisible();
});

When("I select {string} from the Rows Per Page options", (value: string) => {
  ehrConnectionPage.selectRowsPerPage(value);
});

Then("the Rows Per Page selector should display {string}", (value: string) => {
  ehrConnectionPage.verifySelectedValue(value);
});

Then("I should see the Rows Per Page selector", () => {
  ehrConnectionPage.verifyRowsPerPageSelectorVisible();
});

Then('verify that frequncy column should not be empty', () => {
  ehrConnectionPage.verifyFrequencyColumnNotEmpty();
});

Then('verify that last updated column should not be empty', () => {
  ehrConnectionPage.verifyLastUpdatedColumnNotEmpty();
});

When('I enter organization name {string}', (name: string) => {
  ehrConnectionPage.enterOrganizationName(name);
});

When('I enter description {string}', (desc: string) => {
  ehrConnectionPage.enterDescription(desc);
});

When('I select transfer frequency as {string}', (freq: string) => {
  ehrConnectionPage.selectTransferFrequency(freq);
});

When('I select start time as {string}', (time: string) => {
  ehrConnectionPage.selectStartTime(time);
});

When('I select admin {string}', (email: string) => {
  ehrConnectionPage.selectAdmin(email);
});

When('I select vendor as {string}', (vendor: string) => {
  ehrConnectionPage.selectVendor(vendor);
});

Then('the Next button in the Create Organization dialog should be enabled', () => {
  ehrConnectionPage.verifyNextButtonEnabled();
});

When('I click on the Next button in the Create Organization dialog', () => {
  ehrConnectionPage.clickNext();
});

Then('the Connect to EHR System dialog should be displayed', () => {
  ehrConnectionPage.verifyEhrDialogVisible();
});

When('I enter domain or IP address {string}', (ip: string) => {
  ehrConnectionPage.enterDomainOrIp(ip);
});

When('I enter port {string}', (port: string) => {
  ehrConnectionPage.enterPort(port);
});

When('I enter database name {string}', (dbName: string) => {
  ehrConnectionPage.enterDatabase(dbName);
});

When('I enter username {string}', (username: string) => {
  ehrConnectionPage.enterUsername(username);
});

When('I enter password for Create Organization', () => {
  ehrConnectionPage.enterPasswordFromEnv();
});

Then('I click on the Test Connection button', () => {
  ehrConnectionPage.clickTestConnection();
});

When('I click on the Back button in EHR dialog', () => {
  ehrConnectionPage.clickBack();
});

Then('the Test Connection button should be enabled', () => {
  ehrConnectionPage.verifyTestConnectionEnabled();
});

Then('I should see the "Connection Success" message', () => {
  ehrConnectionPage.verifyConnectionSuccess();
});

When('the Confirm dialog should be displayed', () => {
  ehrConnectionPage.verifyConfirmDialogVisible();
});

Then('I click on the Complete Setup button', () => {
  ehrConnectionPage.clickCompleteSetupButton();
});

Then('I should see the success toaster for organization creation', () => {
  ehrConnectionPage.verifySuccessToasterVisible();
});

Then('I should see error message {string}', (expectedMessage: string) => {
  ehrConnectionPage.verifyDuplicateOrganizationError(expectedMessage);
});

When('I open the actions menu for organization', () => {
  ehrConnectionPage.openActionsMenuFor();
});

When('I select the {string} action', (actionButton: string) => {
  ehrConnectionPage.selectDeleteAction(actionButton);
});

Then('I should see the Delete Organization dialog', () => {
  ehrConnectionPage.verifyDeleteOrganizationDialogVisible();
});

When('I confirm delete by clicking Next in the dialog', () => {
  ehrConnectionPage.confirmDeleteNext();
});

When('I click on cancel button', () => {
  ehrConnectionPage.clickCancelButton();
})

Then('the Delete Organization button should be disabled', () => {
  ehrConnectionPage.verifyDeleteButtonDisabled();
});

When('I type {string} in the confirmation field', (deleteText: string) => {
  ehrConnectionPage.enterDeleteConfirmationText(deleteText);
});

Then('the Delete Organization button should be enabled', () => {
  ehrConnectionPage.verifyDeleteButtonEnabled();
});

When('I click the Delete Organization button', () => {
  ehrConnectionPage.clickDeleteOrganizationButton();
});

Then('I should see a success toast', () => {
  ehrConnectionPage.verifyDeleteSuccessToast();
});

Then('verify that status column should not be empty', () => {
  ehrConnectionPage.verifyStatusColumnNotEmpty();
});

Then('verify that {string} has {string} assigned', (organization: string, status: string) => {
  ehrConnectionPage.assertOrgStatus(organization, status);
});

Then('verify connection status is displayed with a visual indicator', () => {
  ehrConnectionPage.verifyColorForHealthyStatus();
});

When('I click on orgnization name dropdown', () => {
  ehrConnectionPage.clickOnOrgDropdown();
});

When('I enter {string} in filter textbox', (orgName: string) => {
  ehrConnectionPage.enterOrgNameinFilterTextbox(orgName);
});

When('I select the filter organization', () => {
  ehrConnectionPage.clickOnCheckbox();
});

Then('verify that only {string} should be displayed in list', (orgName: string) => {
  ehrConnectionPage.verifyOrgNameInList(orgName);
});

Then('verify that {string} error message should be displayed', (errorMessage: string) => {
  ehrConnectionPage.verifyErrorMessage(errorMessage);
});

Then('verify that {string} error for invalid entry message should be displayed', (message: string) => {
  ehrConnectionPage.verifyInvalidDeleteErrorText(message);
});

When('I refresh the page', () => {
  ehrConnectionPage.refershPage();
});

When('I open the edit menu for {string} ehr connection', (connectionName: string)=> {
  ehrConnectionPage.clickOnEhrConnection(connectionName);
});

When('I open the test connection for {string} ehr connection', (connectionName: string)=> {
  ehrConnectionPage.openActionsMenuForTestConnection(connectionName);
});

After({tags: '@ehrconnectionautomation'}, ()=> {
  ehrConnectionPage.deleteEhrFromAPI();
}) 
