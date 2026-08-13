/**
 * SAML Route Selectors
 */
export const SamlRouteSelectors = {
  /** Service provider configuration section */
  spConfiguration: {
    /** Section container testid-key */
    sectionKey: 'saml-route--sp-configuration-section',

    /** Section title testid-key */
    titleKey: 'saml-route--sp-configuration-title',

    signUp: {
      /** Sign-up row testid-key */
      containerKey: 'saml-route--sign-up-container',

      /** Sign-up title testid-key */
      titleKey: 'saml-route--sign-up-title',

      /** Sign-up description testid-key */
      descriptionKey: 'saml-route--sign-up-description',

      /** Sign-up switch testid-key */
      toggleKey: 'saml-route--sign-up-toggle'
    },

    activateNewAccount: {
      /** Account activation row testid-key */
      containerKey: 'saml-route--activate-new-account-container',

      /** Account activation title testid-key */
      titleKey: 'saml-route--activate-new-account-title',

      /** Account activation description testid-key */
      descriptionKey: 'saml-route--activate-new-account-description',

      /** Account activation switch testid-key */
      toggleKey: 'saml-route--activate-new-account-toggle'
    },

    signOutgoingRequests: {
      /** Request signing row testid-key */
      containerKey: 'saml-route--sign-outgoing-requests-container',

      /** Request signing title testid-key */
      titleKey: 'saml-route--sign-outgoing-requests-title',

      /** Request signing description testid-key */
      descriptionKey: 'saml-route--sign-outgoing-requests-description',

      /** Request signing switch testid-key */
      toggleKey: 'saml-route--sign-outgoing-requests-toggle'
    }
  }
} as const
