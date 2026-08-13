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
        'ISO date and time (with timezone offset) when the scheduler should start executing.'
      ),
    timezone: z
      .string()
      .describe(
        "IANA timezone name (e.g. 'America/New_York') in which the scheduler's local time is expressed. Used to evaluate the crontab correctly across DST transitions."
      )
      .optional(),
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
    custom_interval: z
      .number()
      .int()
      .gte(1)
      .describe(
        "Interval multiplier for custom frequency schedules. For example, custom_interval=8 with custom_unit='week' means 'every 8 weeks'. Defaults to 1 if not specified. Only applicable when frequency is 'custom'."
      )
      .optional(),
    custom_unit: z
      .enum(['week', 'month'])
      .describe(
        "Time unit for custom frequency schedules. Used in combination with custom_interval. 'week' is used with custom_days, 'month' is used with custom_monthly_pattern. Only applicable when frequency is 'custom'."
      )
      .optional(),
    status: z
      .enum(['active', 'inactive', 'error'])
      .describe(
        "Current status of the scheduler. Only 'active' or 'inactive' are selectable in the UI."
      ),
    preview: z
      .boolean()
      .describe(
        'Marks scheduler records created for preview flows so they can be excluded from standard scheduler lists and cleaned up separately.'
      )
      .optional(),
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
      .optional(),
    last_delivery_status: z
      .enum(['success', 'failure', 'partial_success'])
      .describe(
        "Outcome of the most recent delivery attempt. 'partial_success' means at least one recipient succeeded and at least one failed."
      )
      .optional(),
    last_delivery_at: z
      .string()
      .datetime({ offset: true })
      .describe('ISO date and time when the last delivery was attempted.')
      .optional(),
    last_delivery_error: z
      .union([
        z
          .string()
          .describe(
            'Details of any failed recipients from the last delivery attempt.'
          ),
        z
          .null()
          .describe(
            'Details of any failed recipients from the last delivery attempt.'
          )
      ])
      .describe(
        'Details of any failed recipients from the last delivery attempt.'
      )
      .optional(),
    organization_ids: z
      .array(z.string())
      .describe(
        'List of organization IDs this schedule is associated with. When empty or omitted, the schedule applies to all organizations.'
      )
      .optional(),
    report_date_params: z
      .object({
        report_start_date: z
          .string()
          .datetime({ offset: true })
          .describe('Start date of the report period (YYYY-MM-DD).')
          .optional(),
        report_end_date: z
          .string()
          .datetime({ offset: true })
          .describe('End date of the report period (YYYY-MM-DD).')
          .optional(),
        comparison_start_date: z
          .string()
          .datetime({ offset: true })
          .describe('Start date of the comparison period (YYYY-MM-DD).')
          .optional(),
        comparison_end_date: z
          .string()
          .datetime({ offset: true })
          .describe('End date of the comparison period (YYYY-MM-DD).')
          .optional()
      })
      .describe(
        'Date parameters used to build digest widgets and report payloads.'
      )
      .optional(),
    last_report_results: z
      .object({
        report_id: z
          .string()
          .describe('ID of the generated report document.')
          .optional(),
        status: z
          .enum(['success', 'failure', 'partial_success'])
          .describe('Delivery status of the latest report execution.')
          .optional(),
        date_sent: z
          .string()
          .datetime({ offset: true })
          .describe('Timestamp when the report send attempt completed.')
          .optional(),
        successful_email: z
          .array(z.string().email())
          .describe(
            'Recipients that successfully received the last report email.'
          )
          .optional(),
        failed_email: z
          .array(z.string().email())
          .describe('Recipients that failed to receive the last report email.')
          .optional()
      })
      .describe(
        'Summary of the most recent report execution attempt for this scheduler.'
      )
      .optional(),
    last_report_id: z
      .string()
      .describe(
        'ID of the most recently generated email_digest_reports document for this scheduler.'
      )
      .optional()
  })
  .describe(
    'Configuration for a scheduled report delivery, defining frequency, recipients, execution parameters, and delivery observability.'
  )
