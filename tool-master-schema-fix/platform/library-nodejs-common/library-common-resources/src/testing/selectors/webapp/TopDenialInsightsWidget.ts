/**
 * TopDenialInsightsWidget Selectors
 * Selectors for the "Top Denial Insights" sub-widget within the Key Updates email digest widget
 */

export const TopDenialInsightsWidgetSelectors = {
  /** Root container */
  container: 'top-denial-insights-widget',

  /** Card title ("Top Denial Insights") (testIdKey — unique element) */
  cardTitleKey: 'top-denial-insights-widget--card-title',

  /** Card subtitle */
  subtitle: 'top-denial-insights-widget--subtitle',

  /** Total denials count */
  totalDenials: 'top-denial-insights-widget--total-denials',

  /** Total denials label */
  totalDenialsLabel: 'top-denial-insights-widget--total-denials-label',

  /** Payer with most denied claims panel */
  payerPanel: 'top-denial-insights-widget--payer-panel',

  /** Payer panel label */
  payerPanelLabel: 'top-denial-insights-widget--payer-panel-label',

  /** Code with most denied claims panel */
  codePanel: 'top-denial-insights-widget--code-panel',

  /** Code panel label */
  codePanelLabel: 'top-denial-insights-widget--code-panel-label',

  /** The denial code badge */
  denialCode: 'top-denial-insights-widget--denial-code',

  /** "View claims" link inside the payer panel (data-testid — unique element) */
  payerViewClaimsLink: 'top-denial-insights-widget--payer-view-claims-link',

  /** "View claims" link inside the code panel (data-testid — unique element) */
  codeViewClaimsLink: 'top-denial-insights-widget--code-view-claims-link',

  /** Empty state container shown when no denial insights data is available (data-testid) */
  emptyState: 'top-denial-insights-widget--empty-state',

  /** Empty state heading (testIdKey) */
  emptyStateTitleKey: 'top-denial-insights-widget--empty-state-title',

  /** Empty state message (data-testid) */
  emptyStateMessage: 'top-denial-insights-widget--empty-state-message',

  /** Empty state support label row (data-testid) */
  emptyStateSupportLabel:
    'top-denial-insights-widget--empty-state-support-label',

  /** Empty state support email link (data-testid) */
  emptyStateSupportEmail:
    'top-denial-insights-widget--empty-state-support-email'
} as const
