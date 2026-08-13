import { z } from 'zod'
import { ISODateTimeStringSchema } from '../../utils/dates'

/**
 * Helper schemas for report validation
 */

export const TimeFormatSchema = z
  .string()
  .regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Time must be in HH:MM format')

export const ValidEmailSchema = z
  .string()
  .email('Must be a valid email address')

export const ValidUrlSchema = z
  .string()
  .url('Must be a valid URL')
  .refine(
    url => url.startsWith('http://') || url.startsWith('https://'),
    'URL must start with http:// or https://'
  )

export const FrequencySchema = z.enum([
  'daily',
  'weekly',
  'monthly',
  'quarterly',
  'bi-weekly'
])

export const DayOfWeekSchema = z.enum([
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday'
])

/**
 * Main ReportConfig schema representing a complete report configuration
 */
export const ReportConfigSchema = z.object({
  report_id: z.string().min(1, 'Report ID is required'),
  report_name: z.string().min(1, 'Report name is required'),
  url: ValidUrlSchema,
  recipients: z
    .array(ValidEmailSchema)
    .min(1, 'At least one recipient is required'),
  frequency: FrequencySchema,
  day_of_week: DayOfWeekSchema.optional(),
  time: TimeFormatSchema,
  time_zone: z.string().min(1, 'Time zone is required'),
  secret_token: z.string().min(1, 'Secret token is required'),
  retention_days: z.number().int().min(1, 'Retention days must be at least 1'),
  created_at: ISODateTimeStringSchema,
  updated_at: ISODateTimeStringSchema,
  report_url: ValidUrlSchema
})

/**
 * Base schema for report configuration without system-generated fields
 */
export const BaseReportConfigSchema = ReportConfigSchema.omit({
  report_id: true,
  created_at: true,
  updated_at: true,
  report_url: true,
  secret_token: true
})
