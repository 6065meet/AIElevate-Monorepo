import { When, Then, Before, } from '@badeball/cypress-cucumber-preprocessor';
import type { DataTable } from '@badeball/cypress-cucumber-preprocessor';
import LoginPage from '../../../pages/loginpage';
import DashboardPage from '../../../pages/dashboardpage';
import UserManagmentPage from 'cypress/e2e/pages/usermanagementpage';
import { user } from '@/library-common-resources/schemas/users/user';

const loginPage = new LoginPage();
const usermanagmentPage = new UserManagmentPage();
const dashboardPage = new DashboardPage();


Before({ tags: '@usermanagement' }, () => {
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

Then('I should see the Accounts section link', () => {
  usermanagmentPage.verifyAccountsSectionVisible();
});

When('I click on the Accounts section link', () => {
  usermanagmentPage.clickAccountsSection();
});

Then('I should see the breadcrumb Accounts', () => {
  usermanagmentPage.verifyBreadcrumbVisible();
});

Then('I should see the Accounts title', () => {
  usermanagmentPage.verifyAccountsTitleVisible();
});

Then('I should see the instruction text on the page', () => {
  usermanagmentPage.verifyInstructionTextVisible();
});

Then('I should see the Add User button', () => {
  usermanagmentPage.verifyAddUserButtonVisible();
});

Then('I should see the Total Accounts tab', () => {
  usermanagmentPage.verifyTotalAccountsTabVisible();
});

Then('I should see the Previous button', () => {
  usermanagmentPage.verifyPreviousButtonVisible();
});

Then('I should see the Next button', () => {
  usermanagmentPage.verifyNextButtonVisible();
});

Then('I should see the sort indicator next to the Email column', () => {
  usermanagmentPage.verifySortIndicatorForEmail();
});

Then('I should see the sort indicator next to the Role column', () => {
  usermanagmentPage.verifySortIndicatorForRole();
});

Then('I should see the sort indicator next to the Last Sign-In column', () => {
  usermanagmentPage.verifySortIndicatorForLastSignIn();
});

Then('I should see the sort indicator next to the Authentication Type column', () => {
  usermanagmentPage.verifySortIndicatorForAuthType();
});

Then('the Previous button should be disabled on the first page', () => {
  usermanagmentPage.verifyPreviousButtonDisabledOnFirstPage();
});

When('I open the Rows dropdown', () => {
  usermanagmentPage.openRowsDropdown();
});

Then('I should see the following Rows options:', (dataTable: DataTable) => {
  const options = dataTable.rows().map(row => row[0]);
  usermanagmentPage.verifyRowsOptionsVisible(options);
});

When("I select {string} rows per page", (rows: string) => {
  usermanagmentPage.selectRowsPerPage(rows);
});

Then("the rows per page dropdown should show {string}", (value: string) => {
  usermanagmentPage.verifyRowsPerPageDropdown(value);
});

When('I click the Add Filter button', () => {
  usermanagmentPage.clickAddFilterButton();
});

Then('I should see the filter options:', (dataTable: DataTable) => {
  const expectedFilters = dataTable.raw().flat();
  usermanagmentPage.verifyFilterDialogVisible();
  usermanagmentPage.verifyFilterOptions(expectedFilters);
});

Then('I should see the Column Settings button', () => {
  usermanagmentPage.verifyColumnSettingsButtonVisible();
});

Then('I should see the column headers are sticky after scrolling', () => {
  usermanagmentPage.verifyColumnHeadersAreSticky();
});

Then('I should see the email column is non-empty and shows valid email addresses', () => {
  usermanagmentPage.verifyEmailColumnIsNonEmpty();
});

Then('I should see the checkbox at the start of row {int}', (rowIndex: number) => {
  usermanagmentPage.verifyCheckboxVisibility(rowIndex);
});

Then('I should see the checkbox is unchecked at the beginning of row {int}', (rowIndex: number) => {
  usermanagmentPage.verifyCheckboxUnchecked(rowIndex);
});

Then('I should see the checkbox gets checked after clicking it in row {int}', (rowIndex: number) => {
  usermanagmentPage.verifyCheckboxChecked(rowIndex);
});

Then('I should see the Select-All checkbox in the table header', () => {
  usermanagmentPage.verifyHeaderSelectAllCheckboxVisible();
});

Then('I should see that user with email {string} has role {string}',
  (email: string, expectedRole: string) => {
    cy.viewport(1280, 900);
    usermanagmentPage.verifyUserRole(email, expectedRole);
  }
);

Then('I should see a valid last sign-in date and time in row {int}', (rowIndex: number) => {
  usermanagmentPage.verifyLastSignInDateTime(rowIndex);
});

Then("the Edit option should be present in row {int} menu", (rowIndex: number) => {
  usermanagmentPage.openRowMenu(rowIndex);
  usermanagmentPage.verifyMenuItemVisible("Edit");
});

Then("the Delete option should be present in row {int} menu", (rowIndex: number) => {
  usermanagmentPage.openRowMenu(rowIndex);
  usermanagmentPage.verifyMenuItemVisible("Delete");
});

When("I open the Edit modal for row {int}", (rowIndex: number) => {
  usermanagmentPage.openRowMenu(rowIndex);
  usermanagmentPage.clickEdit();
});

Then("the modal title should be {string}", (expectedTitle: string) => {
  usermanagmentPage.verifyEditModalTitle(expectedTitle);
});

Then("the email field in the modal should be visible and have a value", () => {
  usermanagmentPage.verifyEmailFieldHasValue();
});

Then("the role field in the modal should be visible and have a value", () => {
  usermanagmentPage.verifyRoleFieldHasValue();
});

Then("the Save Changes button should be visible in the modal", () => {
  usermanagmentPage.verifySaveChangesButtonVisible();
});

When('I click on save button from edit user modal', () => {
  usermanagmentPage.clickOnSaveChangesButton();
});

Then('verify that email address textbox should be disabled', () => {
  usermanagmentPage.verifyDisabledEmailAddressTextbox();
});

Then('verify that modal should be closed', () => {
  usermanagmentPage.verifyFilterDialogClosed();
});

Then('the Cancel button should be visible in the modal', () => {
  usermanagmentPage.verifyCancelButtonVisible();
});

When('I click on cancel button from edit user modal', () => {
  usermanagmentPage.clickOnCancelButton();
});

Then('verify that {string} error message should be displayed below email address textbox', (message: string) => {
  usermanagmentPage.verifyEmailErrorMessage(message);
});

Then('the kabob menu should be visible', () => {
  usermanagmentPage.verifyKabobMenuVisible();
});

When('I click the kabob menu', () => {
  usermanagmentPage.clickKabobMenu();
});

Then('the export option should be visible', () => {
  usermanagmentPage.verifyExportOptionVisible();
});

When('I click on Add users button', () => {
  usermanagmentPage.clickAddUserButton();
});

When("I enter email address {string}", (emailAddressText: string) => {
  usermanagmentPage.enterEmailAddressInAddUserModal(emailAddressText);
});

When("I press TAB key", () => {
  cy.press(Cypress.Keyboard.Keys.TAB);
});

Then("I should see error under email address text box {string}", (duplicateEmailValidation: string) => {
  usermanagmentPage.verifyEmailAddressValidationInAddUserModal(duplicateEmailValidation);
});

When('I click the Column Settings button', () => {
  usermanagmentPage.clickColumnSettingsButton();
});

Then('the Column Settings options section should be visible', () => {
  usermanagmentPage.verifyColumnSettingsOptionsVisible();
});

Then('the Email option checkbox should be disabled', () => {
  usermanagmentPage.verifyEmailOptionIsDisabled();
});

Then('the Reset to Default button should be visible', () => {
  usermanagmentPage.verifyResetToDefaultButtonVisible();
});

Then('I should see the Add User modal', () => {
  usermanagmentPage.verifyAddUserModalVisible();
});

Then('I should see the Cancel button inside the modal', () => {
  usermanagmentPage.verifyCancelButtonInModalVisible();
});

When('I click on the Cancel button in the modal', () => {
  usermanagmentPage.clickCancelButtonInModal();
});

Then('the Add User modal should not be visible', () => {
  usermanagmentPage.verifyAddUserModalNotVisible();
});

When('I sort the Email column in {string} order', (order: 'ascending' | 'descending') => {
  const times = order === 'ascending' ? 1 : 2;
  usermanagmentPage.clickEmailHeaderToSort(times);
});

Then('the Email column should be sorted in {string} order', (order: 'ascending' | 'descending') => {
  const sortDirection = order === 'ascending' ? 'asc' : 'desc';
  usermanagmentPage.verifyEmailColumnSorted(sortDirection);
});

When("I multi-select users by checkbox", () => {
  usermanagmentPage.selectMultipleUser();
});

Then("I should see Action button", () => {
  usermanagmentPage.verifyActionButtonVisible();
});

Then("I should see selection counter with number of selected users next to Action button", () => {
  usermanagmentPage.verifyUserSelectionLabel();
});

When('I click Column Customization menu on Account List', () => {
  usermanagmentPage.clickAccountListKabobMenuButton();
});

When('I get Email Column width', () => {
  usermanagmentPage.getEmailColumnInitialWidth()
});

When('I hide {string} column visibility from the Column Customization menu', (coloumnCustomizationOption: string) => {
  usermanagmentPage.selectColoumnCustomizationOptions(coloumnCustomizationOption);
});

Then('The Email column width expands', () => {
  usermanagmentPage.verifyEmailColumnWidthExpanded();
});

When("I click on delete button from action menu", () => {
  usermanagmentPage.clickOnActionButton();
  usermanagmentPage.clickOnDeleteButtonFromActionMenu();
});

Then("I should see Delete Users modal with message {string}", (deleteMessage: string) => {
  usermanagmentPage.verifyDeleteUserMessage(deleteMessage);
});

Then("I should see the cancel button", () => {
  usermanagmentPage.verifyCancelButtonFromModal();
});

Then("I should see the delete user button", () => {
  usermanagmentPage.verifyDeleteUserButtonFromModal();
});

When('I click the export option', () => {
  usermanagmentPage.clickExportOption();
});

Then('the CSV export option should be visible', () => {
  usermanagmentPage.verifyCSVExportOptionVisible();
});

When("I select the {string} role from dropdown", (role: string) => {
  usermanagmentPage.selectRole(role);
});

When("I click on Add User button", () => {
  usermanagmentPage.clickOnAddUserModalButton();
});

Then("verify that {string} toast notification should be displayed", (message: string) => {
  usermanagmentPage.verifyCreateUserToastMessage(message);
});

When("I apply the email filter with email {string}", (email: string) => {
  usermanagmentPage.applyEmailFilter(email);
});

Then("verify that created user {string} should be displayed into the list", (email: string) => {
  usermanagmentPage.verifyEmailAddressForCreatedUser(email);
});

When("I click on delete user button", () => {
  usermanagmentPage.clickOnDeleteUserButtonFromModal();
});

Then("verify that No results found message should be displayed after entering deleted email address {string}", (email: string) => {
  usermanagmentPage.validateNoResultFoundMessageAfterEnteringDeletedEmailAddress(email);
});

When('I click on the Authentication Type dropdown', () => {
  usermanagmentPage.clickAuthTypeDropdown();
});

Then('the authentication options menu should be visible', () => {
  usermanagmentPage.verifyAuthOptionsVisible();
});

Then('I should see the Select All button', () => {
  usermanagmentPage.verifySelectAllVisible();
});

When('I click the Select All button', () => {
  usermanagmentPage.clickSelectAll();
});

When('I click the Clear All button', () => {
  usermanagmentPage.clickClearAll();
});

Then('the Microsoft and Magic Link checkboxes should be selected', () => {
  usermanagmentPage.verifyMicrosoftCheckboxChecked();
  usermanagmentPage.verifyMagicLinkCheckboxChecked();
});

Then('the Microsoft and Magic Link checkboxes should not be selected', () => {
  usermanagmentPage.verifyMicrosoftCheckboxUnchecked();
  usermanagmentPage.verifyMagicLinkCheckboxUnchecked();
});

When('I click on the Email dropdown', () => {
  usermanagmentPage.clickEmailDropdown();
});

Then('the Email Options section should be visible', () => {
  usermanagmentPage.verifyEmailOptionsSectionVisible();
});

Then('the Select All button should be visible', () => {
  usermanagmentPage.verifySelectAllVisible();
});

Then('the Clear All button should be visible', () => {
  usermanagmentPage.verifyClearAllVisible();
});

When('I click on Select All button', () => {
  usermanagmentPage.clickSelectAll();
});

When('I click on Clear All button', () => {
  usermanagmentPage.clickClearAll();
});

When('I check the {string} filter checkbox', (label: string) => {
  usermanagmentPage.checkFilter(label);
});

When('I uncheck the {string} filter checkbox', (label: string) => {
  usermanagmentPage.uncheckFilter(label);
});

Then('the {string} tab should be visible', (label: string) => {
  usermanagmentPage.verifyFilterTabVisible(label);
});

Then('the {string} tab should not be visible', (label: string) => {
  usermanagmentPage.verifyFilterTabNotVisible(label);
});

When('verify that {string} filter should be displayed', (filter: string) => {
  usermanagmentPage.verifyAuthenticationFilterVisible(filter);
});

When('I click on Authentication Type filter option', () => {
  usermanagmentPage.clickOnAuthenticactionTypeFilter();
});

When('I select {string} in authentication filter', (type: string) => {
  usermanagmentPage.applyAuthenticationFilter(type);
});

Then('verify that {string} authentication type should be displayed in list', () => {
  usermanagmentPage.verifyAuthenticationTypeInGrid();
});

When('I enter {string} in authentication type filter textbox', (type: string) => {
  usermanagmentPage.enterAuthenticationType(type);
});

Then('verify that No results found message should be displayed after entering incorrect authentication type', () => {
  usermanagmentPage.verifyNoResultFoundLabel();
});

When('I click on close icon', () => {
  usermanagmentPage.clickOnClearButton();
});

Then('verify that text should be removed', () => {
  usermanagmentPage.verifyTextRemovedFromTextbox();
});

When('verify that {string} filter option is visible', (filterOption: string) => {
  usermanagmentPage.verifyLastSignInFilterIsVisible(filterOption);
});

When('I click on select all button after applying filter {string}', (email: string)=> {
  usermanagmentPage.applyEmailFilterWithSelectAll(email);
});

When('I click on edit button from action menu', ()=> {
  usermanagmentPage.clickOnActionButton();
  usermanagmentPage.clickOnEditButtonFromActionMenu();
});

When("I click on clear all button to remove the email filter", ()=> {
  usermanagmentPage.clearAllEmailFilter();
});

Then('verify that all users should be displayed', ()=> {
  usermanagmentPage.verifyAllUsers();
});

Then('verify that Role filter should be displayed in the filter options', ()=> {
  usermanagmentPage.verifyRoleFilterVisible();
});

When('I click on Role filter option', ()=> {
  usermanagmentPage.clickOnRoleFilter();
}); 

When('I select {string} in role filter', (role: string)=> {
  usermanagmentPage.selectRoleInRoleFilter(role);
});

Then('verify that {string} role should be displayed in list', (role: string)=> {
  usermanagmentPage.verifyRoleInGrid(role);
});

When('I enter {string} in role filter textbox', (role: string)=> {
  usermanagmentPage.enterRoleType(role);
});

Then('verify that {string} message should be displayed after entering incorrect role', (message: string)=> { 
  usermanagmentPage.verifyNoResultFoundMessageForRoleFilter(message);
}); 

Then('verify that text should be removed from role filter textbox', ()=> {
  usermanagmentPage.verifyTextRemovedFromRoleTextbox();
});