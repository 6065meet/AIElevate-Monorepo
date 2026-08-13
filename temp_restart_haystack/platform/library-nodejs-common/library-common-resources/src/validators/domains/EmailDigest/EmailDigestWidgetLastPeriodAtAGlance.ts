import z from 'zod'
import { DateRangeSchema, ISODateTimeStringSchema } from '../../utils/dates'
import { EmailDigestWidgetPayloadBaseSchema } from './entities'

export const EmailDigestWidgetLastPeriodAtAGlanceRequestSchema =
  EmailDigestWidgetPayloadBaseSchema.extend({
    comparisonDateRange: DateRangeSchema
  })

export const EmailDigestWidgetLastPeriodAtAGlanceResponseSchema = z.object({
  data: z
    .object({
      points: z.array(
        z.object({
          date: ISODateTimeStringSchema,
          value: z.number()
        })
      ),
      revenue_recovered: z
        .object({
          value: z.number(),
          trend: z.object({
            value: z.number(),
            percent: z.number()
          })
        })
        .optional(),
      claims_resolved: z.object({
        value: z.number(),
        trend: z.object({
          value: z.number(),
          percent: z.number()
        })
      }),
      average_denials_per_day: z.object({
        value: z.number(),
        trend: z.object({
          value: z.number(),
          percent: z.number()
        })
      })
    })
    .nullable()
})
