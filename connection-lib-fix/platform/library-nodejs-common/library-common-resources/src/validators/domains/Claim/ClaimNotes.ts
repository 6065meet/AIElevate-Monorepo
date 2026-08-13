import { z } from 'zod'

export const ClaimNotesRequestSchema = z.object({
  organizationId: z.string()
})

export const ClaimNotesResponseSchema = z.object({
  organizationId: z.string(),
  notesEnabled: z.boolean(),
  error: z.string().optional()
})
