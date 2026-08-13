import { z } from 'zod'

export const OrganizationStatusCheckRequestSchema = z.object({
  id: z.string().optional()
})

export const OrganizationStatusCheckResponseSchema = z.object({
  hasErrors: z.boolean(),
  errorCount: z.number(),
  totalOrganizations: z.number(),
  error: z.string().optional()
})
