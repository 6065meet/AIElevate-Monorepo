/**
 * Generated Zod validator for master_schema/entities/service_line/remittance.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { carc } from './carc'
import { rarc } from './rarc'

export const remittance = z
  .object({
    allowedAmount: z.number().describe('Allowed amount').optional(),
    createTimestamp: z
      .string()
      .describe('Remittance creation timestamp')
      .optional(),
    paidAmount: z.number().describe('Paid amount').optional(),
    status: z.string().describe('Payment status').optional(),
    carcs: z.array(carc).describe('Claim Adjustment Reason Codes').optional(),
    rarcs: z.array(rarc).describe('Remittance Advice Remark Codes').optional()
  })
  .describe('Payment and adjustment information from 835 remittance')
