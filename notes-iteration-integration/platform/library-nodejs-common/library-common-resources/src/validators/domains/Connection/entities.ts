import z from 'zod'
import { Schemas } from '../../../schemas'

// Base schema omits 'time' - middleware doesn't need it, gateway handles it
export const ConnectionSchema = Schemas.validators.connection.omit({
  time: true
})

export const ConnectionFrequencySchema = z
  .string()
  .transform(val => val.toLowerCase().trim())
  .pipe(
    z.enum(Schemas.validators.connection.shape.frequency._def.innerType.options)
  )
  .catch('daily')

export const ConnectionDataSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, 'Name is required'),
  type: z.literal('sql'),
  frequency: ConnectionFrequencySchema,
  config: z.object({
    host: z.string().min(1, 'Host is required'),
    port: z.number().min(1).max(65535),
    user: z.string().min(1, 'User is required'),
    password: z.string().min(1, 'Password is required'),
    database: z.string().min(1, 'Database is required')
  })
  // Note: 'time' field removed from ConnectionData as it's handled at the gateway layer
})

export const ConnectionResponseSchema = ConnectionSchema.extend({
  config: ConnectionSchema.shape.config.omit({ password: true })
})

export const ConnectionDataResponseSchema = ConnectionDataSchema.extend({
  config: ConnectionDataSchema.shape.config.omit({ password: true })
})

export const ConnectionParamsSchema = z.object({
  connectionId: z.string()
})

export const ConnectionOrgTestParamsSchema = z.object({
  orgId: z.string(),
  connectionId: z.string()
})
