import { TestSelectors } from '@/library-common-resources/testing'

class LoginPage {
  private url = Cypress.env('baseUrl')
  private dashboardUrl = '/dashboard'

  private testEmail = Cypress.env('TEST_EMAIL')
  private testPassword = Cypress.env('TEST_PASSWORD')
  private testSignUpEmail = Cypress.env('TEST_SIGNUP_EMAIL')
  private testSignUpPassword = Cypress.env('TEST_SIGNUP_PASSWORD')

  private microsoftLoginUrl = 'https://login.microsoftonline.com'

  visit() {
    cy.visit(this.url)
  }

  verifyLoginSectionVisible() {
    cy.getFromSelectors([TestSelectors.components.DialogSelectors.container]).should('be.visible')
  }

  verifyMicrosoftLoginButtonVisible() {
    cy.getFromSelectors([
      TestSelectors.pages.LoginRouteSelectors.loginMethods.list,
      [TestSelectors.components.ButtonSelectors.container, 'login-method-button-microsoft']
    ]).should('be.visible')
  }

  verifyContinueWithEmailButtonVisible() {
    cy.getFromSelectors([
      TestSelectors.pages.LoginRouteSelectors.loginMethods.list,
      [TestSelectors.components.ButtonSelectors.container, 'login-method-button-email']
    ]).should('be.visible')
  }

  verifyGetSupportButtonVisible() {
    cy.getFromSelectors([
      TestSelectors.components.LayoutSelectors.footer.container,
      [TestSelectors.components.ExternalLinkSelectors.container, 'login-footer-support']
    ]).should('be.visible')
  }

  clickContinueWithEmail() {
    cy.getFromSelectors([
      TestSelectors.pages.LoginRouteSelectors.loginMethods.list,
      [TestSelectors.components.ButtonSelectors.container, 'login-method-button-email']
    ]).click()
  }

  verifyEmailInputVisible() {
    cy.getFromSelectors([
      TestSelectors.components.FieldSelectors.group,
      [TestSelectors.components.InputSelectors.input, 'magic-link-email']
    ]).should('be.visible')
  }

  verifyLogoVisible() {
    cy.getFromSelectors([
      TestSelectors.components.DialogSelectors.container,
      TestSelectors.components.BrandLogoSelectors.container,
      TestSelectors.components.BrandLogoSelectors.svg
    ]).should('be.visible')
  }

  verifyProductNameVisible() {
    cy.getFromSelectors([
      TestSelectors.components.LoginHeaderSelectors.container,
      TestSelectors.components.LoginHeaderSelectors.heading
    ])
      .should('be.visible')
      .and('have.text', 'Revenue Recovery')
  }

  clickMicrosoftLoginButton() {
    cy.getFromSelectors([
      TestSelectors.pages.LoginRouteSelectors.loginMethods.list,
      [TestSelectors.components.ButtonSelectors.container, 'login-method-button-microsoft']
    ]).click()
  }

  loginWithMicrosoftEntraID() {
    cy.log(`TEST_EMAIL is: ${Cypress.env('TEST_EMAIL')}`)

    cy.origin(
      this.microsoftLoginUrl,
      { args: { email: this.testEmail, password: this.testPassword } },
      ({ email, password }) => {
        cy.log(email)
        cy.log(`email is: ${email}`)

        cy.get('input#i0116[name="loginfmt"]', { timeout: 10000 })
          .should('be.visible')
          .clear()
          .type(email)

        cy.get('#idSIButton9').click()

        cy.get('input#i0118[name="passwd"]', { timeout: 10000 })
          .should('be.visible')
          .clear()
          .type(password)

        cy.get('#idSIButton9').click()

        cy.get('#idBtn_Back', { timeout: 10000 }).click()
      }
    )
  }

  loginWithDisableSignupMicrosoftEntraID() {
    cy.origin(
      this.microsoftLoginUrl,
      { args: { email: this.testSignUpEmail, password: this.testSignUpPassword } },
      ({ email, password }) => {
        cy.get('#otherTile').click()

        cy.get('input#i0116[name="loginfmt"]', { timeout: 10000 })
          .should('be.visible')
          .clear()
          .type(email)

        cy.get('#idSIButton9').click()

        cy.get('input#i0118[name="passwd"]', { timeout: 10000 })
          .should('be.visible')
          .clear()
          .type(password)

        cy.get('#idSIButton9').click()
      }
    )
  }

  loginWithExistingMicrosoftEntraID() {
    cy.log(`TEST_EMAIL is: ${Cypress.env('TEST_EMAIL')}`)

    cy.origin(
      this.microsoftLoginUrl,
      { args: { email: this.testEmail, password: this.testPassword } },
      ({ email, password }) => {
        cy.get('#otherTile').click()

        cy.log(email)
        cy.log(`email is: ${email}`)

        cy.get('input#i0116[name="loginfmt"]', { timeout: 10000 })
          .should('be.visible')
          .clear()
          .type(email)

        cy.get('#idSIButton9').click()

        cy.get('input#i0118[name="passwd"]', { timeout: 10000 })
          .should('be.visible')
          .clear()
          .type(password)

        cy.get('#idSIButton9').click()

        cy.get('#idBtn_Back', { timeout: 10000 }).click()
      }
    )
  }

  logout() {
    cy.request(`${this.url}/api/auth/logout`)
  }

  verifyDashboardLoaded() {
    cy.url().should('include', this.dashboardUrl)
    cy.contains('Dashboard').should('be.visible')
  }

  clickOnAilevateLink() {
    cy.getFromSelectors([
      TestSelectors.components.LayoutSelectors.footer.container,
      [TestSelectors.components.ExternalLinkSelectors.container, 'login-footer-company-website']
    ])
      .invoke('removeAttr', 'target')
      .click()
  }

  verifyAilevatePageUrl() {
    cy.origin('https://ailevate.com', () => {
      cy.location('hostname').should('eq', 'ailevate.com')
    })
  }

  verifyAilevatePage() {
    cy.origin('https://ailevate.com', () => {
      const ailevatePage = 'header[data-elementor-type="header"]'
      cy.get(ailevatePage).should('be.visible')
    })
  }

  clickOnProfileIcon() {
    cy.getFromSelectors([
      TestSelectors.components.LayoutSelectors.header.contentWrapper,
      [TestSelectors.components.MenuSelectors.basic.trigger, 'user-menu']
    ])
      .should('be.visible')
      .click({ force: true })
  }

  clickOnLogoutOption() {
    cy.getFromSelectors([TestSelectors.components.MenuSelectors.basic.popover])
      .should('be.visible')
      .click()
  }

  verifyErrorMessage(errorMessage: string) {
    cy.getFromSelectors([
      TestSelectors.pages.LoginRouteSelectors.alert.container,
      TestSelectors.pages.LoginRouteSelectors.alert.message
    ])
      .should('be.visible')
      .and('have.text', errorMessage)
  }
}

export default LoginPage
