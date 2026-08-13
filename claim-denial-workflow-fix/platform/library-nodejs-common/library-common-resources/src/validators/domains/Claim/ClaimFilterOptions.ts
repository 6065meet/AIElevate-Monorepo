import { z } from 'zod'
import {
  ClaimRangeFilterFieldEnumSchema,
  ClaimTermsFilterFieldEnumSchema
} from './ClaimList'

// Filter field enum for claims autocomplete - combination of both filter types
export const ClaimFilterFieldEnumSchema = z.enum([
  ...ClaimTermsFilterFieldEnumSchema.options,
  ...ClaimRangeFilterFieldEnumSchema.options
])

// Request/response schemas for the Claims Filter API
export const ClaimFilterOptionsRequestSchema = z.object({
  field: ClaimFilterFieldEnumSchema,
  search: z.string().max(100, 'Search term too long').optional(),
  organizationIds: z.array(z.string()).optional(),
  limit: z.number().int().positive().max(500).default(250).optional()
})

export const ClaimFilterOptionsResponseSchema = z.object({
  field: ClaimFilterFieldEnumSchema,
  options: z.array(z.string()) // Remove hardcoded limit, will be controlled by request
})
