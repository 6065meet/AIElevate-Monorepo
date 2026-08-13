import z from 'zod'
import { EmailDigestWidgetPayloadBaseSchema } from './entities'

export const EmailDigestWidgetTopNewDenialClaimsRequestSchema =
  EmailDigestWidgetPayloadBaseSchema

export const EmailDigestWidgetTopNewDenialClaimsResponseSchema = z.object({
  data: z
    .array(
      z.object({
        potential_revenue: z.number(),
        claim_id: z.number(),
        internal_claim_id: z.number(),
        denial_codes: z.array(
          z.object({
            code: z.string()
          })
        )
      })
    )
    .nullable()
})
