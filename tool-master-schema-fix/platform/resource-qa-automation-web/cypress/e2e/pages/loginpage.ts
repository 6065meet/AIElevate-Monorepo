import { TestSelectors } from '@/library-common-resources/testing'
import APIHelper from '../utils/apihelper'

const apiHelper = new APIHelper()

class LoginPage {
  private url = Cypress.expose('APP_URL')
  private dashboardUrl = '/dashboard'
  private testEmail = Cypress.expose('TEST_EMAIL')
  private testPassword = Cypress.expose('TEST_PASSWORD')
  private testSignUpEmail = Cypress.expose('TEST_SIGNUP_EMAIL')
  private testNoAccessEmail = Cypress.expose('TEST_USER_2')
  private disableStatusAccount = Cypress.expose('TEST_ADMIN_EMAIL')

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

  verifyMicrosoftButtonAfterWait() {
    cy.wait(5000) //added static wait API status code validation and cypress default wait did not work
    cy.getFromSelectors([
      TestSelectors.pages.LoginRouteSelectors.loginMethods.list,
      [TestSelectors.components.ButtonSelectors.container, 'login-method-button-microsoft']
    ]).should('be.visible')
  }

  verifyMicrosoftLoginButtonShouldNotBeVisible() {
    cy.getFromSelectors([
      TestSelectors.pages.LoginRouteSelectors.loginMethods.list,
      [TestSelectors.components.ButtonSelectors.container, 'login-method-button-microsoft']
    ]).should('not.exist')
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

  // The brand logo is the PlatformMark + text "Revenue Recovery" 
  verifyBrandLogoVisible() {
    cy.getFromSelectors([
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

  verifyCopyRightsVisible() {
    cy.getFromSelectors([
      TestSelectors.pages.LoginRouteSelectors.container,
      TestSelectors.components.LayoutSelectors.footer.container,
      TestSelectors.components.LayoutSelectors.footer.leftContent
    ]).should('be.visible')
  }

  clickMicrosoftLoginButton() {
    cy.getFromSelectors([
      TestSelectors.pages.LoginRouteSelectors.loginMethods.list,
      [TestSelectors.components.ButtonSelectors.container, 'login-method-button-microsoft']
    ]).click()
  }

  private loginMicrosoftEntraCore(options: {
    email: string
    password?: string
    clickBack?: boolean
  }) {
    const { email, password, clickBack } = options

    cy.origin(
      this.microsoftLoginUrl,
      { args: { email, password, clickBack } },
      ({ email, password, clickBack }) => {
        cy.wait(3000)
        cy.get('input#i0116[name="loginfmt"]', { timeout: 10000 })
          .should('be.visible')
          .clear()
          .type(email)

        cy.get('#idSIButton9').click()

        if (password) {
          cy.get('input#i0118[name="passwd"]', { timeout: 10000 })
            .should('be.visible')
            .clear()
            .type(password)

          cy.get('#idSIButton9').click()
        }

        if (clickBack) {
          cy.get('#idBtn_Back', { timeout: 10000 }).click()
        }
      }
    )

    const appOrigin = new URL(this.url).origin
    cy.location('origin', { timeout: 60000 }).should('eq', appOrigin)

    cy.waitForAuthRedirectHandoff()
  }

  loginWithMicrosoftEntraID() {
    this.loginMicrosoftEntraCore({
      email: this.testEmail,
      password: this.testPassword,
      clickBack: true
    })
  }

  loginWithDisableSignupMicrosoftEntraID() {
    this.loginMicrosoftEntraCore({
      email: this.testSignUpEmail,
      password: this.testPassword,
      clickBack: true
    })
  }

  loginWithDisableStatusMicrosoftEntraID() {
    this.loginMicrosoftEntraCore({
      email: this.disableStatusAccount,
      password: this.testPassword,
      clickBack: true
    })
  }

  loginWithEnableStatusMicrosoftEntraID() {
    this.loginMicrosoftEntraCore({
      email: this.disableStatusAccount,
      password: this.testPassword,
      clickBack: true
    })
  }

  loginWithExistingMicrosoftEntraID() {
    cy.log(`TEST_EMAIL is: ${Cypress.expose('TEST_EMAIL')}`)

    this.loginMicrosoftEntraCore({
      email: this.testEmail,
      password: this.testPassword,
      clickBack: true
    })
  }

  loginWithNoAccessUser() {
    this.loginMicrosoftEntraCore({
      email: this.testNoAccessEmail,
      password: this.testPassword,
      clickBack: true
    })
  }

  loginWithNoAccessUserAndNoOtherTile() {
    this.loginMicrosoftEntraCore({
      email: this.testNoAccessEmail,
      password: this.testPassword,
      clickBack: true
    })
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
      const ailevatePage = '[attr-name="site-header-logo"]'
      cy.get(ailevatePage).should('be.visible')
    })
  }

  clickOnProfileIcon() {
    cy.openBasicMenuTrigger([
      TestSelectors.components.LayoutSelectors.header.contentWrapper,
      [TestSelectors.components.MenuSelectors.basic.trigger, 'user-menu']
    ])
  }

  clickOnLogoutOption() {
    cy.getFromSelectors([
      [TestSelectors.components.MenuSelectors.basic.popover, 'user-menu'],
      [TestSelectors.components.MenuSelectors.basic.container, 'user-menu'],
      [TestSelectors.components.MenuSelectors.item, 'logout']
    ])
      .should('be.visible')
      .click()
  }

  verifyErrorMessage(errorMessage: string) {
    cy.wait(2000) // wait for error message to be appear
    cy.getFromSelectors([
      TestSelectors.pages.LoginRouteSelectors.alert.container,
      TestSelectors.pages.LoginRouteSelectors.alert.message
    ])
      .should('be.visible')
      .and('have.text', errorMessage)
  }

  clickContinueWithInternalLogin() {
    cy.getFromSelectors(
      [[TestSelectors.components.ButtonSelectors.container, 'login-method-button-internal']],
      { timeout: 30000 }
    )
      .should('be.visible')
      .click()

    cy.location('pathname', { timeout: 10000 }).should('include', '/internal-login')
  }

  createInternalUser(role?: string, prefix?: string) {
    apiHelper.createInternalUser(role, prefix)
  }

  createUserAndEnterUserEmail(role?: string, prefix?: string) {
    this.createInternalUser(role, prefix)
    cy.getFromSelectors([[TestSelectors.components.InputSelectors.input, 'Email']], {
      timeout: 30000
    })
      .should('be.visible')
      .clear()
      .type(apiHelper.generatedUserEmail)
  }

  clickInternalContinueWithEmail() {
    cy.getFromSelectors([[TestSelectors.components.InputSelectors.input, 'Email']], {
      timeout: 30000
    }).should('have.value', apiHelper.generatedUserEmail)

    cy.get('form').find('button[type="submit"]').should('be.enabled').click()
  }
}

export default LoginPage
