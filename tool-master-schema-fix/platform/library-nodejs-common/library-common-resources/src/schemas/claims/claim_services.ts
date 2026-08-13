/**
 * Generated Zod validator for claims/claim_services.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { adjustment } from './entities/adjustment'
import { diagnosis } from './entities/diagnosis'
import { payer } from './entities/payer'
import { paymentBreakdown } from './entities/payment_breakdown'
import { procedure } from './entities/procedure'
import { serviceDates } from './entities/service_dates'
import { serviceRecommendationEnhanced } from './entities/service_recommendation_enhanced'

export const claimServices = z
  .object({
    id: z
      .string()
      .describe(
        "Unique service record identifier built as service.id + '_' + claim_id."
      ),
    claim_id: z.string().describe('Parent claim identifier.'),
    stag_plat_test: z
      .string()
      .describe('Test field for staging platform.')
      .optional(),
    organization_id: z
      .string()
      .describe(
        'Identifier of the provider organization/practice that owns this claim service view.'
      ),
    encounter_id: z
      .string()
      .describe('Flattened encounter identifier from claim.encounter.id.'),
    patient: z.object({
      id: z.string(),
      firstname: z.string(),
      middlename: z.string().optional(),
      lastname: z.string(),
      birthdate: z.string().date().optional(),
      sex: z.string().optional()
    }),
    patient_name_full: z
      .string()
      .describe('Flattened patient name in the format Last, First Middle')
      .optional(),
    payer: payer,
    claim_status: z
      .string()
      .describe('Flattened claim status from claim.status.'),
    appeal_status: z
      .enum(['created', 'submitted', 'approved', 'denied'])
      .describe(
        "Payer appeal lifecycle status, denormalized from the parent claim onto each service line. Mirrors the single-claim enum in claim.json (no 'mixed' — that is an encounter-level aggregation of conflicting claims, which cannot occur at the per-claim service grain). Absent until the parent claim carries one."
      )
      .optional(),
    appeal_deadline: z
      .union([
        z
          .string()
          .datetime({ offset: true })
          .describe(
            'Appeal deadline date, denormalized from the parent claim onto each service line. Absent until the parent claim carries one.'
          ),
        z
          .null()
          .describe(
            'Appeal deadline date, denormalized from the parent claim onto each service line. Absent until the parent claim carries one.'
          )
      ])
      .describe(
        'Appeal deadline date, denormalized from the parent claim onto each service line. Absent until the parent claim carries one.'
      )
      .optional(),
    service_line_number: z
      .string()
      .describe(
        "The sequential service line number (e.g. '1', '2') representing the original 837 SV1 line position."
      )
      .optional(),
    service_category: z
      .string()
      .describe(
        'Resolved standard clinical category from CPT/HCPCS code range.'
      )
      .optional(),
    dates: serviceDates,
    payment: paymentBreakdown,
    procedure: procedure,
    diagnosis: z
      .array(diagnosis)
      .describe('Flat diagnosis array (not nested type) with coding details.')
      .optional(),
    carc_codes: z
      .array(z.string())
      .describe('Flattened CARC code values from adjustments.')
      .optional(),
    rarc_codes: z
      .array(z.string())
      .describe('Flattened RARC code values from adjustments.')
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
        "Aggregated denial-code items for this service (CARC/RARC, plus the '(unknown)' sentinel for code-less denied adjustments), with counts and descriptions. Empty for paid services. The `denial_code_items.code` keyword subfield backs denial-code filtering, search, and faceting; the items themselves drive display."
      )
      .optional(),
    adjustments: z
      .array(adjustment)
      .describe('Service-level adjustment entries.')
      .optional(),
    claim_ids: z
      .array(z.string())
      .describe(
        'All claim IDs associated with this service record (used for multi-claim encounter tracking).'
      )
      .optional(),
    coverage: z
      .object({
        coverage_outcome: z.string().optional(),
        coverage_reason: z.string().optional(),
        policy_plan_id: z.union([z.string(), z.null()]).optional(),
        confidence: z.number().gte(0).lte(1).optional()
      })
      .optional(),
    recommendation: z
      .object({
        created_at: z.string().datetime({ offset: true }).optional(),
        confidence_score: z.number().optional(),
        summary: z.string().optional(),
        payment: z
          .object({
            billed_amount: z.number().optional(),
            allowed_amount: z.number().optional(),
            paid_amount: z.number().optional(),
            denied_amount: z.number().optional(),
            potential_amount: z.number().optional()
          })
          .optional(),
        enhanced_recommendation: serviceRecommendationEnhanced.optional()
      })
      .optional(),
    created_at: z
      .string()
      .datetime({ offset: true })
      .describe('Timestamp when this claim service record was created.'),
    updated_at: z
      .string()
      .datetime({ offset: true })
      .describe('Timestamp when this claim service record was last updated.'),
    source_modified_at: z
      .string()
      .datetime({ offset: true })
      .describe('Timestamp of when the source claim/service was last modified.')
      .optional(),
    contract_id: z
      .string()
      .describe(
        'Reference to the TruePay contract used to adjudicate this claim.'
      )
      .optional(),
    contract_name: z
      .string()
      .describe('Human-readable TruePay contract name for this claim.')
      .optional(),
    modifiers: z
      .array(
        z.object({
          id: z
            .string()
            .describe('Reference to the TruePay contract modifier record.'),
          name: z
            .string()
            .describe('Human-readable TruePay modifier name or display label.')
        })
      )
      .describe(
        'TruePay contract modifiers associated with this claim service. Multiple modifiers may apply to a single service line.'
      )
      .optional(),
    provisions: z
      .array(
        z.object({
          id: z
            .string()
            .describe('Reference to the TruePay contract provision record.'),
          name: z
            .string()
            .describe('Human-readable TruePay provision name or display label.')
        })
      )
      .describe(
        'TruePay contract provisions associated with this claim service. Multiple provisions may apply to a single service line.'
      )
      .optional()
  })
  .describe(
    'Service-line denials view for claim flow, flattened from claim and service structures.'
  )
