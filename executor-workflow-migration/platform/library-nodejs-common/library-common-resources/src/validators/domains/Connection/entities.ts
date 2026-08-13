import z from 'zod'
import { Schemas } from '../../../schemas'

export const ConnectionSchema = Schemas.validators.connection.extend({})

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
  time: z
    .string()
    .regex(/^\d{2}:\d{2}:\d{2}$/, 'Time must be in HH:MM:SS format')
    .refine(val => {
      const [hours, minutes, seconds] = val.split(':').map(Number)
      return (
        hours >= 0 &&
        hours <= 23 &&
        (minutes === 0 || minutes === 30) &&
        seconds === 0
      )
    }, 'Time must be in half-hour increments (HH:00:00 or HH:30:00)'),
  config: z.object({
    host: z.string().min(1, 'Host is required'),
    port: z.number().min(1).max(65535),
    user: z.string().min(1, 'User is required'),
    password: z.string().min(1, 'Password is required'),
    database: z.string().min(1, 'Database is required')
  })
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
