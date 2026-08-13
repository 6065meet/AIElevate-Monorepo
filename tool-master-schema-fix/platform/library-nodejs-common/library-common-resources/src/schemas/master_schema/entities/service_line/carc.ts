/**
 * Generated Zod validator for master_schema/entities/service_line/carc.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const carc = z
  .object({
    amount: z.number().describe('Adjustment amount').optional(),
    code: z.string().describe('CARC code').optional(),
    description: z.string().describe('CARC description').optional()
  })
  .describe('Claim Adjustment Reason Code')
