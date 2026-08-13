/**
 * Generated Zod validator for claim_log_events/claim_log_event.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { executionMetadata } from './entities/execution_metadata'
import { inputOutput } from './entities/input_output'
import { processData } from './entities/process_data'

export const claimLogEvent = z.object({
  id: z.string().describe('Unique identifier for the claim log event'),
  workflow_id: z.string().describe('Unique identifier for the workflow'),
  claim_id: z.string().describe('Unique identifier for the claim'),
  status: z
    .enum(['succeeded', 'success', 'failed', 'running'])
    .describe('Current status of the claim log event'),
  started_at: z
    .string()
    .datetime({ offset: true })
    .describe('Timestamp when the claim log event started'),
  ended_at: z
    .string()
    .datetime({ offset: true })
    .describe('Timestamp when the claim log event ended')
    .optional(),
  input_output: inputOutput.optional(),
  triggered_from: z
    .string()
    .describe('Source from which the event was triggered')
    .optional(),
  index: z.number().describe('Index of the step in the workflow').optional(),
  node_type: z
    .string()
    .describe('Type of node in the workflow (e.g., task, decision)')
    .optional(),
  title: z.string().describe('Step during the claim process'),
  process_data: processData.optional(),
  error: z
    .string()
    .describe('Error message if the claim log event failed')
    .optional(),
  elapsed_time: z
    .number()
    .describe('Elapsed time for the claim log event in seconds')
    .optional(),
  execution_metadata: executionMetadata.optional(),
  created_by_role: z
    .string()
    .describe('Role of entity that created the log event')
    .optional(),
  created_by: z
    .string()
    .describe('Unique identifier for the system that created the log event')
    .optional()
})
