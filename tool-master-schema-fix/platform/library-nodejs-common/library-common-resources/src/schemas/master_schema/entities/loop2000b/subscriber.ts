/**
 * Generated Zod validator for master_schema/entities/loop2000b/subscriber.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const subscriber = z
  .object({
    payerResponsibility: z
      .string()
      .describe('Payer responsibility level')
      .optional(),
    policyGroupNumber: z.string().describe('Policy group number').optional()
  })
  .describe('Insurance subscriber information')
