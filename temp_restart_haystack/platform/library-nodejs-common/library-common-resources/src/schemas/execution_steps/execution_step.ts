/**
 * Generated Zod validator for execution_steps/execution_step.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { executionStepStatuses } from './entities/execution_step_statuses'

export const executionStep = z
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
    execution_id: z
      .string()
      .describe('Unique identifier for the parent pipeline execution.'),
    organization_id: z
      .string()
      .describe('Identifier of the organization running the pipeline.'),
    claim_id: z
      .union([
        z
          .string()
          .describe(
            'Optional identifier of the claim being processed in this step.'
          ),
        z
          .null()
          .describe(
            'Optional identifier of the claim being processed in this step.'
          )
      ])
      .describe(
        'Optional identifier of the claim being processed in this step.'
      )
      .optional(),
    pipeline_name: z.string().describe('Name of the pipeline being executed.'),
    step_uuid: z
      .string()
      .describe('Unique identifier for this step execution.'),
    step_name: z
      .string()
      .describe(
        'Name of the component/step being executed (includes operation type).'
      ),
    component_name: z
      .union([
        z
          .string()
          .describe(
            "Specific component name extracted from Haystack tags (e.g., 'ClaimFormatterNode'), if available."
          ),
        z
          .null()
          .describe(
            "Specific component name extracted from Haystack tags (e.g., 'ClaimFormatterNode'), if available."
          )
      ])
      .describe(
        "Specific component name extracted from Haystack tags (e.g., 'ClaimFormatterNode'), if available."
      )
      .optional(),
    description: z
      .union([
        z.string().describe('Human-readable description of the component.'),
        z.null().describe('Human-readable description of the component.')
      ])
      .describe('Human-readable description of the component.')
      .optional(),
    status: executionStepStatuses,
    timestamp: z
      .string()
      .datetime({ offset: true })
      .describe('ISO 8601 timestamp of when the step was recorded.'),
    error: z
      .union([
        z
          .object({
            type: z.string().describe('Exception type or error code.'),
            message: z.string().describe('Error message.')
          })
          .describe('Error information if step failed.'),
        z.null().describe('Error information if step failed.')
      ])
      .describe('Error information if step failed.')
      .optional(),
    metadata: z
      .union([
        z
          .object({})
          .catchall(z.any())
          .describe('Optional metadata for the step execution.'),
        z.null().describe('Optional metadata for the step execution.')
      ])
      .describe('Optional metadata for the step execution.')
      .optional()
  })
  .describe(
    'Record of a single step/component execution within a Haystack pipeline.'
  )
