import { z } from 'zod'

// ClaimAgentLogResponse schema
export const ClaimAgentLogResponseSchema = z.object({
  id: z.string(),
  workflow_id: z.string(),
  claim_id: z.string(),
  title: z.string(),
  status: z.enum(['success', 'failed', 'pending', 'running']),
  started_at: z.string(),
  ended_at: z.string().nullable(),
  inputs: z.string().nullable(), // JSON string
  outputs: z.string().nullable(), // JSON string
  process_data: z.string().nullable(), // JSON string
  error: z.string().nullable(),
  elapsed_time: z.number().int().nonnegative().nullable()
})

export type ClaimAgentLogResponse = z.infer<typeof ClaimAgentLogResponseSchema>

// Feedback schemas
export const FeedbackTypeEnum = z.enum(['up', 'down'])

export const FeedbackRequestSchema = z
  .object({
    orgID: z.string().min(1, 'Organization ID is required'),
    claimId: z.string().min(1, 'Claim ID is required'),
    feedbackType: FeedbackTypeEnum,
    comment: z.string().optional()
  })
  .refine(
    data => {
      if (data.feedbackType === 'down') {
        return data.comment && data.comment.trim().length > 0
      }
      return true
    },
    {
      message: 'Comment is required when feedbackType is "down"',
      path: ['comment']
    }
  )

export const FeedbackResponseSchema = z.object({
  message: z.string()
})

export type FeedbackRequest = z.infer<typeof FeedbackRequestSchema>
export type FeedbackType = z.infer<typeof FeedbackTypeEnum>

export interface FeedbackLogEntry {
  ts: string
  service: string
  orgID: string
  claimId: string
  userId: string
  feedbackType: FeedbackType
  comment?: string
}
