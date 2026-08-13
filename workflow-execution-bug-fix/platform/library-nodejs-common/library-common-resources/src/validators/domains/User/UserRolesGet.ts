import z from 'zod'
import { UserRoleItemSchema } from './entities'

export const UserRolesGetRequestSchema = z.object({})

export const UserRolesGetResponseSchema = UserRoleItemSchema.array()
