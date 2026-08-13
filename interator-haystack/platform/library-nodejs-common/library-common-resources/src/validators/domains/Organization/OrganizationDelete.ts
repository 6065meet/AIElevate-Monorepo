import { z } from 'zod'

export const OrganizationDeleteRequestSchema = z.object({
  id: z.string().min(1, { message: 'ID is required' })
})

export const OrganizationDeleteResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  error: z.string().optional()
})
