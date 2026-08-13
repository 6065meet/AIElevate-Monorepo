import { z } from 'zod'

export const ClaimFeedbackCreateRequestSchema = z.object({
  orgID: z.string().min(1, 'Organization ID cannot be empty'),
  claimId: z.string().min(1, 'Claim ID cannot be empty'),
  serviceId: z.string().min(1, 'Service ID cannot be empty'),
  feedbackType: z.enum(['up', 'down']),
  comment: z.string().optional()
})

export const ClaimFeedbackCreateResponseSchema = z.object({})
