import getEnvConfig from '../../config';
const config = getEnvConfig(Cypress.env('env') || 'test');

class AuthenticationPage {
    private authenticationLabel: string;
    private microsoftAuthenticationText: string;
    private authenticationLink: string;
    private microsoftPageTitle: string;
    private authenticationMenuCollapsed: string;
    private authenticationMenuOpen: string;
    private contentLabel: string;
    private statusTab: string;
    private status: (status: string) => string;
    private protocolTab: string;
    private protocolType: string;
    private saveButton: string;
    private signUpToggleButton: string;
    private cardLabel: (cardName: string) => string;
    private optionGeneralCard: (option: string) => string;
    private searchTextbox: string;
    private searchedTab: string;
    private errorMessage: string;
    private trashIcon: string;
    private groupNameTextbox: string;
    private groupRoleButton: string;
    private selectGroupRole: (groupRole: string) => string;
    private addGroupRoleButton: string;
    private removeRoleButton: string;
    private toastMessage: string;
    private confirmationModalTitle: string;
    private leaveAnywayButton: string;
    private backButton: string;
    private bodyTag: string;
    private statusLink: string;
    private statusHeader: string;
    private statusSubTitle: string;
    private emailCard: string;
    private microsoftEntraIdCard: string;
    private autoLoginToggle: string;
    private configureViaMSSubtitle: string;
    private grantAccessAndValidateButton: string;
    private grnatAccessDialogTitle: string;
    private grantAccessCheckbox: string;
    private validateButton: string;
    private dialogCancelButton: string;
    private microsoftLink: string;
    private magicLink: string;

    constructor() {
        this.authenticationLink = 'a[href="/config/microsoft"]';
        this.microsoftAuthenticationText = 'a[href="/config/microsoft"] > span.ailevate-button-label';
        this.microsoftPageTitle = 'div.pb-2 h1';
        this.authenticationLabel = 'span.ailevate-button-label.overflow-hidden.text-ellipsis:contains("Authentication")';
        this.authenticationMenuCollapsed = 'div > div > div > div:nth-child(2) svg.lucide-chevron-up';
        this.authenticationMenuOpen = 'div > div > div > div:nth-child(2) svg.lucide-chevron-down';
        this.contentLabel = 'p[data-testid="page-instructions"]';
        this.statusTab = 'strong:contains("Status")';
        this.status = (status: string) => `span:contains("${status}")`;
        this.protocolTab = 'strong:contains("Protocol")';
        this.protocolType = 'span.text-sm.font-medium';
        this.saveButton = 'button[data-testid="button-save"]';
        this.signUpToggleButton = 'label[data-testid="switch-sign-up"]';
        this.cardLabel = (cardName: string) => `div[data-testid="page-content-body"] h2:contains("${cardName}")`;
        this.optionGeneralCard = (option: string) => `div[data-testid="page-content-row-header"] h3:contains("${option}")`;
        this.searchTextbox = 'div.flex > input';
        this.searchedTab = 'ul.flex-col span';
        this.errorMessage = 'div[data-testid="basic-picker--no-results"]';
        this.trashIcon = 'button[data-testid="button-routes.config.microsoft.roles.removerole"]';
        this.groupNameTextbox = 'input[aria-label="Entra ID Group Name"]';
        this.groupRoleButton = 'button[aria-label="Select Role"]';
        this.selectGroupRole = (groupRole: string) => `div[data-selection-mode="single"] > div > div:contains("${groupRole}")`;
        this.addGroupRoleButton = 'button[data-testid="button-add-role"]';
        this.removeRoleButton = 'section[role="dialog"] button[data-variant="destructive"]';
        this.toastMessage = 'div[data-testid="toast-title"]';
        this.confirmationModalTitle = 'div.text-xl';
        this.leaveAnywayButton = 'button[data-testid="button-leave-anyway"]';
        this.backButton = 'section[role="dialog"] button[data-variant="outline"]';
        this.bodyTag = 'body';
        this.statusLink = 'a[href="/config/status"]';
        this.statusHeader = 'div[data-testid="page-content-header"] h1';
        this.statusSubTitle = 'p[data-testid="page-instructions"]';
        this.emailCard = 'span[data-testid="auth-card-Email"]';
        this.microsoftEntraIdCard = 'span[data-testid="auth-card-Microsoft-EntraID"]';
        this.autoLoginToggle = 'label[data-testid="switch-auto-login"]';
        this.configureViaMSSubtitle = 'section:nth-child(2) p[data-testid="section-subtitle"]';
        this.grantAccessAndValidateButton = 'div[data-testid="page-content-row-header"] button[data-variant="default"]';
        this.grnatAccessDialogTitle = 'section[role="dialog"] h2[slot="title"]';
        this.grantAccessCheckbox = 'section[role="dialog"] label > div';
        this.validateButton = 'button[aria-label="Validate"]';
        this.dialogCancelButton = 'button[aria-label="Cancel"]';
        this.microsoftLink = 'span.ailevate-button-label:contains("Microsoft")';
        this.magicLink = 'a[href="/config/magiclink"]';
    }

