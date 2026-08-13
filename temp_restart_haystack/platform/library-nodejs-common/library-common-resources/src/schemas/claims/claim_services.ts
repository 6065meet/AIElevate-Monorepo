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

export const claimServices = z
  .object({
    id: z
      .string()
      .describe(
        "Unique service record identifier built as service.id + '_' + claim_id."
      ),
    claim_id: z.string().describe('Parent claim identifier.'),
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
      lastname: z.string(),
      birthdate: z.string().date().optional(),
      sex: z.string().optional()
    }),
    payer: payer,
    claim_status: z
      .string()
      .describe('Flattened claim status from claim.status.'),
    dates: serviceDates,
    payment: paymentBreakdown,
    procedure: procedure,
    diagnosis: z
      .array(diagnosis)
      .describe('Flat diagnosis array (not nested type) with coding details.'),
    carc_codes: z
      .array(z.string())
      .describe('Flattened CARC code values from adjustments.'),
    rarc_codes: z
      .array(z.string())
      .describe('Flattened RARC code values from adjustments.'),
    adjustments: z
      .array(adjustment)
      .describe('Service-level adjustment entries.'),
    coverage: z.object({
      coverage_outcome: z.string(),
      coverage_reason: z.string(),
      policy_plan_id: z.union([z.string(), z.null()]).optional(),
      confidence: z.number().gte(0).lte(1)
    }),
    recommendation: z.object({
      created_at: z.string().datetime({ offset: true }),
      confidence_score: z.number().optional(),
      summary: z.string().optional(),
      payment: z.object({
        billed_amount: z.number().optional(),
        allowed_amount: z.number().optional(),
        paid_amount: z.number().optional(),
        denied_amount: z.number().optional(),
        potential_amount: z.number().optional()
      })
    }),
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
      .optional()
  })
  .describe(
    'Service-line denials view for claim flow, flattened from claim and service structures.'
  )
