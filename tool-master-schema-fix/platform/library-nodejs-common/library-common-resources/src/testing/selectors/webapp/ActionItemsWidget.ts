/**
 * ActionItemsWidget Selectors
 * Selectors for the "Action Items" email digest report widget
 */

export const ActionItemsWidgetSelectors = {
  /** Root container */
  container: 'action-items-widget',

  /** Widget title ("ACTION ITEMS") */
  title: 'action-items-widget--title',

  /** "View claims" link (data-testid — unique element, plain <a> with full-page navigation) */
  viewClaimsLink: 'action-items-widget--view-claims-link',

  /** Card title ("Review Top 5 New Denial Claims") (testIdKey — unique element, no duplication) */
  cardTitleKey: 'action-items-widget--card-title',

  /** Subtitle / sort description */
  subtitle: 'action-items-widget--subtitle',

  /** Individual claim row (testId, keyed by claim_id) */
  claimRow: 'action-items-widget--claim-row',

  /** Row link wrapping the claim ID cell (testId — group, keyed by claim_id via testIdKey) */
  claimLink: 'action-items-widget--claim-link',

  /** Potential revenue cell (data-testid — group, keyed by claim_id via data-testid-key) */
  potentialRevenue: 'action-items-widget--potential-revenue',

  /** Claim ID cell (testId — group, keyed by claim_id via testIdKey) */
  claimId: 'action-items-widget--claim-id',

  /** Denial codes cell (testId — group, keyed by claim_id via testIdKey) */
  denialCodes: 'action-items-widget--denial-codes',

  /** Denial code overflow trigger (+N) in row denial codes cell (ContextHelp testIdKey, keyed by claim_id) */
  denialCodesOverflowKey: 'action-items-widget--denial-codes-overflow',

  /** Chevron cell — decorative navigation indicator (testId — group, keyed by claim_id via testIdKey) */
  chevron: 'action-items-widget--chevron',

  /** Empty state container shown when no denial claims are available (data-testid) */
  emptyState: 'action-items-widget--empty-state',

  /** Empty state heading (testIdKey) */
  emptyStateTitleKey: 'action-items-widget--empty-state-title',

  /** Empty state message (data-testid) */
  emptyStateMessage: 'action-items-widget--empty-state-message',

  /** Empty state support label row (data-testid) */
  emptyStateSupportLabel: 'action-items-widget--empty-state-support-label',

  /** Empty state support email link (data-testid) */
  emptyStateSupportEmail: 'action-items-widget--empty-state-support-email'
} as const
