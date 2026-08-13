import getEnvConfig from '../../config';
const config = getEnvConfig(Cypress.env('env') || 'test');

class LoginPage {
  private url: string;
  private testEmail: string;
  private testPassword: string;
  private loginSectionSelector: string;
  private microsoftLoginButtonSelector: string;
  private continueWithEmailButtonSelector: string;
  private getSupportButtonSelector: string;
  private viewDocumentationButtonSelector: string;
  private visitAilevateButtonSelector: string;
  private emailInputSelector: string;
  private loginBackgroundSelector: string;
  private logoSelector: string;
  private productNameSelector: string;
  private microsoftEmailInputSelector: string;
  private microsoftPasswordInputSelector: string;
  private microsoftNextButtonSelector: string;
  private microsoftNoButtonSelector: string;
  private magicLinkApi = '/auth/request-magic-link';
  private dashboardUrl = '/dashboard';
  private disableErrorMessage: string;
  private profileIcon: string;
  private logoutOption: string;
  private testSignUpEmail: string;
  private testSignUpPassword: string;
  private readonly microsoftLoginUrl = 'https://login.microsoftonline.com';

  constructor() {
    this.url = Cypress.env('baseUrl');
    this.testEmail = Cypress.env('TEST_EMAIL');
    this.testPassword = Cypress.env('TEST_PASSWORD');
    this.testSignUpEmail = Cypress.env('TEST_SIGNUP_EMAIL');
    this.testSignUpPassword = Cypress.env('TEST_SIGNUP_PASSWORD');
    this.loginSectionSelector = 'section[aria-label="Login Dialog"][role="dialog"]';
    this.microsoftLoginButtonSelector = 'button[aria-label="Login with Microsoft"][id^="react-aria"]';
    this.continueWithEmailButtonSelector = 'button[aria-label="Continue with Email"][id^="react-aria"]';
    this.getSupportButtonSelector = 'a[href="mailto:support@ailevate.com"]';
    this.viewDocumentationButtonSelector = 'a[href="https://docs.ailevate.com"]';
    this.visitAilevateButtonSelector = 'a[href="https://ailevate.com"]';
    this.emailInputSelector = 'input[aria-label="Email"][placeholder="Email"]';
    this.loginBackgroundSelector = 'div.amg-g.amg-interactive';
    this.logoSelector = 'span.brand-logo--light svg[aria-label="ailevate"]';
    this.productNameSelector = 'h1.h3';
    this.microsoftEmailInputSelector = 'input#i0116[name="loginfmt"]';
    this.microsoftPasswordInputSelector = 'input#i0118[name="passwd"]';
    this.microsoftNextButtonSelector = '#idSIButton9';
    this.microsoftNoButtonSelector = '#idBtn_Back';
    this.disableErrorMessage = 'p[data-testid="login-route-alert-message"]';
    this.profileIcon = 'button[data-testid="user-menu-button"]';
    this.logoutOption = 'div[data-testid="user-logout"]';
  }

  visit() {
    cy.visit(this.url);
  }

  verifyLoginSectionVisible() {
    cy.get(this.loginSectionSelector).should('be.visible');
  }

  verifyMicrosoftLoginButtonVisible() {
    cy.get(this.microsoftLoginButtonSelector).should('be.visible');
  }

  verifyContinueWithEmailButtonVisible() {
    cy.get(this.continueWithEmailButtonSelector).should('be.visible');
  }

  verifyGetSupportButtonVisible() {
    cy.get(this.getSupportButtonSelector).should('be.visible');
  }

  verifyViewDocumentationButtonVisible() {
    cy.get(this.viewDocumentationButtonSelector).should('be.visible');
  }

  verifyVisitAilevateButtonVisible() {
    cy.get(this.visitAilevateButtonSelector).should('be.visible');
  }

  clickContinueWithEmail() {
    cy.get(this.continueWithEmailButtonSelector).click();
  }

  verifyEmailInputVisible() {
    cy.get(this.emailInputSelector).should('be.visible');
  }

  verifyLoginBackgroundColor() {
    cy.get(this.loginBackgroundSelector)
      .should('exist')
      .and('be.visible');
  }

  verifyLogoVisible() {
    cy.get(this.logoSelector).should('be.visible');
  }

  verifyProductNameVisible() {
    cy.get(this.productNameSelector)
      .should('be.visible')
      .and('have.text', 'Revenue Recovery');
  }

  clickMicrosoftLoginButton() {
    cy.get(this.microsoftLoginButtonSelector).click();
  }

  enterMicrosoftLoginEmail() {
    cy.get(this.microsoftEmailInputSelector)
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
    cy.get(this.visitAilevateButtonSelector)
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
    cy.get(this.profileIcon).should('be.visible').click({ force: true });
  }

  clickOnLogoutOption() {
    cy.get(this.logoutOption).should('be.visible').click();
  }

  verifyErrorMessage(errorMessage: string) {
    cy.get(this.disableErrorMessage).should('be.visible').and('have.text', errorMessage);
  }
}
export default LoginPage;
