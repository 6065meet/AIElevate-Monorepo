import { z } from 'zod'
import { ConnectionResponseSchema, ConnectionSchema } from './entities'

export const ConnectionGetRequestSchema = ConnectionSchema.omit({
  id: true,
  created_at: true,
  updated_at: true
})

export const ConnectionGetOneRequestSchema = z.object({
  connectionId: z.string().min(1, 'Connection ID is required')
})

export const ConnectionGetResponseSchema = ConnectionResponseSchema

export const ConnectionsGetResponseSchema = z.object({
  connections: ConnectionResponseSchema.array()
})
