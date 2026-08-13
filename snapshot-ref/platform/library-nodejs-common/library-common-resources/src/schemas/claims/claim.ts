/**
 * Generated Zod validator for claims/claim.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { claimRecommendation } from './entities/claim_recommendation'
import { encounter } from './entities/encounter'
import { patient } from './entities/patient'
import { payer } from './entities/payer'
import { paymentBreakdown } from './entities/payment_breakdown'
import { provider } from './entities/provider'
import { service } from './entities/service'

export const claim = z
  .object({
    id: z.string().describe('Unique identifier for this claim record.'),
    encounter: encounter,
    organization_id: z
      .string()
      .describe(
        'Identifier of the provider organization/practice that owns this claim.'
      ),
    summary: z
      .string()
      .describe(
        'Human-readable summary of the claim or its reconciliation status.'
      ),
    patient: patient,
    provider: provider,
    payer: payer,
    status: z
      .enum(['not_started', 'in_progress', 'complete', 'unsolvable'])
      .describe(
        'Internal processing status for the claim reconciliation workflow.'
      ),
    recommendation: claimRecommendation.optional(),
    services: z
      .array(service)
      .describe(
        'List of service line items (837) to reconcile with 835 service payments, including bundling/splitting and adjustments.'
      )
      .optional(),
    created_at: z
      .string()
      .datetime({ offset: true })
      .describe('Timestamp when this claim record was created.'),
    updated_at: z
      .string()
      .datetime({ offset: true })
      .describe('Timestamp of the most recent update to this claim record.'),
    source_created_at: z
      .string()
      .datetime({ offset: true })
      .describe(
        'Timestamp of when the denied claim was created in the database'
      )
      .optional(),
    source_modified_at: z
      .string()
      .datetime({ offset: true })
      .describe(
        'Timestamp of when the denied claim was last modified in the database'
      )
      .optional(),
    source_claim_guid: z
      .string()
      .describe('Unique identifier from the source system for this claim')
      .optional(),
    created_at_dt: z
      .string()
      .datetime({ offset: true })
      .describe('Timestamp when this claim record was created.')
      .optional(),
    updated_at_dt: z
      .string()
      .datetime({ offset: true })
      .describe('Timestamp of the most recent update to this claim record.')
      .optional(),
    write_off_ratio: z
      .number()
      .describe(
        'Portion of the original charges written off after adjudication (0–1).'
      )
      .optional(),
    accounts_receivable: z
      .number()
      .describe(
        'Current outstanding balance expected from payer and/or patient.'
      )
      .optional(),
    revenue_recollection_rate: z
      .number()
      .describe(
        'Share of previously missed revenue that has been recovered through follow-up (0–1).'
      )
      .optional(),
    potential_revenue_rate: z
      .number()
      .describe(
        'Aggregated Potential Revenue Amount from Service Payments Potential Amount.'
      )
      .optional(),
    service_totals: paymentBreakdown.optional()
  })
  .describe(
    'Normalized claim payload with patient, provider, services, payment, and recommendations.'
  )
