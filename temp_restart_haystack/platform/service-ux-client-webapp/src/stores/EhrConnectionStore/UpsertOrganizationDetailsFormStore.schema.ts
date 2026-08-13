import { z } from 'zod'
import { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'

// Use the base (non-partial) schema so field types and future constraints are inherited
const backendShape =
  OrganizationDomain.validators.BaseOrganizationSummarySchema.shape

/**
 * Zod schema for organization details form validation.
 *
 * Pattern applied to all string fields (except password-like fields):
 *   z.string().trim()          — trims before validation; trimmed value is what gets sent
 *   .min(1)                    — required check runs on trimmed value
 *   .pipe(backendShape.field)  — passes through backend schema to inherit any future rules
 *
 * The raw form input is left untouched in the UI until data reloads from the server.
 * safeParse().data (used for API payloads) contains the trimmed values.
 */
export const OrganizationDetailsFormSchema = z.object({
  name: z.string().trim().min(1).pipe(backendShape.name).default(''),

  // Optional — trim before sending; no min(1) since it can be left blank
  description: z
    .string()
    .trim()
    .optional()
    .pipe(backendShape.description)
    .default(''),

  // Maps to ehr_vendor_id in the backend schema
  ehrVendorId: z
    .string()
    .trim()
    .min(1)
    .pipe(backendShape.ehr_vendor_id)
    .default(''),

  // Make required for form; backend has it as optional — unwrap() strips the ZodOptional
  // wrapper so we pipe into just the array constraints, inheriting any future array rules
  administrators: z
    .array(z.string())
    .min(1)
    .pipe(backendShape.administrators.unwrap())
    .default([]),

  // Derives enum values, normalizes case/whitespace, and falls back to 'daily'
  frequency:
    ConnectionDomain.validators.BaseConnectionDataSchema.shape.frequency.default(
      'daily'
    )
})

/**
 * Type inferred from Zod schema
 * Represents the form state structure
 */
export type OrganizationDetailsFormState = z.infer<
  typeof OrganizationDetailsFormSchema
>

/**
 * Union type of all form field keys
 * Provides type-safe field access
 */
export type OrganizationDetailsFormField = keyof OrganizationDetailsFormState
