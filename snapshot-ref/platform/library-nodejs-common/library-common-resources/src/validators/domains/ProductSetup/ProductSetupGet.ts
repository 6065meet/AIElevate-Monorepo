import z from 'zod'

const ConfigGetSchema = z.object({
  hosts: z.string().array(),
  basic_user: z.string(),
  ca_certs: z.string(),
  verify_certs: z.boolean(),
  request_timeout: z.number()
})

const bootstrapStatusSchema = z.enum([
  'not_started',
  'in_progress',
  'error',
  'complete'
])

export const ProductSetupStatusResponseSchema = z.object({
  elastic_connected: z.boolean(),
  on_prem: z.boolean(),
  has_config: z.boolean(),
  hosts: z.string().array(),
  bootstrap_status: bootstrapStatusSchema,
  bootstrap_error: z.string().nullable(),
  egress_ip: z.string().nullable()
})

export const ProductSetupConfigResponseSchema = z.object({
  source: z.string(),
  secret_version: z.string().optional(),
  admin_email: z.email().nullable(),
  config: ConfigGetSchema
})
