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
    policybot_id: z
      .union([
        z
          .string()
          .describe('Identifier for the payer in the PolicyBot system.'),
        z.null().describe('Identifier for the payer in the PolicyBot system.')
      ])
      .describe('Identifier for the payer in the PolicyBot system.')
      .optional(),
    payer_id_aliases: z
      .array(z.string())
      .describe(
        'Alternative payer identifiers (e.g., legacy IDs, secondary IDs, etc.)'
      )
      .optional(),
    payer_name: z.string().describe('Display name of the payer.'),
    payer_name_aliases: z
      .array(z.string())
      .describe(
        'Alternative known names, networks, or plan names associated with this payer.'
      )
      .optional(),
    operating_states: z
      .array(z.string().regex(/^[A-Z]{2}$/))
      .describe(
        'List of states where the payer operates (2-letter state codes).'
      )
      .optional(),
    website_url: z
      .union([
        z.string().url().describe('Official website URL for the payer.'),
        z.null().describe('Official website URL for the payer.')
      ])
      .describe('Official website URL for the payer.')
      .optional(),
    coverage_types: z
      .array(z.enum(['medical', 'dental', 'vision', 'pharmacy']))
      .describe('Types of coverage offered (medical, dental, vision, etc.)')
      .optional()
  })
  .describe('Payer entity for contract management.')
