import z from 'zod'
import { Schemas } from '../../../schemas'
import { UserSchema } from './entities'

export const UserCreateRequestSchema = z
  .object({
    user: Schemas.validators.user.shape.user
  })
  .required({ user: true })

export const UserCreateResponseSchema = Schemas.validators.user.extend({
  user: UserSchema
})

export const UserSuccessResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  createdAt: z.string().optional()
})
