import { z } from 'zod'
import { LoginMethodSchema } from './entities'

export const LoginMethodsGetRequestSchema = z.object({})

export const LoginMethodsGetResponseSchema = z.object({
  login_methods: LoginMethodSchema.array()
})
