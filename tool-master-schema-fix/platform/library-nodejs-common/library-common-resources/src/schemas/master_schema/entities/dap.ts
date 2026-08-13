/**
 * Generated Zod validator for master_schema/entities/dap.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const dap = z
  .object({
    Assessment: z.string().describe('Clinical assessment').optional(),
    DiagnosisPriority: z
      .number()
      .int()
      .describe('Priority of diagnosis')
      .optional(),
    EncounterDate: z.string().describe('Encounter date').optional(),
    Plan: z.string().describe('Treatment plan').optional(),
    enc_id: z.string().describe('Encounter identifier').optional(),
    Diagnosis: z
      .object({
        Code: z.string().describe('Diagnosis code').optional(),
        Description: z.string().describe('Diagnosis description').optional()
      })
      .describe('Diagnosis information')
      .optional()
  })
  .describe('Clinical diagnosis, assessment, and plan record')
