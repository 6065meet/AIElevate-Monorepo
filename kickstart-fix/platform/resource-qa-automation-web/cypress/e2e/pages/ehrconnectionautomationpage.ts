import { LegacyTestSelectors } from '@/library-common-resources/testing/legacySelectors';

const pageSelectors = LegacyTestSelectors.pages.EhrConnection

class EhrConnectionPage {
    private createOrgPassword = Cypress.env('CREATE_ORG_PASSWORD');
    private withTokenOrgName: string;
    private url = Cypress.env('baseUrl');

    verifyEHRConnectionSectionVisible() {
        cy.get(pageSelectors.navigation.ehrConnectionSectionLink).should('be.visible');
    }

    clickEHRConnectionSection() {
        cy.get(pageSelectors.navigation.ehrConnectionSectionLink).click();
    }

    verifyEHRConnectionUrl() {
        cy.url().should('eq', 'https://app.test-env.eng.ailevate.com/ehr-connection');
    }

    verifyEHRConnectionTitle(expectedTitle: string) {
        cy.get(pageSelectors.headers.ehrConnectionTitle)
            .should('be.visible')
            .invoke('text')
            .then(text => {
                expect(text.trim()).to.eq(expectedTitle);
            });
    }

    verifyCreateOrganizationButtonVisible() {
        cy.get(pageSelectors.buttons.createOrganizationButton).should('be.visible');
    }

    verifyPageInstructions(expectedText: string) {
        cy.get(pageSelectors.headers.pageInstructions)
            .should('be.visible')
            .and('have.text', expectedText);
    }

    clickCreateOrganizationButton() {
        cy.get(pageSelectors.buttons.createOrganizationButton).click();
    }

    verifyCreateOrganizationDialogVisible() {
        cy.get(pageSelectors.dialogs.createOrganizationDialog).should('be.visible');
    }

    verifyCreateOrganizationDialogTitle(expectedTitle: string) {
        cy.get(pageSelectors.dialogs.createOrganizationDialogTitle)
            .should('be.visible')
            .and('have.text', expectedTitle);
    }

    verifyCreateOrganizationDialogDescription(expectedDescription: string) {
        cy.get(pageSelectors.dialogs.createOrganizationDialogDescription).should('have.text', expectedDescription);
    }

    verifyCancelButtonVisible() {
        cy.get(pageSelectors.buttons.cancelButton).should('be.visible');
    }

    clickCancelButton() {
        cy.get(pageSelectors.buttons.cancelButton).click();
    }

    verifyNextButtonVisible() {
        cy.get(pageSelectors.buttons.nextButton).should('be.visible');
    }

    clickTransferFrequencyDropdown() {
        cy.get(pageSelectors.dropdowns.transferFrequencyDropdown).click();
    }

    verifyTransferFrequencyOptions(expectedOptions: string[]) {
        cy.get(pageSelectors.dropdowns.transferFrequencyOption(''))
            .parent()
            .find('[role="option"]')
            .should('have.length', expectedOptions.length)
            .each(($el, index) => {
                expect($el.text().trim()).to.eq(expectedOptions[index]);
            });
    }

    enterInvalidOrganizationName() {
        cy.get(pageSelectors.formInputs.organizationNameInput).clear().type(' ');
        cy.get(pageSelectors.formInputs.descriptionInput).click();
    }

    verifyOrganizationNameError(expectedMessage: string) {
        cy.get(pageSelectors.messages.orgNameError)
            .scrollIntoView()
            .should('exist')
            .and('contain.text', expectedMessage);
    }

    focusDescriptionField() {
        cy.get(pageSelectors.formInputs.descriptionInput).click();
    }

    verifyListOfOrgnization() {
        cy.get(pageSelectors.table.listOfOrgnization).then(($all) => {
            const total = $all.length
            const visible = Cypress.$($all).filter(':visible').length
            expect(visible, 'visible equals total').to.eq(total)
        });
    }

    verifyRowsPerPageSelectorVisible() {
        cy.get(pageSelectors.table.rowsPerPageTrigger)
            .should('exist')
            .should('be.visible')
            .then(($el) => cy.wrap($el));
    }

