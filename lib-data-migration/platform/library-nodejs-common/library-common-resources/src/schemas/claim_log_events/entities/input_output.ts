/**
 * Generated Zod validator for claim_log_events/entities/input_output.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const inputOutput = z
  .object({
    inputs: z
      .object({})
      .catchall(z.any())
      .describe('Input data provided to the claim log event step')
      .optional(),
    outputs: z
      .object({})
      .catchall(z.any())
      .describe('Output data produced by the claim log event step')
      .optional()
  })
  .describe('Input and output data for a claim log event step.')
