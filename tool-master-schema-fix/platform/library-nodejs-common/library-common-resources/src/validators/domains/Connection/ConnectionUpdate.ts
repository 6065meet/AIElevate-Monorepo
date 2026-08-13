import { z } from 'zod'
import {
  ConnectionResponseSchema,
  ConnectionUpdateDataSchema
} from './entities'

export const ConnectionUpdateRequestSchema = ConnectionUpdateDataSchema

// orgId is optional so existing connection-only update flows remain valid. When
// supplied, the API uses it as ownership context and removes it before forwarding
// the connection payload to connection-manager.
export const ConnectionUpdateRequestWithOrgSchema =
  ConnectionUpdateRequestSchema.and(
    z.object({
      orgId: z.string().min(1, 'Organization ID is required').optional()
    })
  )

export const ConnectionUpdateResponseSchema = ConnectionResponseSchema
