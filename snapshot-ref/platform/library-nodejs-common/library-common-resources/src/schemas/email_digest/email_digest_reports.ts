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
    email_sent_at: z
      .string()
      .datetime({ offset: true })
      .describe('Timestamp when the email was sent to recipients.')
      .optional()
  })
  .describe(
    'A generated report occurrence from a scheduled email digest, including metadata and delivery information.'
  )
