import { z } from 'zod'
import { ClaimLogEventSchema } from './entities'

export const ClaimLogsGetRequestSchema = z.object({
  id: z.string().min(1, 'id cannot be empty')
})

export const ClaimLogsGetResponseSchema = ClaimLogEventSchema.array()
