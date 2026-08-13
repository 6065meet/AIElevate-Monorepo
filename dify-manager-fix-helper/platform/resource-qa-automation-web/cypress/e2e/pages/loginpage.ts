import { LegacyTestSelectors } from '@/library-common-resources/testing/legacySelectors';

const pageSelectors = LegacyTestSelectors.pages.Login

class LoginPage {
  private url = Cypress.env('baseUrl');
  private dashboardUrl = '/dashboard'

  private testEmail = Cypress.env('TEST_EMAIL');
  private testPassword = Cypress.env('TEST_PASSWORD');
  private testSignUpEmail = Cypress.env('TEST_SIGNUP_EMAIL');
  private testSignUpPassword = Cypress.env('TEST_SIGNUP_PASSWORD');

  private microsoftLoginUrl = 'https://login.microsoftonline.com';

  visit() {
    cy.visit(this.url);
  }

  verifyLoginSectionVisible() {
    cy.get(pageSelectors.section.loginDialog).should('be.visible');
  }

  verifyMicrosoftLoginButtonVisible() {
    cy.get(pageSelectors.buttons.microsoftLogin).should('be.visible');
  }

  verifyContinueWithEmailButtonVisible() {
    cy.get(pageSelectors.buttons.continueWithEmail).should('be.visible');
  }

  verifyGetSupportButtonVisible() {
    cy.get(pageSelectors.links.getSupport).should('be.visible');
  }

  verifyViewDocumentationButtonVisible() {
    cy.get(pageSelectors.links.viewDocumentation).should('be.visible');
  }

  verifyVisitAilevateButtonVisible() {
    cy.get(pageSelectors.links.visitAilevate).should('be.visible');
  }

  clickContinueWithEmail() {
    cy.get(pageSelectors.buttons.continueWithEmail).click();
  }

  verifyEmailInputVisible() {
    cy.get(pageSelectors.inputs.email).should('be.visible');
  }

  verifyLoginBackgroundColor() {
    cy.get(pageSelectors.section.background)
      .should('exist')
      .and('be.visible');
  }

  verifyLogoVisible() {
    cy.get(pageSelectors.branding.logo).should('be.visible');
  }

  verifyProductNameVisible() {
    cy.get(pageSelectors.branding.productName)
      .should('be.visible')
      .and('have.text', 'Revenue Recovery');
  }

  clickMicrosoftLoginButton() {
    cy.get(pageSelectors.buttons.microsoftLogin).click();
  }

  enterMicrosoftLoginEmail() {
    cy.get(pageSelectors.microsoft.emailInput)
      .should('be.visible')
      .click()
      .type(this.testEmail);
  }

  loginWithMicrosoftEntraID() {
    cy.log(`TEST_EMAIL is: ${Cypress.env('TEST_EMAIL')}`);

    cy.origin(this.microsoftLoginUrl, { args: { email: this.testEmail, password: this.testPassword } }, ({ email, password }) => {

      cy.log(email);
      cy.log(`email is: ${email}`);

      cy.get('input#i0116[name="loginfmt"]', { timeout: 10000 })
        .should('be.visible')
        .clear()
        .type(email);

      cy.get('#idSIButton9').click();

      cy.get('input#i0118[name="passwd"]', { timeout: 10000 })
        .should('be.visible')
        .clear()
        .type(password);

      cy.get('#idSIButton9').click();

      cy.get('#idBtn_Back', { timeout: 10000 }).click();
    });
  }

  loginWithDisableSignupMicrosoftEntraID() {
    cy.origin(this.microsoftLoginUrl, { args: { email: this.testSignUpEmail, password: this.testSignUpPassword } }, ({ email, password }) => {

      cy.get('#otherTile').click();

      cy.get('input#i0116[name="loginfmt"]', { timeout: 10000 })
        .should('be.visible')
        .clear()
        .type(email);

      cy.get('#idSIButton9').click();

      cy.get('input#i0118[name="passwd"]', { timeout: 10000 })
        .should('be.visible')
        .clear()
        .type(password);

      cy.get('#idSIButton9').click();
    });
  }

  loginWithExistingMicrosoftEntraID() {
    cy.log(`TEST_EMAIL is: ${Cypress.env('TEST_EMAIL')}`);

    cy.origin(this.microsoftLoginUrl, { args: { email: this.testEmail, password: this.testPassword } }, ({ email, password }) => {

      cy.get('#otherTile').click();

      cy.log(email);
      cy.log(`email is: ${email}`);

      cy.get('input#i0116[name="loginfmt"]', { timeout: 10000 })
        .should('be.visible')
        .clear()
        .type(email);

      cy.get('#idSIButton9').click();

      cy.get('input#i0118[name="passwd"]', { timeout: 10000 })
        .should('be.visible')
        .clear()
        .type(password);

      cy.get('#idSIButton9').click();

      cy.get('#idBtn_Back', { timeout: 10000 }).click();
    });
  }

  logout() {
    cy.request(`${this.url}/api/auth/logout`);
  }

  verifyDashboardLoaded() {
    cy.url().should('include', this.dashboardUrl);
    cy.contains('Dashboard').should('be.visible');
  }

  clickOnAilevateLink() {
    cy.get(pageSelectors.links.visitAilevate)
      .invoke('removeAttr', 'target').click();
  }

  verifyAilevatePageUrl() {
    cy.origin('https://ailevate.com', () => {
      cy.location('hostname').should('eq', 'ailevate.com');
    });
  }

  verifyAilevatePage() {
    cy.origin('https://ailevate.com', () => {
      const ailevatePage = 'header[data-elementor-type="header"]';
      cy.get(ailevatePage).should('be.visible');
    });
  }

  clickOnProfileIcon() {
    cy.get(pageSelectors.userMenu.profileIcon).should('be.visible').click({ force: true });
  }

  clickOnLogoutOption() {
    cy.get(pageSelectors.userMenu.logoutOption).should('be.visible').click();
  }

  verifyErrorMessage(errorMessage: string) {
    cy.get(pageSelectors.alerts.disableError).should('be.visible').and('have.text', errorMessage);
  }
}

export default LoginPage;
