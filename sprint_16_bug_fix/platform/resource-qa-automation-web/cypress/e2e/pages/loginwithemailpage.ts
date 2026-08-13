import getEnvConfig from '../../config';
const config = getEnvConfig(Cypress.env('env') || 'test');

class LoginWithEmailPage {
  private url: string;
  private testEmailGmail: string;
  private invalidEmail: string;

  private brandLogoSelector = 'span.brand-logo--light svg[aria-label="ailevate"]';
  private revenueRecoveryTitleSelector = 'h1.h3';
  private enterEmailTextSelector = 'p.text-center:contains("Enter your email to receive your login link.")';
  private goBackButtonSelector = 'span.ailevate-button-label:contains("Go Back")';
  private continueWithEmailButtonSelector = 'button[aria-label="Continue with Email"]';
  private emailInputSelector = 'input[aria-label="Email"][placeholder="Email"]';

  private emailIconSelector = 'svg.lucide-mail';
  private checkYourEmailHeaderSelector = 'h1:contains("Check your Email")';
  private linkSentTextSelector = 'p:contains("We\'ve emailed a temporary login link to:")';
  private emailBoldSelector = 'p.text-center.font-bold';
  private clickLinkInstructionSelector = 'p:contains("Click the link in your email to sign in to your account.")';
  private enterCodeManuallySelector = 'span.ailevate-button-label:contains("Enter code manually instead")';
  private backToLoginSelector = 'span.ailevate-button-label:contains("Back to Login")';

  private inputYourCodeTextSelector = 'p:contains("Input your code below to login to your account.")';
  private codeInputBoxSelector = 'div.flex.w-full.justify-between';
  private continueButtonSelector = 'button#react-aria2876809446-«r2»';
  private invalidEmailErrorSelector = 'span:contains("Please enter a valid email address")';
  private disabledContinueButtonSelector = 'button[aria-label="Continue"][disabled]';

  constructor() {
    this.url = Cypress.env('baseUrl');
    this.testEmailGmail = 'test@gmail.com';
    this.invalidEmail = 'aabb2233';
  }

  visit() {
    cy.visit(this.url);
  }

    getInvalidEmail() {
    return this.invalidEmail;
  }

  verifyBrandLogoVisible() {
    cy.get(this.brandLogoSelector).should('be.visible');
  }

  verifyRevenueRecoveryTitleVisible() {
    cy.get(this.revenueRecoveryTitleSelector).should('be.visible');
  }

  verifyEnterEmailTextVisible() {
    cy.get(this.enterEmailTextSelector).should('be.visible');
  }

  verifyGoBackButtonVisible() {
    cy.get(this.goBackButtonSelector).should('be.visible');
  }

  clickGoBackButton() {
    cy.get(this.goBackButtonSelector).should('be.visible').click();
  }

  verifyContinueWithEmailButtonDisabled() {
    cy.get(this.continueWithEmailButtonSelector).should('be.disabled');
  }

  verifyContinueWithEmailButtonEnabled() {
    cy.get(this.continueWithEmailButtonSelector).should('not.be.disabled');
  }

  enterEmail(email: string) {
    cy.get(this.emailInputSelector).should('be.visible').clear().type(email);
  }

  clickContinueWithEmail() {
    cy.get(this.continueWithEmailButtonSelector).should('be.visible').click();
  }

  verifyInvalidEmailErrorVisible() {
    cy.get(this.invalidEmailErrorSelector).should('be.visible');
  }

  verifyDisabledContinueButtonVisible() {
    cy.get(this.disabledContinueButtonSelector).should('be.visible');
  }

  verifyEmailIconVisible() {
    cy.get(this.emailIconSelector).should('be.visible');
  }

  verifyCheckYourEmailHeaderVisible() {
    cy.get(this.checkYourEmailHeaderSelector).should('be.visible');
  }

  verifyLinkSentTextVisible() {
    cy.get(this.linkSentTextSelector).should('be.visible');
  }

  verifyEmailBoldVisible() {
    cy.get(this.emailBoldSelector).should('be.visible');
  }

  verifyClickLinkInstructionVisible() {
    cy.get(this.clickLinkInstructionSelector).should('be.visible');
  }

  verifyEnterCodeManuallyVisible() {
    cy.get(this.enterCodeManuallySelector).should('be.visible');
  }

  clickEnterCodeManually() {
    cy.get(this.enterCodeManuallySelector).should('be.visible').click();
  }

  verifyBackToLoginVisible() {
    cy.get(this.backToLoginSelector).should('be.visible');
  }

  clickBackToLogin() {
    cy.get(this.backToLoginSelector).should('be.visible').click();
  }

  // --- Enter Code Block ---

  verifyEnterCodeEmailIconVisible() {
    cy.get(this.emailIconSelector).should('be.visible');
  }

  verifyEnterCodeHeaderVisible() {
    cy.get(this.checkYourEmailHeaderSelector).should('be.visible');
  }

  verifyLinkSentInCodePageVisible() {
    cy.get(this.linkSentTextSelector).should('be.visible');
  }

  verifyInputYourCodeTextVisible() {
    cy.get(this.inputYourCodeTextSelector).should('be.visible');
  }

  verifyInputCodeBoxVisible() {
    cy.get(this.codeInputBoxSelector).should('be.visible');
  }

  verifyContinueButtonVisible() {
    cy.get(this.continueButtonSelector).should('be.visible');
  }

  clickContinueButton() {
    cy.get(this.continueButtonSelector).should('be.visible').click();
  }
}

export default LoginWithEmailPage;
