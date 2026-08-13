import { z } from 'zod'
import { Schemas } from '../../../schemas'

export const ClaimSchema = Schemas.validators.claim.transform(claim => ({
  ...claim,
  has837: !!claim.recommendation?.x12_837
}))

export const ClaimStatusSchema = Schemas.validators.claim.shape.status

export const ClaimSummarySchema = Schemas.validators.claim
  .pick({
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
