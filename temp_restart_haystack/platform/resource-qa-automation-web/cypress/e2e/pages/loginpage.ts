import { TestSelectors } from '@/library-common-resources/testing'
import APIHelper from '../utils/apihelper'

const apiHelper = new APIHelper()

class LoginPage {
  private url = Cypress.env('baseUrl')
  private dashboardUrl = '/dashboard'
  private testEmail = Cypress.env('TEST_EMAIL')
  private testPassword = Cypress.env('TEST_PASSWORD')
  private testSignUpEmail = Cypress.env('TEST_SIGNUP_EMAIL')
  private testSignUpPassword = Cypress.env('TEST_SIGNUP_PASSWORD')
  private restrictedDomainUser = Cypress.env('TEST_RESTRICTED_EMAIL')
  private restrictedDomainPassword = Cypress.env('TEST_RESTRICTED_PASSWORD')
  private testNoAccessEmail = 'automation_user2@ailevatetest.onmicrosoft.com'
  private disableStatusAccount = 'automationadmin@ailevatetest.onmicrosoft.com'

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
    clickOtherTile?: boolean
    clickBack?: boolean
    logEmail?: boolean
  }) {
    const { email, password, clickOtherTile, clickBack, logEmail } = options

    cy.origin(
      this.microsoftLoginUrl,
      { args: { email, password, clickOtherTile, clickBack, logEmail } },
      ({ email, password, clickOtherTile, clickBack, logEmail }) => {
        if (logEmail) {
          cy.log(email)
          cy.log(`email is: ${email}`)
        }

        if (clickOtherTile) {
          cy.get('#otherTile').click()
        }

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
  }

  loginWithMicrosoftEntraID() {
    this.loginMicrosoftEntraCore({
      email: this.testEmail,
      password: this.testPassword,
      clickOtherTile: false,
      clickBack: true,
      logEmail: true
    })
  }

  loginWithDisableSignupMicrosoftEntraID() {
    this.loginMicrosoftEntraCore({
      email: this.testSignUpEmail,
      password: this.testSignUpPassword,
      clickOtherTile: true,
      clickBack: false,
      logEmail: false
    })
  }

  loginWithDisableStatusMicrosoftEntraID() {
    this.loginMicrosoftEntraCore({
      email: this.disableStatusAccount,
      password: this.testPassword,
      clickOtherTile: true,
      clickBack: false,
      logEmail: false
    })
  }

  loginWithEnableStatusMicrosoftEntraID() {
    this.loginMicrosoftEntraCore({
      email: this.disableStatusAccount,
      password: this.testPassword,
      clickOtherTile: true,
      clickBack: false,
      logEmail: false
    })
  }

  loginWithExistingMicrosoftEntraID() {
    cy.log(`TEST_EMAIL is: ${Cypress.env('TEST_EMAIL')}`)

    this.loginMicrosoftEntraCore({
      email: this.testEmail,
      password: this.testPassword,
      clickOtherTile: true,
      clickBack: true,
      logEmail: true
    })
  }

  loginWithNoAccessUser() {
    this.loginMicrosoftEntraCore({
      email: this.testNoAccessEmail,
      password: this.testSignUpPassword,
      clickOtherTile: true,
      clickBack: false,
      logEmail: false
    })
  }

  loginWithNoAccessUserAndNoOtherTile() {
    this.loginMicrosoftEntraCore({
      email: this.testNoAccessEmail,
      password: this.testSignUpPassword,
      clickOtherTile: false,
      clickBack: false,
      logEmail: true
    })
  }

  loginWithRestrictedDomainUser() {
    this.loginMicrosoftEntraCore({
      email: this.restrictedDomainUser,
      password: this.restrictedDomainPassword,
      clickOtherTile: true,
      clickBack: false,
      logEmail: false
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
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'login-method-button-internal']
    ]).click()
  }

  createUserAndEnterUserEmail() {
    apiHelper.createInternalUser()
    cy.getFromSelectors([[TestSelectors.components.InputSelectors.input, 'Email']]).type(
      apiHelper.generatedUserEmail
    )
  }

  clickInternalContinueWithEmail() {
    cy.getFromSelectors([TestSelectors.components.ButtonSelectors.container]).click()
  }
}

export default LoginPage
