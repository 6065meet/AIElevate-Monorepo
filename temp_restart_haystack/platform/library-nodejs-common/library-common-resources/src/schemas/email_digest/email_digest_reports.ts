/**
 * Generated Zod validator for email_digest/email_digest_reports.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const emailDigestReports = z
  .object({
    id: z
      .string()
      .describe('Internal ES id to identify each report occurrence.'),
    scheduler_id: z
      .string()
      .describe(
        'Foreign key reference to the email_digest_scheduler that generated this report.'
      ),
    title: z
      .string()
      .describe('Title of the report (could include date_start / date_end).'),
    frequency: z
      .enum(['daily', 'weekly', 'monthly', 'quarterly', 'yearly', 'custom'])
      .describe('Scheduler frequency at the time this report was generated.')
      .optional(),
    image_path: z
      .string()
      .describe('Path of the image generated from the UI page.'),
    delete_date: z
      .string()
      .datetime({ offset: true })
      .describe('ISO date - When to delete the report and related image.'),
    access_token: z
      .string()
      .describe('Token for secure public access to the report.'),
    generated_at: z
      .string()
      .datetime({ offset: true })
      .describe('Timestamp when the report was generated.'),
    image_size: z.number().describe('File size of the image in bytes.'),
    image_width: z
      .number()
      .describe('Width of the image in pixels (can help in email layout).'),
    image_height: z
      .number()
      .describe('Height of the image in pixels (can help in email layout).'),
    recipients_sent_to: z
      .array(z.string())
      .describe(
        'List of recipient email addresses to whom the report was sent.'
      ),
    organization_ids: z
      .array(z.string())
      .describe('Organization IDs used to scope the generated report data.')
      .optional(),
    organization_names: z
      .array(z.string())
      .describe(
        'Organization names resolved from organization_ids at report generation time.'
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
    report_data: z
      .object({
        user_activity: z
          .object({})
          .catchall(z.any())
          .describe(
            'Response payload from /email-digest/widgets/user-activity.'
          )
          .optional(),
        top_new_denial_claims: z
          .object({})
          .catchall(z.any())
          .describe(
            'Response payload from /email-digest/widgets/top-new-denial-claims.'
          )
          .optional(),
        last_period_at_a_glance: z
          .object({})
          .catchall(z.any())
          .describe(
            'Response payload from /email-digest/widgets/last-period-at-a-glance.'
          )
          .optional(),
        key_updates_top_claims_resolved: z
          .object({})
          .catchall(z.any())
          .describe(
            'Response payload from /email-digest/widgets/key-updates-top-claims-resolved.'
          )
          .optional(),
        key_updates_top_denial_insights: z
          .object({})
          .catchall(z.any())
          .describe(
            'Response payload from /email-digest/widgets/key-updates-top-denial-insights.'
          )
          .optional(),
        key_updates_policies_changes: z
          .object({})
          .catchall(z.any())
          .describe(
            'Response payload from /email-digest/widgets/key-updates-policies-changes.'
          )
          .optional()
      })
      .describe(
        'Stored widget responses used to render the email digest report without refetching frontend data.'
      )
      .optional(),
    email_sent_at: z
      .string()
      .datetime({ offset: true })
      .describe('Timestamp when the email was sent to recipients.')
      .optional(),
    report_results: z
      .object({
        report_id: z
          .string()
          .describe('ID of the generated report document.')
          .optional(),
        status: z
          .enum(['success', 'failure', 'partial_success'])
          .describe('Delivery status of the report execution.')
          .optional(),
        date_sent: z
          .string()
          .datetime({ offset: true })
          .describe('Timestamp when the report send attempt completed.')
          .optional(),
        successful_email: z
          .array(z.string().email())
          .describe('Recipients that successfully received the report email.')
          .optional(),
        failed_email: z
          .array(z.string().email())
          .describe('Recipients that failed to receive the report email.')
          .optional()
      })
      .describe('Summary of this report delivery attempt.')
      .optional()
  })
  .describe(
    'A generated report occurrence from a scheduled email digest, including metadata and delivery information.'
  )
