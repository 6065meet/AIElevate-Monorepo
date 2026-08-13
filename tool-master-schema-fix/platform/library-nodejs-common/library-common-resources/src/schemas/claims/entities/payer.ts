/**
 * Generated Zod validator for claims/entities/payer.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const payer = z
  .object({
    id: z.string().describe('Payer identifier (plan ID or internal ID).'),
    name: z.string().describe('Payer or health plan name.'),
    address: z
      .string()
      .describe(
        'Payer street address. NOTE: no confirmed source DB column was found in the master schema x-collection analysis (master_schema/entities/loop2000b/payer.json).'
      )
      .optional(),
    city: z
      .string()
      .describe(
        'Payer city. Source: claim_payers.payer_city (confirmed via master schema x-collection query q_2158030f).'
      )
      .optional(),
    state: z
      .string()
      .describe(
        'Payer state (2-letter code). Source: payer_mstr.state (confirmed via master schema x-collection query q_a417b510).'
      )
      .optional(),
    zip: z
      .string()
      .describe(
        'Payer ZIP code. Source: payer_mstr.zip (confirmed via master schema x-collection query q_a417b510).'
      )
      .optional()
  })
  .describe(
    'Health plan or payer entity responsible for adjudication and payment of claims.'
  )
