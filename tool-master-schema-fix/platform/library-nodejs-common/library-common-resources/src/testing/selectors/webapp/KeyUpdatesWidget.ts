/**
 * KeyUpdatesWidget Selectors
 * Selectors for the "Key Updates" email digest report widget (Top Claims Resolved)
 */

export const KeyUpdatesWidgetSelectors = {
  /** Root container */
  container: 'key-updates-widget',

  /** Widget title ("KEY UPDATES") */
  title: 'key-updates-widget--title',

  /** "View claims" link (data-testid — unique element, plain <a> with full-page navigation) */
  viewClaimsLink: 'key-updates-widget--view-claims-link',

  /** Card title ("Top Claims Resolved") (testIdKey — unique element, no duplication) */
  cardTitleKey: 'key-updates-widget--card-title',

  /** Card subtitle */
  subtitle: 'key-updates-widget--subtitle',

  /** Total recovered amount badge */
  totalRecovered: 'key-updates-widget--total-recovered',

  /** Total recovered label */
  totalRecoveredLabel: 'key-updates-widget--total-recovered-label',

  /** Individual claim row (testId, keyed by claim_id) */
  claimRow: 'key-updates-widget--claim-row',

  /** Row link wrapping the claim ID cell (testId — group, keyed by claim_id via testIdKey) */
  claimLink: 'key-updates-widget--claim-link',

  /** Claim ID cell (testId — group, keyed by claim_id via testIdKey) */
  claimId: 'key-updates-widget--claim-id',

  /** Denial codes cell (testId — group, keyed by claim_id via testIdKey) */
  denialCodes: 'key-updates-widget--denial-codes',

  /** Denial code overflow trigger (+N) in row denial codes cell (ContextHelp testIdKey, keyed by claim_id) */
  denialCodesOverflowKey: 'key-updates-widget--denial-codes-overflow',

  /** Revenue cell (testId — group, keyed by claim_id via testIdKey) */
  revenue: 'key-updates-widget--revenue',

  /** Chevron cell — decorative navigation indicator (testId — group, keyed by claim_id via testIdKey) */
  chevron: 'key-updates-widget--chevron',

  /** Empty state container shown when no resolved claims are available (data-testid) */
  emptyState: 'key-updates-widget--empty-state',

  /** Empty state heading (testIdKey) */
  emptyStateTitleKey: 'key-updates-widget--empty-state-title',

  /** Empty state message (data-testid) */
  emptyStateMessage: 'key-updates-widget--empty-state-message',

  /** Empty state support label row (data-testid) */
  emptyStateSupportLabel: 'key-updates-widget--empty-state-support-label',

  /** Empty state support email link (data-testid) */
  emptyStateSupportEmail: 'key-updates-widget--empty-state-support-email'
} as const
