import { z } from 'zod'
import { Schemas } from '../../../schemas'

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
    potentialAmount: z.number().optional(),
    // Financial breakdown properties
    allowedAmount: z.number().optional(),
    billedAmount: z.number().optional(),
    paidAmount: z.number().optional(),
    deniedAmount: z.number().optional(),
    recommendation: Schemas.validators.claimRecommendation.optional(),
    service_totals: Schemas.validators.paymentBreakdown.optional(),
    has837: z.boolean(),
    denialCodes: z.array(z.string()).optional()
  })

export type ClaimSummary = z.infer<typeof ClaimSummarySchema>
