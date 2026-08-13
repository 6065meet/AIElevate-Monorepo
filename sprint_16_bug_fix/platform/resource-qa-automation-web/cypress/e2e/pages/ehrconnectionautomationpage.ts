import getEnvConfig from '../../config';
const config = getEnvConfig(Cypress.env('env') || 'test');

class EhrConnectionPage {
    private ehrConnectionSectionLink: string;
    private ehrConnectionTitle: string;
    private createOrganizationButton: string;
    private pageInstructions: string;
    private createOrganizationDialog: string;
    private createOrganizationDialogTitle: string;
    private createOrganizationDialogDescription: string;
    private cancelButton: string;
    private nextButton: string;
    private transferFrequencyDropdown: string;
    private transferFrequencyOptions: string;
    private organizationNameInput: string;
    private descriptionInput: string;
    private orgNameError: string;
    private listOfOrgnization: string;
    private rowsPerPageTrigger: string;
    private rowsPerPageListbox: string;
    private rowsPerPageOption: (value: string) => string;
    private selectedValue: string;
    private lstFrequencyColumn: string;
    private lstLastUpdatedColumn: string;
    private startTimeDropdown: string;
    private transferFrequencyOption: (freq: string) => string;
    private startTimeOption: (time: string) => string;
    private adminDropdown: string;
    private adminCheckbox: (email: string) => string;
    private vendorDropdown: string;
    private vendorOption: (vendor: string) => string;
    private ehrDialog: string;
    private domainInput: string;
    private portInput: string;
    private databaseInput: string;
    private usernameInput: string;
    private passwordInput: string;
    private testConnectionButton: string;
    private backButton: string;
    private createOrgPassword: string;
    private connectionSuccessMessage: string;
    private confirmDialog: string;
    private completeSetupButton: string;
    private successToaster: string;
    private duplicateOrganizationError: string;
    private gridContainer: string;
    private orgNameCell: string;
    private rowLocator: string;
    private menuButton: string;
    private actionsMenu: string;
    private actionItemRole: (actionButton: string) => string;
    private deleteOrganizationDialog: string;
    private deleteOrganizationDialogNextButton: string;
    private confirmDeleteInput: string;
    private deleteOrganizationButton: string;
    private toastMessage: (orgName: string) => string;
    private orgRow: string;
    private lstOrgName: string;
    private statusCell: string;
    private lstStatus: string;
    private orgNameDropdown: string;
    private orgNameFilterTextbox: string;
    private orgNameCheckbox: string;
    private bodyTag: string;
    private orgNameList: string;
    private errorMessage: string;
    private invalidDeleteError: string;
    private withTokenOrgName: string;

