import getEnvConfig from '../../config';
const config = getEnvConfig(Cypress.env('env') || 'test');

class UserManagmentPage {
    private accountsSectionLink: string;
    private breadcrumbAccounts: string;
    private accountsTitle: string;
    private instructionText: string;
    private addUserButton: string;
    private totalAccountsTab: string;
    private previousButton: string;
    private nextButton: string;
    private sortIndicatorEmail: string;
    private sortIndicatorRole: string;
    private sortIndicatorLastSignIn: string;
    private sortIndicatorAuthType: string;
    private sortIndicatorStatus: string;
    private rowsButton: string;
    private rowsListbox: string;
    private rowsOption: string;
    private pagerDescription: string;
    private emailColumnHeader: string;
    private addFilterButton: string;
    private filterDialog: string;
    private filterLabels: string;
    private columnSettingsButton: string;
    private columnSettingsOptionsSection: string;
    private columnHeadersRow: string;
    private emailColumn: string;
    private headerSelectAllCheckbox: string;
    private kabobMenuButton: string;
    private exportOptionSelector: string;
    private lastSignInCell: (rowIndex: number) => string;
    private statusSelector = (rowIndex: number) =>
        `[row-index="${rowIndex - 1}"] [col-id="status"]`;

    private menuButtonSelector = (rowIndex: number) =>
        `[row-index="${rowIndex - 1}"] [col-id="actions"] button[aria-label="Menu"]`;

    private menuItemSelector = (label: string) =>
        `div[role="menuitem"]:contains("${label}")`;
    private checkboxSelector: string;
    private addUserModal: string;
    private cancelAddUserButton: string;
    private emailAddressTextbox: string;
    private scrollableContainer: string;
    private emailAddressValidationText: string;
    private resetToDefaultButton: string;
    private emailCheckbox: string;
    private AccountListCheckboxClass: string;
    private EmailListCellClass: string;
    private actionButton: string;
    private userSelectionLabel: string;
    private coloumnCustomizationMenu: string;
    private coloumnCustomizationOptions: (option: string) => string;
    private initialWidth: number;
    private deleteButtonFromActionMenu: string;
    private deleteMessageLabel: string;
    private cancelButtonForDeleteModal: string;
    private deleteUserButton: string;
    private csvExportOption: string;
    private accountListRows: string;
    private AccountListEmails: string;
    private userRoleSelection: string;
    private roleSelector = (role: string) =>
        `div[data-selection-mode="single"] div:has(div:contains("${role}"))`;
    private addUserModalButton: string;
    private successUserLabel: string;
    private emailFilter: string;
    private emailFilterTextbox: string;
    private emailFilterCheckbox: (email: string) => string;
    private emailFilterAccountCheckbox: string;
    private noResultFoundLabel: string;
    private bodyTag: string;
    private authTypeDropdown: string;
    private authOptionsMenu: string;
    private selectAllButton: string;
    private clearAllButton: string;
    private microsoftCheckbox: string;
    private magicLinkCheckbox: string;
    private emailDropdownButton: string;
    private emailOptionsSection: string;
    private selectAllTestId: string;
    private clearAllTestId: string;
    private statusButton: string;
    private statusOptionsSection: string;
    private statusCheckboxes: string;
    private rolesLink: string;
    private rolesHeaderLabel: string;
    private rolesName: string;
    private rolesDesc: string;
    private userAssigned: string;
    private rowsForRoles: string;
    private parentRow: string;
    private accordianDropdown: (rowIndex: number) => string;
    private listOfAdminstratorUser: string;
    private assignRoleButton: string;
    private userEmailRoleSection: string;
    private addToRoleButton: string;
    private removeUserButton: string;
    private removeUserPopUpLabel: string;
    private removeUserPopupButton: string;
    private emailFilterText = (email: string): string =>
        `div[aria-label="${email}"]`;
    private noResultFoundFilterLabel: string;
    private addSpecificRoleButtonText: (buttonText: string) => string;
    private loadingState: string;
    private adminUserAssignedCount: string;
    private saveButton: string;
    private cancelButton: string;
    private emailErrorMessage: string;
    private authenticationTypeFilter: string;
    private filterOption: (option: string) => string;
    private authenticationSearchTextbox: string;
    private authenticationCheckbox: string;
    private authenticationTypeGrid: string;
    private clearButton: string;

