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
      .enum(['daily', 'weekly', 'monthly', 'quarterly'])
      .describe('Frequency at which the report should be generated and sent.'),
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
