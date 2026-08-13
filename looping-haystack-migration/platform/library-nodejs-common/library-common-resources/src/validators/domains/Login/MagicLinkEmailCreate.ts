import { z } from 'zod'

export const MagicLinkEmailCreateRequestSchema = z.object({
  email: z.email()
})

export const MagicLinkEmailCreateResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  error: z.string().optional()
})

export const MagicLinkEmailVerifyResponseSchema = z.object({
  success: z.boolean(),
  message: z.string()
})
