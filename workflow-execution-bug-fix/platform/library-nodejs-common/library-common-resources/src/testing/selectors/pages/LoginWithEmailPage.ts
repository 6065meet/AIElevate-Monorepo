/**
 * Login With Email Page Selectors
 * Organized by sections and components within the email login flow
 */
export const LoginWithEmailPage = {
  /**
   * Branding components
   */
  branding: {
    brandLogo: 'span.brand-logo--light svg[aria-label="ailevate"]',
    revenueRecoveryTitle: 'h1.h3'
  },

  /**
   * Instructions and text
   */
  instructions: {
    enterEmailText:
      'p.text-center:contains("Enter your email to receive your login link.")',
    linkSentText: 'p:contains("We\'ve emailed a temporary login link to:")',
    clickLinkInstruction:
      'p:contains("Click the link in your email to sign in to your account.")',
    inputYourCodeText:
      'p:contains("Input your code below to login to your account.")'
  },

  /**
   * Navigation buttons
   */
  buttons: {
    goBackButton: 'span.ailevate-button-label:contains("Go Back")',
    continueWithEmailButton: 'button[aria-label="Continue with Email"]',
    enterCodeManually:
      'span.ailevate-button-label:contains("Enter code manually instead")',
    backToLogin: 'span.ailevate-button-label:contains("Back to Login")',
    continueButton: 'button#react-aria2876809446-«r2»'
  },

  /**
   * Form inputs
   */
  inputs: {
    emailInput: 'input[aria-label="Email"][placeholder="Email"]',
    codeInputBox: 'div.flex.w-full.justify-between'
  },

  /**
   * Email verification section
   */
  emailVerification: {
    emailIcon: 'svg.lucide-mail',
    checkYourEmailHeader: 'h1:contains("Check your Email")',
    emailBold: 'p.text-center.font-bold'
  },

  /**
   * Error messages and validation
   */
  errors: {
    invalidEmailError: 'span:contains("Please enter a valid email address")',
    disabledContinueButton: 'button[aria-label="Continue"][disabled]'
  }
} as const

export type LoginWithEmailPageSelectors = typeof LoginWithEmailPage
