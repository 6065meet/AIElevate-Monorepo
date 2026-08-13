import { z } from 'zod'
import { SortOrderEnumSchema } from '../Common/entities/sort'
import { ReportConfigSchema } from './entities'

/**
 * Schema for getting a report configuration by ID
 */
export const ReportGetRequestSchema = z.object({
  report_id: z.string().min(1, 'Report ID is required')
})

/**
 * Schema for report get response
 */
export const ReportGetResponseSchema = ReportConfigSchema

/**
 * Schema for getting all report configurations
 */
export const ReportListGetRequestSchema = z.object({
  limit: z.number().int().min(1).max(100).optional().default(20),
  offset: z.number().int().min(0).optional().default(0),
  sort_by: z
    .enum(['created_at', 'updated_at', 'report_name'])
    .optional()
    .default('created_at'),
  sort_order: SortOrderEnumSchema.optional().default('desc')
})

/**
 * Schema for report list response
 */
export const ReportListGetResponseSchema = z.object({
  reports: z.array(ReportConfigSchema),
  total: z.number().int().min(0),
  limit: z.number().int().min(1),
  offset: z.number().int().min(0)
})

/**
 * Schema for report deletion response
 */
export const ReportDeleteResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  deletedAt: z.string().optional()
})
