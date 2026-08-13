/**
 * PolicyChangesWidget Selectors
 * Selectors for the "Policy Changes" sub-widget within the Key Updates email digest widget
 */

const POLICY_CHANGES_WIDGET_SELECTOR_BASE = 'policy-changes-widget' as const

export const PolicyChangesWidgetSelectors = {
  /** Root container */
  container: POLICY_CHANGES_WIDGET_SELECTOR_BASE,

  /** Card title ("Policy Changes") (testIdKey — unique element) */
  cardTitleKey: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--card-title`,

  /** Card subtitle */
  subtitle: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--subtitle`,

  /** Total new changes count */
  totalNewChanges: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--total-new-changes`,

  /** Total new changes label */
  totalNewChangesLabel: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--total-new-changes-label`,

  /** New policies count badge */
  newPoliciesCount: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--new-policies-count`,

  /** New policies label */
  newPoliciesLabel: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--new-policies-label`,

  /** Updated policies count badge */
  updatedPoliciesCount: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--updated-policies-count`,

  /** Updated policies label */
  updatedPoliciesLabel: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--updated-policies-label`,

  /** Individual policy row (testId, keyed by policy_id) */
  policyRow: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--policy-row`,

  /** Policy type badge ("NEW" / "UPDATE") — group, keyed by policy_id */
  policyTypeBadge: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--policy-type-badge`,

  /** Policy name — group, keyed by policy_id */
  policyName: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--policy-name`,

  /** Policy description — group, keyed by policy_id */
  policyDescription: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--policy-description`,

  /** Policy plan name — group, keyed by policy_id */
  policyPlanName: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--policy-plan-name`,

  /** Policy effective date — group, keyed by policy_id */
  policyDateEffective: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--policy-date-effective`,

  /** Policy updated date — group, keyed by policy_id */
  policyDateUpdated: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--policy-date-updated`,

  /** "View policy" link — group, keyed by policy_id */
  policyViewPolicyLink: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--policy-view-policy-link`,

  /** Truncation notice shown when policies beyond the 50-item cap are omitted. */
  policyPrintLimitNotice: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--policy-print-limit-notice`,

  /** Empty state container shown when there are no policy change entries (data-testid) */
  emptyState: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--empty-state`,

  /** Empty state heading (testIdKey) */
  emptyStateTitleKey: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--empty-state-title`,

  /** Empty state message (data-testid) */
  emptyStateMessage: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--empty-state-message`,

  /** Empty state support label row (data-testid) */
  emptyStateSupportLabel: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--empty-state-support-label`,

  /** Empty state support email link (data-testid) */
  emptyStateSupportEmail: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--empty-state-support-email`,

  /** "View policies" link at the bottom */
  viewPoliciesLink: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--view-policies-link`,

  /** "Show more/less" button to expand/collapse policy list */
  policyShowMoreButton: `${POLICY_CHANGES_WIDGET_SELECTOR_BASE}--show-more-button`
} as const
