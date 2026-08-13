import type { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import type { EncounterDomain } from '@/library-common-resources/validators/domains/Encounter'
import type { BasicTagVariant } from '@/service-design-system'

export type ClaimFlowV2StatusValue =
  | ClaimsV2Domain.ClaimsV2AppealStatus
  | EncounterDomain.EncounterStatus
  | EncounterDomain.EncounterAppealStatus

export function getClaimFlowV2StatusVariant(
  status: ClaimFlowV2StatusValue
): BasicTagVariant {
  switch (status) {
    case 'approved':
      return 'green'
    case 'submitted':
      return 'yellow'
    case 'mixed':
      return 'active'
    case 'denied':
      return 'destructive'
    case 'created':
      return 'outline'
  }
}