    constructor() {
        this.accountsSectionLink = 'a[href="/config/accounts"]';
        this.breadcrumbAccounts = 'span.font-normal.text-foreground';
        this.accountsTitle = 'h1.scroll-m-20.text-2xl';
        this.instructionText = 'p[data-testid="page-instructions"]';
        this.addUserButton = 'a[href="/config/accounts/add"]';
        this.totalAccountsTab = 'span:contains("Total Accounts")';
        this.previousButton = 'button:has(span:contains("Previous"))';
        this.nextButton = 'button:has(span:contains("Next"))';
        this.sortIndicatorEmail = 'div.ag-header-cell-label:has(span[data-ref="eText"]:contains("Email")) span[data-ref="eSortIndicator"]';
        this.sortIndicatorRole = 'div.ag-header-cell-label:has(span[data-ref="eText"]:contains("Role")) span[data-ref="eSortIndicator"]';
        this.sortIndicatorLastSignIn = 'div.ag-header-cell-label:has(span[data-ref="eText"]:contains("Last Sign-In")) span[data-ref="eSortIndicator"]';
        this.sortIndicatorAuthType = 'div.ag-header-cell-label:has(span[data-ref="eText"]:contains("Authentication Type")) span[data-ref="eSortIndicator"]';
        this.sortIndicatorStatus = 'div.ag-header-cell-label:has(span[data-ref="eText"]:contains("Status")) span[data-ref="eSortIndicator"]';
        this.rowsButton = 'button[data-testid="fancy-data-table-page-size-trigger"]';
        this.rowsListbox = 'div[role="dialog"] [role="listbox"]';
        this.rowsOption = '[role="option"]';
        this.pagerDescription = 'div > span[data-testid="fancy-data-table-page-description"]';
        this.emailColumnHeader = 'div.ag-header-cell[col-id="email"]';
        this.addFilterButton = 'button[aria-label="Add Filter"]';
        this.filterDialog = 'section[role="dialog"]';
        this.filterLabels = `${this.filterDialog} label`;
        this.columnSettingsButton = 'button:has(span.sr-only:contains("Column Settings"))';
        this.columnSettingsOptionsSection = 'section[role="dialog"] div[data-testid="column-item-email"]';
        this.scrollableContainer = 'div.ag-body-horizontal-scroll-viewport';
        this.columnHeadersRow = 'div.ag-header-row.ag-header-row-column';
        this.emailColumn = 'div[role="gridcell"][col-id="email"]';
        this.headerSelectAllCheckbox = 'div.ag-header-row div.ag-wrapper.ag-checkbox-input-wrapper[data-ref="eWrapper"]';
        this.kabobMenuButton = 'div.flex.gap-2 > button[aria-label="Menu"]';
        this.exportOptionSelector = '[data-testid="accounts-universal-menu"] div[role="menuitem"]';
        this.checkboxSelector = 'div[role="row"][row-index="0"] div[role="gridcell"][col-id="ag-Grid-SelectionColumn"] div.ag-wrapper.ag-checkbox-input-wrapper[data-ref="eWrapper"]';
        this.lastSignInCell = (rowIndex: number) =>
            `div[role="row"][row-index="${rowIndex}"] div[col-id="lastSignIn"]`;
        this.addUserModal = 'div:has(div:contains("Add a User")) section[role="dialog"]';
        this.emailAddressTextbox = 'section[role="dialog"] input#email';
        this.emailAddressValidationText = 'section[role="dialog"] span[slot="errorMessage"]';
        this.resetToDefaultButton = 'section[role="dialog"] button:has(span:contains("Reset to Default"))';
        this.cancelAddUserButton = 'button[aria-label="Cancel"]';
        this.emailCheckbox = 'section[role="dialog"] label[data-disabled="true"]:has(input[disabled][type="checkbox"]) input[disabled][type="checkbox"]';
        this.AccountListCheckboxClass = 'ag-checkbox-input';
        this.EmailListCellClass = 'ag-cell-value';
        this.actionButton = 'button:has(span:contains("Actions"))';
        this.userSelectionLabel = 'div.flex-wrap span.text-sm.font-medium';
        this.coloumnCustomizationMenu = 'button[data-size="icon"]:has(span:contains("Column Settings"))';
        this.coloumnCustomizationOptions = (option: string) => `div[dir="ltr"] label[data-react-aria-pressable="true"]:contains("${option}")`;
        this.deleteButtonFromActionMenu = 'div[data-key="react-aria-3"]';
        this.deleteMessageLabel = 'div.py-4.font-medium';
        this.cancelButtonForDeleteModal = 'div.flex-col-reverse button[data-variant="outline"]';
        this.deleteUserButton = 'div.flex-col-reverse button[data-variant="destructive"]';
        this.csvExportOption = 'div[role="menuitem"]:contains("CSV")';
        this.accountListRows = 'div.ag-center-cols-container div[role="row"]';
        this.AccountListEmails = 'div.ag-center-cols-container div[role="row"] > div[role="gridcell"][col-id="email"]';
        this.userRoleSelection = 'section[role="dialog"] button[aria-haspopup="listbox"]';
        this.addUserModalButton = 'section[role="dialog"] button:has(span:contains("Add User"))';
        this.successUserLabel = 'div.text-left > div:nth-child(1)';
        this.emailFilter = 'button[data-testid="basic-picker--button"] span:contains("Email")';
        this.emailFilterTextbox = 'input[data-control-type="search"]';
        this.emailFilterCheckbox = (email: string) => `div[aria-label="${email}"] div.text-current`;
        this.noResultFoundLabel = 'div.p-4.text-center.text-muted-foreground';
        this.bodyTag = 'body';
        this.authTypeDropdown = 'button[data-testid="basic-picker--button"] span:contains("Authentication Type")';
        this.authOptionsMenu = 'section[role="dialog"]';
        this.selectAllButton = '[data-testid="select-all-button"]';
        this.clearAllButton = '[data-testid="clear-all-button"]';
        this.microsoftCheckbox = 'div[role="row"][aria-label="Microsoft"] input[type="checkbox"]';
        this.magicLinkCheckbox = 'div[role="row"][aria-label="Magic Link"] input[type="checkbox"]';
        this.emailDropdownButton = 'button:has(span:contains("Email"))';
        this.emailOptionsSection = 'section[role="dialog"][aria-labelledby]';
        this.statusButton = 'button:has(span.text-foreground:contains("Status"))';
        this.statusOptionsSection = 'section[role="dialog"][aria-labelledby]';
        this.statusCheckboxes = 'section[role="dialog"] div.jolly-GridListItem input[type="checkbox"]';
        this.rolesLink = 'a[href="/config/roles"]';
        this.rolesHeaderLabel = '#main-content-outlet-wrapper h1';
        this.rolesName = 'span.ag-group-value';
        this.rolesDesc = 'div[col-id="description"][role="gridcell"]';
        this.userAssigned = 'div[col-id="usersAssigned"][role="gridcell"]';
        this.rowsForRoles = 'div.ag-center-cols-container div[role="row"]';
        this.parentRow = 'div[role="row"]';
        this.listOfAdminstratorUser = 'div[col-id="users"][role="gridcell"]';
        this.assignRoleButton = 'button:has(span:contains("Assign Role"))';
        this.userEmailRoleSection = 'section[aria-label="Assign Role to Users"] div[data-testid="basic-picker--container"]';
        this.addToRoleButton = 'button[aria-label="Add to Role"]';
        this.accordianDropdown = (rowIndex: number) =>
            `div[aria-rowindex="${rowIndex}"] span.ag-icon-tree-closed`;
        this.removeUserButton = 'button[aria-label="Remove Users"]';
        this.removeUserPopupButton = 'section[role="dialog"] button:contains("Remove User")';
        this.removeUserPopUpLabel = 'div h2[slot="title"]';
        this.noResultFoundFilterLabel = 'div.flex-1 div.text-muted-foreground';
        this.addSpecificRoleButtonText = (buttonText: string) => `button[aria-label="Add to Role"] span:contains("${buttonText}")`;
        this.loadingState = 'div[data-testid="loading-animation"]';
        this.emailFilterAccountCheckbox = 'div.text-current';
        this.adminUserAssignedCount = 'div[row-id="0"] div[col-id="usersAssigned"]';
        this.saveButton = 'button > span:contains("Save Changes")';
        this.cancelButton = 'button[aria-label="Cancel"]';
        this.emailErrorMessage = 'span[slot="errorMessage"]';
        this.authenticationTypeFilter = 'button[data-testid="basic-picker--button"] > span:contains("Authentication Type")';
        this.filterOption =(option: string) => `${this.filterDialog} label:contains("${option}")`;
        this.authenticationSearchTextbox = 'input[placeholder="Authentication Type"]';
        this.authenticationCheckbox = 'div[role="gridcell"] label[slot="selection"]';
        this.authenticationTypeGrid = 'div[aria-label="Microsoft"]';
        this.clearButton = 'button[aria-label="Clear input"]';
    }

