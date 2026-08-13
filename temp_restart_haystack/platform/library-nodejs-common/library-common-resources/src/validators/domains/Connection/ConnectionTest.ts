import { z } from 'zod'
import { Schemas } from '../../../schemas'
import { ConnectionFrequencySchema, ConnectionTypeSchema } from './entities'

export const ConnectionTestRequestSchema = Schemas.validators.connection.omit({
  id: true,
  created_at: true,
  updated_at: true,
  time: true // Omitted from request, added by service layer before sending to gateway
})

export const ConnectionTestResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  error: z.string().optional()
})

// Partial connection test - accepts partial updates merged with existing connection
export const ConnectionPartialTestParamsSchema = z.object({
  connectionId: z.string()
})

// Partial connection test body - all fields optional except config.type
// The backend will merge these with the existing connection before testing
export const ConnectionPartialTestBodySchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  type: ConnectionTypeSchema.optional(),
  frequency: ConnectionFrequencySchema.optional(),
  config: z
    .object({
      type: ConnectionTypeSchema,
      host: z.string().min(1, 'Host is required').optional(),
      port: z
        .number()
        .min(1)
        .max(65535, 'Port must be between 1 and 65535')
        .optional(),
      user: z.string().min(1, 'User is required').optional(),
      password: z.string().min(1, 'Password is required').optional(),
      share: z.string().min(1, 'Share is required').optional(),
      database: z.string().optional()
    })
    .optional()
})
