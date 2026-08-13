import { z } from 'zod'
import { OrganizationSchema, OrganizationSummarySchema } from './entities'

/**
 * There are today 2 different "Get" endpoints:
 * - GET /organizations which returns a list of organizations with full details (OrganizationSchema)
 * - GET /organizations/summary which returns a list of organizations with summary details (OrganizationSummarySchema)
 */

export const OrganizationGetResponseSchema = OrganizationSchema

export const OrganizationSummaryGetRequestSchema = z.object({})

export const OrganizationSummaryGetResponseSchema = OrganizationSummarySchema

export const OrganizationsSummaryGetRequestSchema = z.object({})

export const OrganizationsSummaryGetResponseSchema =
  OrganizationSummarySchema.array()