    verifyAccountsSectionVisible() {
        cy.get(this.accountsSectionLink).should('be.visible');
    }

    getCheckboxSelector(rowIndex: number): string {
        return `div[role="row"][row-index="${rowIndex}"] div[role="gridcell"][col-id="ag-Grid-SelectionColumn"] input[type="checkbox"]`;
    }

    getEmailSelector(rowIndex: number): string {
        return `div[role="row"][row-index="${rowIndex}"] div[role="gridcell"][col-id="email"]`;
    }

    clickAccountsSection() {
        cy.get(this.accountsSectionLink).click();
    }

    verifyBreadcrumbVisible() {
        cy.get(this.breadcrumbAccounts).contains('Accounts').should('be.visible');
    }

    verifyAccountsTitleVisible() {
        cy.get(this.accountsTitle).contains('Accounts').should('be.visible');
    }

    verifyInstructionTextVisible() {
        cy.get(this.instructionText).should('be.visible');
    }

    verifyAddUserButtonVisible() {
        cy.get(this.addUserButton).should('be.visible');
    }

    verifyTotalAccountsTabVisible() {
        cy.get(this.totalAccountsTab).scrollIntoView().should('be.visible');
    }

    verifyPreviousButtonVisible() {
        cy.get(this.previousButton).scrollIntoView().should('be.visible');
    }

    verifyPreviousButtonDisabledOnFirstPage() {
        cy.get(this.previousButton).scrollIntoView().should('have.attr', 'data-disabled', 'true').and('be.visible');
    }

    verifyNextButtonVisible() {
        cy.get(this.nextButton).scrollIntoView().should('be.visible');
    }

    clickAddUserButton() {
        cy.get(this.addUserButton).click();
    }

    clickTotalAccountsTab() {
        cy.get(this.totalAccountsTab).click();
    }

    clickPreviousButton() {
        cy.get(this.previousButton).click();
    }

    clickNextButton() {
        cy.get(this.nextButton).click();
    }

    verifySortIndicatorForEmail() {
        cy.get(this.sortIndicatorEmail).should('be.visible');
    }