    verifyAuthenticationTab() {
        cy.get(this.authenticationLabel).should('be.visible')
    }

    clickOnCollapsedButton() {
        cy.get(this.authenticationMenuCollapsed).click();
    }

    clickOnOpenButton() {
        cy.get(this.authenticationLabel).click();
    }

    verifyAuthenticationMenuCollapsed() {
        cy.get(this.authenticationMenuOpen).should('be.visible');
    }

    verifyAuthenticationOpen() {
        cy.get(this.authenticationMenuOpen).should('be.visible');
    }

    verifyAuthenticationLinks(text: string) {
        cy.get(this.microsoftAuthenticationText)
            .should('be.visible')
            .and('have.text', text);
    }

    clickOnLinkFromAuthenticationSection() {
        cy.get(this.authenticationLink).click();
    }

    clickOnMSLinkFromAuthenticationSection() {
        cy.get(this.microsoftLink).click();
    }

    verifyMicrosoftPageTitle(title: string) {
        cy.get(this.microsoftPageTitle)
            .should('be.visible')
            .and('have.text', title);
    }

    verifyContentOnMSPage(content: string) {
        cy.get(this.contentLabel)
            .should('be.visible')
            .and('have.text', content);
    }

    verifyStatus(status: string) {
        cy.get(this.statusTab).should('be.visible');
        cy.get(this.status(status)).should('be.visible').and('have.text', status);
    }

    verifyProtocol() {
        cy.get(this.protocolTab).should('be.visible');
        cy.get(this.protocolType).should('be.visible');
    }

    verifySaveButtonShouldBeDisplayed() {
        cy.get(this.saveButton).should('be.visible');
    }

    verifyDisabledSaveButton() {
        cy.get(this.saveButton).should('be.visible').and('be.disabled');
    }

    verifySaveButtonEnabled() {
        cy.get(this.saveButton).should('be.visible').and('be.enabled');
    }

    clickOnSignUpToggle() {
        cy.get(this.signUpToggleButton).click();
    }

    verifyCard(cardName: string) {
        cy.get(this.cardLabel(cardName)).scrollIntoView().should('be.visible');
    }

    verifyOptionInGeneralCard(option: string) {
        cy.get(this.optionGeneralCard(option)).should('be.visible');
    }

    enterSearchText(search: string) {
        cy.wait(1000); // Added the static wait for 1 sec as dynamic wait are not working and tab getting refershed after clicking on config tab
        cy.get(this.searchTextbox).type(search);
    }

    verifySearchedTab(searchTab: string) {
        cy.get(this.searchedTab).should('be.visible').and('have.text', searchTab);
    }

    verifyErrorMessage(message: string) {
        cy.get(this.errorMessage).should('be.visible').and('have.text', message);
    }

    verifyDisabledTrashIcon() {
        cy.get(this.trashIcon).should('be.visible').and('be.disabled');
    }

    verifyEnabledTrashIcon() {
        cy.get(this.trashIcon).should('be.visible').and('be.enabled');
    }

    enterGroupName(groupName: string) {
        cy.get(this.groupNameTextbox).clear().type(groupName);
    }

    removeGroupNameFromTextbox() {
        cy.get(this.groupNameTextbox).clear();
    }

    clickOnGroupRole(groupRole: string) {
        cy.get(this.groupRoleButton).click();
        cy.get(this.selectGroupRole(groupRole)).dblclick(30, 10);
    }

    clickOnSaveButton() {
        cy.get(this.saveButton).click({ force: true });
    }

    verifyCreatedGroupRoleText(createdRoleText: string) {
        cy.get(this.groupNameTextbox)
            .should('have.value', createdRoleText)
            .and('include.value', createdRoleText);
    }

    clickOnTrashIcon() {
        cy.get(this.trashIcon).click();
    }

    clickOnRemoveButton() {
        cy.wait(100); // 100ms delay ensures UI updates before verifying save button state
        cy.get(this.removeRoleButton).should('be.visible').and('be.enabled').click();
    }

    verifyDeletedGroupRoleText(createdRoleText: string) {
        cy.get(this.groupNameTextbox)
            .should('have.value', '')
            .and('not.include.value', createdRoleText);
    }

    verifyDisableAddGroupButton() {
        cy.get(this.addGroupRoleButton).should('be.disabled');
    }

    verifyEnableAddGroupButton() {
        cy.get(this.addGroupRoleButton).should('be.enabled');
    }

    verifyToastMessage(message: string) {
        cy.get(this.toastMessage).should('be.visible').and('have.text', message);
    }

    verifyTitleOfConfirmationModal(title: string) {
        cy.get(this.confirmationModalTitle).should('be.visible').and('have.text', title);
    }

