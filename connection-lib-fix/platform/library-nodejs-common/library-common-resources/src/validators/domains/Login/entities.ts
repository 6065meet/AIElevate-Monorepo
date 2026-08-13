import z from 'zod'
import { Schemas } from '../../../schemas'
import { profile } from '../../../schemas/authentications/entities/profile'
import { userRole } from '../../../schemas/users/entities/user_role'
import type { PickFrom } from '../../types'
import { requireAtLeastOneField } from '../../utils/refineFunctions'

export const AuthenticationMethodIdSchema =
  Schemas.validators.authenticationConfiguration.shape.id

export const AuthenticationTypeSchema = z.enum([
  'MICROSOFT',
  'GOOGLE',
  'MAGICLINK',
  'SAML'
])

export const LoginMethodErrorSchema = z.enum([
  'unknown',
  'email_invalid_code',
  'email_expired_code',
  'email_invalid_token',
  'microsoft_signup_disabled',
  'microsoft_group_access_denied'
])

export const LoginMethodSchema =
  Schemas.validators.authenticationConfiguration.pick({
    id: true,
    name: true,
    description: true,
    active: true,
    auto_login: true
  } satisfies PickFrom<typeof Schemas.validators.authenticationConfiguration>)

export const AuthenticationConfigSchema = z
  .object({
    type: z.string().optional(),
    name: z.string().optional(),
    description: z.string().optional(),
    active: z.boolean().optional(),
    protocol: z.string().optional(),
    signup_enabled: z.boolean().optional(),
    auto_login: z.boolean().optional(),
    activate_new_account: z.boolean().optional(),
    sortId: z.number().int().optional(),
    profiles: z.array(profile).optional(),
    default_role_id: userRole.optional(),
    link_expiry_time: z.number().optional(),
    email_subject: z
      .string()
      .max(300, 'Email subject must not exceed 300 characters')
      .optional()
  })
  .refine(...requireAtLeastOneField())
