/**
 * Generated Zod validator for claims/entities/payer.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const payer = z
  .object({
    id: z.string().describe('Payer identifier (plan ID or internal ID).'),
    name: z.string().describe('Payer or health plan name.')
  })
  .describe(
    'Health plan or payer entity responsible for adjudication and payment of claims.'
  )