    verifySortIndicatorForRole() {
        cy.get(this.sortIndicatorRole).should('be.visible');
    }

    verifySortIndicatorForLastSignIn() {
        cy.get(this.sortIndicatorLastSignIn).should('be.visible');
    }

    verifySortIndicatorForAuthType() {
        cy.get(this.sortIndicatorAuthType).should('be.visible');
    }

    verifySortIndicatorForStatus() {
        cy.get(this.sortIndicatorStatus).scrollIntoView().should('be.visible');
    }

    openRowsDropdown() {
        cy.get(this.pagerDescription).should('be.visible');
        cy.get(this.rowsButton, { timeout: 15000 })
            .should('exist')
            .scrollIntoView({ offset: { top: -100, left: 0 } })
            .should(($btn) => {
                // visibility check AFTER scroll
                expect($btn).to.be.visible;
                expect($btn).not.to.be.disabled;
            })
            .then(($btn) => {
                cy.wrap($btn)
                    .focus()
            });
        cy.get(this.rowsButton).should('be.enabled').click({ force: true });
        // Wait for dropdown to be visible
        cy.get(this.rowsButton).should('have.attr', 'aria-expanded', 'true');
        // Wait for dropdown options (role="listbox") to appear
        cy.get('[role="listbox"]', { timeout: 15000 })
            .scrollIntoView()
            .should('exist')
            .should('be.visible');
    }

    selectRowsPerPage(value: string) {
        cy.get(this.pagerDescription).should('be.visible');
        // Click the dropdown button
        cy.get('[aria-haspopup="listbox"]').click();

        // Click the option matching the value
        cy.get(`[role="option"][data-key="${value}"]`).click();
    }

    verifyRowsPerPageDropdown(value: string) {
        // Check the text inside the dropdown button
        cy.get('[aria-haspopup="listbox"]')
            .find('span')
            .should("contain.text", value);
    }

    verifyRowsOptionsVisible(options: string[]) {
        cy.get(this.rowsListbox, { timeout: 10000 })
            .should('exist')
            .should('be.visible')
            .within(() => {
                options.forEach(option => {
                    cy.contains(this.rowsOption, option)
                        .scrollIntoView()
                        .should('be.visible');
                });
            });
    }

    clickEmailSort() {
        cy.get(this.sortIndicatorEmail)
            .scrollIntoView()
            .should('be.visible')
            .click({ force: true });
    }

    getEmailColumnData(): Cypress.Chainable<string[]> {
        return cy
            .get(this.AccountListEmails)
            .then(($cells) => {
                return [...$cells].map((cell) => cell.textContent?.trim() || "");
            });
    }

    clickEmailHeaderToSort(times: number = 1) {
        for (let i = 0; i < times; i++) {
            cy.get(this.sortIndicatorEmail)
                .scrollIntoView({ offset: { top: -100, left: -100 } })
                .click({ force: true });
            cy.get(this.getEmailSelector(0)).should('be.visible');
        }
    }

    verifyEmailColumnSorted(order: 'asc' | 'desc') {
        cy.scrollTo('bottom', { duration: 1000, ensureScrollable: false });
        this.getEmailColumnData().then((emails) => {
            const actual = emails.map((email) => email.trim());
            const expected = [...actual].sort((a, b) => a.localeCompare(b));
            if (order === 'desc') expected.reverse();
            expect(actual).to.deep.equal(expected);
        });
    }

    verifyNumberOfRowsDisplayed(expectedRows: number) {
        cy.get('.ag-center-cols-container .ag-row').should('have.length', expectedRows);
    }

    getRowsListboxSelector() {
        return this.rowsListbox;
    }

    getRowsOptionSelector() {
        return this.rowsOption;
    }
    getRowsButtonSelector() {
        return this.rowsButton;
    }

    clickAddFilterButton() {
        cy.get(this.addFilterButton).should('be.visible').click();
    }

    verifyFilterDialogVisible() {
        cy.get(this.filterDialog).should('be.visible');
    }

    verifyFilterOptions(expectedFilters: string[]) {
        expectedFilters.forEach((filter) => {
            cy.get(this.filterLabels)
                .contains(filter)
                .should('be.visible');
        });
    }
    verifyColumnSettingsButtonVisible() {
        cy.get(this.columnSettingsButton).scrollIntoView().should('be.visible');
    }

    // clickColumnSettingsButton() {
    //     cy.get('button[aria-expanded="false"]').contains('Column Settings').scrollIntoView().click({ force: true });
    // }
    clickColumnSettingsButton() {
        // Scroll the real horizontal viewport
        cy.get(this.scrollableContainer)
            .scrollTo('right', { ensureScrollable: false });

        // Click the Column Settings button once it's in view
        cy.get(this.columnSettingsButton)
            .scrollIntoView()
            .should('be.visible')
            .click({ force: true });
    }

    verifyColumnSettingsOptionsVisible() {
        cy.get(this.columnSettingsOptionsSection).should('be.visible');
    }

    verifyColumnHeadersAreSticky() {
        cy.get(this.columnHeadersRow)
            .should('be.visible')
            .then(($header) => {
                cy.get('.rounded-lg.flex.flex-col.flex-1.overflow-auto')
                    .scrollTo('bottom', { duration: 500, ensureScrollable: false });
                cy.wrap($header).should('be.visible');
            });
    }

