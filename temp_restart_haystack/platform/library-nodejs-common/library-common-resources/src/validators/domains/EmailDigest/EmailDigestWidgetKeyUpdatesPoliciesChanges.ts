import z from 'zod'
import { EmailDigestWidgetPayloadBaseSchema } from './entities'

export const EmailDigestWidgetKeyUpdatesPoliciesChangesRequestSchema =
  EmailDigestWidgetPayloadBaseSchema

export const EmailDigestWidgetKeyUpdatesPoliciesChangesResponseSchema =
  z.object({
    data: z
      .object({
        total_new_changes: z.number(),
        new_policies_count: z.number(),
        policies_updated_count: z.number(),
        policies: z.array(
          z.object({
            type: z.enum(['new', 'update']),
            name: z.string(),
            description: z.string(),
            policy_id: z.number()
          })
        )
      })
      .nullable()
  })