    verifyLeaveAnywayButton() {
        cy.get(this.leaveAnywayButton).should('be.visible');
    }

    verifyBackButton() {
        cy.get(this.backButton).should('be.visible');
    }

    clickOnLeaveAnywayButton() {
        cy.get(this.leaveAnywayButton).should('be.visible').click();
    }

    clickOnBackButton() {
        cy.get(this.backButton).should('be.visible').click();
    }

    verifySignUpToggleDisabled() {
        cy.get(this.signUpToggleButton).then(($el) => {
            if ($el.attr('data-selected') === 'true') {
                cy.wrap($el)
                    .click()
                    .should('not.have.attr', 'data-selected');
                cy.get(this.saveButton).click();
                cy.wait(1000); // wait for save action to be completed
            }
        });
    }

    verifySignUpToggleEnabled() {
        cy.get(this.signUpToggleButton).then(($el) => {
            const isSelected = $el.attr('data-selected') === 'true';
            if (!isSelected) {
                cy.wrap($el)
                    .click()
                    .should('have.attr', 'data-selected', 'true');
                cy.get(this.saveButton).click();
                cy.wait(1000); // wait for save action to be completed 
            }
        });
    }

    clickOnRemoveGroupRoleButtonIFEnabled() {
        cy.get(this.bodyTag).then($body => {
            const $btn = $body.find(this.trashIcon);
            if ($btn.length === 0) return;

            if ($btn.is(':enabled')) {
                cy.wrap($btn).click();
                this.clickOnRemoveButton();
                this.clickOnSaveButton();
            }
        });
    }

    clickOnStatusLink() {
        cy.get(this.statusLink).should('be.visible')
        cy.get(this.statusLink).click()
    }

    verifyStatusHeader(header: string) {
        cy.get(this.statusHeader).should('be.visible').and('have.text', header);
    }

    verifyBreadCrumb(path: string) {
        cy.get('ol.flex-nowrap[aria-label="Breadcrumbs"] li span.font-normal')
            .then(($spans) => {
                const parts = Cypress._.map($spans, 'innerText')
                    .map(s => s.trim())
                    .filter(Boolean);
                const actual = parts.join(' > ');
                expect(actual).to.equal(path);
            });
    }

    verifySubTitle(subTitle: string) {
        cy.get(this.statusSubTitle).should('be.visible').and('have.text', subTitle);
    }

    verifyStatusPageTitle(pageTitle: string) {
        cy.title().should('eq', pageTitle);
    }

    verifyAutoLoginToggleDisabled() {
        cy.get(this.autoLoginToggle).then(($el) => {
            if ($el.attr('data-selected') === 'true') {
                cy.wrap($el)
                    .click()
                    .should('not.have.attr', 'data-selected');
                cy.get(this.saveButton).click();
                cy.wait(1000); // wait for save action to be completed
            }
        });
    }

    verifyAutoLoginToggleEnabled() {
        cy.get(this.autoLoginToggle).then(($el) => {
            const isSelected = $el.attr('data-selected') === 'true';
            if (!isSelected) {
                cy.wrap($el)
                    .click()
                    .should('have.attr', 'data-selected', 'true');
                cy.get(this.saveButton).click();
                cy.wait(1000); // wait for save action to be completed 
            }
        });
    }

    verifyConfigurationMSSubtitle(subTitle: string) {
        cy.get(this.configureViaMSSubtitle).should('be.visible').and('have.text', subTitle);
    }

    clickOnGrantAccessAndValidateButton() {
        cy.get(this.grantAccessAndValidateButton).click();
    }

    verifyGrantAccessDialogTitle(title: string) {
        cy.get(this.grnatAccessDialogTitle).should('be.visible').and('have.text', title);
    }

    verifyDisableGrantAccessCheckbox() {
        cy.get(this.grantAccessCheckbox).should('be.visible').and('be.disabled');
    }

    verifyDisableValidateButton() {
        cy.get(this.validateButton).should('be.visible').and('be.disabled');
    }

    clickOnValidateButton() {
        cy.get(this.validateButton).click();
    }

    clickOnCancelButton() {
        cy.get(this.dialogCancelButton).click();
    }

    validateDialogClose() {
        cy.get(this.validateButton).should('not.exist');
    }

    reloadPage() {
        cy.reload();
    }

    validateUrl(url: string) {
        cy.url().should('include', url);
    }

    validateResetTextbox() {
        cy.get(this.searchTextbox).should('have.prop', 'value').and('be.empty')
    }

    verifySignUpToggleOn() {
        cy.get(this.signUpToggleButton).should('have.attr', 'data-selected', 'true');
    }

    verifyAutoLoginToggleOn() {
        cy.get(this.autoLoginToggle).should('have.attr', 'data-selected', 'true');
    }

    clickOnMagicLink() {
        cy.get(this.magicLink).click();
    }
}

export default AuthenticationPage;