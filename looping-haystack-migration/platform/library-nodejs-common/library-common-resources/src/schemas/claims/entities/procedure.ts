/**
 * Generated Zod validator for claims/entities/procedure.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const procedure = z
  .object({
    value: z
      .union([
        z
          .string()
          .describe(
            'Procedure code value (e.g., CPT/HCPCS); null if not present or removed.'
          ),
        z
          .null()
          .describe(
            'Procedure code value (e.g., CPT/HCPCS); null if not present or removed.'
          )
      ])
      .describe(
        'Procedure code value (e.g., CPT/HCPCS); null if not present or removed.'
      ),
    type: z
      .string()
      .describe('Coding system for the procedure (e.g., CPT, HCPCS).'),
    description: z
      .string()
      .describe('Human-readable description of the procedure.')
      .optional()
  })
  .describe('Procedure coding details (e.g., CPT/HCPCS) for a service line.')
