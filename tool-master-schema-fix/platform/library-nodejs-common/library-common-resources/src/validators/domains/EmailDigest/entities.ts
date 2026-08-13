import z from 'zod'
import { Schemas } from '../../../schemas'
import { DateRangeSchema, ISODateTimeStringSchema } from '../../utils/dates'

export const EmailDigestSchedulersSchema =
  Schemas.validators.emailDigestSchedulers

/**
 * Enum for Email Digest Scheduler status values
 */
export const EmailDigestSchedulerStatusEnum = z.enum([
  'active',
  'inactive',
  'error'
])

/**
 * Enum for Email Digest Scheduler frequency values.
 * Keep in sync with the `frequency` enum in library-schemas-common/email_digest/email_digest_reports.json
 * (the generated Zod validator in src/schemas/email_digest/email_digest_reports.ts inlines this same set).
 */
export const EmailDigestSchedulerFrequencyEnum = z.enum([
  'daily',
  'weekly',
  'monthly',
  'quarterly',
  'yearly',
  'custom'
])

/**
 * Enum for Email Digest custom_unit values.
 * 'week' is used with custom_days, 'month' is used with custom_monthly_pattern.
 */
export const EmailDigestCustomUnitEnum = z.enum(['week', 'month'])

/**
 * Enum for Email Digest custom_monthly_pattern values.
 * 'dayOfMonth' repeats on the same day number each month.
 * 'dayOfWeek' repeats on the same nth weekday occurrence each month.
 */
export const EmailDigestCustomMonthlyPatternEnum = z.enum([
  'dayOfMonth',
  'dayOfWeek'
])

export const EmailDigestSchedulersParamsSchema = z.object({
  schedulerId: z.string()
})

/**
 * Result of email digest execution including delivery status
 */
export const EmailDigestExecutionResultSchema = z.object({
  reportId: z.string(),
  deliveryStatus: z.enum(['success', 'failure', 'partial_success']),
  successfulRecipients: z.array(z.string()),
  failedRecipients: z.array(z.string())
})

/**
 * Request body for execute-by-scheduler internal endpoint.
 */
export const EmailDigestExecuteBySchedulerRequestSchema = z.object({
  previewReport: z.boolean().optional()
})

/**
 * Response for execute-by-scheduler internal endpoint.
 * accessToken is present for preview flows.
 */
export const EmailDigestExecuteBySchedulerResponseSchema =
  EmailDigestExecutionResultSchema.extend({
    accessToken: z
      .string()
      .regex(/^[a-f0-9]{48}$/)
      .optional()
  })

/**
 * Response shape for scheduler preview endpoint in api-webapp.
 */
export const EmailDigestSchedulerPreviewResponseSchema = z.object({
  reportId: z.string(),
  accessToken: z.string().regex(/^[a-f0-9]{48}$/)
})

/**
 * Scheduler/report date params used for persisted digest context.
 */
export const EmailDigestReportDateParamsSchema = z.object({
  report_start_date: ISODateTimeStringSchema.optional(),
  report_end_date: ISODateTimeStringSchema.optional(),
  comparison_start_date: ISODateTimeStringSchema.optional(),
  comparison_end_date: ISODateTimeStringSchema.optional()
})

/**
 * Request body for the report_date_params audit endpoint.
 * `permutations` drives how many sequential send cycles to simulate (default 1).
 */
export const EmailDigestReportDateParamsAuditRequestSchema = z.object({
  frequency: z.enum(['daily', 'weekly', 'monthly', 'quarterly', 'yearly']),
  start_on: ISODateTimeStringSchema,
  timezone: z.string().optional(),
  permutations: z.number().int().positive().max(50).default(1)
})

/**
 * Per-cycle result returned by the audit endpoint.
 */
export const EmailDigestReportDateParamsAuditResultSchema = z.object({
  cycle: z.number().int().positive(),
  next_send_date: ISODateTimeStringSchema,
  report_date_params: EmailDigestReportDateParamsSchema
})

/**
 * Response for the report_date_params audit endpoint.
 */
export const EmailDigestReportDateParamsAuditResponseSchema = z.object({
  results: z.array(EmailDigestReportDateParamsAuditResultSchema)
})

/**
 * Base request payload used by most widget endpoints.
 */
export const EmailDigestWidgetPayloadBaseSchema = z.object({
  dateRange: DateRangeSchema,
  organizationIds: z.array(z.string()).optional()
})

/**
 * Parameters for generating an email digest report image
 */
export const EmailDigestImageGenerateParamsSchema = z.object({
  reportId: z.string(),
  token: z.string()
})

/**
 * Result of email digest image generation
 */
export const EmailDigestImageGenerateResultSchema = z.object({
  imagePath: z.string(),
  imageSize: z.number(),
  imageWidth: z.number(),
  imageHeight: z.number()
})

/**
 * Custom scheduler fields that may need explicit removal during partial updates.
 */
export const EmailDigestCustomSchedulerFieldKeys = [
  'custom_days',
  'custom_monthly_pattern',
  'custom_interval',
  'custom_unit'
] as const

export const UserActivityEventTypeEnumSchema = z.enum([
  'user_login',
  'claims_viewed',
  'file_837_downloaded'
])

export const UserActivityAuthMethodEnumSchema = z.enum([
  'MICROSOFT',
  'MAGICLINK',
  'SAML',
  'UNKNOWN'
])

// Event input shape used by services before occurred_at is defaulted.
export const UserActivityTrackEventSchema = z.object({
  event_type: UserActivityEventTypeEnumSchema,
  user_id: z.string().optional(),
  occurred_at: z.string().optional(),
  request_id: z.string().optional(),
  organization_ids: z.array(z.string()).optional(),
  claim_id: z.string().optional(),
  auth_method: UserActivityAuthMethodEnumSchema.optional()
})
