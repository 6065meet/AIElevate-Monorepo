import { z } from 'zod'
import { UserAccountSchema } from './entities'

export const UserAccountsGetRequestSchema = z.object({})

export const UserAccountsGetResponseSchema = z.object({
  accounts: UserAccountSchema.array()
})
