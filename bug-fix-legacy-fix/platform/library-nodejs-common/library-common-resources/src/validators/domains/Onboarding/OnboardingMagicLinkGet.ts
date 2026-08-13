import z from 'zod'

export const MagicLinkQuerySchema = z.object({
  token: z.string().min(1, 'Token is required')
})
