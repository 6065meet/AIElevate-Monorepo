import type { ColDef } from 'ag-grid-community'
import { z } from 'zod'
import { ServiceDomain } from '@/library-common-resources/validators/domains/Service'
import {
  type CLAIM_FLOW_V2_SERVICES_ALL_COLUMNS,
  type CLAIM_FLOW_V2_SERVICES_FILTER_KEYS,
  CLAIM_FLOW_V2_SERVICES_SORTABLE_COLUMNS
} from '@/library-common-resources/validators/domains/UserPreferences'
import { ClaimFlowV2PotentialRevenueRangeValueSchema } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowPotentialRevenueRanges'
import { ClaimFlowV2DaysUntilDueRangeValueSchema } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2DaysUntilDueFilter'
import type { ClaimFlowV2ServiceEntity } from '@/src/entities/ClaimFlowV2ServiceEntity'

export type ClaimFlowServicesV2ColumnField =
  (typeof CLAIM_FLOW_V2_SERVICES_ALL_COLUMNS)[number]

export type SortableClaimFlowServicesV2Column =
  (typeof CLAIM_FLOW_V2_SERVICES_SORTABLE_COLUMNS)[number]

export type ClaimFlowServicesV2FilterKey =
  (typeof CLAIM_FLOW_V2_SERVICES_FILTER_KEYS)[number]

export type ClaimFlowServicesV2ColDef = ColDef<ClaimFlowV2ServiceEntity> & {
  field?: ClaimFlowServicesV2ColumnField
}

export const claimFlowServicesV2SearchSchema = z.object({
  sort: z.enum(CLAIM_FLOW_V2_SERVICES_SORTABLE_COLUMNS).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  serviceIds: z.array(z.string()).optional(),
  payerNames: z.array(z.string()).optional(),
  denialCodes: z.array(z.string()).optional(),
  procedureCodes: z.array(z.string()).optional(),
  procedureTypes: z.array(z.string()).optional(),
  claimIds: z.array(z.string()).optional(),
  encounterIds: z.array(z.string()).optional(),
  patientNames: z.array(z.string()).optional(),
  patientIds: z.array(z.string()).optional(),
  dateOfServices: z.array(z.string()).optional(),
  lastUpdatedDates: z.array(z.string()).optional(),
  appealStatuses: z
    .array(ServiceDomain.validators.ServiceAppealStatusSchema)
    .optional(),
  daysUntilDueRanges: z
    .array(ClaimFlowV2DaysUntilDueRangeValueSchema)
    .optional(),
  potentialRevenueRanges: z
    .array(ClaimFlowV2PotentialRevenueRangeValueSchema)
    .optional()
})

export type ClaimFlowServicesV2UrlState = z.infer<
  typeof claimFlowServicesV2SearchSchema
>
