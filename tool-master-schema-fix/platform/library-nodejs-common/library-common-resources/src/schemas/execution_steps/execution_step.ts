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
    timing_scope: z
      .union([
        z
          .string()
          .describe(
            'Optional timing hierarchy scope for timing-bearing execution step records.'
          ),
        z
          .null()
          .describe(
            'Optional timing hierarchy scope for timing-bearing execution step records.'
          )
      ])
      .describe(
        'Optional timing hierarchy scope for timing-bearing execution step records.'
      )
      .optional(),
    started_at: z
      .union([
        z
          .string()
          .datetime({ offset: true })
          .describe(
            'ISO 8601 timestamp of when timed execution for this step began.'
          ),
        z
          .null()
          .describe(
            'ISO 8601 timestamp of when timed execution for this step began.'
          )
      ])
      .describe(
        'ISO 8601 timestamp of when timed execution for this step began.'
      )
      .optional(),
    finished_at: z
      .union([
        z
          .string()
          .datetime({ offset: true })
          .describe(
            'ISO 8601 timestamp of when timed execution for this step finished.'
          ),
        z
          .null()
          .describe(
            'ISO 8601 timestamp of when timed execution for this step finished.'
          )
      ])
      .describe(
        'ISO 8601 timestamp of when timed execution for this step finished.'
      )
      .optional(),
    duration_ms: z
      .union([
        z
          .number()
          .int()
          .describe(
            'Elapsed duration for the step or nested timing record, in milliseconds.'
          ),
        z
          .null()
          .describe(
            'Elapsed duration for the step or nested timing record, in milliseconds.'
          )
      ])
      .describe(
        'Elapsed duration for the step or nested timing record, in milliseconds.'
      )
      .optional(),
    llm: z
      .union([
        z
          .boolean()
          .describe(
            'Whether this step or nested timing record made at least one LLM call.'
          ),
        z
          .null()
          .describe(
            'Whether this step or nested timing record made at least one LLM call.'
          )
      ])
      .describe(
        'Whether this step or nested timing record made at least one LLM call.'
      )
      .optional(),
    llm_calls: z
      .union([
        z
          .number()
          .int()
          .describe(
            'Number of LLM calls attributed to this step or nested timing record.'
          ),
        z
          .null()
          .describe(
            'Number of LLM calls attributed to this step or nested timing record.'
          )
      ])
      .describe(
        'Number of LLM calls attributed to this step or nested timing record.'
      )
      .optional(),
    llm_retry_count: z
      .union([
        z
          .number()
          .int()
          .describe(
            'Number of LLM retries attributed to this step or nested timing record.'
          ),
        z
          .null()
          .describe(
            'Number of LLM retries attributed to this step or nested timing record.'
          )
      ])
      .describe(
        'Number of LLM retries attributed to this step or nested timing record.'
      )
      .optional(),
    llm_retry_wait_seconds: z
      .union([
        z
          .number()
          .describe(
            'Total retry wait time attributed to this step or nested timing record, in seconds.'
          ),
        z
          .null()
          .describe(
            'Total retry wait time attributed to this step or nested timing record, in seconds.'
          )
      ])
      .describe(
        'Total retry wait time attributed to this step or nested timing record, in seconds.'
      )
      .optional(),
    parent_component: z
      .union([
        z
          .string()
          .describe(
            'Optional logical parent component for nested timing records.'
          ),
        z
          .null()
          .describe(
            'Optional logical parent component for nested timing records.'
          )
      ])
      .describe('Optional logical parent component for nested timing records.')
      .optional(),
    parent_step_uuid: z
      .union([
        z
          .string()
          .describe('Optional parent step UUID for nested timing records.'),
        z
          .null()
          .describe('Optional parent step UUID for nested timing records.')
      ])
      .describe('Optional parent step UUID for nested timing records.')
      .optional(),
    reference_id: z
      .union([
        z
          .string()
          .describe(
            'Optional claim service-line reference identifier associated with the step.'
          ),
        z
          .null()
          .describe(
            'Optional claim service-line reference identifier associated with the step.'
          )
      ])
      .describe(
        'Optional claim service-line reference identifier associated with the step.'
      )
      .optional(),
    environment: z
      .union([
        z
          .string()
          .describe(
            'Deployment environment where this execution step was recorded.'
          ),
        z
          .null()
          .describe(
            'Deployment environment where this execution step was recorded.'
          )
      ])
      .describe(
        'Deployment environment where this execution step was recorded.'
      )
      .optional(),
    iterations: z
      .union([
        z
          .number()
          .int()
          .describe(
            'Optional iteration count recorded for nested tool- or LLM-driven substeps.'
          ),
        z
          .null()
          .describe(
            'Optional iteration count recorded for nested tool- or LLM-driven substeps.'
          )
      ])
      .describe(
        'Optional iteration count recorded for nested tool- or LLM-driven substeps.'
      )
      .optional(),
    tool_calls_made_count: z
      .union([
        z
          .number()
          .int()
          .describe(
            'Optional number of tool calls requested during this step.'
          ),
        z
          .null()
          .describe('Optional number of tool calls requested during this step.')
      ])
      .describe('Optional number of tool calls requested during this step.')
      .optional(),
    tool_calls_executed_count: z
      .union([
        z
          .number()
          .int()
          .describe(
            'Optional number of tool calls that were executed during this step.'
          ),
        z
          .null()
          .describe(
            'Optional number of tool calls that were executed during this step.'
          )
      ])
      .describe(
        'Optional number of tool calls that were executed during this step.'
      )
      .optional(),
    tool_calls_cached_count: z
      .union([
        z
          .number()
          .int()
          .describe(
            'Optional number of tool call results satisfied from cache during this step.'
          ),
        z
          .null()
          .describe(
            'Optional number of tool call results satisfied from cache during this step.'
          )
      ])
      .describe(
        'Optional number of tool call results satisfied from cache during this step.'
      )
      .optional(),
    tool_names_used: z
      .union([
        z
          .array(z.string())
          .describe(
            'Optional ordered list of tool names used during this step.'
          ),
        z
          .null()
          .describe(
            'Optional ordered list of tool names used during this step.'
          )
      ])
      .describe('Optional ordered list of tool names used during this step.')
      .optional(),
    finalization_attempts: z
      .union([
        z
          .number()
          .int()
          .describe(
            'Optional number of final structured-output finalization attempts during this step.'
          ),
        z
          .null()
          .describe(
            'Optional number of final structured-output finalization attempts during this step.'
          )
      ])
      .describe(
        'Optional number of final structured-output finalization attempts during this step.'
      )
      .optional(),
    finalization_duration_ms: z
      .union([
        z
          .number()
          .int()
          .describe(
            'Optional duration spent in finalization logic during this step, in milliseconds.'
          ),
        z
          .null()
          .describe(
            'Optional duration spent in finalization logic during this step, in milliseconds.'
          )
      ])
      .describe(
        'Optional duration spent in finalization logic during this step, in milliseconds.'
      )
      .optional(),
    repair_attempted: z
      .union([
        z
          .boolean()
          .describe('Whether a repair pass was attempted for this step.'),
        z.null().describe('Whether a repair pass was attempted for this step.')
      ])
      .describe('Whether a repair pass was attempted for this step.')
      .optional(),
    repair_succeeded: z
      .union([
        z.boolean().describe('Whether a repair pass succeeded for this step.'),
        z.null().describe('Whether a repair pass succeeded for this step.')
      ])
      .describe('Whether a repair pass succeeded for this step.')
      .optional(),
    repair_missing_fields_count: z
      .union([
        z
          .number()
          .int()
          .describe(
            'Number of missing fields detected before repair for this step.'
          ),
        z
          .null()
          .describe(
            'Number of missing fields detected before repair for this step.'
          )
      ])
      .describe(
        'Number of missing fields detected before repair for this step.'
      )
      .optional(),
    shortlist_candidate_count: z
      .union([
        z
          .number()
          .int()
          .describe(
            'Optional number of candidate policies in the shortlist phase.'
          ),
        z
          .null()
          .describe(
            'Optional number of candidate policies in the shortlist phase.'
          )
      ])
      .describe('Optional number of candidate policies in the shortlist phase.')
      .optional(),
    resolved_policy_count: z
      .union([
        z
          .number()
          .int()
          .describe(
            'Optional number of resolved policies returned for shortlist analysis.'
          ),
        z
          .null()
          .describe(
            'Optional number of resolved policies returned for shortlist analysis.'
          )
      ])
      .describe(
        'Optional number of resolved policies returned for shortlist analysis.'
      )
      .optional(),
    candidate_policy_count: z
      .union([
        z
          .number()
          .int()
          .describe(
            'Optional number of candidate policies considered during policy selection.'
          ),
        z
          .null()
          .describe(
            'Optional number of candidate policies considered during policy selection.'
          )
      ])
      .describe(
        'Optional number of candidate policies considered during policy selection.'
      )
      .optional(),
    selection_mode: z
      .union([
        z
          .string()
          .describe(
            'Optional policy-selection mode or strategy used during coverage analysis.'
          ),
        z
          .null()
          .describe(
            'Optional policy-selection mode or strategy used during coverage analysis.'
          )
      ])
      .describe(
        'Optional policy-selection mode or strategy used during coverage analysis.'
      )
      .optional(),
    selected_policy_id: z
      .union([
        z
          .string()
          .describe(
            'Optional selected policy identifier associated with this step.'
          ),
        z
          .null()
          .describe(
            'Optional selected policy identifier associated with this step.'
          )
      ])
      .describe(
        'Optional selected policy identifier associated with this step.'
      )
      .optional(),
    policy_text_found: z
      .union([
        z
          .boolean()
          .describe(
            'Whether policy text was found during a coverage-analysis substep.'
          ),
        z
          .null()
          .describe(
            'Whether policy text was found during a coverage-analysis substep.'
          )
      ])
      .describe(
        'Whether policy text was found during a coverage-analysis substep.'
      )
      .optional(),
    policy_text_length: z
      .union([
        z
          .number()
          .int()
          .describe('Optional character length of fetched policy text.'),
        z.null().describe('Optional character length of fetched policy text.')
      ])
      .describe('Optional character length of fetched policy text.')
      .optional(),
    has_structured_code_lists: z
      .union([
        z
          .boolean()
          .describe(
            'Whether deterministic coverage analysis found structured code lists for evaluation.'
          ),
        z
          .null()
          .describe(
            'Whether deterministic coverage analysis found structured code lists for evaluation.'
          )
      ])
      .describe(
        'Whether deterministic coverage analysis found structured code lists for evaluation.'
      )
      .optional(),
    coverage_outcome: z
      .union([
        z
          .string()
          .describe(
            'Optional coverage-analysis outcome associated with this step.'
          ),
        z
          .null()
          .describe(
            'Optional coverage-analysis outcome associated with this step.'
          )
      ])
      .describe('Optional coverage-analysis outcome associated with this step.')
      .optional(),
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
