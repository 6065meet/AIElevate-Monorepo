import { z } from 'zod'
import { Schemas } from '../../../schemas'

/*
 * Minimal schema for claim_services ES hits used by the recovery timeline endpoints.
 * Picks only the fields consumed by the controller so that documents lacking
 * AI-pipeline fields (coverage, recommendation, etc.) still parse successfully.
 */
export const ClaimServiceHitSchema = Schemas.validators.claimServices.pick({
  id: true,
  claim_id: true,
  encounter_id: true,
  dates: true,
  payment: true,
  procedure: true
})

export const RecoveryTimelineGranularitySchema = z.enum([
  'day',
  'week',
  'month'
])

export const RecoveryTimelineRangeSchema = z.object({
  from: z.string(),
  to: z.string(),
  granularity: RecoveryTimelineGranularitySchema
})

export const RecoveryTimelineSummarySchema = z.object({
  allowedAmount: z.number(),
  recoveredAmount: z.number(),
  recoveryRate: z.number()
})

export const RecoveryTimelineClaimSchema = z.object({
  // Routing id: the claim's Elasticsearch _id, used to navigate to the
  // claim details page (mirrors ClaimsV2ListItemSchema.id).
  id: z.string(),
  // Display id: the human-readable business claim id (mirrors
  // ClaimsV2ListItemSchema.claimId). This is what the claim tag renders.
  claimId: z.string(),
  date: z.string(),
  billedAmount: z.number(),
  deniedAmount: z.number(),
  recoveredAmount: z.number()
})

export const RecoveryTimelinePointSchema = z.object({
  date: z.string(),
  recoveredAmount: z.number()
})

export const RecoveryTimelineServiceLineSchema = z.object({
  id: z.string(),
  label: z.string(),
  claimId: z.string(),
  points: z.array(RecoveryTimelinePointSchema)
})

export const RecoveryTimelineResponseSchema = z.object({
  currency: z.string(),
  range: RecoveryTimelineRangeSchema,
  summary: RecoveryTimelineSummarySchema,
  claims: z.array(RecoveryTimelineClaimSchema),
  serviceLines: z.array(RecoveryTimelineServiceLineSchema)
})