    constructor() {
        this.createOrgPassword = Cypress.env('CREATE_ORG_PASSWORD');
        this.ehrConnectionSectionLink = 'a[href="/ehr-connection"]';
        this.ehrConnectionTitle = 'h1.scroll-m-20.text-foreground.tracking-tight.font-semibold.text-2xl.mb-2';
        this.createOrganizationButton = 'button:has(span.ailevate-button-label:contains("Create Organization"))';
        this.pageInstructions = 'p[data-testid="page-instructions"]';
        this.createOrganizationDialog = 'section[role="dialog"][aria-label="Create Organization"]';
        this.createOrganizationDialogTitle = 'div.text-2xl.font-semibold';
        this.createOrganizationDialogDescription = `${this.createOrganizationDialog} .text-sm.mb-6`;
        this.cancelButton = `${this.createOrganizationDialog} button[aria-label="Cancel"]`;
        this.nextButton = `${this.createOrganizationDialog} button[aria-label="Next"]`;
        this.transferFrequencyDropdown = 'button[aria-labelledby*="react-aria"][aria-haspopup="listbox"] span:contains("Select frequency")';
        this.transferFrequencyOptions = 'div[role="listbox"] div[role="option"]';
        this.transferFrequencyOption = (freq: string) => `div[role="option"][data-key="${freq}"]`;
        this.organizationNameInput = 'input#org-name';
        this.descriptionInput = 'input#org-description';
        this.orgNameError = 'span.text-destructive';
        this.listOfOrgnization = 'div.ag-viewport div[col-id="name"]';
        this.rowsPerPageTrigger = '[data-testid="fancy-data-table-page-size-trigger"]';
        this.rowsPerPageListbox = '[data-testid="fancy-data-table-page-size-listbox"]';
        this.rowsPerPageOption = (value: string) => `${this.rowsPerPageListbox} [data-key="${value}"]`;
        this.selectedValue = `${this.rowsPerPageTrigger} span.line-clamp-1`;
        this.lstFrequencyColumn = 'div.ag-cell-value[col-id="frequency"] > div';
        this.lstLastUpdatedColumn = 'div.ag-cell-value[col-id="updated_at"] span';
        this.startTimeDropdown = 'button[aria-label="Start Time"]';
        this.startTimeOption = (time: string) => `div[role="option"][data-key="${time}"]`;
        this.adminDropdown = '[data-testid="basic-picker--container"]:has(span:contains("Select or create admins")) button[data-testid="basic-picker--button"]';
        this.adminCheckbox = (email: string) => `div[role="row"][data-key="${email}"] input[type="checkbox"]`;
        this.vendorDropdown = 'button:has(span:contains("Select vendor"))';
        this.vendorOption = (vendor: string) => `div[role="option"][data-key="${vendor}"]`;
        this.ehrDialog = 'section[role="dialog"][aria-label="Create Organization"]';
        this.domainInput = '#domain-or-ip';
        this.portInput = '#port';
        this.databaseInput = '#database';
        this.usernameInput = '#username';
        this.passwordInput = '#password';
        this.testConnectionButton = 'button[aria-label="Test Connection"]';
        this.backButton = 'button[aria-label="Back"]';
        this.connectionSuccessMessage = 'div:has(div.font-bold:contains("Connection Success"))';
        this.confirmDialog = 'div.text-2xl:contains("Confirm")';
        this.completeSetupButton = 'button:contains("Complete Setup")';
        this.successToaster = 'div:contains("Organization Successfully Created!")';
        this.duplicateOrganizationError = 'span[slot="errorMessage"].text-destructive';
        this.gridContainer = '.ag-center-cols-container';
        this.orgNameCell = '.ag-cell[col-id="name"]';
        this.rowLocator = 'div.ag-viewport.ag-center-cols-viewport .ag-row';
        this.menuButton = 'div[role="gridcell"][col-id="actions"] button[aria-label="Menu"] > span > svg';
        this.actionsMenu = 'div[role="menu"]';
        this.actionItemRole = (actionButton: string) => `div[role="menuitem"]:contains("${actionButton}")`;
        this.deleteOrganizationDialog = 'section[role="dialog"][aria-label="Delete Organization?"]';
        this.deleteOrganizationDialogNextButton = 'button[aria-label="Next"]';
        this.confirmDeleteInput = '#confirm-delete';
        this.deleteOrganizationButton = 'button[aria-label="Delete Organization"]';
        this.toastMessage = (orgName: string) => `ol[tabindex="-1"] li[role="alert"]:contains("Organization Deleted"):contains("${orgName}")`;
        this.orgRow = 'div[role="row"]';
        this.lstOrgName = 'div[col-id="name"][role="gridcell"] div';
        this.statusCell = 'div[col-id="status"][role="gridcell"] div[role="gridcell"]';
        this.lstStatus = 'div[col-id="status"] div[role="gridcell"]';
        this.orgNameDropdown = 'div[data-testid="organization-picker-wrapper"] button';
        this.orgNameFilterTextbox = 'input[placeholder="Organization Name"]';
        this.orgNameCheckbox = 'div[data-selection-mode="multiple"] label > div';
        this.bodyTag = 'body';
        this.orgNameList = 'div.ag-viewport div[col-id="name"] div';
        this.errorMessage = 'div.p-4';
        this.invalidDeleteError = 'span[slot="errorMessage"].text-destructive';
    }

    verifyEHRConnectionSectionVisible() {
        cy.get(this.ehrConnectionSectionLink).should('be.visible');
    }

    clickEHRConnectionSection() {
        cy.get(this.ehrConnectionSectionLink).click();
    }

    verifyEHRConnectionUrl() {
        cy.url().should('eq', 'https://app.test-env.eng.ailevate.com/ehr-connection');
    }

    verifyEHRConnectionTitle(expectedTitle: string) {
        cy.get(this.ehrConnectionTitle)
            .should('be.visible')
            .invoke('text')
            .then(text => {
                expect(text.trim()).to.eq(expectedTitle);
            });
    }

    verifyCreateOrganizationButtonVisible() {
        cy.get(this.createOrganizationButton).should('be.visible');
    }

    verifyPageInstructions(expectedText: string) {
        cy.get(this.pageInstructions)
            .should('be.visible')
            .and('have.text', expectedText);
    }

    clickCreateOrganizationButton() {
        cy.get(this.createOrganizationButton).click();
    }

