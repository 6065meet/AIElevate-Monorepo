import { z } from 'zod'
import { DateRangeSchema } from '../../utils/dates'
import {
  ChartDataDeniedClaimsSchema,
  ChartDataGroupBySchema,
  GroupBySchema,
  KPIChartDataSchema,
  OperationSchema,
  ValueSchema
} from './entities'

export const DashboardKpiGetRequestSchema = z.object({
  dateRange: DateRangeSchema,
  organizationIds: z.array(z.string()).optional(),
  comparison: DateRangeSchema.optional(),
  series: z
    .object({
      groupBy: GroupBySchema
    })
    .optional(),
  operation: OperationSchema,
  breakdown: z.boolean().optional()
})

export const DenialCodeRequestSchema = z.object({
  dateRange: DateRangeSchema,
  organizationIds: z.array(z.string()).optional(),
  series: z.object({
    groupBy: GroupBySchema
  }),
  topN: z.number()
})

export const DeniedClaimsExpandedRequestSchema = z.object({
  dateRange: DateRangeSchema,
  organizationIds: z.array(z.string()).optional()
})

export const DashboardKpiGetResponseSchema = z.object({
  currentValue: ValueSchema.optional().nullable(),
  comparisonValue: ValueSchema.optional().nullable(),
  chartData: KPIChartDataSchema.optional(),
  breakdownData: ChartDataGroupBySchema.optional()
})

export const DenialCodeResponseSchema = z.object({
  chartData: KPIChartDataSchema
})

export const DeniedClaimsExpandedResponseSchema = z.object({
  chartData: ChartDataDeniedClaimsSchema
})
