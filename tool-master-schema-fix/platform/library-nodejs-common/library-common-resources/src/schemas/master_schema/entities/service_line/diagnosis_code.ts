/**
 * Generated Zod validator for master_schema/entities/service_line/diagnosis_code.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const diagnosisCode = z
  .object({
    code: z.string().describe('Diagnosis code (ICD-10)').optional(),
    description: z.string().describe('Diagnosis description').optional()
  })
  .describe('ICD diagnosis code with description')
