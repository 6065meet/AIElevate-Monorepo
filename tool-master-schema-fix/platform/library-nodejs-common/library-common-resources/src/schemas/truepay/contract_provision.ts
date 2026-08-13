/**
 * Generated Zod validator for truepay/contract_provision.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const contractProvision = z
  .object({
    id: z.string().describe('Internal identifier for this record.').optional(),
    contract_id: z
      .string()
      .describe('Reference to the contract this provision is associated with.'),
    payer_id: z
      .string()
      .describe('Payer to which this contract provision applies.'),
    plan_type: z
      .enum(['PPO', 'HMO', 'EPO', 'POS'])
      .describe(
        'Plan type within the payer to which this contract provision applies.'
      ),
    description: z
      .string()
      .describe(
        'Free-text description of the provision (e.g., stop-loss rules, thresholds, reimbursement rules).'
      )
  })
  .describe(
    'Business rule or special provision attached to a contract for a specific payer and plan.'
  )
