import { z } from 'zod'

/**
 * Schema for validating PolicyBot API response structure
 */
export const PolicybotResponseSchema = z.object({
  data: z.array(z.record(z.string(), z.unknown()))
})

/**
 * Schema for validating PolicyBot plan query response structure
 */
export const PolicybotPlanResponseSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      name: z.string().optional(),
      company_id: z.string().optional()
    })
  )
})

/**
 * Schema for validating PolicyBot company query response structure
 */
export const PolicybotCompanyResponseSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      name: z.string()
    })
  )
})

/**
 * Schema for the payer/company context retained while resolving PolicyBot plans.
 */
export const PolicybotCompanyContextSchema = z.object({
  companyId: z.string()
})

/**
 * Schema for the plan context retained while querying PolicyBot policies.
 */
export const PolicybotPlanContextSchema = z.object({
  planId: z.string()
})