    verifyEmailColumnIsNonEmpty() {
        cy.get(this.emailColumn).each(($email) => {
            expect($email.text().trim()).to.not.equal('');
            expect($email.text()).to.match(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/);
        });
    }

    //     verifyCheckboxVisibility() {
    //         cy.get(this.checkboxSelector).should('be.visible').and('not.have.css', 'opacity', '0').scrollIntoView();
    //   }
    verifyCheckboxVisibility(rowIndex: number) {
        cy.get(this.getCheckboxWrapperSelector(rowIndex)).should('be.visible');
    }

    verifyCheckboxUnchecked(rowIndex: number) {
        cy.get(this.getCheckboxInputSelector(rowIndex)).should('not.be.checked');
    }

    verifyCheckboxChecked(rowIndex: number) {
        cy.get(this.getCheckboxWrapperSelector(rowIndex)).click(); // click visible wrapper
        cy.get(this.getCheckboxInputSelector(rowIndex)).should('be.checked'); // verify hidden input state
    }

    getCheckboxWrapperSelector(rowIndex: number): string {
        return `div[role="row"][row-index="${rowIndex}"] div[role="gridcell"][col-id="ag-Grid-SelectionColumn"] div.ag-wrapper.ag-checkbox-input-wrapper[data-ref="eWrapper"]`;
    }

    getCheckboxInputSelector(rowIndex: number): string {
        return `div[role="row"][row-index="${rowIndex}"] div[role="gridcell"][col-id="ag-Grid-SelectionColumn"] input.ag-input-field-input.ag-checkbox-input[data-ref="eInput"]`;
    }

    verifyHeaderSelectAllCheckboxVisible() {
        cy.get(this.headerSelectAllCheckbox).first()
            .should('exist')
            .and('be.visible');
    }

    verifyUserRole(email: string, expectedRole: string) {
        cy.log(`Verifying role for user: ${email}`);
        cy.get(this.pagerDescription).should('be.visible');
        cy.get(this.accountListRows, { timeout: 30000 }).should('exist');
        cy.scrollTo('bottom', { duration: 500, ensureScrollable: false });
        cy.get(this.AccountListEmails)
            .then(($cells) => {
                const targetCell = [...$cells].find((cell) => {
                    return cell.innerText.trim().toLowerCase() === email.toLowerCase();
                });

                if (!targetCell) {
                    throw new Error(`Email ${email} not found in the table`);
                }
                cy.wrap(targetCell)
                    .parents('div[role="row"]')
                    .scrollIntoView({ offset: { top: -150, left: 0 }, easing: 'linear', duration: 300 })
                    .should('be.visible')
                    .then(($row) => {
                        cy.wrap($row)
                            .find('div[role="gridcell"][col-id="role"]')
                            .should('contain.text', expectedRole);
                    });
            });
    }

    verifyLastSignInDateTime(rowIndex: number) {
        cy.get(this.lastSignInCell(rowIndex))
            .scrollIntoView({ offset: { top: -100, left: 0 } }) // optional: scroll to center-ish
            .should('exist')
            .should('be.visible')
            .invoke('text')
            .then((dateText) => {
                const dateTimeRegex = /^\d{1,2}\/\d{1,2}\/\d{4}, \d{1,2}:\d{2} (AM|PM)$/;
                expect(dateText.trim()).to.match(
                    dateTimeRegex,
                    `Expected '${dateText}' to match datetime format MM/DD/YYYY, HH:MM AM/PM`
                );
            });
    }

    verifyAccountStatus(rowIndex: number, expectedStatus: string) {
        cy.get(this.statusSelector(rowIndex))
            .scrollIntoView({ offset: { top: -100, left: 0 } })
            .should("contain.text", expectedStatus);
    }

    openRowMenu(rowIndex: number) {
        cy.get(this.menuButtonSelector(rowIndex))
            .scrollIntoView({ offset: { top: -100, left: 0 } })
            .click({ force: true }); // In case it's hidden or needs JS click
    }

    verifyMenuItemVisible(label: string) {
        cy.get(this.menuItemSelector(label))
            .should("exist")
            .and("be.visible");
    }

    clickEdit() {
        cy.get(this.menuItemSelector("Edit")).click({ force: true });
    }

    verifyEditModalTitle(expectedTitle: string) {
        cy.contains("div.text-2xl", expectedTitle).should("be.visible");
    }

    verifyEmailFieldHasValue() {
        cy.get('input[type="email"]').should("be.visible").invoke("val").should("not.be.empty");
    }

    verifyRoleFieldHasValue() {
        cy.get('button[aria-haspopup="listbox"]')
            .eq(0)
            .should("be.visible")
            .invoke("text")
            .should("not.be.empty");
    }

    verifySaveChangesButtonVisible() {
        cy.get(this.saveButton).should("be.visible");
    }

    clickOnSaveChangesButton() {
        cy.get(this.saveButton).click();
    }

    verifyDisabledEmailAddressTextbox() {
        cy.get(this.emailAddressTextbox).should('be.disabled');
    }

