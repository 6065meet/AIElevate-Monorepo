import { z } from 'zod'
import { UserRoleEnumSchema } from './entities'

/**
 * Upsert a user.
 */

export const UserUpsertRequestSchema = z.object({
  user: z.object({
    email: z.email(),
    active: z.boolean(),
    roles: UserRoleEnumSchema.array()
  })
})

export const UserUpsertResponseSchema = z.object({
  success: z.boolean(),
  message: z.string().optional()
})

/**
 * Bulk update users.
 */

export const UsersBulkUpdateRequestSchema = z.object({
  emails: z.array(z.email()),
  properties: z.object({
    active: z.boolean().optional(),
    roles: UserRoleEnumSchema.array()
  })
})

export const UsersBulkUpdateResponseSchema = z.object({
  success: z.union([z.boolean(), z.number()]),
  updated: z.number().optional(),
  failed: z.number().optional(),
  errors: z.array(z.unknown()).optional(),
  message: z.string().optional()
})
