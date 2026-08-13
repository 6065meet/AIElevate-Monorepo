/**
 * Generated Zod validator for truepay/truepay_payer.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const truepayPayer = z
  .object({
    id: z.string().describe('Unique internal identifier for this record.'),
    external_payer_id: z
      .string()
      .describe('External identifier for the payer.'),
    payer_name: z.string().describe('Display name of the payer.')
  })
  .describe('Payer entity for contract management.')
