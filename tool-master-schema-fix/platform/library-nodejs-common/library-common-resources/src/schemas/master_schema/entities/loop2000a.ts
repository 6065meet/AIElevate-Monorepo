/**
 * Generated Zod validator for master_schema/entities/loop2000a.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const loop2000A = z
  .object({
    provider: z
      .object({
        address: z.string().describe('Provider address').optional(),
        city: z.string().describe('Provider city').optional(),
        id: z.string().describe('Provider identifier').optional(),
        name: z.string().describe('Provider name').optional(),
        state: z.string().describe('Provider state').optional(),
        taxId: z.string().describe('Provider tax ID').optional(),
        zip: z.string().describe('Provider ZIP code').optional()
      })
      .describe('Billing provider information from 837 claim (Loop 2000A)')
      .optional()
  })
  .describe('Loop2000A')
