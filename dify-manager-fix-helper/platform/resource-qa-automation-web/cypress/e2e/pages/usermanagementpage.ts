import { LegacyTestSelectors } from '@/library-common-resources/testing/legacySelectors';

const pageSelectors = LegacyTestSelectors.pages.UserManagement

class UserManagmentPage {
    private initialWidth: number;

    verifyAccountsSectionVisible() {
        cy.get(pageSelectors.navigation.accountsSectionLink).should('be.visible');
    }

    getCheckboxSelector(rowIndex: number): string {
        return `div[role="row"][row-index="${rowIndex}"] div[role="gridcell"][col-id="ag-Grid-SelectionColumn"] input[type="checkbox"]`;
    }

    getEmailSelector(rowIndex: number): string {
        return `div[role="row"][row-index="${rowIndex}"] div[role="gridcell"][col-id="email"]`;
    }

    clickAccountsSection() {
        cy.get(pageSelectors.navigation.accountsSectionLink).click();
    }

    verifyBreadcrumbVisible() {
        cy.get(pageSelectors.headers.breadcrumbAccounts).contains('Accounts').should('be.visible');
    }

    verifyAccountsTitleVisible() {
        cy.get(pageSelectors.headers.accountsTitle).contains('Accounts').should('be.visible');
    }

    verifyInstructionTextVisible() {
        cy.get(pageSelectors.headers.instructionText).should('be.visible');
    }

    verifyAddUserButtonVisible() {
        cy.get(pageSelectors.buttons.addUserButton).should('be.visible');
    }

    verifyTotalAccountsTabVisible() {
        cy.get(pageSelectors.tabs.totalAccountsTab).scrollIntoView().should('be.visible');
    }

    verifyPreviousButtonVisible() {
        cy.get(pageSelectors.buttons.previousButton).scrollIntoView().should('be.visible');
    }

    verifyPreviousButtonDisabledOnFirstPage() {
        cy.get(pageSelectors.buttons.previousButton).scrollIntoView().should('have.attr', 'data-disabled', 'true').and('be.visible');
    }

    verifyNextButtonVisible() {
        cy.get(pageSelectors.buttons.nextButton).scrollIntoView().should('be.visible');
    }

    clickAddUserButton() {
        cy.get(pageSelectors.buttons.addUserButton).click();
    }

    clickTotalAccountsTab() {
        cy.get(pageSelectors.tabs.totalAccountsTab).click();
    }

    clickPreviousButton() {
        cy.get(pageSelectors.buttons.previousButton).click();
    }

    clickNextButton() {
        cy.get(pageSelectors.buttons.nextButton).click();
    }

    verifySortIndicatorForEmail() {
        cy.get(pageSelectors.sortIndicators.sortIndicatorEmail).should('be.visible');
    }

    verifySortIndicatorForRole() {
        cy.get(pageSelectors.sortIndicators.sortIndicatorRole).should('be.visible');
    }

    verifySortIndicatorForLastSignIn() {
        cy.get(pageSelectors.sortIndicators.sortIndicatorLastSignIn).should('be.visible');
    }

    verifySortIndicatorForAuthType() {
        cy.get(pageSelectors.sortIndicators.sortIndicatorAuthType).should('be.visible');
    }

    openRowsDropdown() {
        cy.get(pageSelectors.pagination.pagerDescription).should('be.visible');
        cy.get(pageSelectors.pagination.rowsButton, { timeout: 15000 })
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
        cy.get(pageSelectors.pagination.rowsButton).should('be.enabled').click({ force: true });
        // Wait for dropdown to be visible
        cy.get(pageSelectors.pagination.rowsButton).should('have.attr', 'aria-expanded', 'true');
        // Wait for dropdown options (role="listbox") to appear
        cy.get('[role="listbox"]', { timeout: 15000 })
            .scrollIntoView()
            .should('exist')
            .should('be.visible');
    }

