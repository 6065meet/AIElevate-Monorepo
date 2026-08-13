import { z } from 'zod'
import { ConnectionSchema } from './entities'

export const ConnectionGetRequestSchema = ConnectionSchema.omit({
  id: true,
  created_at: true,
  updated_at: true
})

export const ConnectionGetOneRequestSchema = z.object({
  connectionId: z.string().min(1, 'Connection ID is required')
})

export const ConnectionGetResponseSchema = ConnectionSchema.extend({
  config: ConnectionSchema.shape.config.omit({ password: true })
})

export const ConnectionsGetResponseSchema = z.object({
  connections: ConnectionSchema.extend({
    config: ConnectionSchema.shape.config.omit({ password: true })
  }).array()
})
