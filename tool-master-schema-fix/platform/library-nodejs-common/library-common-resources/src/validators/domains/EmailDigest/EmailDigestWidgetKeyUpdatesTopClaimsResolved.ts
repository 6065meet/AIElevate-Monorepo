import z from 'zod'
import { EmailDigestWidgetPayloadBaseSchema } from './entities'

export const EmailDigestWidgetKeyUpdatesTopClaimsResolvedRequestSchema =
  EmailDigestWidgetPayloadBaseSchema

export const EmailDigestWidgetKeyUpdatesTopClaimsResolvedResponseSchema =
  z.object({
    data: z
      .object({
        total_recovered_amount: z.number(),
        top_claims_resolved: z.array(
          z.object({
            claim_id: z.number(),
            denial_codes: z.array(z.string()),
            revenue: z.number()
          })
        )
      })
      .nullable()
  })
