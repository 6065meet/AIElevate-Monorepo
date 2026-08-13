import { z } from 'zod'

export const HeathCheckStatusGetRequestSchema = z.object({})

export const HeathCheckStatusGetResponseSchema = z.object({
  status: z.string(),
  service: z.string()
})
