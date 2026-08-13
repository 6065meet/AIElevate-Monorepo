import z from 'zod'
import { UserAccountSchema } from './entities'

export const UserProfileGetRequestSchema = z.object({})

export const UserProfileGetResponseSchema = z.object({
  user: UserAccountSchema
})
