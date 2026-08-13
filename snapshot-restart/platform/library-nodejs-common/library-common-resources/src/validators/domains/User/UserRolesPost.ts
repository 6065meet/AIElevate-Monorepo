import z from 'zod'
import { userRole } from '../../../schemas/users/entities/user_role'
import { SortOrderEnumSchema } from '../Common/entities/sort'

export const UserRolesPostQuerySchema = z.object({
  sort: SortOrderEnumSchema.optional().default('asc'),
  page_size: z.coerce.number().int().positive().optional().default(10)
})

export const UserRolesPostRequestSchema = z.object({
  roleId: userRole,
  bookmark: z.string().optional()
})

export const UserRolesPostResponseSchema = z.object({
  users: z.array(z.string()),
  bookmark: z.string().optional()
})
