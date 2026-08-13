import { z } from 'zod'
import { Schemas } from '../../../schemas'
import { FlexibleDateSchema } from '../../utils/dates'

/**
 * Base claim schema that overrides the generated date fields with
 * {@link FlexibleDateSchema} so that naive ISO datetimes without a timezone
 * offset (e.g. `2025-11-02T01:46:09.651059`) are normalized to UTC by
 * appending `Z` before validation.
 *
 * This avoids losing the override when the generated schema under
 * `src/schemas/claims/claim.ts` is regenerated.
 */
export const ClaimBaseSchema = Schemas.validators.claim.extend({
  created_at: FlexibleDateSchema,
  updated_at: FlexibleDateSchema,
  source_created_at: FlexibleDateSchema.optional(),
  source_modified_at: FlexibleDateSchema.optional(),
  created_at_dt: FlexibleDateSchema.optional(),
  updated_at_dt: FlexibleDateSchema.optional(),
  appeal_deadline: FlexibleDateSchema.optional()
})

/**
 * Enriched with:
 * - `has837` — derived boolean indicating whether a 837 recommendation or
 *   EDI file is attached.
 *
 * Denial codes are NOT re-shaped here: the ingest pipeline pre-aggregates them
 * (paid services suppressed, '(unknown)' sentinel applied) and stores the single
 * canonical `denial_code_items` field on the claim document, which flows through
 * unchanged. There is intentionally no camelCase `denialCodeItems` duplicate —
 * consumers read `denial_code_items` directly, matching the denial-codes filter
 * backed by the same stored `denial_code_items.code` keyword subfield. (This
 * supersedes the transitional dual-field normalization from PR #4353 / AI-14412;
 * the camelCase duplicate is gone now that ingest owns the canonical field.)
 */
export const ClaimSchema = ClaimBaseSchema.transform(claim => ({
  ...claim,
  has837:
    !!claim.recommendation?.x12_837 ||
    !!claim.files?.some(file => file.type === 'EDI')
}))

export const ClaimStatusSchema = ClaimBaseSchema.shape.status

export const ClaimSummarySchema = ClaimBaseSchema.pick({
  id: true,
  patient: true,
  encounter: true,
  payer: true,
  organization_id: true,
  status: true,
  source_modified_at: true
})
  .extend({
    // declare _id returned by the ES query
    _id: z.string(),
    // alias to uniqueId for frontend use
    uniqueId: z.string().optional(),
    potentialAmount: z.number().optional(),
    recommendation: Schemas.validators.claimRecommendation.optional(),
    service_totals: Schemas.validators.paymentBreakdown.optional(),
    services: Schemas.validators.service.array().optional(),
    denialCodes: z.array(z.string()).optional()
  })
  // Note that transform occurs *after* parsing
  .transform(claim => {
    // Extract CARC and RARC codes from all services and their adjustments
    const denialCodes: string[] = []
    if (claim.services && Array.isArray(claim.services)) {
      claim.services.forEach(service => {
        if (service.adjustments && Array.isArray(service.adjustments)) {
          service.adjustments.forEach(adjustment => {
            if (adjustment.carc_code) {
              denialCodes.push(adjustment.carc_code)
            }
            if (adjustment.rarc_code) {
              denialCodes.push(adjustment.rarc_code)
            }
          })
        }
      })
    }

    return {
      ...claim,
      uniqueId: claim._id,
      // helper to easily identify if a claim has an associated 837 recommendation
      has837: !!claim.recommendation?.x12_837,
      // normalize source_modified_at to ISO string if it's present
      source_modified_at: claim.source_modified_at
        ? new Date(claim.source_modified_at).toISOString()
        : undefined,
      // include denial codes from service adjustments
      denialCodes: denialCodes.length > 0 ? denialCodes : undefined
    }
  })

export const ClaimDetailSchema = ClaimSchema

export const ClaimExecutionsSteps = Schemas.validators.executionStep
