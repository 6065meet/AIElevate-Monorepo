import type { ColDef } from 'ag-grid-community'
import { z } from 'zod'
import { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import {
  type CLAIM_FLOW_V2_CLAIMS_ALL_COLUMNS,
  type CLAIM_FLOW_V2_CLAIMS_FILTER_KEYS,
  CLAIM_FLOW_V2_CLAIMS_SORTABLE_COLUMNS
} from '@/library-common-resources/validators/domains/UserPreferences'
import { ClaimFlowV2PotentialRevenueRangeValueSchema } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowPotentialRevenueRanges'
import { ClaimFlowV2DaysUntilDueRangeValueSchema } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2DaysUntilDueFilter'
import { ClaimFlowV2DeniedServicesCountRangeValueSchema } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2DeniedServicesCountFilter'
import { ClaimFlowV2ServicesCountRangeValueSchema } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2ServicesCountFilter'
import type { ClaimFlowV2ClaimEntity } from '@/src/entities/ClaimFlowV2ClaimEntity'

export type ClaimFlowClaimsV2ColumnField =
  (typeof CLAIM_FLOW_V2_CLAIMS_ALL_COLUMNS)[number]

export type SortableClaimFlowClaimsV2Column =
  (typeof CLAIM_FLOW_V2_CLAIMS_SORTABLE_COLUMNS)[number]

export type ClaimFlowClaimsV2FilterKey =
  (typeof CLAIM_FLOW_V2_CLAIMS_FILTER_KEYS)[number]

export type ClaimFlowClaimsV2ColDef = ColDef<ClaimFlowV2ClaimEntity> & {
  field?: ClaimFlowClaimsV2ColumnField
}

export const claimFlowClaimsV2SearchSchema = z.object({
  sort: z.enum(CLAIM_FLOW_V2_CLAIMS_SORTABLE_COLUMNS).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  claimIds: z.array(z.string()).optional(),
  denialCodes: z.array(z.string()).optional(),
  encounterIds: z.array(z.string()).optional(),
  dateOfServices: z.array(z.string()).optional(),
  appealDeadlines: z.array(z.string()).optional(),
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
    .optional(),
  // Transient flag set when navigating from an email digest report.
  // Consumed on mount to show the report-source hint, then stripped from the URL.
  fromReport: z.coerce.boolean().optional(),
  // Pre-applied filter flag set when navigating from the dashboard's
  // high_confidence_claims welcome message. Synced to ClaimFlowClaimsV2Store
  // via setHighConfidence so the backend injects the nested confidence-score
  // range query. Not in filterKeyToUrlKey — managed separately by the component.
  highConfidence: z.coerce.boolean().optional()
})

export type ClaimFlowClaimsV2UrlState = z.infer<
  typeof claimFlowClaimsV2SearchSchema
>
