/**
 * Generated Zod validator for master_schema/master_schema.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { clinicalNote } from './entities/clinical_note'
import { dap } from './entities/dap'
import { hopi } from './entities/hopi'
import { loop2000A } from './entities/loop2000a'
import { loop2000B } from './entities/loop2000b'
import { loop2300 } from './entities/loop2300'
import { order } from './entities/order'
import { patientEncounter } from './entities/patient_encounter'
import { physicalExam } from './entities/physical_exam'
import { policyBotEnrichment } from './entities/policy_bot_enrichment'
import { serviceLine } from './entities/service_line'

export const masterSchema = z
  .object({
    claim_id: z.string().describe('Unique identifier for the claim').optional(),
    trans_id: z.string().describe('Transaction identifier').optional(),
    encounter_id: z.string().describe('Encounter identifier').optional(),
    org_id: z.string().describe('Organization identifier').optional(),
    status: z.string().describe('Current status of the claim').optional(),
    claim: z
      .object({
        claimIdNumber: z.string().optional(),
        claimPaymentAmount: z.number().optional(),
        createTimestamp: z.string().optional(),
        modifyTimestamp: z.string().optional(),
        patientResponsibilityAmount: z.number().optional(),
        payerClaimControlNumber: z.string().optional(),
        totalClaimChargeAmount: z.number().optional(),
        loop2000a: loop2000A.optional(),
        loop2000b: loop2000B.optional(),
        loop2300: loop2300.optional(),
        serviceLines: z.array(serviceLine).optional()
      })
      .optional(),
    clinical: z
      .object({
        historical: z
          .object({
            dap: z.array(dap).optional(),
            hopi: z.array(hopi).optional(),
            clinical_notes: z.array(clinicalNote).optional(),
            orders: z.array(order).optional(),
            physical_exam_history: z.array(physicalExam).optional()
          })
          .optional()
      })
      .optional(),
    misc: z
      .object({
        loop2000s: z.string().optional(),
        original_837: z.string().optional(),
        patient_encounter: z.array(patientEncounter).optional(),
        encounter_timestamp: z.string().optional(),
        encounter_bootstrap: z.array(z.object({}).catchall(z.any())).optional(),
        trans_detail: z.array(z.object({}).catchall(z.any())).optional(),
        adjustments: z.array(z.object({}).catchall(z.any())).optional(),
        denied_claims: z.array(z.object({}).catchall(z.any())).optional(),
        loop_2300_2000a: z.array(z.object({}).catchall(z.any())).optional(),
        loop_2000b: z.array(z.object({}).catchall(z.any())).optional(),
        loop_2400: z.array(z.object({}).catchall(z.any())).optional(),
        clinical_note_exists: z
          .array(z.object({}).catchall(z.any()))
          .optional(),
        clinical_note_metadata: z
          .array(z.object({}).catchall(z.any()))
          .optional()
      })
      .optional(),
    policy_bot_enrichment: z
      .array(policyBotEnrichment)
      .describe('Policy enrichment data per service line from PolicyBot.')
      .optional(),
    policy_bot_enrichment_timestamp: z
      .string()
      .describe('ISO timestamp of when policy enrichment was performed.')
      .optional()
  })
  .describe('Schema for master claim and clinical data documents')
