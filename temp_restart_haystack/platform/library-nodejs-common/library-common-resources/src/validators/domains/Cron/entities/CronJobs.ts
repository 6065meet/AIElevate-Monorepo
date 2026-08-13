import z from 'zod'

/**
 * Common IANA timezone identifiers
 */
export const TimezoneEnum = z.enum([
  'UTC',
  // US Timezones
  'America/New_York', // Eastern Time
  'America/Chicago', // Central Time
  'America/Denver', // Mountain Time
  'America/Los_Angeles', // Pacific Time
  'America/Phoenix', // Arizona (no DST)
  'America/Anchorage', // Alaska Time
  'Pacific/Honolulu', // Hawaii Time
  // Canada
  'America/Toronto', // Eastern Time (Canada)
  'America/Vancouver', // Pacific Time (Canada)
  // Europe
  'Europe/London', // GMT/BST
  'Europe/Paris', // Central European Time
  'Europe/Berlin', // Central European Time
  'Europe/Amsterdam', // Central European Time
  // Asia
  'Asia/Tokyo', // Japan Time
  'Asia/Shanghai', // China Time
  'Asia/Kolkata', // India Standard Time
  'Asia/Dubai', // Gulf Standard Time
  'Asia/Singapore', // Singapore Time
  // Australia
  'Australia/Sydney', // Australian Eastern Time
  'Australia/Melbourne', // Australian Eastern Time
  // South America
  'America/Sao_Paulo', // Brazil Time
  // Pacific
  'Pacific/Auckland' // New Zealand Time
])

/**
 * Zod schema for cron job definition
 */
export const CronJobDefinitionSchema = z.object({
  jobId: z.string().describe('Unique identifier for the cron job'),
  name: z.string().describe('Human-readable name for the cron job'),
  cronExpression: z
    .string()
    .describe('Cron expression defining the job schedule'),
  enabled: z.boolean().describe('Indicates if the cron job is enabled'),
  timezone: TimezoneEnum,
  handler: z
    .custom<() => Promise<void> | void>(val => typeof val === 'function')
    .describe('Function to be executed when the cron job runs'),
  description: z
    .string()
    .optional()
    .describe('Optional description of the cron job')
})

/**
 * Zod schema for job execution metadata
 */
export const CronJobExecutionSchema = z.object({
  service: z
    .string()
    .describe(
      'Service identifier (e.g., "service-ux-api-webapp", "service-ux-report-generator")'
    ),
  jobId: z.string().describe('Unique identifier for the cron job'),
  jobName: z.string().describe('Human-readable name for the cron job'),
  startedAt: z
    .string()
    .datetime()
    .describe('Timestamp when the job execution started'),
  completedAt: z
    .string()
    .datetime()
    .optional()
    .describe('Timestamp when the job execution completed'),
  status: z
    .enum(['running', 'success', 'failed'])
    .describe('Current status of the job execution'),
  error: z
    .string()
    .optional()
    .describe('Error message if the job execution failed'),
  durationMs: z
    .number()
    .optional()
    .describe('Duration of the job execution in milliseconds'),
  executionCount: z
    .number()
    .describe('Number of times the job has been executed')
})

/**
 * Zod schema for job schedule configuration
 */
export const CronJobScheduleSchema = z.object({
  service: z
    .string()
    .describe(
      'Service identifier (e.g., "service-ux-api-webapp", "service-ux-report-generator")'
    ),
  jobId: z.string().describe('Unique identifier for the cron job'),
  name: z.string().describe('Human-readable name for the cron job'),
  cronExpression: z
    .string()
    .describe('Cron expression defining the job schedule'),
  enabled: z.boolean().describe('Indicates if the cron job is enabled'),
  timezone: TimezoneEnum,
  description: z
    .string()
    .optional()
    .describe('Optional description of the cron job'),
  lastRunAt: z
    .string()
    .datetime()
    .optional()
    .describe('Timestamp of the last successful run'),
  nextRunAt: z
    .string()
    .datetime()
    .optional()
    .describe('Timestamp of the next scheduled run'),
  totalExecutions: z
    .number()
    .describe('Total number of times the job has been executed'),
  createdAt: z
    .string()
    .datetime()
    .describe('Timestamp when the job schedule was created'),
  updatedAt: z
    .string()
    .datetime()
    .describe('Timestamp when the cron job was last updated')
})

/**
 * Zod schema for running a cron job by ID (route path params)
 */
export const CronJobRunParamsSchema = z.object({
  jobId: z.string().min(1).describe('Cron job identifier')
})

/**
 * Zod schema for cron job status used in listing endpoint responses
 */
export const CronJobStatusSchema = z.object({
  jobId: z.string().describe('Unique identifier for the cron job'),
  name: z.string().describe('Human-readable cron job name'),
  enabled: z.boolean().describe('Indicates if the cron job is enabled'),
  running: z
    .boolean()
    .describe('Indicates if the cron job is currently running'),
  cronExpression: z
    .string()
    .describe('Cron expression defining the job schedule')
})

/**
 * Zod schema for listing cron jobs response
 */
export const CronJobsGetResponseSchema = z.array(CronJobStatusSchema)

/**
 * Zod schema for running a cron job response
 */
export const CronJobRunResponseSchema = z.object({
  message: z.string().describe('Success message'),
  jobId: z.string().describe('Cron job identifier'),
  name: z.string().describe('Human-readable cron job name'),
  triggeredAt: z
    .string()
    .datetime()
    .describe('Timestamp when execution was triggered')
})
