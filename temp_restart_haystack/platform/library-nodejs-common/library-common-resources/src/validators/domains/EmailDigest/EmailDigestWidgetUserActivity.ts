import z from 'zod'
import { DateRangeSchema } from '../../utils/dates'
import { EmailDigestWidgetPayloadBaseSchema } from './entities'

export const EmailDigestWidgetUserActivityRequestSchema =
  EmailDigestWidgetPayloadBaseSchema.extend({
    comparisonDateRange: DateRangeSchema
  })

export const EmailDigestWidgetUserActivityResponseSchema = z.object({
  data: z
    .object({
      user_login: z.object({
        count: z.number(),
        trends: z.object({
          value: z.number(),
          percent: z.number()
        })
      }),
      claims_viewed: z.object({
        count: z.number(),
        trends: z.object({
          value: z.number(),
          percent: z.number()
        })
      }),
      file_837_downloaded: z.object({
        count: z.number(),
        trends: z.object({
          value: z.number(),
          percent: z.number()
        })
      })
    })
    .nullable()
})
