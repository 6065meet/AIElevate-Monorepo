import z from 'zod'
import { Schemas } from '../../../schemas'
import { UserSchema } from './entities'

export const UserCreateRequestSchema = z
  .object({
    user: Schemas.validators.user.shape.user
  })
  .required({ user: true })

export const InternalUserCreateRequestSchema = z.object({
  user: Schemas.validators.user.shape.user
    .unwrap()
    .pick({
      email: true,
      name: true,
      active: true,
      roles: true,
      groups: true
    })
    .extend({
      roles: z
        .array(Schemas.validators.userRole)
        .optional()
        .describe('Optional roles. role_internal is always enforced.'),
      active: z
        .boolean()
        .optional()
        .describe('Whether the user account is active. Defaults to true.')
    })
})

export const InternalUserUpdateRequestSchema = z.object({
  user: InternalUserCreateRequestSchema.shape.user.omit({ email: true })
})

const InternalUserEmailSchema = Schemas.validators.user.shape.user
  .unwrap()
  .shape.email.transform(value => value.trim().toLowerCase())

export const InternalUserDeleteRequestSchema = z.object({
  email: InternalUserEmailSchema
})

export const InternalUserLoginRequestSchema = z.object({
  email: InternalUserEmailSchema
})

export const UserCreateResponseSchema = Schemas.validators.user.extend({
  user: UserSchema
})

export const UserSuccessResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  createdAt: z.string().optional()
})
