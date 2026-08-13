/**
 * Generated Zod validator for claims/entities/service_recommendation_enhanced.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const serviceRecommendationEnhanced = z
  .object({
    reference_id: z.string().describe('Stable service-line identifier.'),
    action_path: z
      .enum(['corrected_claim', 'appeal_admin', 'unclear'])
      .describe('Primary action route for remediating the denied line.'),
    denial_root_cause: z
      .enum([
        'frequency_limit',
        'benefit_maximum',
        'prior_auth_missing',
        'medical_necessity',
        'claim_payer_issue',
        'coding_error_icd10',
        'policy_exclusion',
        'timely_filing',
        'payment_included_in_another_service',
        'bundling',
        'see_description',
        'unclear'
      ])
      .describe('Normalized root-cause classification for the denial.'),
    reasoning: z
      .string()
      .describe('Detailed reasoning for the selected action path.'),
    policy_evidence: z
      .array(z.string())
      .describe('Policy excerpts or references supporting the recommendation.'),
    clinical_support_points: z
      .array(z.string())
      .describe('Clinical facts that support the remediation strategy.'),
    recommended_icd10_codes: z
      .array(z.string())
      .describe(
        'Suggested ICD-10 diagnosis codes for corrected submission or appeal.'
      ),
    icd10_rationale: z
      .union([
        z
          .string()
          .describe('Rationale for the ICD-10 recommendations, when provided.'),
        z
          .null()
          .describe('Rationale for the ICD-10 recommendations, when provided.')
      ])
      .describe('Rationale for the ICD-10 recommendations, when provided.')
      .optional(),
    recommended_procedure_code: z
      .union([
        z
          .string()
          .describe('Suggested replacement procedure code, when applicable.'),
        z
          .null()
          .describe('Suggested replacement procedure code, when applicable.')
      ])
      .describe('Suggested replacement procedure code, when applicable.')
      .optional(),
    appeal_arguments: z
      .array(z.string())
      .describe('Claim-line-specific appeal points.'),
    appeal_strength: z
      .union([
        z.literal('strong'),
        z.literal('moderate'),
        z.literal('weak'),
        z.literal(null)
      ])
      .describe('Estimated strength of appeal path for this line.')
      .optional(),
    documentation_needed: z
      .array(z.string())
      .describe('Additional documentation requested for remediation.'),
    summary: z.string().describe('Concise line-level recommendation summary.'),
    confidence_score: z
      .number()
      .gte(0)
      .lte(1)
      .describe('Model confidence score for the enhanced recommendation.')
  })
  .describe(
    'Enhanced service-line recommendation payload emitted by the enhanced process_single_claim pipeline.'
  )
