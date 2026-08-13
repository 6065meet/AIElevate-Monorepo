import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'

const CLAIM_FLOW_BREADCRUMB_TRANSLATION_KEYS = {
  encounter: 'routes.claimFlow.2.breadcrumbs.encounter',
  claim: 'routes.claimFlow.2.breadcrumbs.claim',
  serviceLine: 'routes.claimFlow.2.breadcrumbs.serviceLine'
} as const

export type ClaimFlowBreadcrumbKind =
  keyof typeof CLAIM_FLOW_BREADCRUMB_TRANSLATION_KEYS

export function formatClaimFlowBreadcrumbPrefix(
  t: UseTypedI18n['t'],
  kind: ClaimFlowBreadcrumbKind
): string {
  return t(CLAIM_FLOW_BREADCRUMB_TRANSLATION_KEYS[kind], { id: '' })
}

export function formatClaimFlowBreadcrumbIdValue(id: string): string {
  return id
}

export function formatClaimFlowBreadcrumbLabel(
  t: UseTypedI18n['t'],
  kind: ClaimFlowBreadcrumbKind,
  id: string
): string {
  if (!id) {
    return id
  }

  return t(CLAIM_FLOW_BREADCRUMB_TRANSLATION_KEYS[kind], {
    id: formatClaimFlowBreadcrumbIdValue(id)
  })
}

export function formatClaimFlowEncounterBreadcrumbLabel(
  t: UseTypedI18n['t'],
  encounterId: string
): string {
  return formatClaimFlowBreadcrumbLabel(t, 'encounter', encounterId)
}

export function formatClaimFlowClaimBreadcrumbLabel(
  t: UseTypedI18n['t'],
  claimId: string
): string {
  return formatClaimFlowBreadcrumbLabel(t, 'claim', claimId)
}

export function formatClaimFlowServiceLineBreadcrumbLabel(
  t: UseTypedI18n['t'],
  serviceLineId: string
): string {
  return formatClaimFlowBreadcrumbLabel(t, 'serviceLine', serviceLineId)
}
