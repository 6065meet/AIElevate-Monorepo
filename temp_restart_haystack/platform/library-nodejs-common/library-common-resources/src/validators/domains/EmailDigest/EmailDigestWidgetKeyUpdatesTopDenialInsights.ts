import z from 'zod'
import { EmailDigestWidgetPayloadBaseSchema } from './entities'

export const EmailDigestWidgetKeyUpdatesTopDenialInsightsRequestSchema =
  EmailDigestWidgetPayloadBaseSchema

export const EmailDigestWidgetKeyUpdatesTopDenialInsightsResponseSchema =
  z.object({
    data: z
      .object({
        total_denials: z.number(),
        payer_with_most_denied_claims: z
          .object({
            payer_id: z.number(),
            payer_name: z.string(),
            payer_logo: z.string()
          })
          .nullable(),
        code_with_most_denied_claims: z.object({
          code: z.string()
        })
      })
      .nullable()
  })
