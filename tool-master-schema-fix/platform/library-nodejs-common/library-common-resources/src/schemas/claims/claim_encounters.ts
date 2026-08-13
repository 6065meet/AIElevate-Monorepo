/**
 * Generated Zod validator for claims/claim_encounters.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { patient } from './entities/patient'
import { payer } from './entities/payer'
import { paymentBreakdown } from './entities/payment_breakdown'
import { provider } from './entities/provider'

export const claimEncounters = z
  .object({
    id: z
      .string()
      .describe('Encounter identifier (derived from encounter.id).'),
    claim_id: z
      .string()
      .describe('Claim identifier associated with this encounter record.'),
    stag_plat_test: z
      .string()
      .describe('Test field for staging platform.')
      .optional(),
    organization_id: z
      .string()
      .describe(
        'Identifier of the provider organization/practice that owns this encounter claim view.'
      ),
    checkin: z
      .string()
      .datetime({ offset: true })
      .describe('Encounter check-in timestamp (ISO 8601).')
      .optional(),
    checkout: z
      .string()
      .datetime({ offset: true })
      .describe('Encounter check-out/discharge timestamp (ISO 8601).')
      .optional(),
    patient: patient,
    patient_name_full: z
      .string()
      .describe('Flattened patient name in the format Last, First Middle')
      .optional(),
    payer: payer,
    provider: provider,
    claim_status: z
      .string()
      .describe('Claim status for the associated encounter.'),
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
        'Enriched denial-code items with counts and descriptions for encounter reporting views, filtering, distinct queries, and table-style faceting.'
      )
      .optional(),
    contract_id: z
      .string()
      .describe(
        'Reference to the TruePay contract used to adjudicate this claim encounter.'
      )
      .optional(),
    contract_name: z
      .string()
      .describe(
        'Human-readable TruePay contract name for this claim encounter.'
      )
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
        'TruePay contract modifiers associated with this claim encounter. Multiple modifiers may apply to a single claim.'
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
        'TruePay contract provisions associated with this claim encounter. Multiple provisions may apply to a single claim.'
      )
      .optional(),
    appeal_deadline: z
      .string()
      .datetime({ offset: true })
      .describe('Appeal deadline date for this claim encounter.')
      .optional(),
    appeal_status: z
      .enum(['created', 'submitted', 'approved', 'denied', 'mixed'])
      .describe(
        "Payer appeal lifecycle status for this claim encounter. Includes 'mixed' when multiple claims under the same encounter have conflicting statuses."
      )
      .optional(),
    denied_services_count: z
      .number()
      .int()
      .describe('Number of denied service lines for this claim encounter.')
      .optional(),
    service_count: z
      .number()
      .int()
      .describe('Number of service lines on the associated claim.'),
    service_totals: paymentBreakdown,
    source_modified_at: z
      .string()
      .datetime({ offset: true })
      .describe('Timestamp of when the source claim was last modified.')
      .optional(),
    created_at: z
      .string()
      .datetime({ offset: true })
      .describe('Timestamp when this claim encounter record was created.'),
    updated_at: z
      .string()
      .datetime({ offset: true })
      .describe('Timestamp when this claim encounter record was last updated.'),
    claim_ids: z
      .array(z.string())
      .describe(
        'All claim IDs associated with this encounter record (used for multi-claim encounter tracking).'
      )
      .optional()
  })
  .describe(
    'Encounter-level denials view for claim flow, derived from claims and encounter data.'
  )
