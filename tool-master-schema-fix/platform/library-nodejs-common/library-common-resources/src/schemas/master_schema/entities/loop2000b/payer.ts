/**
 * Generated Zod validator for master_schema/entities/loop2000b/payer.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const payer = z
  .object({
    address: z.string().describe('Payer address').optional(),
    aliasName: z.string().describe('Payer alias name').optional(),
    city: z.string().describe('Payer city').optional(),
    id: z.string().describe('Payer identifier').optional(),
    name: z.string().describe('Payer name').optional(),
    state: z.string().describe('Payer state').optional(),
    zip: z.string().describe('Payer ZIP code').optional()
  })
  .describe('Insurance payer information')