    verifyCreateOrganizationDialogVisible() {
        cy.get(this.createOrganizationDialog).should('be.visible');
    }

    verifyCreateOrganizationDialogTitle(expectedTitle: string) {
        cy.get(this.createOrganizationDialogTitle)
            .should('be.visible')
            .and('have.text', expectedTitle);
    }

    verifyCreateOrganizationDialogDescription(expectedDescription: string) {
        cy.get(this.createOrganizationDialogDescription).should('have.text', expectedDescription);
    }

    verifyCancelButtonVisible() {
        cy.get(this.cancelButton).should('be.visible');
    }

    clickCancelButton() {
        cy.get(this.cancelButton).click();
    }

    verifyNextButtonVisible() {
        cy.get(this.nextButton).should('be.visible');
    }

    clickTransferFrequencyDropdown() {
        cy.get(this.transferFrequencyDropdown).click();
    }

    verifyTransferFrequencyOptions(expectedOptions: string[]) {
        cy.get(this.transferFrequencyOptions)
            .should('have.length', expectedOptions.length)
            .each(($el, index) => {
                expect($el.text().trim()).to.eq(expectedOptions[index]);
            });
    }

    enterInvalidOrganizationName() {
        cy.get(this.organizationNameInput).clear().type(' ');
        cy.get(this.descriptionInput).click();
    }

    verifyOrganizationNameError(expectedMessage: string) {
        cy.get(this.orgNameError)
            .scrollIntoView()
            .should('exist')
            .and('contain.text', expectedMessage);
    }

    focusDescriptionField() {
        cy.get(this.descriptionInput).click();
    }

    verifyListOfOrgnization() {
        cy.get(this.listOfOrgnization).then(($all) => {
            const total = $all.length
            const visible = Cypress.$($all).filter(':visible').length
            expect(visible, 'visible equals total').to.eq(total)
        });
    }

    verifyRowsPerPageSelectorVisible() {
        cy.get(this.rowsPerPageTrigger)
            .should('exist')
            .should('be.visible')
            .then(($el) => cy.wrap($el));
    }

    clickRowsPerPageTrigger() {
        cy.get(this.rowsPerPageTrigger)
            .should('be.visible')
            .should('not.be.disabled')
            .then(($btn) => {
                cy.wrap($btn).click({ force: true });
            });
    }

    verifyListboxVisible() {
        cy.get(this.rowsPerPageListbox)
            .should('exist')
            .should('be.visible')
            .then(($el) => cy.wrap($el));
    }

    selectRowsPerPage(value: string) {
        cy.get(this.rowsPerPageListbox)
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
        cy.get(this.selectedValue).should('have.text', value);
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
        this.verifyColumnShouldNotBeEmpty(this.lstFrequencyColumn);
    }

    verifyLastUpdatedColumnNotEmpty() {
        this.verifyColumnShouldNotBeEmpty(this.lstLastUpdatedColumn);
    }

    verifyStatusColumnNotEmpty() {
        this.verifyColumnShouldNotBeEmpty(this.lstStatus);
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
        cy.get(this.organizationNameInput).type(this.withTokenOrgName);

        cy.writeFile('cypress/fixtures/runtime/org.json', { withTokenOrgName: this.withTokenOrgName });
    }

    enterDescription(desc: string) {
        cy.get(this.descriptionInput).type(desc);
    }

    selectTransferFrequency(freq: string) {
        cy.get(this.transferFrequencyDropdown).click();
        cy.get(this.transferFrequencyOption(freq)).click();
    }

    selectStartTime(time: string) {
        cy.get(this.startTimeDropdown).click();
        cy.get(this.startTimeOption(time)).click();
    }

    selectAdmin(email: string) {
        cy.get(this.adminDropdown).click();
        cy.get(this.adminCheckbox(email)).check({ force: true });
        cy.get('div.fixed[data-rac]').click({ force: true, multiple: true });
    }

    verifyNextButtonEnabled() {
        cy.get(this.nextButton).should('not.be.disabled');
    }

    selectVendor(vendor: string) {
        cy.get(this.vendorDropdown).click();
        cy.get(this.vendorOption(vendor)).click();
    }

    clickNext() {
        cy.get(this.nextButton).click();
    }

    verifyEhrDialogVisible() {
        cy.get(this.ehrDialog).should('be.visible');
        cy.contains('Connect to EHR System').should('be.visible');
    }

    enterDomainOrIp(value: string) {
        cy.get(this.domainInput).clear().type(value);
    }

    enterPort(value: string) {
        cy.get(this.portInput).clear().type(value);
    }

