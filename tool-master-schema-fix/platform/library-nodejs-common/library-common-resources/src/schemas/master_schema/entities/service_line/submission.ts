/**
 * Generated Zod validator for master_schema/entities/service_line/submission.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { diagnosisCode } from './diagnosis_code'

export const submission = z
  .object({
    amountBilled: z
      .number()
      .describe('Amount billed for the service')
      .optional(),
    diagnosisPointers: z
      .array(z.string())
      .describe('Diagnosis pointers')
      .optional(),
    lineNumber: z.string().describe('Service line number').optional(),
    modifiers: z.array(z.string()).describe('Procedure modifiers').optional(),
    procedureCode: z.string().describe('Procedure code (CPT/HCPCS)').optional(),
    procedureDescription: z
      .string()
      .describe('Procedure description')
      .optional(),
    referenceId: z.string().describe('Reference identifier').optional(),
    serviceDate: z.string().date().describe('Date of service').optional(),
    unitsBilled: z.number().int().describe('Units billed').optional(),
    diagnosisCodes: z
      .array(diagnosisCode)
      .describe('Enriched diagnosis codes')
      .optional()
  })
  .describe('Original claim submission information for a service line')
