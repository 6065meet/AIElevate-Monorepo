import { z } from 'zod'
import { ConnectionDataSchema } from './entities'

export const ConnectionSupportedGetRequestSchema = z.object({})

export const ConnectionSupportedGetResponseSchema = ConnectionDataSchema.array()
