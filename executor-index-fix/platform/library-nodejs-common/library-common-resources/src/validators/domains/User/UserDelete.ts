import { z } from 'zod'

/**
 * Delete a user.
 */

export const UserDeleteRequestSchema = z.object({
  email: z.email()
})

export const UserDeleteResponseSchema = z.object({
  success: z.boolean(),
  message: z.string().optional()
})

/**
 * Bulk delete users.
 */

export const UsersBulkDeleteRequestSchema = z.object({
  emails: z.email().array()
})

export const UsersBulkDeleteResponseSchema = z.object({
  success: z.union([z.boolean(), z.number()]),
  deleted: z.number().optional(),
  failed: z.number().optional(),
  errors: z.array(z.unknown()).optional(),
  message: z.string().optional()
})
