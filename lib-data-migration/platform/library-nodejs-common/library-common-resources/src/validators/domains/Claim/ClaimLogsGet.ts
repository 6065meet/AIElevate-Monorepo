import { z } from 'zod'
import { ClaimLogEvent } from './entities'

export const ClaimLogsGetRequestSchema = z.object({
  id: z.string().min(1, 'id cannot be empty')
})

export const ClaimLogsGetResponseSchema = ClaimLogEvent.array()
