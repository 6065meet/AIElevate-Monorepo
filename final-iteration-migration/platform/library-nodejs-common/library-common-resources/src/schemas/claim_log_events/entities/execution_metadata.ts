/**
 * Generated Zod validator for claim_log_events/entities/execution_metadata.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const executionMetadata = z
  .object({
    retries: z
      .number()
      .describe('Number of retries attempted for this execution')
      .optional(),
    run_id: z
      .string()
      .describe('Unique identifier for the execution run')
      .optional()
  })
  .describe('Metadata related to the execution of the claim log event')
