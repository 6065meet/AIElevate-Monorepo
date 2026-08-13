/**
 * Generated Zod validator for ux_api_cron/ux_api_cron_job_executions.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const uxApiCronJobExecutions = z
  .object({
    service: z
      .string()
      .describe(
        "Service identifier (e.g., 'service-ux-api-webapp', 'service-ux-report-generator')"
      ),
    jobId: z.string().describe('Identifier of the job that was executed'),
    jobName: z.string().describe('Human-readable name of the job'),
    startedAt: z
      .string()
      .datetime({ offset: true })
      .describe('ISO 8601 timestamp when execution started'),
    completedAt: z
      .string()
      .datetime({ offset: true })
      .describe('ISO 8601 timestamp when execution completed')
      .optional(),
    status: z
      .enum(['running', 'success', 'failed'])
      .describe('Current execution status'),
    durationMs: z
      .number()
      .int()
      .gte(0)
      .describe('Execution duration in milliseconds')
      .optional(),
    error: z.string().describe('Error message if execution failed').optional(),
    executionCount: z
      .number()
      .int()
      .gte(1)
      .describe('Sequential execution number for this job')
  })
  .describe(
    'Individual execution record for a cron job. Tracks execution status, timing, and error information.'
  )
