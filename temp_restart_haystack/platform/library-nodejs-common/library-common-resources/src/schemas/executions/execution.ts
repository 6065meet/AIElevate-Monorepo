/**
 * Generated Zod validator for executions/execution.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { executionStatuses } from './entities/execution_statuses'

export const execution = z
  .object({
    id: z
      .union([
        z
          .string()
          .describe(
            'Elasticsearch document ID, populated when reading from the index.'
          ),
        z
          .null()
          .describe(
            'Elasticsearch document ID, populated when reading from the index.'
          )
      ])
      .describe(
        'Elasticsearch document ID, populated when reading from the index.'
      )
      .optional(),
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
    status: executionStatuses,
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
    parent_execution_id: z
      .union([
        z
          .string()
          .describe(
            'ID of the immediately preceding execution this was resumed or restarted from. Null for original runs.'
          ),
        z
          .null()
          .describe(
            'ID of the immediately preceding execution this was resumed or restarted from. Null for original runs.'
          )
      ])
      .describe(
        'ID of the immediately preceding execution this was resumed or restarted from. Null for original runs.'
      )
      .optional(),
    root_execution_id: z
      .union([
        z
          .string()
          .describe(
            'ID of the originating execution at the head of the resume/restart chain. Null for original runs.'
          ),
        z
          .null()
          .describe(
            'ID of the originating execution at the head of the resume/restart chain. Null for original runs.'
          )
      ])
      .describe(
        'ID of the originating execution at the head of the resume/restart chain. Null for original runs.'
      )
      .optional(),
    errors: z
      .union([
        z
          .object({
            count: z
              .number()
              .int()
              .gte(0)
              .describe(
                'Number of failed execution steps tracked in errored_steps.'
              ),
            errored_steps: z
              .array(z.string())
              .describe(
                'List of execution_step document IDs that failed during this execution.'
              )
          })
          .describe('Aggregated failed execution step IDs for this execution.'),
        z
          .null()
          .describe('Aggregated failed execution step IDs for this execution.')
      ])
      .describe('Aggregated failed execution step IDs for this execution.')
      .optional()
  })
  .describe(
    'Top-level document tracking a pipeline execution, updated as it progresses.'
  )
