import { TestSelectors } from '@/library-common-resources/testing'
import type { BasicTagVariant } from '@/service-design-system'

type PolicyChangeType = 'new' | 'update'

export const POLICY_CHANGES_TRANS_BASE =
  'routes.emailDigestReport.policyChanges' as const

export const POLICY_CHANGES_LIST_ID = 'policy-changes-list' as const

export const PolicyChangesWidgetSelectors =
  TestSelectors.webapp.PolicyChangesWidgetSelectors

export const POLICY_TYPE_BADGE_VARIANTS: Record<
  PolicyChangeType,
  BasicTagVariant
> = {
  new: 'yellow',
  update: 'active'
}
