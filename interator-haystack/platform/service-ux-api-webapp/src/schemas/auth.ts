import { z } from 'zod'

// Magic Link Request Schema - strict validation, only email allowed
export const MagicLinkRequestSchema = z
  .object({
    email: z.string().email('Invalid email format').min(1, 'Email is required')
  })
  .strict()

export type MagicLinkRequest = z.infer<typeof MagicLinkRequestSchema>

// allowed link_expiry_time values
export const timeIntervalsInSeconds = [
  60 * 5, // 300
  60 * 15, // 900
  60 * 30, // 1800
  ...Array.from({ length: 24 }, (_, i) => 60 * 60 * (i + 1)) // Hourly intervals from 1 hour (3600) to 24 hours (86400)
] as const
export type LinkExpirySeconds = (typeof timeIntervalsInSeconds)[number]
const allowedSet = new Set<number>(timeIntervalsInSeconds)

const linkExpiryTimeSchema = z
  .number({
    error: () => 'link_expiry_time must be an integer number of seconds'
  })
  .int('link_expiry_time must be an integer number of seconds')
  .refine(v => allowedSet.has(v), {
    message: `link_expiry_time must be one of: ${timeIntervalsInSeconds.join(', ')}`
  })

export const MicrosoftEntraConfigProfileSchema = z.object({
  role_id: z.string(),
  group_name: z.string()
})
export type MicrosoftEntraConfigProfile = z.infer<
  typeof MicrosoftEntraConfigProfileSchema
>

export const EmailConfigBase = z
  .object({
    name: z.string().optional(),
    description: z.string().optional(),
    active: z.boolean().optional(),
    type: z.string().optional(),
    protocol: z.string().optional(),
    signup_enabled: z.boolean().optional(),
    auto_login: z.boolean().optional(),
    activate_new_account: z.boolean().optional(),
    sortId: z.number().int().optional(),
    link_expiry_time: linkExpiryTimeSchema.optional(),
    email_subject: z
      .string()
      .max(300, 'Email subject must not exceed 300 characters')
      .optional(),
    default_role_id: z.string().optional()
  })
  .strict() // reject unknown keys

export const MicrosoftEntraConfigBase = z
  .object({
    name: z.string().optional(),
    description: z.string().optional(),
    active: z.boolean().optional(),
    type: z.string().optional(),
    protocol: z.string().optional(),
    signup_enabled: z.boolean().optional(),
    auto_login: z.boolean().optional(),
    activate_new_account: z.boolean().optional(),
    sortId: z.number().int().optional(),
    profiles: z.array(MicrosoftEntraConfigProfileSchema).optional(),
    default_role_id: z.string().optional()
  })
  .strict()

export const EmailConfigPutSchema = EmailConfigBase.partial().strict()
export const MicrosoftEntraConfigPutSchema =
  MicrosoftEntraConfigBase.partial().strict()

export type EmailConfig = z.infer<typeof EmailConfigBase>
export type MicrosoftEntraConfig = z.infer<typeof MicrosoftEntraConfigBase>
export type EmailConfigUpdate = z.infer<typeof EmailConfigPutSchema>
export type MicrosoftEntraConfigUpdate = z.infer<
  typeof MicrosoftEntraConfigPutSchema
>
