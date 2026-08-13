/**
 * Magic Link Route Selectors
 */
export const MagicLinkRouteSelectors = {
  /** Root container for the Magic Link route testid-key */
  containerKey: 'magic-link-route',

  /** Login Settings header testid-key */
  loginSettingsHeaderKey: 'magic-link-route--page-header',

  /** General section */
  general: {
    /** General section container testid-key */
    sectionKey: 'magic-link-route--general-section',

    /** General section title testid-key */
    titleKey: 'magic-link-route--general-title',

    signUp: {
      /** Sign-Up container testid-key */
      containerKey: 'magic-link-route--sign-up-container',

      /** Sign-Up subsection title testid-key */
      titleKey: 'magic-link-route--sign-up-title',

      /** Sign-Up subsection description testid-key */
      descriptionKey: 'magic-link-route--sign-up-description',

      /** Sign-up toggle switch testid-key */
      toggleKey: 'magic-link-route--sign-up-toggle'
    },

    activateNewAccount: {
      /** Activate New Account container testid-key */
      containerKey: 'magic-link-route--activate-new-account-container',

      /** Activate New Account subsection title testid-key */
      titleKey: 'magic-link-route--activate-new-account-title',

      /** Activate New Account subsection description testid-key */
      descriptionKey: 'magic-link-route--activate-new-account-description',

      /** Activate new account toggle switch testid-key */
      toggleKey: 'magic-link-route--activate-new-account-toggle',

      /** Trusted domains link in the activate new account section testid-key */
      trustedDomainsLinkKey: 'trusted-domains-link',

      /** User management link in the activate new account section testid-key */
      userManagementLinkKey: 'user-management-link'
    }
  },

  /** Expiry Time section */
  expiryTime: {
    /** Expiry Time section container testid-key */
    sectionKey: 'magic-link-route--expiry-time-section',

    /** Expiry Time section title testid-key */
    titleKey: 'magic-link-route--expiry-time-title',

    /** Expiry Time section description testid-key */
    descriptionKey: 'magic-link-route--expiry-time-description',

    /** Box label showing selected time testid-key */
    boxLabelKey: 'magic-link-route--expiry-time-box-label',

    /** Slider control testid-key */
    sliderKey: 'magic-link-route--expiry-time-slider',

    /** Left label for slider testid-key */
    sliderLeftLabelKey: 'magic-link-route--expiry-time-slider-left-label',

    /** Right label for slider testid-key */
    sliderRightLabelKey: 'magic-link-route--expiry-time-slider-right-label'
  },

  /** Email Subject section */
  email: {
    /** Email Subject section container testid-key */
    sectionKey: 'magic-link-route--email-section',

    /** Email Subject section title testid-key */
    titleKey: 'magic-link-route--email-title',

    /** Email Subject section description testid-key */
    descriptionKey: 'magic-link-route--email-description',

    /** Email subject text field testid-key */
    textFieldKey: 'magic-link-route--email-text-field'
  },

  /** Default Role section */
  defaultRole: {
    /** Default Role section container testid-key */
    sectionKey: 'magic-link-route--default-role-section',

    /** Default Role section title testid-key */
    titleKey: 'magic-link-route--default-role-title',

    /** Default Role section description testid-key */
    descriptionKey: 'magic-link-route--default-role-description',

    /** Default role select dropdown testid-key */
    roleSelectKey: 'magic-link-route--default-role-select'
  }
} as const
