import type { ColDef } from 'ag-grid-community'
import { z } from 'zod'
import { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import {
  type CLAIM_FLOW_V2_ENCOUNTER_CLAIMS_ALL_COLUMNS,
  type CLAIM_FLOW_V2_ENCOUNTER_CLAIMS_FILTER_KEYS,
  CLAIM_FLOW_V2_ENCOUNTER_CLAIMS_SORTABLE_COLUMNS
} from '@/library-common-resources/validators/domains/UserPreferences'
import { ClaimFlowV2PotentialRevenueRangeValueSchema } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowPotentialRevenueRanges'
import { ClaimFlowV2DaysUntilDueRangeValueSchema } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2DaysUntilDueFilter'
import { ClaimFlowV2DeniedServicesCountRangeValueSchema } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2DeniedServicesCountFilter'
import { ClaimFlowV2ServicesCountRangeValueSchema } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2ServicesCountFilter'
import type { ClaimFlowV2ClaimEntity } from '@/src/entities/ClaimFlowV2ClaimEntity'

export type ClaimFlowEncounterClaimsColumnField =
  (typeof CLAIM_FLOW_V2_ENCOUNTER_CLAIMS_ALL_COLUMNS)[number]

export type SortableClaimFlowEncounterClaimsColumn =
  (typeof CLAIM_FLOW_V2_ENCOUNTER_CLAIMS_SORTABLE_COLUMNS)[number]

export type ClaimFlowEncounterClaimsFilterKey =
  (typeof CLAIM_FLOW_V2_ENCOUNTER_CLAIMS_FILTER_KEYS)[number]

export type ClaimFlowEncounterClaimsColDef = ColDef<ClaimFlowV2ClaimEntity> & {
  field?: ClaimFlowEncounterClaimsColumnField
}

export const claimFlowEncounterClaimsSearchSchema = z.object({
  // Disambiguation: narrows an encounter business id that spans multiple
  // organizations to a single one. Separate from the global `organizationIds`
  // picker; set when drilling in from the disambiguation screen (bookmarkable).
  orgId: z.string().optional(),
  sort: z.enum(CLAIM_FLOW_V2_ENCOUNTER_CLAIMS_SORTABLE_COLUMNS).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  claimIds: z.array(z.string()).optional(),
  denialCodes: z.array(z.string()).optional(),
  dateOfServices: z.array(z.string()).optional(),
  lastUpdatedDates: z.array(z.string()).optional(),
  patientNames: z.array(z.string()).optional(),
  patientIds: z.array(z.string()).optional(),
  payerNames: z.array(z.string()).optional(),
  potentialRevenueRanges: z
    .array(ClaimFlowV2PotentialRevenueRangeValueSchema)
    .optional(),
  daysUntilDueRanges: z
    .array(ClaimFlowV2DaysUntilDueRangeValueSchema)
    .optional(),
  deniedServicesCountRanges: z
    .array(ClaimFlowV2DeniedServicesCountRangeValueSchema)
    .optional(),
  servicesCountRanges: z
    .array(ClaimFlowV2ServicesCountRangeValueSchema)
    .optional(),
  appealStatuses: z
    .array(ClaimsV2Domain.validators.ClaimsV2AppealStatusSchema)
    .optional()
})

export type ClaimFlowEncounterClaimsUrlState = z.infer<
  typeof claimFlowEncounterClaimsSearchSchema
>
