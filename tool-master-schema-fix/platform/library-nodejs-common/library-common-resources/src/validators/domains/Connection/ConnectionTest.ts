import { z } from 'zod'
import {
  ConnectionDataSchema,
  ConnectionFrequencySchema,
  ConnectionTypeSchema
} from './entities'

export const ConnectionTestRequestSchema = ConnectionDataSchema.omit({
  id: true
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
    .object({ type: ConnectionTypeSchema })
    .and(z.record(z.string(), z.any()))
    .optional()
})

export const ConnectionPartialTestBodyWithOrgSchema =
  ConnectionPartialTestBodySchema.extend({
    orgId: z.string().optional()
  })
