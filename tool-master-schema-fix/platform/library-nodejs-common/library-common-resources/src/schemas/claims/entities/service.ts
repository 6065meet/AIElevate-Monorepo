/**
 * Generated Zod validator for claims/entities/service.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { adjustment } from './adjustment'
import { coverage } from './coverage'
import { diagnosis } from './diagnosis'
import { paymentBreakdown } from './payment_breakdown'
import { procedure } from './procedure'
import { serviceDates } from './service_dates'
import { serviceRecommendation } from './service_recommendation'

export const service = z
  .object({
    id: z
      .string()
      .describe(
        'Service line identifier corresponding to the 837 service line.'
      ),
    service_line_number: z
      .string()
      .describe(
        "The sequential service line number (e.g. '1', '2') representing the original 837 SV1 line position."
      )
      .optional(),
    service_category: z
      .string()
      .describe(
        'Derived clinical category based on CPT/HCPCS code range (e.g., Surgery, Radiology, E&M).'
      )
      .optional(),
    dates: serviceDates,
    payment: paymentBreakdown,
    diagnosis: z
      .array(diagnosis)
      .describe('Diagnoses attached to this service line.'),
    procedure: procedure,
    adjustments: z
      .array(adjustment)
      .describe(
        'Adjudication adjustments applied to this service line (CARC/RARC).'
      )
      .optional(),
    denial_code_items: z
      .array(
        z.object({
          code: z.string().describe('Bare denial code value.'),
          count: z
            .number()
            .int()
            .gte(0)
            .describe('How many adjustments referenced this denial code.'),
          description: z
            .string()
            .describe('Human-readable denial code description when available.')
            .optional()
        })
      )
      .describe(
        "Aggregated denial-code items for this service line (CARC/RARC, plus the '(unknown)' sentinel for code-less denied adjustments), with counts and descriptions. Empty for paid services. Pre-aggregated at ingest so read paths that serve the claim's embedded services[] — notably the claim-scoped services endpoint behind the claim-details Services tab — read the same value the claim_services index carries instead of re-deriving it from adjustments."
      )
      .optional(),
    coverage: coverage.optional(),
    recommendation: serviceRecommendation.optional()
  })
  .describe(
    'Claim service line details including procedure, diagnosis, and adjudication info.'
  )
