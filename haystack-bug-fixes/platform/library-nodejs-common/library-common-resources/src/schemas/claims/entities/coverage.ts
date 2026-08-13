/**
 * Generated Zod validator for claims/entities/coverage.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const coverage = z
  .object({
    coverage_outcome: z
      .enum([
        'meets_medical_policy',
        'not_covered_by_medical_policy',
        'dx_not_supported_by_policy',
        'uncertain'
      ])
      .describe(
        'Overall coverage determination: meets_medical_policy, not_covered_by_medical_policy, dx_not_supported_by_policy, or uncertain.'
      ),
    coverage_reason: z
      .string()
      .describe('Human-readable explanation of the coverage outcome.'),
    policy_plan_id: z
      .union([
        z
          .string()
          .describe(
            'Identifier of the medical policy plan used for this evaluation.'
          ),
        z
          .null()
          .describe(
            'Identifier of the medical policy plan used for this evaluation.'
          )
      ])
      .describe(
        'Identifier of the medical policy plan used for this evaluation.'
      )
      .optional(),
    confidence: z
      .number()
      .gte(0)
      .lte(1)
      .describe('Confidence level (0-1) of the coverage determination.'),
    code_support: z
      .object({
        cpt_supported: z
          .boolean()
          .describe('Whether the CPT/HCPCS code is supported by the policy.'),
        dx_supported_any: z
          .boolean()
          .describe(
            'Whether at least one diagnosis code is supported by the policy.'
          ),
        matched_dx_codes: z
          .array(z.string())
          .describe(
            'Diagnosis codes from the service line that match the policy.'
          ),
        policy_icd10_count: z
          .number()
          .int()
          .describe('Total number of ICD-10 codes in the policy.'),
        dx_suggestions: z
          .array(z.string())
          .describe(
            "Suggested diagnosis codes from the policy when current ones don't match."
          )
          .optional()
      })
      .describe('Details about which codes are supported by the policy.')
  })
  .describe(
    'Medical policy coverage analysis for a service line, including code support and coverage outcome.'
  )