    enterDatabase(value: string) {
        cy.get(this.databaseInput).clear().type(value);
    }

    enterUsername(value: string) {
        cy.get(this.usernameInput).clear().type(value);
    }

    enterPasswordFromEnv() {
        cy.get(this.passwordInput)
            .clear()
            .type(this.createOrgPassword, { parseSpecialCharSequences: false });
    }

    verifyTestConnectionEnabled() {
        cy.get(this.testConnectionButton).should('not.be.disabled');
    }

    clickTestConnection() {
        cy.get(this.testConnectionButton).should('not.be.disabled').click();
    }

    clickBack() {
        cy.get(this.backButton).click();
    }

    verifyConnectionSuccess() {
        cy.get(this.connectionSuccessMessage)
            .should('be.visible')
            .and('contain.text', 'Connection Success');
    }

    verifyConfirmDialogVisible() {
        cy.get(this.confirmDialog)
            .scrollIntoView()
            .should('be.visible');
    }

    clickCompleteSetupButton() {
        cy.get(this.completeSetupButton)
            .scrollIntoView()
            .should('be.enabled')
            .click();
    }

    verifySuccessToasterVisible() {
        cy.get(this.successToaster)
            .should('be.visible')
            .and('contain.text', 'Organization Successfully Created!');
    }

    verifyDuplicateOrganizationError(expectedMessage: string) {
        cy.get(this.duplicateOrganizationError)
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

        cy.get(this.gridContainer)
            .contains(this.orgNameCell, this.withTokenOrgName)
            .parents(this.rowLocator)
            .find(this.menuButton)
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

        cy.get(this.gridContainer)
            .contains(this.orgNameCell, connectionName)
            .parents(this.rowLocator)
            .find(this.menuButton)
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
        cy.get(this.actionsMenu)
            .should('be.visible')
            .within(() => {
                cy.get(this.actionItemRole(actionButton))
                    .filter(':visible')
                    .click({ force: true });
            });
    }

    verifyDeleteOrganizationDialogVisible() {
        cy.get(this.deleteOrganizationDialog).should('be.visible');
    }

    confirmDeleteNext() {
        cy.get(this.deleteOrganizationDialog)
            .should('be.visible')
            .find(this.deleteOrganizationDialogNextButton)
            .click();
    }

    verifyDeleteButtonDisabled() {
        cy.get(this.deleteOrganizationButton).should('be.disabled');
    }

    verifyDeleteButtonEnabled() {
        cy.get(this.deleteOrganizationButton).should('not.be.disabled');
    }

    enterDeleteConfirmationText(deleteText: string) {
        cy.get(this.confirmDeleteInput).clear().type(deleteText);
    }

    clickDeleteOrganizationButton() {
        cy.get(this.deleteOrganizationButton).click();
    }

    verifyDeleteSuccessToast() {
        cy.get(this.toastMessage(this.withTokenOrgName))
            .should('be.visible');
    }

    assertOrgStatus = (orgName: string, expectedStatus: string) => {
        cy.get(this.orgRow)
            .filter(`:has(${this.lstOrgName}:contains("${orgName}"))`)
            .find(this.statusCell)
            .should('have.text', expectedStatus);
    };

    verifyColorForHealthyStatus() {
        cy.get('div.' + Cypress.$.escapeSelector('bg-[#DDF8DE]')).should('be.visible');
    }

    clickOnOrgDropdown() {
        cy.get(this.orgNameDropdown).click();
    }

    enterOrgNameinFilterTextbox(orgName: string) {
        cy.get(this.orgNameFilterTextbox).click().type(orgName);
    }

    clickOnCheckbox() {
        cy.get(this.orgNameCheckbox).click();
        cy.get(this.bodyTag).click(0, 0);
    }

    verifyOrgNameInList(orgName: string) {
        cy.get(this.orgNameList).then(($cells) => {
            const cellTexts = $cells
                .map((i, el) => Cypress.$(el).text().trim())
                .get();

            expect(cellTexts.includes(orgName.trim()), `User "${orgName}" found in the list`).to.be.true;
        });
    }

    verifyErrorMessage(errorMessage: string) {
        cy.get(this.errorMessage).should('be.visible').and('have.text', errorMessage);
    }

    verifyInvalidDeleteErrorText(expected: string) {
        cy.get(this.invalidDeleteError).should('be.visible').and('have.text', expected);
    }

    refershPage() {
        cy.reload();
    }
    
    clickOnEhrConnection(connectionName: string) {
        cy.get(this.orgNameCell).contains(connectionName).click();
    }
}

export default EhrConnectionPage;