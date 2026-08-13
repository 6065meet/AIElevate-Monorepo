/**
 * Generated Zod validator for executions/execution.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const execution = z
  .object({
    organization_id: z
      .string()
      .describe('Identifier of the organization running the pipeline.'),
    claim_id: z
      .union([
        z
          .string()
          .describe(
            'Optional identifier of the claim being processed in this execution.'
          ),
        z
          .null()
          .describe(
            'Optional identifier of the claim being processed in this execution.'
          )
      ])
      .describe(
        'Optional identifier of the claim being processed in this execution.'
      )
      .optional(),
    pipeline_name: z.string().describe('Name of the pipeline being executed.'),
    last_step_id: z.string().describe('UUID of the last executed step.'),
    nodes_passed: z
      .number()
      .int()
      .gte(0)
      .describe('Number of pipeline nodes that have successfully completed.'),
    last_step_name: z.string().describe('Name of the last executed step.'),
    last_component_name: z
      .union([
        z.string().describe('Name of the last executed component.'),
        z.null().describe('Name of the last executed component.')
      ])
      .describe('Name of the last executed component.')
      .optional(),
    status: z
      .enum(['started', 'success', 'failed', 'skipped', 'dispatched'])
      .describe('Current status of the pipeline execution.'),
    start_time: z
      .string()
      .datetime({ offset: true })
      .describe('ISO 8601 timestamp when the execution started.'),
    end_time: z
      .union([
        z
          .string()
          .datetime({ offset: true })
          .describe(
            'ISO 8601 timestamp when the execution ended, null if still running.'
          ),
        z
          .null()
          .describe(
            'ISO 8601 timestamp when the execution ended, null if still running.'
          )
      ])
      .describe(
        'ISO 8601 timestamp when the execution ended, null if still running.'
      )
      .optional(),
    error: z
      .union([
        z
          .object({
            type: z.string().describe('Exception type or error code.'),
            message: z.string().describe('Error message.')
          })
          .describe('Error information if execution failed.'),
        z.null().describe('Error information if execution failed.')
      ])
      .describe('Error information if execution failed.')
      .optional()
  })
  .describe(
    'Top-level document tracking a pipeline execution, updated as it progresses.'
  )
