/**
 * Generated Zod validator for email_digest/email_digest_schedulers.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const emailDigestSchedulers = z
  .object({
    id: z
      .string()
      .describe('Unique identifier for this scheduler configuration.'),
    title: z.string().describe('Name of the scheduler (for a given report).'),
    email_subject: z.string().describe('Subject line for the report email.'),
    recipients: z
      .array(z.string().email())
      .describe('List of email addresses to receive the scheduled report.'),
    start_on: z
      .string()
      .datetime({ offset: true })
      .describe(
        'ISO date and time (with timezone) when the scheduler should start executing.'
      ),
    frequency: z
      .enum(['daily', 'weekly', 'monthly', 'quarterly', 'yearly', 'custom'])
      .describe('Frequency at which the report should be generated and sent.'),
    custom_days: z
      .array(z.number().int().gte(0).lte(6))
      .describe(
        "Days of the week for custom frequency (0=Sunday, 1=Monday, ..., 6=Saturday). Only used when frequency is 'custom'."
      )
      .optional(),
    custom_monthly_pattern: z
      .enum(['dayOfMonth', 'dayOfWeek'])
      .describe(
        "Pattern for monthly recurrence when frequency is 'custom' with month unit. 'dayOfMonth' means repeat on the same day number each month (e.g., 2nd of every month), 'dayOfWeek' means repeat on the same weekday occurrence (e.g., first Monday of every month)."
      )
      .optional(),
    status: z
      .enum(['active', 'inactive', 'error'])
      .describe(
        "Current status of the scheduler. Only 'active' or 'inactive' are selectable in the UI."
      ),
    crontab: z
      .string()
      .describe(
        'Computed crontab expression according to the schedule configuration.'
      ),
    recipients_count: z
      .number()
      .int()
      .describe('Total number of recipients who will receive the email digest.')
      .optional(),
    next_send_date: z
      .string()
      .datetime({ offset: true })
      .describe(
        'ISO date and time when the next email will be sent based on the crontab schedule.'
      )
      .optional()
  })
  .describe(
    'Configuration for a scheduled report delivery, defining frequency, recipients, and execution parameters.'
  )
