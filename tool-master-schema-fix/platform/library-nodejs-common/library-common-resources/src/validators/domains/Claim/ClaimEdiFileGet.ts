import { z } from 'zod'

export const ClaimEdiFileGetRequestSchema = z.object({
  id: z.string().min(1, 'id cannot be empty')
})

export const ClaimEdiFileGetResponseSchema = z
  .string()
  .min(1, 'EDI file content cannot be empty')
