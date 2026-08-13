import z from 'zod'

const ConfigGetSchema = z.object({
  host: z.string().nullish(),
  basic_user: z.string().nullish(),
  ca_certs: z.string().nullish(),
  verify_certs: z.boolean().nullish(),
  request_timeout: z.number().nullish()
})

const bootstrapStatusSchema = z.enum([
  'not_started',
  'in_progress',
  'error',
  'complete'
])

export const ProductSetupStatusResponseSchema = z.object({
  elastic_connected: z.boolean(),
  on_prem: z.boolean().nullish(),
  has_config: z.boolean(),
  hosts: z.string().array(),
  bootstrap_status: bootstrapStatusSchema,
  bootstrap_error: z.string().nullable(),
  elastic_reconnect_error: z.string().nullable(),
  egress_ip: z.string().nullable()
})

export const ProductSetupConfigResponseSchema = z.object({
  source: z.string(),
  secret_version: z.string().nullish(),
  // use string to avoid parsing issues as email can be empty or null
  admin_email: z.string(),
  config: ConfigGetSchema
})

export const ProductSetupProfileResponseSchema = z
  .object({
    user: z.object({
      email: z.email()
    })
  })
  .nullable()

export const ProductSetupNeedsOnboardingResponseSchema = z.object({
  needsOnboarding: z.boolean(),
  isSaasManaged: z.boolean()
})

export const ProductSetupAdminEmailResponseSchema = z.object({
  admin_email: z.string().email().nullable()
})
