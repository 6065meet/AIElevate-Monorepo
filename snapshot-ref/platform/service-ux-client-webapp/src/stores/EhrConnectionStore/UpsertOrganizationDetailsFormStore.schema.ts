import { z } from 'zod'
import { OrganizationUpdateRequestSchema } from '@/library-common-resources/validators/domains/Organization/OrganizationUpdate'

/**
 * Helper to add trimmed validation to backend string schemas
 * Only adds check that trimmed length > 0 (prevents whitespace-only values)
 * Uses custom error code 'whitespace_only' for specific translation
 *
 * Note: Only applies when value has content (length > 0) but is all whitespace.
 * Empty values (length === 0) are handled by backend schema's required validation.
 */
const withTrimCheck = <T extends z.ZodString>(schema: T) =>
  schema.superRefine((val, ctx) => {
    if (val.length > 0 && val.trim().length === 0) {
      ctx.addIssue({
        code: 'custom',
        params: { code: 'whitespace_only' }
      })
    }
  })

// Get backend schema shape from the base organization summary schema
// Note: OrganizationUpdateRequestSchema fields are all optional (from .partial())
const backendShape = OrganizationUpdateRequestSchema.shape

/**
 * Zod schema for organization details form validation
 * Derived from middleware OrganizationUpdateRequestSchema
 *
 * Only enhancements:
 * - Adds trimmed validation to required string fields
 * - Trims whitespace from optional description before sending
 * - Makes fields required for form (they are optional in update request)
 */
export const OrganizationDetailsFormSchema = z.object({
  // Make required for form and add trimmed validation
  name: z
    .string()
    .min(1, 'Name is required')
    .superRefine((val, ctx) => {
      if (val.length > 0 && val.trim().length === 0) {
        ctx.addIssue({
          code: 'custom',
          params: { code: 'whitespace_only' }
        })
      }
    }),

  // Optional field with transform to trim whitespace
  description: z
    .string()
    .optional()
    .transform(val => (val ? val.trim() : val)),

  // Make required for form and add trimmed validation
  ehrVendorId: z
    .string()
    .min(1, 'EHR Vendor is required')
    .superRefine((val, ctx) => {
      if (val.length > 0 && val.trim().length === 0) {
        ctx.addIssue({
          code: 'custom',
          params: { code: 'whitespace_only' }
        })
      }
    }),

  // Make required for form and add minimum validation to ensure at least one admin
  administrators: z
    .array(z.string())
    .min(1, 'At least one administrator is required'),

  // Use frequency enum from backend connection schema
  frequency: z.enum(['hourly', 'daily', 'every 12 hours'])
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
