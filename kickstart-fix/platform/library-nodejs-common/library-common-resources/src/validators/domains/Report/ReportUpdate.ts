import { z } from 'zod'
import { BaseReportConfigSchema, ReportConfigSchema } from './entities'

/**
 * Schema for updating a report configuration
 * All fields are optional for partial updates
 */
export const ReportUpdateRequestSchema = BaseReportConfigSchema.partial()

/**
 * Schema for report update response
 */
export const ReportUpdateResponseSchema = ReportConfigSchema

/**
 * Schema for successful report update response
 */
export const ReportUpdateSuccessResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  updatedAt: z.string().optional()
})

/**
 * Schema for report ID parameter validation
 */
export const ReportParamsSchema = z.object({
  report_id: z.string().min(1, 'Report ID is required')
})
