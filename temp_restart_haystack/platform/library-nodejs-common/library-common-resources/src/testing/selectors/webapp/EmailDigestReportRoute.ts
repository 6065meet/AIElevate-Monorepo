/**
 * Email Digest Report Route Component Selectors
 * Selectors for the email digest report rendering page
 */

export const EmailDigestReportRouteSelectors = {
  /** Root container for the email digest report route */
  container: 'email-digest-report-route',

  /** Rendering state markers */
  state: {
    /** Marker rendered only when report data was validated and page is ready for capture */
    ready: 'email-digest-report-route--ready',

    /** Marker rendered when report loading/validation fails */
    error: 'email-digest-report-route--error'
  },

  /** Header section */
  header: {
    /** Header container */
    container: 'email-digest-report-route--header',

    /** Logo container */
    logo: 'email-digest-report-route--logo',

    /** Title (testIdKey) */
    titleKey: 'email-digest-report-route--title',

    /** Date range */
    dateRange: 'email-digest-report-route--date-range',

    /** Period label */
    period: 'email-digest-report-route--period',

    /** Organization tags container */
    orgTags: 'email-digest-report-route--org-tags',

    /** Individual org tag (data-testid group, keyed by org ID) */
    orgTag: 'email-digest-report-route--org-tag',

    /** Overflow count badge (+N) (testIdKey) */
    orgTagsOverflowKey: 'email-digest-report-route--org-tags-overflow'
  },

  /** Greeting section */
  greeting: {
    /** Greeting container */
    container: 'email-digest-report-route--greeting',

    /** Greeting text (testIdKey) */
    textKey: 'email-digest-report-route--greeting-text'
  },

  /** Content section */
  content: {
    /** Content container */
    container: 'email-digest-report-route--content',

    /** Placeholder text */
    placeholder: 'email-digest-report-route--placeholder'
  },

  /** Organizations Selected section (above footer) */
  organizations: {
    /** Container for the organizations section */
    container: 'email-digest-report-route--organizations',

    /** Section heading ("ORGANIZATIONS SELECTED (N)") (testIdKey) */
    titleKey: 'email-digest-report-route--organizations-title',

    /** Organization tags container */
    orgTags: 'email-digest-report-route--organizations-tags',

    /** Individual org tag (data-testid group, keyed by org ID) */
    orgTag: 'email-digest-report-route--organizations-tag'
  },

  /** Footer section */
  footer: {
    /** Footer container */
    container: 'email-digest-report-route--footer',

    /** Logo container */
    logo: 'email-digest-report-route--footer-logo',

    /** CTA button (testIdKey) */
    ctaButtonKey: 'email-digest-report-route--cta-button',

    /** Download PDF button (testIdKey) */
    downloadPdfKey: 'email-digest-report-route--download-pdf',

    /** Preferences link */
    preferencesLink: 'email-digest-report-route--preferences-link',

    /** Support link */
    supportLink: 'email-digest-report-route--support-link',

    /** Copyright text */
    copyright: 'email-digest-report-route--copyright'
  }
} as const
