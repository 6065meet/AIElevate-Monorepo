import { z } from 'zod'

export const OrganizationTestConnectionRequestSchema = z.object({
  organizationId: z.string().min(1, {
    message: 'Organization ID is required'
  }),
  connectionId: z.string().min(1, {
    message: 'Connection ID is required'
  })
})

export const OrganizationTestConnectionResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  error: z.string().optional()
})