    verifyCancelButtonVisible() {
        cy.get(this.cancelButton).should("be.visible");
    }

    clickOnCancelButton() {
        cy.get(this.cancelButton).click();
    }

    verifyKabobMenuVisible() {
        cy.get(this.kabobMenuButton)
            .should('be.visible')
            .scrollIntoView({ offset: { top: -100, left: 0 } });
    }

    clickKabobMenu() {
        cy.get(this.kabobMenuButton).click();
    }

    verifyExportOptionVisible() {
        cy.get(this.exportOptionSelector)
            .contains('Export')
            .should('be.visible');
    }

    verifyAddUserModalVisible() {
        cy.get(this.addUserModal)
            .should('be.visible');
    }

    enterEmailAddressInAddUserModal(emailAddressText: string) {
        cy.get(this.emailAddressTextbox)
            .should('be.visible')
            .clear().type(emailAddressText);
    }

    verifyEmailAddressValidationInAddUserModal(duplicateEmailValidation: string) {
        cy.get(this.emailAddressValidationText)
            .should('be.visible')
            .and('contain.text', duplicateEmailValidation);
    }

    verifyEmailOptionIsDisabled() {
        cy.get(this.emailCheckbox).should('be.disabled');
    }

    verifyResetToDefaultButtonVisible() {
        cy.get(this.resetToDefaultButton).scrollIntoView().should('be.visible');
    }

    verifyCancelButtonInModalVisible() {
        cy.get(this.cancelAddUserButton).should('be.visible');
    }

    clickCancelButtonInModal() {
        cy.get(this.cancelAddUserButton).click();
    }

    verifyAddUserModalNotVisible() {
        cy.get(this.addUserModal).should('not.exist');
    }

    selectMultipleUser() {
        cy.get(this.headerSelectAllCheckbox).first().click();
    }

    verifyActionButtonVisible() {
        cy.get(this.actionButton).should('be.visible');
    }

    verifyUserSelectionLabel() {
        cy.get(this.userSelectionLabel).should('be.visible');
    }

    clickAccountListKabobMenuButton() {
        cy.get(this.coloumnCustomizationMenu)
            .scrollIntoView()
            .should('be.visible')
            .click({ force: true });
    }

    selectColoumnCustomizationOptions(columnCustomizationOption: string) {
        cy.get(this.coloumnCustomizationOptions(columnCustomizationOption))
            .should('be.visible')
            .click({ force: true });
    }

    getEmailColumnInitialWidth() {
        cy.get(this.emailColumnHeader).invoke('outerWidth')
            .then((width) => {
                this.initialWidth = width;
            });
    }

    verifyEmailColumnWidthExpanded() {
        cy.get(this.emailColumnHeader).invoke('outerWidth')
            .then((laterwidth) => {
                expect(laterwidth).to.be.greaterThan(this.initialWidth);
            });
    }

    clickOnActionButton() {
        cy.get(this.actionButton).click();
    }

    clickOnDeleteButtonFromActionMenu() {
        cy.get(this.deleteButtonFromActionMenu).click();
    }

    verifyDeleteUserMessage(deleteMessage: string) {
        cy.get(this.deleteMessageLabel)
            .should('be.visible')
            .and('contain.text', deleteMessage);
    }

    verifyDeleteUserButtonFromModal() {
        cy.get(this.deleteUserButton).should('be.visible');
    }

    verifyCancelButtonFromModal() {
        cy.get(this.cancelButtonForDeleteModal).should('be.visible');
    }

    clickExportOption() {
        cy.get(this.exportOptionSelector).contains('Export').click();
    }

    verifyCSVExportOptionVisible() {
        cy.get(this.csvExportOption).should('be.visible');
    }

    selectRole(role: string) {
        cy.get(this.userRoleSelection).click();
        cy.get(this.roleSelector(role)).click();
    }

    clickOnAddUserModalButton() {
        cy.get(this.addUserModalButton).click();
    }

    verifyCreateUserToastMessage(message: string) {
        cy.get(this.successUserLabel)
            .should('be.visible')
            .and('contain.text', message);
    }

    applyEmailFilter(emailText: string) {
        cy.get(this.emailFilter).click();
        cy.get(this.emailFilterTextbox).click().type(emailText);
        cy.get(this.emailFilterAccountCheckbox).click();
        cy.get(this.bodyTag).click(0, 0); // to click outside the modal and close the pop up
    }

    verifyEmailAddressForCreatedUser(email: string) {
        cy.get(this.emailColumn)
            .should('be.visible')
            .and('contain.text', email);
    }

    clickOnDeleteUserButtonFromModal() {
        cy.get(this.deleteUserButton).click();
    }

    validateNoResultFoundMessageAfterEnteringDeletedEmailAddress(emailText: string) {
        cy.get(this.emailFilter).click();
        cy.get(this.emailFilterTextbox).click().type(emailText);
        cy.get(this.noResultFoundLabel).should('be.visible');
    }

    clickAuthTypeDropdown() {
        cy.get(this.authTypeDropdown).click();
    }

    verifyAuthOptionsVisible() {
        cy.get(this.authOptionsMenu).should('be.visible');
    }

