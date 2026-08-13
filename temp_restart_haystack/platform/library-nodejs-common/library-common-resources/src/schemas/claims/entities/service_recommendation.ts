/**
 * Generated Zod validator for claims/entities/service_recommendation.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { analysis } from './analysis'
import { citation } from './citation'
import { diagnosis } from './diagnosis'
import { paymentBreakdown } from './payment_breakdown'
import { procedure } from './procedure'
import { serviceRecommendationEnhanced } from './service_recommendation_enhanced'

export const serviceRecommendation = z
  .object({
    created_at: z
      .string()
      .datetime({ offset: true })
      .describe(
        'Timestamp when the service recommendation was created (ISO 8601).'
      ),
    confidence_score: z
      .number()
      .describe('Model confidence score (0–1) for the recommendation.')
      .optional(),
    payment: paymentBreakdown,
    diagnosis: z
      .array(diagnosis)
      .describe('Suggested diagnosis changes (add/remove/modify).')
      .optional(),
    procedure: procedure.optional(),
    analysis: analysis.optional(),
    summary: z
      .string()
      .describe('Narrative summary of the recommendation.')
      .optional(),
    citations: z
      .array(citation)
      .describe('Supporting references and source materials.')
      .optional(),
    enhanced_recommendation: serviceRecommendationEnhanced.optional()
  })
  .describe(
    'Recommendation scoped to a service line with suggested changes and rationale.'
  )
