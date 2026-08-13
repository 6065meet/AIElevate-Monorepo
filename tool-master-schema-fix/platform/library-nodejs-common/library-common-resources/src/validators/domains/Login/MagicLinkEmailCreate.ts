import { z } from 'zod'

export const MagicLinkEmailCreateRequestSchema = z.object({
  email: z.email()
})

export const MagicLinkEmailCreateResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  error: z.string().optional()
})

export const MagicLinkEmailVerifyQuerySchema = z
  .object({
    token: z.string().optional(),
    code: z.string().optional(),
    // Set to '1' when used as a XHR to capture useful status code instead of 302 redirections
    xhr: z.string().optional()
  })
  .refine(data => Boolean(data.token || data.code), {
    message: 'Either token or code must be provided'
  })

export const MagicLinkEmailVerifyResponseSchema = z.object({
  success: z.boolean(),
  message: z.string()
})
