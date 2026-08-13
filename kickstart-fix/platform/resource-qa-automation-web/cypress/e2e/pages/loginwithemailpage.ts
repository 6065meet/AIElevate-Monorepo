import { LegacyTestSelectors } from '@/library-common-resources/testing/legacySelectors';

const pageSelectors = LegacyTestSelectors.pages.LoginWithEmail

class LoginWithEmailPage {
  private url = Cypress.env('baseUrl')
  private invalidEmail = 'aabb2233';

  visit() {
    cy.visit(this.url);
  }

  getInvalidEmail() {
    return this.invalidEmail;
  }

  verifyBrandLogoVisible() {
    cy.get(pageSelectors.branding.brandLogo).should('be.visible');
  }

  verifyRevenueRecoveryTitleVisible() {
    cy.get(pageSelectors.branding.revenueRecoveryTitle).should('be.visible');
  }

  verifyEnterEmailTextVisible() {
    cy.get(pageSelectors.instructions.enterEmailText).should('be.visible');
  }

  verifyGoBackButtonVisible() {
    cy.get(pageSelectors.buttons.goBackButton).should('be.visible');
  }

  clickGoBackButton() {
    cy.get(pageSelectors.buttons.goBackButton).should('be.visible').click();
  }

  verifyContinueWithEmailButtonDisabled() {
    cy.get(pageSelectors.buttons.continueWithEmailButton).should('be.disabled');
  }

  verifyContinueWithEmailButtonEnabled() {
    cy.get(pageSelectors.buttons.continueWithEmailButton).should('not.be.disabled');
  }

  verifyContineWithEmailButtonShouldNotBePresent() {
    cy.get(pageSelectors.buttons.continueWithEmailButton).should('not.exist');
  }

  enterEmail(email: string) {
    cy.get(pageSelectors.inputs.emailInput).should('be.visible').clear().type(email);
  }

  clickContinueWithEmail() {
    cy.get(pageSelectors.buttons.continueWithEmailButton).should('be.visible').click();
  }

  verifyInvalidEmailErrorVisible() {
    cy.get(pageSelectors.errors.invalidEmailError).should('be.visible');
  }

  verifyDisabledContinueButtonVisible() {
    cy.get(pageSelectors.errors.disabledContinueButton).should('be.visible');
  }

  verifyEmailIconVisible() {
    cy.get(pageSelectors.emailVerification.emailIcon).should('be.visible');
  }

  verifyCheckYourEmailHeaderVisible() {
    cy.get(pageSelectors.emailVerification.checkYourEmailHeader).should('be.visible');
  }

  verifyLinkSentTextVisible() {
    cy.get(pageSelectors.instructions.linkSentText).should('be.visible');
  }

  verifyEmailBoldVisible() {
    cy.get(pageSelectors.emailVerification.emailBold).should('be.visible');
  }

  verifyClickLinkInstructionVisible() {
    cy.get(pageSelectors.instructions.clickLinkInstruction).should('be.visible');
  }

  verifyEnterCodeManuallyVisible() {
    cy.get(pageSelectors.buttons.enterCodeManually).should('be.visible');
  }

  clickEnterCodeManually() {
    cy.get(pageSelectors.buttons.enterCodeManually).should('be.visible').click();
  }

  verifyBackToLoginVisible() {
    cy.get(pageSelectors.buttons.backToLogin).should('be.visible');
  }

  clickBackToLogin() {
    cy.get(pageSelectors.buttons.backToLogin).should('be.visible').click();
  }

  // --- Enter Code Block ---

  verifyEnterCodeEmailIconVisible() {
    cy.get(pageSelectors.emailVerification.emailIcon).should('be.visible');
  }

  verifyEnterCodeHeaderVisible() {
    cy.get(pageSelectors.emailVerification.checkYourEmailHeader).should('be.visible');
  }

  verifyLinkSentInCodePageVisible() {
    cy.get(pageSelectors.instructions.linkSentText).should('be.visible');
  }

  verifyInputYourCodeTextVisible() {
    cy.get(pageSelectors.instructions.inputYourCodeText).should('be.visible');
  }

  verifyInputCodeBoxVisible() {
    cy.get(pageSelectors.inputs.codeInputBox).should('be.visible');
  }

  verifyContinueButtonVisible() {
    cy.get(pageSelectors.buttons.continueButton).should('be.visible');
  }

  clickContinueButton() {
    cy.get(pageSelectors.buttons.continueButton).should('be.visible').click();
  }
}

export default LoginWithEmailPage;
