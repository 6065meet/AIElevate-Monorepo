/**
 * Generated Zod validator for master_schema/entities/order.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const order = z
  .object({
    actClass: z.string().describe('Activity class').optional(),
    actComments: z.string().describe('Activity comments').optional(),
    actDescription: z.string().describe('Activity description').optional(),
    actDiagnosis: z.string().describe('Associated diagnosis').optional(),
    actDiagnosisCode: z
      .string()
      .describe('Associated diagnosis code')
      .optional(),
    actStatus: z.string().describe('Activity status').optional(),
    actSubClass: z.string().describe('Activity sub-class').optional(),
    actText: z.string().describe('Activity text').optional(),
    actTextDisplay: z.string().describe('Activity display text').optional(),
    create_timestamp: z
      .string()
      .describe('Record creation timestamp')
      .optional(),
    obsValue: z.string().describe('Observation value').optional()
  })
  .describe('Clinical order and lab result')
