/**
 * PolicyChangesWidget Selectors
 * Selectors for the "Policy Changes" sub-widget within the Key Updates email digest widget
 */

export const PolicyChangesWidgetSelectors = {
  /** Root container */
  container: 'policy-changes-widget',

  /** Card title ("Policy Changes") (testIdKey — unique element) */
  cardTitleKey: 'policy-changes-widget--card-title',

  /** Card subtitle */
  subtitle: 'policy-changes-widget--subtitle',

  /** Total new changes count */
  totalNewChanges: 'policy-changes-widget--total-new-changes',

  /** Total new changes label */
  totalNewChangesLabel: 'policy-changes-widget--total-new-changes-label',

  /** New policies count badge */
  newPoliciesCount: 'policy-changes-widget--new-policies-count',

  /** New policies label */
  newPoliciesLabel: 'policy-changes-widget--new-policies-label',

  /** Updated policies count badge */
  updatedPoliciesCount: 'policy-changes-widget--updated-policies-count',

  /** Updated policies label */
  updatedPoliciesLabel: 'policy-changes-widget--updated-policies-label',

  /** Individual policy row (testId, keyed by policy_id) */
  policyRow: 'policy-changes-widget--policy-row',

  /** Policy type badge ("NEW" / "UPDATE") — group, keyed by policy_id */
  policyTypeBadge: 'policy-changes-widget--policy-type-badge',

  /** Policy name — group, keyed by policy_id */
  policyName: 'policy-changes-widget--policy-name',

  /** Policy description — group, keyed by policy_id */
  policyDescription: 'policy-changes-widget--policy-description',

  /** Empty state container shown when there are no policy change entries (data-testid) */
  emptyState: 'policy-changes-widget--empty-state',

  /** Empty state heading (testIdKey) */
  emptyStateTitleKey: 'policy-changes-widget--empty-state-title',

  /** Empty state message (data-testid) */
  emptyStateMessage: 'policy-changes-widget--empty-state-message',

  /** "View policies" link at the bottom */
  viewPoliciesLink: 'policy-changes-widget--view-policies-link'
} as const
