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

export const AuthenticationTypeParamsSchema = z.object({
  type: z.enum(['microsoft', 'email', 'saml'])
})

export const LoginMethodErrorSchema = z.enum([
  'unknown',
  'email_invalid_code',
  'email_expired_code',
  'email_invalid_token',
  'microsoft_signup_disabled',
  'microsoft_group_access_denied',
  'saml_signup_disabled',
  'saml_group_access_denied'
])

// allowed link_expiry_time values
export const timeIntervalsInSeconds = [
  60 * 5, // 300
  60 * 15, // 900
  60 * 30, // 1800
  ...Array.from({ length: 24 }, (_, i) => 60 * 60 * (i + 1)) // Hourly intervals from 1 hour (3600) to 24 hours (86400)
] as const

const allowedSet = new Set<number>(timeIntervalsInSeconds)

const linkExpiryTimeSchema = z
  .number({
    error: () => 'link_expiry_time must be an integer number of seconds'
  })
  .int('link_expiry_time must be an integer number of seconds')
  .refine(v => allowedSet.has(v), {
    message: `link_expiry_time must be one of: ${timeIntervalsInSeconds.join(', ')}`
  })

export const LoginMethodSchema =
  Schemas.validators.authenticationConfiguration.pick({
    id: true,
    name: true,
    description: true,
    active: true,
    auto_login: true
  } satisfies PickFrom<typeof Schemas.validators.authenticationConfiguration>)

export const AuthenticationConfigBaseSchema = z.object({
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
  link_expiry_time: linkExpiryTimeSchema.optional(),
  email_subject: z
    .string()
    .max(300, 'Email subject must not exceed 300 characters')
    .optional(),
  sign_outgoing_requests: z.boolean().optional(),
  sp_entity_id: z.string().optional(),
  sp_public_certificate: z.string().optional()
})

export const EmailAuthenticationConfigSchema =
  AuthenticationConfigBaseSchema.pick({
    name: true,
    description: true,
    active: true,
    type: true,
    protocol: true,
    signup_enabled: true,
    auto_login: true,
    activate_new_account: true,
    sortId: true,
    link_expiry_time: true,
    email_subject: true,
    default_role_id: true
  }).strict()

export const MicrosoftAuthenticationConfigSchema =
  AuthenticationConfigBaseSchema.pick({
    name: true,
    description: true,
    active: true,
    type: true,
    protocol: true,
    signup_enabled: true,
    auto_login: true,
    activate_new_account: true,
    sortId: true,
    profiles: true,
    default_role_id: true
  }).strict()

export const EmailAuthenticationConfigPutSchema =
  EmailAuthenticationConfigSchema.partial().strict()

export const MicrosoftAuthenticationConfigPutSchema =
  MicrosoftAuthenticationConfigSchema.partial().strict()

export const SamlAuthenticationConfigSchema =
  AuthenticationConfigBaseSchema.pick({
    name: true,
    description: true,
    active: true,
    type: true,
    protocol: true,
    signup_enabled: true,
    auto_login: true,
    activate_new_account: true,
    sortId: true,
    profiles: true,
    default_role_id: true,
    sign_outgoing_requests: true,
    sp_entity_id: true,
    sp_public_certificate: true
  }).strict()

export const SamlAuthenticationConfigPutSchema =
  SamlAuthenticationConfigSchema.partial().strict()

export type EmailAuthenticationConfig = z.infer<
  typeof EmailAuthenticationConfigSchema
>

export type MicrosoftAuthenticationConfig = z.infer<
  typeof MicrosoftAuthenticationConfigSchema
>

export type SamlAuthenticationConfig = z.infer<
  typeof SamlAuthenticationConfigSchema
>

export type SamlAuthenticationConfigUpdate = z.infer<
  typeof SamlAuthenticationConfigPutSchema
>

export const AuthenticationConfigSchema =
  AuthenticationConfigBaseSchema.strict().refine(...requireAtLeastOneField())