    selectRowsPerPage(value: string) {
        cy.get(pageSelectors.pagination.pagerDescription).should('be.visible');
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
        cy.get(pageSelectors.pagination.rowsListbox, { timeout: 10000 })
            .should('exist')
            .should('be.visible')
            .within(() => {
                options.forEach(option => {
                    cy.contains(pageSelectors.pagination.rowsOption, option)
                        .scrollIntoView()
                        .should('be.visible');
                });
            });
    }

    clickEmailSort() {
        cy.get(pageSelectors.sortIndicators.sortIndicatorEmail)
            .scrollIntoView()
            .should('be.visible')
            .click({ force: true });
    }

    getEmailColumnData(): Cypress.Chainable<string[]> {
        return cy
            .get(pageSelectors.table.accountListEmails)
            .then(($cells) => {
                return [...$cells].map((cell) => cell.textContent?.trim() || "");
            });
    }

    clickEmailHeaderToSort(times: number = 1) {
        for (let i = 0; i < times; i++) {
            cy.get(pageSelectors.sortIndicators.sortIndicatorEmail)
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
        return pageSelectors.pagination.rowsListbox;
    }

    getRowsOptionSelector() {
        return pageSelectors.pagination.rowsOption;
    }
    getRowsButtonSelector() {
        return pageSelectors.pagination.rowsButton;
    }

    clickAddFilterButton() {
        cy.get(pageSelectors.buttons.addFilterButton).should('be.visible').click();
    }

    verifyFilterDialogVisible() {
        cy.get(pageSelectors.dialogs.filterDialog).should('be.visible');
    }

    verifyFilterOptions(expectedFilters: string[]) {
        expectedFilters.forEach((filter) => {
            cy.get(pageSelectors.dialogs.filterLabels)
                .contains(filter)
                .should('be.visible');
        });
    }
    verifyColumnSettingsButtonVisible() {
        cy.get(pageSelectors.buttons.columnSettingsButton).scrollIntoView().should('be.visible');
    }

    clickColumnSettingsButton() {
        // Scroll the real horizontal viewport
        cy.get(pageSelectors.table.scrollableContainer)
            .scrollTo('right', { ensureScrollable: false });

        // Click the Column Settings button once it's in view
        cy.get(pageSelectors.buttons.columnSettingsButton)
            .scrollIntoView()
            .should('be.visible')
            .click({ force: true });
    }

    verifyColumnSettingsOptionsVisible() {
        cy.get(pageSelectors.dialogs.columnSettingsOptionsSection).should('be.visible');
    }

    verifyColumnHeadersAreSticky() {
        cy.get(pageSelectors.table.columnHeadersRow)
            .should('be.visible')
            .then(($header) => {
                cy.get('.rounded-lg.flex.flex-col.flex-1.overflow-auto')
                    .scrollTo('bottom', { duration: 500, ensureScrollable: false });
                cy.wrap($header).should('be.visible');
            });
    }

    verifyEmailColumnIsNonEmpty() {
        cy.get(pageSelectors.table.emailColumn).each(($email) => {
            expect($email.text().trim()).to.not.equal('');
            expect($email.text()).to.match(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/);
        });
    }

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
        cy.get(pageSelectors.table.headerSelectAllCheckbox).first()
            .should('exist')
            .and('be.visible');
    }

