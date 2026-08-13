import z from 'zod'
import { DateRangeSchema } from '../../utils/dates'
import { EmailDigestWidgetPayloadBaseSchema } from './entities'

export const EmailDigestWidgetUserActivityRequestSchema =
  EmailDigestWidgetPayloadBaseSchema.extend({
    comparisonDateRange: DateRangeSchema
  })

const EmailDigestWidgetUserActivityMetricSchema = z.object({
  count: z.number(),
  trends: z.object({
    value: z.number(),
    percent: z.number()
  })
})

export const EmailDigestWidgetUserActivityResponseSchema = z.object({
  data: z.object({
    user_login: EmailDigestWidgetUserActivityMetricSchema.nullable(),
    claims_viewed: EmailDigestWidgetUserActivityMetricSchema.nullable(),
    file_837_downloaded: EmailDigestWidgetUserActivityMetricSchema.nullable()
  })
})
