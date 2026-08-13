/**
 * Generated Zod validator for ux_api_cron/ux_api_cron_job_schedules.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const uxApiCronJobSchedules = z
  .object({
    service: z
      .string()
      .describe(
        "Service identifier (e.g., 'service-ux-api-webapp', 'service-ux-report-generator')"
      ),
    jobId: z
      .string()
      .describe('Unique identifier for the cron job within the service'),
    name: z.string().describe('Human-readable name for the job'),
    cronExpression: z
      .string()
      .describe(
        "Cron expression defining the schedule (e.g., '0 0 * * *' for daily at midnight)"
      ),
    enabled: z.boolean().describe('Whether the job is currently enabled'),
    timezone: z
      .string()
      .describe("IANA timezone identifier (e.g., 'America/New_York')"),
    description: z
      .string()
      .describe("Optional detailed description of the job's purpose")
      .optional(),
    lastRunAt: z
      .string()
      .datetime({ offset: true })
      .describe('ISO 8601 timestamp of the last execution')
      .optional(),
    nextRunAt: z
      .string()
      .datetime({ offset: true })
      .describe('ISO 8601 timestamp of the next scheduled execution')
      .optional(),
    totalExecutions: z
      .number()
      .int()
      .gte(0)
      .describe('Total number of executions since creation'),
    createdAt: z
      .string()
      .datetime({ offset: true })
      .describe('ISO 8601 timestamp when the job was first registered'),
    updatedAt: z
      .string()
      .datetime({ offset: true })
      .describe('ISO 8601 timestamp when the job definition was last modified')
      .optional()
  })
  .describe(
    'Configuration and metadata for scheduled cron jobs. Tracks job definition, scheduling, and execution statistics.'
  )
