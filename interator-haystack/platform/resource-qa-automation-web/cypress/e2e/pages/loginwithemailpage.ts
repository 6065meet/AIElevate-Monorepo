import { TestSelectors } from '@/library-common-resources/testing'

class LoginWithEmailPage {
  private url = Cypress.env('baseUrl')
  private invalidEmail = 'aabb2233'

  visit() {
    cy.visit(this.url)
  }

  getInvalidEmail() {
    return this.invalidEmail
  }

  verifyEnterEmailTextVisible(message: string) {
    cy.getFromSelectors([
      TestSelectors.webapp.MagicLinkEmailInputFormSelectors.container,
      TestSelectors.webapp.MagicLinkEmailInputFormSelectors.description
    ])
      .should('be.visible')
      .and('have.text', message)
  }

  clickGoBackButton() {
    cy.getFromSelectors([
      TestSelectors.webapp.MagicLinkEmailInputFormSelectors.container,
      [TestSelectors.components.ButtonSelectors.container, 'magic-link-back']
    ])
      .should('be.visible')
      .click()
  }

  verifyContinueWithEmailButtonDisabled() {
    cy.getFromSelectors([
      TestSelectors.webapp.MagicLinkEmailInputFormSelectors.container,
      [TestSelectors.components.ButtonSelectors.container, 'magic-link-submit']
    ]).should('be.disabled')
  }

  verifyContineWithEmailButtonShouldNotBePresent() {
    cy.getFromSelectors([
      TestSelectors.webapp.MagicLinkEmailInputFormSelectors.container,
      [TestSelectors.components.ButtonSelectors.container, 'magic-link-submit']
    ]).should('not.exist')
  }

  verifyContineWithEmailButtonShouldBePresent() {
    cy.getFromSelectors([
      TestSelectors.webapp.MagicLinkEmailInputFormSelectors.container,
      [TestSelectors.components.ButtonSelectors.container, 'magic-link-submit']
    ]).should('not.exist')
  }

  enterEmail(email: string) {
    cy.getFromSelectors([
      TestSelectors.components.FieldSelectors.group,
      [TestSelectors.components.InputSelectors.input, 'magic-link-email']
    ])
      .should('be.visible')
      .clear()
      .type(email)
  }

  clickOnContinueWithEmailButton() {
    cy.getFromSelectors([
      TestSelectors.webapp.MagicLinkEmailInputFormSelectors.container,
      [TestSelectors.components.ButtonSelectors.container, 'magic-link-submit']
    ]).click()
  }

  clickContinueWithEmailFromLoginPage() {
    cy.getFromSelectors([
      TestSelectors.pages.LoginRouteSelectors.loginMethods.list,
      [TestSelectors.components.ButtonSelectors.container, 'login-method-button-email']
    ])
      .should('be.visible')
      .click()
  }

