import z from 'zod'

const ConfigPostSchema = z.object({
  host: z.string(),
  basic_user: z.string(),
  basic_pass: z.string(),
  ca_certs: z.string(),
  verify_certs: z.boolean(),
  request_timeout: z.number()
})

export const ProductSetupGatewayRequestSchema = z.object({
  config: ConfigPostSchema,
  admin_email: z.string().nullable()
})

export const ProductSetupRequestSchema = z.object({
  host: z.string(),
  username: z.string(),
  password: z.string(),
  certificate: z.string()
})

export const ProductSetupResponseSchema = z.object({
  ok: z.boolean()
})
