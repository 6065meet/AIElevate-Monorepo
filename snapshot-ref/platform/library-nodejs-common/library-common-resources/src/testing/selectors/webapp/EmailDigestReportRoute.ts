/**
 * Email Digest Report Route Component Selectors
 * Selectors for the email digest report rendering page
 */

export const EmailDigestReportRouteSelectors = {
  /** Root container for the email digest report route (testid-key) */
  containerKey: 'email-digest-report-route',

  /** Header section */
  header: {
    /** Header container (testid-key) */
    containerKey: 'email-digest-report-route--header',

    /** Logo container (testid-key) */
    logoKey: 'email-digest-report-route--logo',

    /** Title (testid-key) */
    titleKey: 'email-digest-report-route--title',

    /** Date range (testid-key) */
    dateRangeKey: 'email-digest-report-route--date-range',

    /** Period label (testid-key) */
    periodKey: 'email-digest-report-route--period'
  },

  /** Greeting section */
  greeting: {
    /** Greeting container (testid-key) */
    containerKey: 'email-digest-report-route--greeting',

    /** Greeting text (testid-key) */
    textKey: 'email-digest-report-route--greeting-text'
  },

  /** Content section */
  content: {
    /** Content container (testid-key) */
    containerKey: 'email-digest-report-route--content',

    /** Placeholder text (testid-key) */
    placeholderKey: 'email-digest-report-route--placeholder'
  },

  /** Footer section */
  footer: {
    /** Footer container (testid-key) */
    containerKey: 'email-digest-report-route--footer',

    /** Logo container (testid-key) */
    logoKey: 'email-digest-report-route--footer-logo',

    /** CTA button (testid-key) */
    ctaButtonKey: 'email-digest-report-route--cta-button',

    /** Preferences link (testid-key) */
    preferencesLinkKey: 'email-digest-report-route--preferences-link',

    /** Support link (testid-key) */
    supportLinkKey: 'email-digest-report-route--support-link',

    /** Copyright text (testid-key) */
    copyrightKey: 'email-digest-report-route--copyright'
  }
} as const
