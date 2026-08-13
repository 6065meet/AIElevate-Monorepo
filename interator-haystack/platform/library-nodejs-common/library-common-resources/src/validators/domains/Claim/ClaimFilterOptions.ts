import { z } from 'zod'
import { ClaimTermsFilterFieldEnumSchema } from './ClaimList'

// Filter field enum for claims autocomplete
export const ClaimFilterFieldEnumSchema = ClaimTermsFilterFieldEnumSchema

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
