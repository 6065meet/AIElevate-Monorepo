/**
 * Generated Zod validator for claims/entities/provider.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const provider = z
  .object({
    firstname: z.string().describe('Provider given name.'),
    middlename: z.string().describe('Provider middle name(s).').optional(),
    lastname: z.string().describe('Provider family name.'),
    npi: z.string().describe('National Provider Identifier (NPI).')
  })
  .describe(
    'Rendering/billing provider information associated with a claim or service.'
  )
