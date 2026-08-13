import type { ColDef } from 'ag-grid-community'
import { z } from 'zod'
import { EncounterDomain } from '@/library-common-resources/validators/domains/Encounter'
import {
  type CLAIM_FLOW_V2_ENCOUNTERS_ALL_COLUMNS,
  type CLAIM_FLOW_V2_ENCOUNTERS_FILTER_KEYS,
  CLAIM_FLOW_V2_ENCOUNTERS_SORTABLE_COLUMNS
} from '@/library-common-resources/validators/domains/UserPreferences'
import { ClaimFlowV2PotentialRevenueRangeValueSchema } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowPotentialRevenueRanges'
import { ClaimFlowV2DaysUntilDueRangeValueSchema } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2DaysUntilDueFilter'
import { ClaimFlowV2DeniedServicesCountRangeValueSchema } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2DeniedServicesCountFilter'
import { ClaimFlowV2ServicesCountRangeValueSchema } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2ServicesCountFilter'
import type { ClaimFlowV2EncounterEntity } from '@/src/entities/ClaimFlowV2EncounterEntity'

export type ClaimFlowEncountersV2ColumnField =
  (typeof CLAIM_FLOW_V2_ENCOUNTERS_ALL_COLUMNS)[number]

export type SortableClaimFlowEncountersV2Column =
  (typeof CLAIM_FLOW_V2_ENCOUNTERS_SORTABLE_COLUMNS)[number]

export type ClaimFlowEncountersV2FilterKey =
  (typeof CLAIM_FLOW_V2_ENCOUNTERS_FILTER_KEYS)[number]

export type ClaimFlowEncountersV2ColDef = ColDef<ClaimFlowV2EncounterEntity> & {
  field?: ClaimFlowEncountersV2ColumnField
}

export const claimFlowEncountersV2SearchSchema = z.object({
  sort: z.enum(CLAIM_FLOW_V2_ENCOUNTERS_SORTABLE_COLUMNS).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  encounterIds: z.array(z.string()).optional(),
  denialCodes: z.array(z.string()).optional(),
  patientNames: z.array(z.string()).optional(),
  patientIds: z.array(z.string()).optional(),
  dateOfServices: z.array(z.string()).optional(),
  lastUpdatedDates: z.array(z.string()).optional(),
  payerNames: z.array(z.string()).optional(),
  appealStatuses: z
    .array(EncounterDomain.validators.EncounterStatusSchema)
    .optional(),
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
    .optional()
})

export type ClaimFlowEncountersV2UrlState = z.infer<
  typeof claimFlowEncountersV2SearchSchema
>
