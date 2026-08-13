import z from 'zod'
import {
  ElasticPasswordSchema,
  ElasticUsernameSchema,
  HostSchema
} from '../../utils/databaseConnectionFields'

const ConfigPostSchema = z.object({
  host: HostSchema,
  basic_user: ElasticUsernameSchema,
  basic_pass: ElasticPasswordSchema,
  ca_certs: z.string(),
  request_timeout: z.number()
})

export const ProductSetupGatewayRequestSchema = z.object({
  config: ConfigPostSchema,
  admin_email: z.string()
})

export const ProductSetupRequestSchema = z.object({
  host: HostSchema,
  username: ElasticUsernameSchema,
  password: ElasticPasswordSchema,
  certificate: z.string()
})

export const ProductSetupAdminEmailRequestSchema = z.object({
  admin_email: z.email()
})

export const ProductSetupResponseSchema = z.object({
  ok: z.boolean()
})