    clickRowsPerPageTrigger() {
        cy.get(pageSelectors.table.rowsPerPageTrigger)
            .should('be.visible')
            .should('not.be.disabled')
            .then(($btn) => {
                cy.wrap($btn).click({ force: true });
            });
    }

    verifyListboxVisible() {
        cy.get(pageSelectors.table.rowsPerPageListbox)
            .should('exist')
            .should('be.visible')
            .then(($el) => cy.wrap($el));
    }

    selectRowsPerPage(value: string) {
        cy.get(pageSelectors.table.rowsPerPageListbox)
            .should('be.visible')
            .within(() => {
                cy.get(`[data-key="${value}"]`)
                    .should('exist')
                    .should('be.visible')
                    .then(($option) => {
                        cy.wrap($option).click({ force: true });
                    });
            });
    }

    verifySelectedValue(value: string) {
        cy.get(pageSelectors.table.selectedValue).should('have.text', value);
    }

    verifyColumnShouldNotBeEmpty(locator: string) {
        cy.get(locator)
            .should('have.length.greaterThan', 0)
            .each(($cell) => {
                const text = $cell.text().trim();
                expect(text).to.have.length.greaterThan(0);
            });
    }

    verifyFrequencyColumnNotEmpty() {
        this.verifyColumnShouldNotBeEmpty(pageSelectors.table.lstFrequencyColumn);
    }

    verifyLastUpdatedColumnNotEmpty() {
        this.verifyColumnShouldNotBeEmpty(pageSelectors.table.lstLastUpdatedColumn);
    }

    verifyStatusColumnNotEmpty() {
        this.verifyColumnShouldNotBeEmpty(pageSelectors.table.lstStatus);
    }

    randomAlpha(len = 5): string {
        let out = '';
        for (let i = 0; i < len; i++) {
            const code = Math.floor(Math.random() * 26) + 97; // 'a'..'z'
            out += String.fromCharCode(code);
        }
        return out;
    }

    enterOrganizationName(name: string) {
        this.withTokenOrgName = `${name}_${this.randomAlpha(5)}`;
        cy.get(pageSelectors.formInputs.organizationNameInput).type(this.withTokenOrgName);

        cy.writeFile('cypress/fixtures/runtime/org.json', { withTokenOrgName: this.withTokenOrgName });
    }

    enterDescription(desc: string) {
        cy.get(pageSelectors.formInputs.descriptionInput).type(desc);
    }

    selectTransferFrequency(freq: string) {
        cy.get(pageSelectors.dropdowns.transferFrequencyDropdown).click();
        cy.get(pageSelectors.dropdowns.transferFrequencyOption(freq)).click();
    }

    selectStartTime(time: string) {
        cy.get(pageSelectors.dropdowns.startTimeDropdown).click();
        cy.get(pageSelectors.dropdowns.startTimeOption(time)).click();
    }

    selectAdmin(email: string) {
        cy.get(pageSelectors.dropdowns.adminDropdown).click();
        cy.get(pageSelectors.dropdowns.adminCheckbox(email)).check({ force: true });
        cy.get('div.fixed[data-rac]').click({ force: true, multiple: true });
    }

    verifyNextButtonEnabled() {
        cy.get(pageSelectors.buttons.nextButton).should('not.be.disabled');
    }

    selectVendor(vendor: string) {
        cy.get(pageSelectors.dropdowns.vendorDropdown).click();
        cy.get(pageSelectors.dropdowns.vendorOption(vendor)).click();
    }

    clickNext() {
        cy.get(pageSelectors.buttons.nextButton).click();
    }

    verifyEhrDialogVisible() {
        cy.get(pageSelectors.dialogs.ehrDialog).should('be.visible');
        cy.contains('Connect to EHR System').should('be.visible');
    }

    enterDomainOrIp(value: string) {
        cy.get(pageSelectors.formInputs.domainInput).clear().type(value);
    }

    enterPort(value: string) {
        cy.get(pageSelectors.formInputs.portInput).clear().type(value);
    }

