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
    execution_id: z
      .string()
      .describe(
        'Execution identifier for the workflow run that produced this processed claim.'
      )
      .optional(),
    summary: z
      .string()
      .describe(
        'Human-readable summary of the claim or its reconciliation status.'
      ),
    patient: patient,
    patient_name_full: z
      .string()
      .describe('Flattened patient name in the format Last, First Middle')
      .optional(),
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
    files: z
      .array(
        z.object({
          id: z.string().describe('Unique identifier for the file record.'),
          name: z.string().describe('Display name of the file.'),
          type: z.string().describe('File type or format label.'),
          url: z
            .string()
            .describe('Download URL or storage pointer for the file.'),
          dateUploaded: z
            .string()
            .describe('Timestamp when the file was uploaded.'),
          content: z
            .string()
            .describe(
              'Optional inlined file content for claims that do not yet have a resolvable URL.'
            )
            .optional()
        })
      )
      .describe(
        'Files associated with this claim, including rendered documents and source artifacts.'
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
    service_totals: paymentBreakdown.optional(),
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
        'Aggregated denial-code items for this claim, derived from service adjustments and used for claim-level reporting and faceting.'
      )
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
        'TruePay contract modifiers associated with this claim. Multiple modifiers may apply to a single claim.'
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
        'TruePay contract provisions associated with this claim. Multiple provisions may apply to a single claim.'
      )
      .optional(),
    appeal_deadline: z
      .string()
      .datetime({ offset: true })
      .describe('Appeal deadline date for this claim.')
      .optional(),
    appeal_status: z
      .enum(['created', 'submitted', 'approved', 'denied'])
      .describe(
        'Payer appeal lifecycle status for this claim (e.g. created, submitted, approved, denied). Distinct from the internal workflow status field.'
      )
      .optional(),
    denied_services_count: z
      .number()
      .int()
      .describe(
        'Pre-computed count of service line items with a denied amount greater than zero. Enables efficient sort and filter without scanning the services array at query time.'
      )
      .optional(),
    services_count: z
      .number()
      .int()
      .describe(
        'Pre-computed total number of service line items on this claim. Enables efficient sort and filter without scanning the services array at query time.'
      )
      .optional(),
    platform_stag_refresh: z
      .string()
      .describe('Field to trigger schema drift detection in staging')
      .optional(),
    tags: z
      .array(z.string())
      .describe(
        'User-assignable workflow labels for this claim (e.g. urgent, needs_review, in_progress). TODO(service-ux-api-webapp or tagging service): implement the write path that persists tag updates back to the claims index.'
      )
      .optional()
  })
  .describe(
    'Normalized claim payload with patient, provider, services, payment, and recommendations.'
  )
