import { z } from 'zod'
import { DateRangeSchema } from '../../utils/dates'
import {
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

export const DashboardKpiGetResponseSchema = z.object({
  currentValue: ValueSchema.optional().nullable(),
  comparisonValue: ValueSchema.optional().nullable(),
  chartData: KPIChartDataSchema.optional(),
  breakdownData: ChartDataGroupBySchema.optional()
})