    enterDatabase(value: string) {
        cy.get(pageSelectors.formInputs.databaseInput).clear().type(value);
    }

    enterUsername(value: string) {
        cy.get(pageSelectors.formInputs.usernameInput).clear().type(value);
    }

    enterPasswordFromEnv() {
        cy.get(pageSelectors.formInputs.passwordInput)
            .clear()
            .type(this.createOrgPassword, { parseSpecialCharSequences: false });
    }

    verifyTestConnectionEnabled() {
        cy.get(pageSelectors.buttons.testConnectionButton).should('not.be.disabled');
    }

    clickTestConnection() {
        cy.get(pageSelectors.buttons.testConnectionButton).should('not.be.disabled').click();
    }

    clickBack() {
        cy.get(pageSelectors.buttons.backButton).click();
    }

    verifyConnectionSuccess() {
        cy.get(pageSelectors.messages.connectionSuccessMessage)
            .should('be.visible')
            .and('contain.text', 'Connection Success');
    }

    verifyConfirmDialogVisible() {
        cy.get(pageSelectors.dialogs.confirmDialog)
            .scrollIntoView()
            .should('be.visible');
    }

    clickCompleteSetupButton() {
        cy.intercept('POST', '**/api/organizations/create**').as('createOrg');
        cy.get(pageSelectors.buttons.completeSetupButton)
            .scrollIntoView()
            .should('be.enabled')
            .click();

        cy.wait('@createOrg').then((interception) => {
            const body = interception.response?.body as any;

            const id = body?.id;

            expect(id, 'org id present').to.be.ok;

            cy.writeFile('cypress/fixtures/runtime/connection.json', { id }, { log: true });
        });
    }

    verifySuccessToasterVisible() {
        cy.get(pageSelectors.messages.successToaster)
            .should('be.visible')
            .and('contain.text', 'Organization Successfully Created!');
    }

    verifyDuplicateOrganizationError(expectedMessage: string) {
        cy.get(pageSelectors.messages.duplicateOrganizationError)
            .scrollIntoView()
            .should('be.visible')
            .and('have.text', expectedMessage);
    }

    openActionsMenuFor() {
        cy.wait(3000);
        cy.url().as('before');

        cy.window().then((win) => {
            cy.stub(win.history, 'pushState').as('push');
            cy.stub(win.history, 'replaceState').as('replace');
        });

        cy.get(pageSelectors.table.gridContainer)
            .contains(pageSelectors.table.orgNameCell, this.withTokenOrgName)
            .parents(pageSelectors.table.rowLocator)
            .find(pageSelectors.table.menuButton)
            .click()
            .then(() => {
                // Check if wrong dialog appeared (Edit Organization)
                cy.get('section[aria-label="Edit Organization"]').then($dialog => {
                    if ($dialog.length) {
                        // Wrong dialog opened, click cancel
                        cy.wrap($dialog).find('button[aria-label="Cancel"]').click();
                        cy.log(`Edit Organization dialog appeared for ${this.withTokenOrgName}, clicked Cancel`);
                    }
                });
            });
    }

    openActionsMenuForTestConnection(connectionName: string) {
        cy.wait(3000);
        cy.url().as('before');

        cy.window().then((win) => {
            cy.stub(win.history, 'pushState').as('push');
            cy.stub(win.history, 'replaceState').as('replace');
        });

        cy.get(pageSelectors.table.gridContainer)
            .contains(pageSelectors.table.orgNameCell, connectionName)
            .parents(pageSelectors.table.rowLocator)
            .find(pageSelectors.table.menuButton)
            .click()
            .then(() => {
                // Check if wrong dialog appeared (Edit Organization)
                cy.get('section[aria-label="Edit Organization"]').then($dialog => {
                    if ($dialog.length) {
                        // Wrong dialog opened, click cancel
                        cy.wrap($dialog).find('button[aria-label="Cancel"]').click();
                        cy.log(`Edit Organization dialog appeared for ${this.withTokenOrgName}, clicked Cancel`);
                    }
                });
            });
    }