    verifySelectAllVisible() {
        cy.get(this.selectAllButton).should('be.visible');
    }

    clickSelectAll() {
        cy.get(this.selectAllButton).click();
    }

    clickClearAll() {
        cy.get(this.clearAllButton).click();
    }

    verifyMicrosoftCheckboxChecked() {
        cy.get(this.microsoftCheckbox).should('be.checked');
    }

    verifyMagicLinkCheckboxChecked() {
        cy.get(this.magicLinkCheckbox).should('be.checked');
    }

    verifyMicrosoftCheckboxUnchecked() {
        cy.get(this.microsoftCheckbox).should('not.be.checked');
    }

    verifyMagicLinkCheckboxUnchecked() {
        cy.get(this.magicLinkCheckbox).should('not.be.checked');
    }

    clickEmailDropdown() {
        cy.get(this.emailDropdownButton).click();
    }

    verifyEmailOptionsSectionVisible() {
        cy.get(this.emailOptionsSection).should('be.visible');
    }
    clickStatusButton() {
        cy.get(this.statusButton).click();
    }

    verifyStatusOptionsSectionVisible() {
        cy.get(this.statusOptionsSection).should('be.visible');
    }

    verifyClearAllVisible() {
        cy.get(this.clearAllButton).should('be.visible');
    }


    verifyAllCheckboxesChecked() {
        cy.get(this.statusCheckboxes).each(($checkbox) => {
            cy.wrap($checkbox).should('be.checked');
        });
    }

    verifyAllCheckboxesUnchecked() {
        cy.get(this.statusCheckboxes).each(($checkbox) => {
            cy.wrap($checkbox).should('not.be.checked');
        });
    }

    areCheckboxesChecked(): Cypress.Chainable<boolean> {
        return cy.get(this.statusCheckboxes).then(($checkboxes) => {
            const allChecked = [...$checkboxes].every((el) => (el as HTMLInputElement).checked);
            return allChecked;
        });
    }

    clickOnRolesLink() {
        cy.get(this.rolesLink).click();
    }

    verifyRolesPage(rolesLabel: string) {
        cy.get(this.rolesHeaderLabel)
            .should('be.visible')
            .and('have.text', rolesLabel);
    }

    verifyRolesOptions(roleLabels: string[]): void {
        roleLabels.forEach((role) => {
            cy.get(this.rolesName)
                .contains(role, { matchCase: false })
                .should('be.visible');
        });
    }

    verifyRolesDescription(roleDescriptions: string[]): void {
        roleDescriptions.forEach((description) => {
            cy.get(this.rolesDesc)
                .contains(description, { matchCase: false })
                .should('be.visible');
        });
    }

    verifyUserAssigned(): void {
        cy.get(this.rowsForRoles)
            .find(this.rolesName)
            .then(($roles) => {
                const roles = $roles.map((_, el) => Cypress.$(el).text().trim()).get();
                roles.forEach((role) => {
                    cy.get(this.rowsForRoles)
                        .find(this.rolesName)
                        .contains(role, { matchCase: false })
                        .parents(this.parentRow)
                        .find(this.userAssigned)
                        .invoke('text')
                        .then((user) => {
                            expect(user.trim()).to.not.be.empty;
                            cy.log(`Role ${role} has assigned user: ${user}`);
                        });
                });
            });
    }

    clickOnAccordionDropdown(rowIndex: number) {
        cy.get(this.accordianDropdown(rowIndex)).click();
    }

    verifyListOfAdminstratorUsers() {
        cy.get(this.listOfAdminstratorUser).should('be.visible');
    }

    verifyUserAssignedCountWithList() {
        cy.get(this.adminUserAssignedCount)
            .should('be.visible')
            .invoke('text')
            .then(txt => Number(txt.trim()))
            .then(assignedUsersCount => {
                cy.get(this.listOfAdminstratorUser)
                    .should('be.visible')
                    .its('length')
                    .then(adminUsersCount => {
                        expect(assignedUsersCount, 'grid Users vs list count')
                            .to.equal(adminUsersCount);
                    });
            });
    }

    clickOnAssignRole() {
        cy.get(this.assignRoleButton).click();
    }

    selectUserForRole(user: string) {
        this.enterTextInEmailFilterTextbox(user);
        cy.get(this.emailFilterCheckbox(user)).click();
        cy.get(this.bodyTag).click(0, 0);
    }

    clickOnAddToRoleButton() {
        cy.get(this.addToRoleButton).click();
    }

    verifyUserInList(username: string) {
        cy.get(this.listOfAdminstratorUser).then(($cells) => {
            const cellTexts = $cells
                .map((i, el) => Cypress.$(el).text().trim())
                .get();

            expect(cellTexts.includes(username.trim()), `User "${username}" found in the list`).to.be.true;
        });
    }

    verifyRemovedUserNotPresentInList(username: string) {
        cy.get(this.listOfAdminstratorUser).then(($cells) => {
            const cellTexts = $cells
                .map((i, el) => Cypress.$(el).text().trim())
                .get();

            expect(cellTexts.includes(username.trim()), `User "${username}" does not find in the list`).to.be.false;
        });
    }

