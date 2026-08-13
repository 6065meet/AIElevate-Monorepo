/**
 * Generated Zod validator for execution_steps/execution_step.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const executionStep = z
  .object({
    execution_id: z
      .string()
      .describe('Unique identifier for the parent pipeline execution.'),
    organization_id: z
      .string()
      .describe('Identifier of the organization running the pipeline.'),
    connection_id: z
      .union([
        z
          .string()
          .describe(
            'Optional identifier of the connection context for this execution.'
          ),
        z
          .null()
          .describe(
            'Optional identifier of the connection context for this execution.'
          )
      ])
      .describe(
        'Optional identifier of the connection context for this execution.'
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
    status: z
      .enum(['started', 'success', 'failed', 'skipped'])
      .describe('Status of the step execution.'),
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
          .object({
            io_summary: z
              .union([
                z
                  .object({
                    inputs: z
                      .object({
                        summary: z.string(),
                        token_count: z.number().int(),
                        document_count: z.number().int(),
                        schema_version: z.string()
                      })
                      .describe('Summary of input data.'),
                    outputs: z
                      .object({
                        summary: z.string(),
                        token_count: z.number().int(),
                        schema_valid: z.boolean()
                      })
                      .describe('Summary of output data.')
                  })
                  .describe('Input/output summary for LLM nodes.'),
                z.null().describe('Input/output summary for LLM nodes.')
              ])
              .describe('Input/output summary for LLM nodes.')
              .optional()
          })
          .describe('Optional metadata for the step execution.'),
        z.null().describe('Optional metadata for the step execution.')
      ])
      .describe('Optional metadata for the step execution.')
      .optional()
  })
  .describe(
    'Record of a single step/component execution within a Haystack pipeline.'
  )
