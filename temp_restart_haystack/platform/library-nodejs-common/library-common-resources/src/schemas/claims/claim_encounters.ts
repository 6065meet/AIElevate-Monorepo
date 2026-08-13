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
    payer: payer,
    provider: provider,
    claim_status: z
      .string()
      .describe('Claim status for the associated encounter.'),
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
      .describe('Timestamp when this claim encounter record was last updated.')
  })
  .describe(
    'Encounter-level denials view for claim flow, derived from claims and encounter data.'
  )