    clickOnUserRoleFromList(username: string) {
        cy.get(this.listOfAdminstratorUser)
            .contains(username.trim())
            .click();
    }

    verifyRemoveUserButton() {
        cy.get(this.removeUserButton).should('be.visible');
    }

    clickOnRemoveUserButton() {
        cy.get(this.removeUserButton).click();
    }

    clickOnRemoveUserButtonFromPopup() {
        cy.get(this.removeUserPopupButton).click();
    }

    verifyRemoveUserPopup(removeUserLabel: string) {
        cy.get(this.removeUserPopUpLabel)
            .should('be.visible')
            .and('have.text', removeUserLabel);
    }

    verifyRemoveUserButtonInPopup() {
        cy.get(this.removeUserPopupButton).should('be.visible');
    }

    enterTextInEmailFilterTextbox(email: string) {
        cy.get(this.userEmailRoleSection).click();
        cy.get(this.emailFilterTextbox).click().type(email);
    }

    verifySearchSuggestion(email: string) {
        cy.get(this.emailFilterText(email))
            .should('exist').and('be.visible');
    }

    verifyNoResultFoundLabel() {
        cy.get(this.noResultFoundFilterLabel).should('be.visible');
    }

    verifyAddToRoleButtonIsDisabled() {
        cy.get(this.addToRoleButton).should('be.disabled');
    }

    verifyAddToRoleButtonIsEnabled() {
        cy.get(this.addToRoleButton).should('be.enabled');
    }

    verfiyAddToRoleButtonText(buttonText: string) {
        cy.get(this.addSpecificRoleButtonText(buttonText)).should('be.visible');
    }

    verfiyLoadingState() {
        cy.get(this.loadingState).should('be.visible');
    }

    checkFilter(label: string) {
        cy.contains(`${this.filterDialog} label`, label)
            .find('input[type="checkbox"]')
            .check({ force: true });
    }

    uncheckFilter(label: string) {
        cy.contains(`${this.filterDialog} label`, label)
            .find('input[type="checkbox"]')
            .uncheck({ force: true });
    }

    verifyFilterTabVisible(label: string) {
        if (label === 'Custom Range') {
            // For Last Sign In tab
            cy.contains('button span', label).should('be.visible');
        } else {
            cy.contains('button span.text-foreground.font-bold', label).should('be.visible');
        }
    }

    // Verify tab is not visible
    verifyFilterTabNotVisible(label: string) {
        if (label === 'Custom Range') {
            cy.contains('button span', label).should('not.exist');
        } else {
            cy.contains('button span.text-foreground.font-bold', label).should('not.exist');
        }
    }

    removeUserIfPresentInAccountsTab(emailText: string) {
        cy.get(this.emailFilter).click();
        cy.get(this.emailFilterTextbox).click().type(emailText);
        cy.get(this.bodyTag).then(($body) => {
            const $label = $body.find(this.noResultFoundLabel);

            if ($label.length === 0 || !Cypress.$($label).is(':visible')) {
                cy.get(this.emailFilterAccountCheckbox).click();
                cy.get(this.bodyTag).click(0, 0);
                this.selectMultipleUser();
                this.clickOnActionButton();
                this.clickOnDeleteButtonFromActionMenu();
                this.clickOnDeleteUserButtonFromModal();
            } else {
                cy.log('Skipping: No result found is visible.');
                cy.get(this.bodyTag).click(0, 0);
            }
        });
    }

    verifyFilterDialogClosed() {
        cy.get(this.filterDialog).should('not.exist');
    }

    verifyEmailErrorMessage(message: string) {
        cy.get(this.emailErrorMessage).should('be.visible').and('have.text', message);
    }

    verifyAuthenticationFilterVisible(filterName: string) {
        cy.wait(2000); // Filter textbox does not render immediately. Som have to add the authentication filter
        cy.get(this.bodyTag).then(($body) => {                                                  
            const $el = $body.find(this.authenticationTypeFilter);                      
            if ($el.length && Cypress.dom.isVisible($el[0])) {                                                                                    
                return;
            }
            // Not present or not visible: click Add Filter                                   
            cy.get(this.addFilterButton).click();
            cy.get(this.filterOption(filterName)).should('be.visible').click();
            cy.get(this.bodyTag).click(0, 0);                                     
        });
    }

    clickOnAuthenticactionTypeFilter() {
        cy.get(this.authenticationTypeFilter).should('be.visible').click();
    }

    applyAuthenticationFilter(type: string) {
        cy.get(this.authenticationSearchTextbox).click().type(type);
        cy.get(this.authenticationCheckbox).click();
        cy.get(this.bodyTag).click(0, 0);
    }

    verifyAuthenticationTypeInGrid(type: string) {
        cy.get(this.authenticationTypeGrid).should('be.visible');
    }

    enterAuthenticationType(type: string) {
         cy.get(this.authenticationSearchTextbox).click().type(type);
    }

    clickOnClearButton() {
        cy.get(this.clearButton).click({force: true});
    }

    verifyTextRemovedFromTextbox() {
        cy.get(this.authenticationSearchTextbox).should('be.empty');
    }
}
export default UserManagmentPage;
