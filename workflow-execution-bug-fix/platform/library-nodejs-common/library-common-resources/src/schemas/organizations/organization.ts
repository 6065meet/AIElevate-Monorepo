/**
 * Generated Zod validator for organizations/organization.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { connection } from '../connections/connection'

export const organization = z
  .object({
    id: z.string().describe('Unique identifier for the organization'),
    name: z
      .string()
      .describe('Display name of the organization.')
      .default('organization_name'),
    description: z
      .string()
      .describe('Human-readable description of the organization.')
      .default(''),
    frequency: connection.shape.frequency,
    connection_id: z
      .string()
      .describe(
        'Identifier for the connection configuration used by this organization.'
      )
      .default('connection_id'),
    ehr_vendor_id: z
      .string()
      .describe(
        'Identifier of the Electronic Health Record (EHR) vendor used by this organization.'
      )
      .default('ehr_vendor_id'),
    administrators: z
      .array(z.string())
      .describe('List of administrator identifiers for this organization.')
      .default(['admin_id']),
    updated_at: z
      .string()
      .datetime({ offset: true })
      .describe(
        'Timestamp of the most recent update to this organization record.'
      )
      .default('1970-01-01T00:00:00+00:00'),
    created_at: z
      .string()
      .datetime({ offset: true })
      .describe('Timestamp when this organization record was created.')
      .default('1970-01-01T00:00:00+00:00'),
    status: z
      .enum(['healthy', 'disabled', 'error', 'unknown'])
      .describe('Current operational status of the organization.')
      .default('unknown'),
    notes: z
      .boolean()
      .describe('Whether notes functionality is enabled for this organization.')
      .default(false),
    frequency_start_time: z
      .string()
      .describe('Time in which check for claims should happen.')
      .default('00:00:00')
  })
  .describe(
    'Organization configuration and settings for healthcare providers and practice management.'
  )
