import { z } from 'zod'

export const ClaimEdiFileGetRequestSchema = z.object({
  claimId: z.string().min(1, 'claimId cannot be empty')
})

export const ClaimEdiFileGetResponseSchema = z
  .string()
  .min(1, 'EDI file content cannot be empty')
