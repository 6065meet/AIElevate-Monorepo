/**
 * Generated Zod validator for claims/entities/claim_recommendation.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { claimAnalysis } from './claim_analysis'

export const claimRecommendation = z
  .object({
    created_at: z
      .string()
      .datetime({ offset: true })
      .describe(
        'Timestamp when the claim-level recommendation was created (ISO 8601).'
      ),
    confidence_score: z
      .number()
      .describe('Model confidence score (0–1) for the recommendation.')
      .optional(),
    x12_837: z
      .string()
      .describe(
        'Rendered ANSI X12 837 content reflecting the recommended fix (if applicable).'
      )
      .optional(),
    summary: z
      .string()
      .describe('Narrative summary of the claim-level recommendation.')
      .optional(),
    analysis: claimAnalysis.optional()
  })
  .describe(
    'Claim-level recommendation summarizing proposed fixes and expected outcomes.'
  )