  verifyInvalidEmailErrorVisible() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.container, 'magic-link-email'],
      TestSelectors.components.InputSelectors.errorMessage
    ]).should('be.visible')
  }

  verifyDisabledContinueButtonVisible() {
    cy.getFromSelectors([
      TestSelectors.webapp.MagicLinkCodeInputFormSelectors.container,
      [TestSelectors.components.ButtonSelectors.container, 'magic-link-code-input-form-submit']
    ])
      .should('be.visible')
      .and('be.disabled')
  }

  verifyEnabledContinueButtonVisible() {
    cy.getFromSelectors([
      TestSelectors.webapp.MagicLinkCodeInputFormSelectors.container,
      [TestSelectors.components.ButtonSelectors.container, 'magic-link-code-input-form-submit']
    ])
      .should('be.visible')
      .and('be.enabled')
  }

  verifyEmailIconVisible() {
    cy.getFromSelectors([
      TestSelectors.webapp.MagicLinkCheckEmailSelectors.container,
      TestSelectors.webapp.MagicLinkCheckEmailSelectors.icon
    ]).should('be.visible')
  }

  verifyCheckYourEmailHeaderVisible(header: string) {
    cy.getFromSelectors([
      TestSelectors.webapp.MagicLinkCheckEmailSelectors.container,
      TestSelectors.webapp.MagicLinkCheckEmailSelectors.title
    ])
      .should('be.visible')
      .and('have.text', header)
  }

  verifyLinkSentTextVisible() {
    cy.getFromSelectors([
      TestSelectors.webapp.MagicLinkCheckEmailSelectors.container,
      TestSelectors.webapp.MagicLinkCheckEmailSelectors.descriptionAbove
    ]).should('be.visible')
  }

  verifyEmailBoldVisible() {
    cy.getFromSelectors([
      TestSelectors.webapp.MagicLinkCheckEmailSelectors.container,
      TestSelectors.webapp.MagicLinkCheckEmailSelectors.emailDisplay
    ]).should('be.visible')
  }

  verifyClickLinkInstructionVisible() {
    cy.getFromSelectors([
      TestSelectors.webapp.MagicLinkCheckEmailSelectors.container,
      TestSelectors.webapp.MagicLinkCheckEmailSelectors.descriptionBelow
    ]).should('be.visible')
  }

  clickEnterCodeManually() {
    cy.getFromSelectors([
      TestSelectors.webapp.MagicLinkCheckEmailSelectors.container,
      [TestSelectors.components.ButtonSelectors.container, 'magic-link-check-email-manual-button']
    ])
      .should('be.visible')
      .click()
  }

  clickBackToLogin() {
    cy.getFromSelectors([
      TestSelectors.webapp.MagicLinkCheckEmailSelectors.container,
      [TestSelectors.components.ButtonSelectors.container, 'magic-link-check-email-back-button']
    ])
      .should('be.visible')
      .click()
  }

  verifyInputYourCodeTextVisible() {
    cy.getFromSelectors([
      TestSelectors.webapp.MagicLinkCodeInputFormSelectors.container,
      TestSelectors.webapp.MagicLinkCodeInputFormSelectors.descriptionBelow
    ]).should('be.visible')
  }

  verifyInputCodeBoxVisible() {
    cy.getFromSelectors([
      TestSelectors.webapp.MagicLinkCheckEmailSelectors.container,
      TestSelectors.webapp.MagicLinkCodeInputFormSelectors.container,
      TestSelectors.webapp.MagicLinkCodeInputFormSelectors.codeInputWrapper
    ]).should('be.visible')
  }

  clickContinueButton() {
    cy.getFromSelectors([
      TestSelectors.webapp.MagicLinkCodeInputFormSelectors.container,
      [TestSelectors.components.ButtonSelectors.container, 'magic-link-code-input-form-submit']
    ])
      .should('be.visible')
      .click()
  }

  enterCode(code: string) {
    cy.get(
      '[data-testid="magic-link-code-input-form-code-input-wrapper"] input[aria-label="Character 1."]'
    ).type(code)
  }

  verifyErrorMessageForInvalidCode(message: string) {
    cy.getFromSelectors([TestSelectors.webapp.MagicLinkCodeInputFormSelectors.errorMessage])
      .should('be.visible')
      .and('have.text', message)
  }

  pressEnterKey() {
    cy.focused().type('{enter}')
  }

  waitForFocusTobeSet() {
    cy.wait(500)
  }

  verifyEmptyCodeBox() {
    cy.get(
      '[data-testid="magic-link-code-input-form-code-input-wrapper"] input[aria-label="Character 1."]'
    ).should('be.empty')
  }

  enterurl(url: string) {
    cy.visit(url)
  }

  verifyLinkExpiredText(text: string) {
    cy.getFromSelectors([TestSelectors.webapp.MagicLinkCodeExpiredSelectors.title]).should(
      'have.text',
      text
    )
  }

  clickOnBackToLoginFromExpiryCard() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'magic-link-code-expired-back']
    ]).click()
  }
}

export default LoginWithEmailPage
