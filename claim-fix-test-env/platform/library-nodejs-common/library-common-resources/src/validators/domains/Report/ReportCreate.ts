import { z } from 'zod'
import { BaseReportConfigSchema, ReportConfigSchema } from './entities'

/**
 * Schema for creating a new report configuration
 */
export const ReportCreateRequestSchema = BaseReportConfigSchema

/**
 * Schema for report creation response
 */
export const ReportCreateResponseSchema = ReportConfigSchema

/**
 * Schema for successful report creation response
 */
export const ReportCreateSuccessResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  report_id: z.string(),
  createdAt: z.string().optional()
})
