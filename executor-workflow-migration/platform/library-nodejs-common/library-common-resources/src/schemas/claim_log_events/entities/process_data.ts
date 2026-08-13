/**
 * Generated Zod validator for claim_log_events/entities/process_data.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const processData = z
  .object({
    step: z.string().describe('The current step in the process').optional(),
    attempt: z
      .number()
      .describe('The attempt number for this process step')
      .optional()
  })
  .describe('Data related to the process execution step')