    selectDeleteAction(actionButton: string) {
        cy.get(pageSelectors.table.actionsMenu)
            .should('be.visible')
            .within(() => {
                cy.get(pageSelectors.table.actionItemRole(actionButton))
                    .filter(':visible')
                    .click({ force: true });
            });
    }

    verifyDeleteOrganizationDialogVisible() {
        cy.get(pageSelectors.dialogs.deleteOrganizationDialog).should('be.visible');
    }

    confirmDeleteNext() {
        cy.get(pageSelectors.dialogs.deleteOrganizationDialog)
            .should('be.visible')
            .find(pageSelectors.dialogs.deleteOrganizationDialogNextButton)
            .click();
    }

    verifyDeleteButtonDisabled() {
        cy.get(pageSelectors.buttons.deleteOrganizationButton).should('be.disabled');
    }

    verifyDeleteButtonEnabled() {
        cy.get(pageSelectors.buttons.deleteOrganizationButton).should('not.be.disabled');
    }

    enterDeleteConfirmationText(deleteText: string) {
        cy.get(pageSelectors.formInputs.confirmDeleteInput).clear().type(deleteText);
    }

    clickDeleteOrganizationButton() {
        cy.get(pageSelectors.buttons.deleteOrganizationButton).click();
    }

    verifyDeleteSuccessToast() {
        cy.get(pageSelectors.messages.toastMessage(this.withTokenOrgName))
            .should('be.visible');
    }

    assertOrgStatus = (orgName: string, expectedStatus: string) => {
        cy.get(pageSelectors.table.orgRow)
            .filter(`:has(${pageSelectors.table.lstOrgName}:contains("${orgName}"))`)
            .find(pageSelectors.table.statusCell)
            .should('have.text', expectedStatus);
    };

    verifyColorForHealthyStatus() {
        cy.get('div.' + Cypress.$.escapeSelector('bg-[#DDF8DE]')).should('be.visible');
    }

    clickOnOrgDropdown() {
        cy.get(pageSelectors.dropdowns.orgNameDropdown).click();
    }

    enterOrgNameinFilterTextbox(orgName: string) {
        cy.get(pageSelectors.filters.orgNameFilterTextbox).click().type(orgName);
    }

    clickOnCheckbox() {
        cy.get(pageSelectors.filters.orgNameCheckbox).click();
        cy.get(pageSelectors.general.bodyTag).click(0, 0);
    }

    verifyOrgNameInList(orgName: string) {
        cy.get(pageSelectors.table.orgNameList).then(($cells) => {
            const cellTexts = $cells
                .map((i, el) => Cypress.$(el).text().trim())
                .get();

            expect(cellTexts.includes(orgName.trim()), `User "${orgName}" found in the list`).to.be.true;
        });
    }

    verifyErrorMessage(errorMessage: string) {
        cy.get(pageSelectors.messages.errorMessage).should('be.visible').and('have.text', errorMessage);
    }

    verifyInvalidDeleteErrorText(expected: string) {
        cy.get(pageSelectors.messages.invalidDeleteError).should('be.visible').and('have.text', expected);
    }

    refershPage() {
        cy.reload();
    }

    clickOnEhrConnection(connectionName: string) {
        cy.get(pageSelectors.table.orgNameCell).contains(connectionName).click();
    }

    deleteEhrFromAPI() {
        cy.readFile('cypress/fixtures/runtime/connection.json')
            .should(Cypress._.noop)
            .then((jsonMaybe: { id?: string } | null) => {
                if (!jsonMaybe || !jsonMaybe.id) {
                    cy.log('connection.json missing or no id, skipping delete');
                    return;
                }

                return cy.request({
                    method: 'DELETE',
                    url: `${this.url}/api/organizations/${jsonMaybe.id}`,
                    headers: { 'Content-Type': 'application/json' },
                    failOnStatusCode: false,
                });
            })
            .then(() => {
                return cy.writeFile('cypress/fixtures/runtime/connection.json', {});
            });
    }
}

export default EhrConnectionPage;
