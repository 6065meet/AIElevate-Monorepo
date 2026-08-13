import { z } from 'zod'

export const KpiSchema = z
  .enum([
    'total_revenue',
    'potential_revenue',
    'denied_claims',
    'claim_value',
    'revenue_recollection_rate',
    'accounts_receivable',
    'write_off_ratio'
  ])
  .describe('DashboardKpiSchema')

export const UnitSchema = z
  .enum(['count', 'percentage', 'days', 'currency'])
  .describe('UnitSchema')

export const ValueSchema = z
  .object({
    unit: UnitSchema,
    value: z.number()
  })
  .describe('ValueSchema')

export const DataSetSchema = z
  .object({
    key: z.string(),
    value: z.number(),
    count: z.number().optional()
  })
  .describe('DataSetSchema')

export const FormattedDataSetSchema = DataSetSchema.extend({
  keyDisplay: z.string(),
  valueDisplay: z.string()
}).describe('FormattedDataSetSchema')

export const ChartDataSchema = z
  .object({
    data: z.array(DataSetSchema)
  })
  .describe('ChartDataSchema')

export const LabeledSeriesSchema = z
  .object({
    label: z.string(),
    currentValue: ValueSchema,
    data: z.array(DataSetSchema)
  })
  .describe('LabeledSeriesSchema')

export const ChartDataGroupBySchema = z
  .object({
    data: z.array(LabeledSeriesSchema)
  })
  .describe('ChartDataGroupBySchema')

export const ChartDataDeniedClaimsSchema = z
  .object({
    dateRangeBucketType: z.enum([
      'FULL_MONTH',
      'QUARTER',
      'FULL_YEAR',
      'DAILY',
      'FIVE_BUCKETS',
      'SIX_BUCKETS'
    ]),
    data: z.array(
      z.object({
        bucketLabel: z.string(),
        bucketLabelStartDate: z.string(),
        bucketLabelEndDate: z.string(),
        data: z.array(
          z.object({
            payer: z.string(),
            amount: z.number(),
            deniedClaims: z.number().optional()
          })
        )
      })
    )
  })
  .describe('ChartDataDeniedClaimsSchema')

export const OperationSchema = z
  .enum(['avg', 'sum'])
  .default('avg')
  .describe('OperationSchema')

export const GroupBySchema = z
  .enum(['payer'])
  .optional()
  .describe('GroupBySchema')

export const KPIChartDataSchema = z
  .union([ChartDataSchema, ChartDataGroupBySchema])
  .describe('KPIChartDataSchema')

/**
 * Welcome KPI entities
 */

/**
 * Different types of messages that can be returned by the /kpi/welcome endpoint.
 */
export const DashboardWelcomeKPIMessageTypeSchema = z.enum([
  // If no EHR connection configured yet
  'no_ehr_connection',
  // If claim > $100 and confidence > 80%
  'highest_claim',
  // > 5 services with denial codes X/Y/Z
  'services_denial',
  // One service with potential > $200
  'highest_service',
  // Claims with > 80% confidence
  'high_confidence_claims'
])
