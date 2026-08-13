/**
 * Generated Zod validator for execution_snapshots/execution_snapshot.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const executionSnapshot = z
  .object({
    execution_id: z
      .string()
      .describe(
        'Unique identifier of the execution this snapshot belongs to. References execution document.'
      ),
    organization_id: z
      .string()
      .describe(
        'Identifier of the organization - required for security/isolation.'
      ),
    pipeline_name: z.string().describe('Name of the pipeline being executed.'),
    claim_id: z
      .union([
        z
          .string()
          .describe('Optional identifier of the claim being processed.'),
        z.null().describe('Optional identifier of the claim being processed.')
      ])
      .describe('Optional identifier of the claim being processed.')
      .optional(),
    snapshot_version: z
      .string()
      .regex(/^\d+\.\d+\.\d+$/)
      .describe("Schema version for backward compatibility (e.g., '1.0.0')."),
    snapshot_timestamp: z
      .string()
      .datetime({ offset: true })
      .describe('ISO 8601 timestamp when snapshot was captured.'),
    interrupt_reason: z
      .string()
      .describe('Reason for interruption (manual, error, timeout, etc.).'),
    resumable: z
      .boolean()
      .describe(
        'Whether this snapshot can be safely resumed. False if pipeline state is inconsistent.'
      ),
    pipeline_topology_hash: z
      .string()
      .describe(
        'Hash of pipeline component graph structure. Used to validate compatibility on resume.'
      ),
    last_completed_component: z
      .union([
        z
          .string()
          .describe(
            'Name of the last component that completed successfully before interruption.'
          ),
        z
          .null()
          .describe(
            'Name of the last component that completed successfully before interruption.'
          )
      ])
      .describe(
        'Name of the last component that completed successfully before interruption.'
      )
      .optional(),
    haystack_native_snapshot: z
      .union([
        z
          .object({})
          .catchall(z.any())
          .describe(
            'Native Haystack pipeline snapshot object (serialized). This is the source of truth for resume operations. Contains: pipeline_state, break_point, agent_snapshot, timestamp, original_input_data, ordered_component_names, include_outputs_from. See Haystack v2.2+ PipelineSnapshot for structure.'
          ),
        z
          .null()
          .describe(
            'Native Haystack pipeline snapshot object (serialized). This is the source of truth for resume operations. Contains: pipeline_state, break_point, agent_snapshot, timestamp, original_input_data, ordered_component_names, include_outputs_from. See Haystack v2.2+ PipelineSnapshot for structure.'
          )
      ])
      .describe(
        'Native Haystack pipeline snapshot object (serialized). This is the source of truth for resume operations. Contains: pipeline_state, break_point, agent_snapshot, timestamp, original_input_data, ordered_component_names, include_outputs_from. See Haystack v2.2+ PipelineSnapshot for structure.'
      )
      .optional(),
    completed_components: z
      .array(z.string())
      .describe(
        'Ordered list of component names that completed successfully. Human-readable field for observability - use haystack_native_snapshot for resume operations.'
      ),
    component_outputs: z
      .object({})
      .catchall(z.any())
      .describe(
        'Map of component names to their output data (from span tags). May be incomplete - human-readable field for debugging. Use haystack_native_snapshot for resume operations.'
      ),
    pipeline_inputs: z
      .object({})
      .catchall(z.any())
      .describe(
        'Original inputs passed to the pipeline run. Required for resume.'
      ),
    metadata: z
      .object({
        nodes_completed: z
          .number()
          .int()
          .gte(0)
          .describe(
            'Number of components/nodes completed before interruption.'
          ),
        total_nodes: z
          .number()
          .int()
          .gte(0)
          .describe('Total number of components in the pipeline.'),
        data_size_bytes: z
          .number()
          .int()
          .gte(0)
          .describe('Approximate size of snapshot data in bytes.')
          .optional(),
        compressed: z
          .boolean()
          .describe('Whether component_outputs are compressed.')
          .optional()
      })
      .describe('Additional metadata for resume context.'),
    resume_attempts: z
      .number()
      .int()
      .gte(0)
      .describe('Number of times resume has been attempted for this snapshot.')
      .default(0),
    last_resume_attempt: z
      .union([
        z
          .string()
          .datetime({ offset: true })
          .describe('ISO 8601 timestamp of most recent resume attempt.'),
        z.null().describe('ISO 8601 timestamp of most recent resume attempt.')
      ])
      .describe('ISO 8601 timestamp of most recent resume attempt.')
      .optional(),
    expires_at: z
      .string()
      .datetime({ offset: true })
      .describe(
        'ISO 8601 timestamp when this snapshot should be deleted. Default 7 days from creation.'
      )
  })
  .describe(
    'Snapshot of a pipeline execution state for resume capability. Captured when execution is interrupted or at checkpoints.'
  )
