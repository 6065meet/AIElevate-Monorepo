/**
 * Generated Zod validator for truepay/truepay_contract.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const truepayContract = z
  .object({
    id: z.string().describe('Internal identifier for this contract record.'),
    contract_name: z
      .string()
      .describe("Human-readable contract name (e.g., 'Contract XYZ')."),
    organization_ids: z
      .array(z.string())
      .describe(
        'Organizations (facilities, locations, practices) that this contract applies to.'
      )
      .optional(),
    effective_date_start: z
      .string()
      .datetime({ offset: true })
      .describe('Contract effective start date.'),
    effective_date_end: z
      .string()
      .datetime({ offset: true })
      .describe('Contract effective end date.'),
    payer_id: z
      .string()
      .describe('CMS: Payer identifier for this negotiated rate line.'),
    payer_name: z
      .string()
      .describe(
        'Denormalized payer display name resolved from payer_id for search and UI convenience.'
      )
      .optional(),
    organization_names: z
      .array(z.string())
      .describe(
        'Denormalized organization display names resolved from organization_ids in the same order.'
      )
      .optional(),
    status: z
      .enum([
        'created',
        'uploading',
        'uploading-error',
        'processing',
        'processing-error',
        'draft',
        'expired',
        'active',
        'inactive'
      ])
      .describe('Internal lifecycle status of the contract.'),
    status_updated_at: z
      .string()
      .datetime({ offset: true })
      .describe('ISO timestamp when status was last updated.')
      .optional(),
    cms: z
      .object({
        hospital_name: z.string().describe('CMS: Hospital name.'),
        hospital_address: z.string().describe('CMS: Hospital address.'),
        hospital_location: z
          .string()
          .describe('CMS: Hospital location (e.g., city, state, campus).'),
        last_updated_on: z
          .string()
          .datetime({ offset: true })
          .describe(
            'CMS: Date on which the machine-readable file was most recently updated.'
          ),
        version: z
          .string()
          .describe('CMS: Version identifier of this machine-readable file.'),
        license_information: z
          .object({
            license_number: z
              .string()
              .describe('License number of the hospital or facility.')
              .optional(),
            state: z
              .string()
              .describe(
                'Two-letter state code in which the license is issued (CMS enum).'
              )
          })
          .describe('CMS: License information for the hospital.')
      })
      .describe(
        'CMS-required hospital-level header fields for price transparency.'
      )
      .optional()
  })
  .describe(
    'Payer contract record with CMS price-transparency header metadata.'
  )