    verifyUserRole(email: string, expectedRole: string) {
        cy.log(`Verifying role for user: ${email}`);
        cy.get(pageSelectors.pagination.pagerDescription).should('be.visible');
        cy.get(pageSelectors.table.accountListRows, { timeout: 30000 }).should('exist');
        cy.scrollTo('bottom', { duration: 500, ensureScrollable: false });
        cy.get(pageSelectors.table.accountListEmails)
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
        cy.get(pageSelectors.table.lastSignInCell(rowIndex))
            .scrollIntoView({ offset: { top: -100, left: 0 } })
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

    openRowMenu(rowIndex: number) {
        cy.get(pageSelectors.table.menuButtonSelector(rowIndex))
            .scrollIntoView({ offset: { top: -100, left: 0 } })
            .click({ force: true });
    }

    verifyMenuItemVisible(label: string) {
        cy.get(pageSelectors.table.menuItemSelector(label))
            .should("exist")
            .and("be.visible");
    }

    clickEdit() {
        cy.get(pageSelectors.table.menuItemSelector("Edit")).click({ force: true });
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
        cy.get(pageSelectors.buttons.saveButton).should("be.visible");
    }

    clickOnSaveChangesButton() {
        cy.get(pageSelectors.buttons.saveButton).click();
    }

    verifyDisabledEmailAddressTextbox() {
        cy.get(pageSelectors.inputs.emailAddressTextbox).should('be.disabled');
    }

    verifyCancelButtonVisible() {
        cy.get(pageSelectors.buttons.cancelButton).should("be.visible");
    }

    clickOnCancelButton() {
        cy.get(pageSelectors.buttons.cancelButton).click();
    }

    verifyKabobMenuVisible() {
        cy.get(pageSelectors.buttons.kabobMenuButton)
            .should('be.visible')
            .scrollIntoView({ offset: { top: -100, left: 0 } });
    }

    clickKabobMenu() {
        cy.get(pageSelectors.buttons.kabobMenuButton).click();
    }

    verifyExportOptionVisible() {
        cy.get(pageSelectors.menu.exportOptionSelector)
            .contains('Export')
            .should('be.visible');
    }

    verifyAddUserModalVisible() {
        cy.get(pageSelectors.dialogs.addUserModal)
            .should('be.visible');
    }

    enterEmailAddressInAddUserModal(emailAddressText: string) {
        cy.get(pageSelectors.inputs.emailAddressTextbox)
            .should('be.visible')
            .clear().type(emailAddressText);
    }

    verifyEmailAddressValidationInAddUserModal(duplicateEmailValidation: string) {
        cy.get(pageSelectors.messages.emailAddressValidationText)
            .should('be.visible')
            .and('contain.text', duplicateEmailValidation);
    }

    verifyEmailOptionIsDisabled() {
        cy.get(pageSelectors.general.emailCheckbox).should('be.disabled');
    }

    verifyResetToDefaultButtonVisible() {
        cy.get(pageSelectors.buttons.resetToDefaultButton).scrollIntoView().should('be.visible');
    }

    verifyCancelButtonInModalVisible() {
        cy.get(pageSelectors.buttons.cancelAddUserButton).should('be.visible');
    }

    clickCancelButtonInModal() {
        cy.get(pageSelectors.buttons.cancelAddUserButton).click();
    }

    verifyAddUserModalNotVisible() {
        cy.get(pageSelectors.dialogs.addUserModal).should('not.exist');
    }

    selectMultipleUser() {
        cy.get(pageSelectors.table.headerSelectAllCheckbox).first().click();
    }

    verifyActionButtonVisible() {
        cy.get(pageSelectors.buttons.actionButton).should('be.visible');
    }

    verifyUserSelectionLabel() {
        cy.get(pageSelectors.messages.userSelectionLabel).should('be.visible');
    }

    clickAccountListKabobMenuButton() {
        cy.get(pageSelectors.menu.coloumnCustomizationMenu)
            .scrollIntoView()
            .should('be.visible')
            .click({ force: true });
    }

    selectColoumnCustomizationOptions(columnCustomizationOption: string) {
        cy.get(pageSelectors.menu.coloumnCustomizationOptions(columnCustomizationOption))
            .should('be.visible')
            .click({ force: true });
    }

    getEmailColumnInitialWidth() {
        cy.get(pageSelectors.table.emailColumnHeader).invoke('outerWidth')
            .then((width) => {
                this.initialWidth = width;
            });
    }

    verifyEmailColumnWidthExpanded() {
        cy.get(pageSelectors.table.emailColumnHeader).invoke('outerWidth')
            .then((laterwidth) => {
                expect(laterwidth).to.be.greaterThan(this.initialWidth);
            });
    }

    clickOnActionButton() {
        cy.get(pageSelectors.buttons.actionButton).click();
    }

    clickOnDeleteButtonFromActionMenu() {
        cy.get(pageSelectors.dialogs.deleteButtonFromActionMenu).click();
    }

    clickOnEditButtonFromActionMenu() {
        cy.get(pageSelectors.dialogs.editButtonFromActionMenu).click();
    }

    verifyDeleteUserMessage(deleteMessage: string) {
        cy.get(pageSelectors.dialogs.deleteMessageLabel)
            .should('be.visible')
            .and('contain.text', deleteMessage);
    }

    verifyDeleteUserButtonFromModal() {
        cy.get(pageSelectors.buttons.deleteUserButton).should('be.visible');
    }

    verifyCancelButtonFromModal() {
        cy.get(pageSelectors.dialogs.cancelButtonForDeleteModal).should('be.visible');
    }

    clickExportOption() {
        cy.get(pageSelectors.menu.exportOptionSelector).contains('Export').click();
    }

    verifyCSVExportOptionVisible() {
        cy.get(pageSelectors.buttons.csvExportOption).should('be.visible');
    }

    selectRole(role: string) {
        cy.get(pageSelectors.inputs.userRoleSelection).click();
        cy.get(pageSelectors.inputs.roleSelector(role)).click();
    }

    clickOnAddUserModalButton() {
        cy.get(pageSelectors.buttons.addUserModalButton).click();
    }

    verifyCreateUserToastMessage(message: string) {
        cy.get(pageSelectors.messages.successUserLabel)
            .should('be.visible')
            .and('contain.text', message);
    }

    applyEmailFilter(emailText: string) {
        cy.get(pageSelectors.filters.emailFilter).click();
        cy.get(pageSelectors.filters.emailFilterTextbox).click().type(emailText);
        cy.get(pageSelectors.filters.emailFilterAccountCheckbox).click();
        cy.get(pageSelectors.general.bodyTag).click(0, 0);
    }

    clearAllEmailFilter() {
        cy.get(pageSelectors.filters.emailFilter).click();
        cy.get(pageSelectors.buttons.clearAllButton).click();
        cy.get(pageSelectors.general.bodyTag).click(0, 0);
    }

    applyEmailFilterWithSelectAll(emailText: string) {
        cy.get(pageSelectors.filters.emailFilter).click();
        cy.get(pageSelectors.filters.emailFilterTextbox).click().type(emailText);
        cy.get(pageSelectors.buttons.selectAllButton).click();
        cy.get(pageSelectors.general.bodyTag).click(0, 0);
    }

    verifyEmailAddressForCreatedUser(email: string) {
        cy.get(pageSelectors.table.emailColumn)
            .should('be.visible')
            .and('contain.text', email);
    }

    clickOnDeleteUserButtonFromModal() {
        cy.get(pageSelectors.buttons.deleteUserButton).click();
    }

    validateNoResultFoundMessageAfterEnteringDeletedEmailAddress(emailText: string) {
        cy.get(pageSelectors.filters.emailFilter).click();
        cy.get(pageSelectors.filters.emailFilterTextbox).click().type(emailText);
        cy.get(pageSelectors.messages.noResultFoundLabel).should('be.visible');
    }

    clickAuthTypeDropdown() {
        cy.get(pageSelectors.filters.authTypeDropdown).click();
    }

    verifyAuthOptionsVisible() {
        cy.get(pageSelectors.filters.authOptionsMenu).should('be.visible');
    }

    verifySelectAllVisible() {
        cy.get(pageSelectors.buttons.selectAllButton).should('be.visible');
    }

    clickSelectAll() {
        cy.get(pageSelectors.buttons.selectAllButton).click();
    }

    clickClearAll() {
        cy.get(pageSelectors.buttons.clearAllButton).click();
    }

    verifyMicrosoftCheckboxChecked() {
        cy.get(pageSelectors.filters.microsoftCheckbox).should('be.checked');
    }

    verifyMagicLinkCheckboxChecked() {
        cy.get(pageSelectors.filters.magicLinkCheckbox).should('be.checked');
    }

    verifyMicrosoftCheckboxUnchecked() {
        cy.get(pageSelectors.filters.microsoftCheckbox).should('not.be.checked');
    }

    verifyMagicLinkCheckboxUnchecked() {
        cy.get(pageSelectors.filters.magicLinkCheckbox).should('not.be.checked');
    }

    clickEmailDropdown() {
        cy.get(pageSelectors.filters.emailDropdownButton).click();
    }

    verifyEmailOptionsSectionVisible() {
        cy.get(pageSelectors.filters.emailOptionsSection).should('be.visible');
    }

    verifyClearAllVisible() {
        cy.get(pageSelectors.buttons.clearAllButton).should('be.visible');
    }

    clickOnRolesLink() {
        cy.get(pageSelectors.navigation.rolesLink).click();
    }

    verifyRolesPage(rolesLabel: string) {
        cy.get(pageSelectors.headers.rolesHeaderLabel)
            .should('be.visible')
            .and('have.text', rolesLabel);
    }

    verifyRolesOptions(roleLabels: string[]): void {
        roleLabels.forEach((role) => {
            cy.get(pageSelectors.roles.rolesName)
                .contains(role, { matchCase: false })
                .should('be.visible');
        });
    }

    verifyRolesDescription(roleDescriptions: string[]): void {
        roleDescriptions.forEach((description) => {
            cy.get(pageSelectors.roles.rolesDesc)
                .contains(description, { matchCase: false })
                .should('be.visible');
        });
    }

    verifyUserAssigned(): void {
        cy.get(pageSelectors.roles.rowsForRoles)
            .find(pageSelectors.roles.rolesName)
            .then(($roles) => {
                const roles = $roles.map((_, el) => Cypress.$(el).text().trim()).get();
                roles.forEach((role) => {
                    cy.get(pageSelectors.roles.rowsForRoles)
                        .find(pageSelectors.roles.rolesName)
                        .contains(role, { matchCase: false })
                        .parents(pageSelectors.roles.parentRow)
                        .find(pageSelectors.roles.userAssigned)
                        .invoke('text')
                        .then((user) => {
                            expect(user.trim()).to.not.be.empty;
                            cy.log(`Role ${role} has assigned user: ${user}`);
                        });
                });
            });
    }

    clickOnAccordionDropdown(rowIndex: number) {
        cy.get(pageSelectors.roles.accordianDropdown(rowIndex)).click();
    }

    verifyListOfAdminstratorUsers() {
        cy.get(pageSelectors.roles.listOfAdminstratorUser).should('be.visible');
    }

    verifyUserAssignedCountWithList() {
        cy.get(pageSelectors.roles.adminUserAssignedCount)
            .should('be.visible')
            .invoke('text')
            .then(txt => Number(txt.trim()))
            .then(assignedUsersCount => {
                cy.get(pageSelectors.roles.listOfAdminstratorUser)
                    .should('be.visible')
                    .its('length')
                    .then(adminUsersCount => {
                        expect(assignedUsersCount, 'grid Users vs list count')
                            .to.equal(adminUsersCount);
                    });
            });
    }

    clickOnAssignRole() {
        cy.get(pageSelectors.buttons.assignRoleButton).click();
    }

    selectUserForRole(user: string) {
        this.enterTextInEmailFilterTextbox(user);
        cy.get(pageSelectors.filters.emailFilterCheckbox(user)).click();
        cy.get(pageSelectors.general.bodyTag).click(0, 0);
    }

    clickOnAddToRoleButton() {
        cy.get(pageSelectors.buttons.addToRoleButton).click();
    }

    verifyUserInList(username: string) {
        cy.get(pageSelectors.roles.listOfAdminstratorUser).then(($cells) => {
            const cellTexts = $cells
                .map((i, el) => Cypress.$(el).text().trim())
                .get();

            expect(cellTexts.includes(username.trim()), `User "${username}" found in the list`).to.be.true;
        });
    }

    verifyRemovedUserNotPresentInList(username: string) {
        cy.get(pageSelectors.roles.listOfAdminstratorUser).then(($cells) => {
            const cellTexts = $cells
                .map((i, el) => Cypress.$(el).text().trim())
                .get();

            expect(cellTexts.includes(username.trim()), `User "${username}" does not find in the list`).to.be.false;
        });
    }

    clickOnUserRoleFromList(username: string) {
        cy.get(pageSelectors.roles.listOfAdminstratorUser)
            .contains(username.trim())
            .click();
    }

    verifyRemoveUserButton() {
        cy.get(pageSelectors.buttons.removeUserButton).should('be.visible');
    }

    clickOnRemoveUserButton() {
        cy.get(pageSelectors.buttons.removeUserButton).click();
    }

    clickOnRemoveUserButtonFromPopup() {
        cy.get(pageSelectors.buttons.removeUserPopupButton).click();
    }

    verifyRemoveUserPopup(removeUserLabel: string) {
        cy.get(pageSelectors.dialogs.removeUserPopUpLabel)
            .should('be.visible')
            .and('have.text', removeUserLabel);
    }

    verifyRemoveUserButtonInPopup() {
        cy.get(pageSelectors.buttons.removeUserPopupButton).should('be.visible');
    }

    enterTextInEmailFilterTextbox(email: string) {
        cy.get(pageSelectors.roles.userEmailRoleSection).click();
        cy.get(pageSelectors.filters.emailFilterTextbox).click().type(email);
    }

    verifySearchSuggestion(email: string) {
        cy.get(pageSelectors.roles.emailFilterText(email))
            .should('exist').and('be.visible');
    }

    verifyNoResultFoundLabel() {
        cy.get(pageSelectors.messages.noResultFoundFilterLabel).should('be.visible');
    }

    verifyAddToRoleButtonIsDisabled() {
        cy.get(pageSelectors.buttons.addToRoleButton).should('be.disabled');
    }

    verifyAddToRoleButtonIsEnabled() {
        cy.get(pageSelectors.buttons.addToRoleButton).should('be.enabled');
    }

    verfiyAddToRoleButtonText(buttonText: string) {
        cy.get(pageSelectors.roles.addSpecificRoleButtonText(buttonText)).should('be.visible');
    }

    verfiyLoadingState() {
        cy.get(pageSelectors.loading.loadingState).should('be.visible');
    }

    checkFilter(label: string) {
        cy.contains(`${pageSelectors.dialogs.filterDialog} label`, label)
            .find('input[type="checkbox"]')
            .check({ force: true });
    }

    uncheckFilter(label: string) {
        cy.contains(`${pageSelectors.dialogs.filterDialog} label`, label)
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

    verifyFilterTabNotVisible(label: string) {
        if (label === 'Custom Range') {
            cy.contains('button span', label).should('not.exist');
        } else {
            cy.contains('button span.text-foreground.font-bold', label).should('not.exist');
        }
    }

    removeUserIfPresentInAccountsTab(emailText: string) {
        cy.get(pageSelectors.filters.emailFilter).click();
        cy.get(pageSelectors.filters.emailFilterTextbox).click().type(emailText);
        cy.get(pageSelectors.general.bodyTag).then(($body) => {
            const $label = $body.find(pageSelectors.messages.noResultFoundLabel);

            if ($label.length === 0 || !Cypress.$($label).is(':visible')) {
                cy.get(pageSelectors.filters.emailFilterAccountCheckbox).click();
                cy.get(pageSelectors.general.bodyTag).click(0, 0);
                this.selectMultipleUser();
                this.clickOnActionButton();
                this.clickOnDeleteButtonFromActionMenu();
                this.clickOnDeleteUserButtonFromModal();
            } else {
                cy.log('Skipping: No result found is visible.');
                cy.get(pageSelectors.general.bodyTag).click(0, 0);
            }
        });
    }

    verifyFilterDialogClosed() {
        cy.get(pageSelectors.dialogs.filterDialog).should('not.exist');
    }

    verifyEmailErrorMessage(message: string) {
        cy.get(pageSelectors.messages.emailErrorMessage).should('be.visible').and('have.text', message);
    }

    verifyAuthenticationFilterVisible(filterName: string) {
        cy.wait(2000);
        cy.get(pageSelectors.general.bodyTag).then(($body) => {
            const $el = $body.find(pageSelectors.filters.authenticationTypeFilter);
            if ($el.length && Cypress.dom.isVisible($el[0])) {
                return;
            }
            // Not present or not visible: click Add Filter
            cy.get(pageSelectors.buttons.addFilterButton).click();
            cy.get(pageSelectors.filters.filterOption(filterName)).should('be.visible').click();
            cy.get(pageSelectors.general.bodyTag).click(0, 0);
        });
    }

    clickOnAuthenticactionTypeFilter() {
        cy.get(pageSelectors.filters.authenticationTypeFilter).should('be.visible').click();
    }

    applyAuthenticationFilter(type: string) {
        cy.get(pageSelectors.filters.authenticationSearchTextbox).click().type(type);
        cy.get(pageSelectors.filters.authenticationCheckbox).click();
        cy.get(pageSelectors.general.bodyTag).click(0, 0);
    }

    verifyAuthenticationTypeInGrid() {
        cy.get(pageSelectors.filters.authenticationTypeGrid).should('be.visible');
    }

    enterAuthenticationType(type: string) {
        cy.get(pageSelectors.filters.authenticationSearchTextbox).click().type(type);
    }

    clickOnClearButton() {
        cy.get(pageSelectors.buttons.clearButton).click({ force: true });
    }

    verifyTextRemovedFromTextbox() {
        cy.get(pageSelectors.filters.authenticationSearchTextbox).should('be.empty');
    }

    verifyLastSignInFilterIsVisible(label: string) {
        cy.get(pageSelectors.general.bodyTag).then(($body) => {
            const $btn = $body.find(pageSelectors.filters.lastSignInFilter);
            const isVisible = $btn.length > 0 && Cypress.$($btn).is(':visible');

            if (!isVisible) {
                this.clickAddFilterButton();
                this.checkFilter(label);
                cy.get(pageSelectors.general.bodyTag).click();
            }
        });
    }

    verifyAllUsers() {
        cy.get(pageSelectors.table.accountListEmails).should('have.length.gt', 2);
    }

    verifyRoleFilterVisible() {
        this.clickAddFilterButton();
        this.checkFilter('Role');
        cy.get(pageSelectors.filters.roleFilter).should('be.visible');
    }

    clickOnRoleFilter() {
        cy.get(pageSelectors.general.bodyTag).click(0, 0);
        cy.get(pageSelectors.filters.roleFilter).click();
    }

    selectRoleInRoleFilter(role: string) {
        cy.get(pageSelectors.filters.roleSearchTextbox).click().type(role);
        cy.get(pageSelectors.filters.roleCheckbox(role)).click({force: true});
        cy.get(pageSelectors.general.bodyTag).click(0, 0);
    }

    verifyRoleInGrid(role: string) {
        cy.get(pageSelectors.filters.roleGrid(role)).should('contain.text', role);
    }

    enterRoleType(role: string) {
        cy.get(pageSelectors.filters.roleSearchTextbox).click().type(role);
    }

    verifyNoResultFoundMessageForRoleFilter(message: string) {
        cy.get(pageSelectors.messages.noResultFoundLabel).should('be.visible').and('have.text', message);
    }

    verifyTextRemovedFromRoleTextbox() {
        cy.get(pageSelectors.filters.roleSearchTextbox).should('be.empty');
    }
}

export default UserManagmentPage;
