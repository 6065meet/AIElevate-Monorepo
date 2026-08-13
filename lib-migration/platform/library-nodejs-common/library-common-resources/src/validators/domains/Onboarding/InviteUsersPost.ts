import z from 'zod'

export const InviteUsersRequestSchema = z.object({
  emails: z.array(z.email()).min(1, 'At least one email is required'),
  subject: z.string().min(1, 'Subject is required'),
  message: z.string().min(1, 'Message content is required')
})

export const InviteUsersResponseSchema = z.object({
  success: z.boolean(),
  message: z.string()
})
