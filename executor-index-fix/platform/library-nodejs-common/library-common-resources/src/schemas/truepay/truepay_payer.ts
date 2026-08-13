/**
 * Generated Zod validator for truepay/truepay_payer.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const truepayPayer = z
  .object({
    id: z.string().describe('Internal identifier for this record.').optional(),
    payer_id: z.string().describe('Unique identifier for the payer.'),
    payer_name: z.string().describe('Display name of the payer.')
  })
  .describe('Payer entity for contract management.')
