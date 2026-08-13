import z from 'zod'

export const MagicLinkRequestSchema = z.object({
  email: z.email('Invalid email address')
})
