/**
 * Generated Zod validator for truepay/contract_modifier.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const contractModifier = z
  .object({
    id: z.string().describe('Internal identifier for this record.').optional(),
    contract_id: z
      .string()
      .describe('Reference to the contract this modifier belongs to.'),
    modifier_code: z
      .string()
      .describe("CMS: Modifier code (e.g., '50', '62', '50|62')."),
    modifier_description: z
      .string()
      .describe('CMS: Base description of the modifier combination.'),
    license_number: z
      .string()
      .describe(
        'Optional license number associated with the modifier row (for state-specific licensing).'
      )
      .optional(),
    payer_id: z
      .string()
      .describe('CMS: Payer associated with this modifier configuration.'),
    plan_type: z
      .enum(['PPO', 'HMO', 'EPO', 'POS'])
      .describe('CMS: Plan associated with this modifier configuration.'),
    payer_modifier_description: z
      .string()
      .describe(
        'CMS: Payer-specific descriptive text for the modifier combination.'
      )
  })
  .describe(
    'Modifier configuration and payer-specific description for a contract.'
  )
