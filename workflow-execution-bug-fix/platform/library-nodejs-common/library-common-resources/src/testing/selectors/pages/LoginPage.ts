/**
 * Login Page Selectors
 * Organized by sections and components within the login page
 */
export const LoginPage = {
  /**
   * Main login dialog section
   */
  section: {
    loginDialog: 'section[aria-label="Login Dialog"][role="dialog"]',
    background: 'div.amg-g.amg-interactive'
  },

  /**
   * Branding components
   */
  branding: {
    logo: 'span.brand-logo--light svg[aria-label="ailevate"]',
    productName: 'h1.h3'
  },

  /**
   * Authentication buttons
   */
  buttons: {
    microsoftLogin:
      'button[aria-label="Login with Microsoft"][id^="react-aria"]',
    continueWithEmail:
      'button[aria-label="Continue with Email"][id^="react-aria"]'
  },

  /**
   * Support and documentation links
   */
  links: {
    getSupport: 'a[href="https://ailevate.com/support/"]',
    viewDocumentation: 'a[href="https://docs.ailevate.com"]',
    visitAilevate: 'a[href="https://ailevate.com"]'
  },

  /**
   * Form inputs
   */
  inputs: {
    email: 'input[aria-label="Email"][placeholder="Email"]'
  },

  /**
   * Error and alert messages
   */
  alerts: {
    disableError: 'p[data-testid="login-route-alert-message"]'
  },

  /**
   * Microsoft SSO flow selectors
   */
  microsoft: {
    emailInput: 'input#i0116[name="loginfmt"]',
    passwordInput: 'input#i0118[name="passwd"]',
    nextButton: '#idSIButton9',
    noButton: '#idBtn_Back',
    otherAccountTile: '#otherTile'
  },

  /**
   * External page verification selectors
   */
  externalPages: {
    ailevateHeader: 'header[data-elementor-type="header"]'
  },

  /**
   * Post-login user menu
   */
  userMenu: {
    profileIcon: 'button[data-testid="user-menu-button"]',
    logoutOption: 'div[data-testid="user-logout"]'
  }
} as const

export type LoginPageSelectors = typeof LoginPage
