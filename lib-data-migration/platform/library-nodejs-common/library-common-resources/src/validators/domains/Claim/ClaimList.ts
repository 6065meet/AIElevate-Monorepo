import { z } from 'zod'
import { DateRangeSchema } from '../../utils/dates'
import { ClaimSummarySchema } from './entities'

export const ClaimsSortFieldEnumSchema = z.enum([
  'id',
  'encounterId',
  'patientName',
  'patientId',
  'payer',
  'potentialAmount',
  'lastUpdated',
  'claimStatus',
  'allowedAmount',
  'billedAmount',
  'paidAmount',
  'deniedAmount'
])

export const ClaimsSortOrderEnumSchema = z.enum(['asc', 'desc'])

export const ClaimTermsFilterFieldEnumSchema = z.enum([
  'patientName',
  'payer',
  'claimStatus',
  'patientId',
  'id',
  'encounterId',
  'denialCodes'
])

export const ClaimRangeFilterFieldEnumSchema = z.enum(['potentialAmount'])

// Claim filter discriminatory union
export const ClaimTermsFilterSchema = z
  .object({
    type: z.literal('TERMS'),
    field: ClaimTermsFilterFieldEnumSchema,
    values: z.array(z.string())
  })
  .describe('ClaimTermsFilterSchema')

export const ClaimRangeFilterSchema = z
  .object({
    type: z.literal('RANGE'),
    field: ClaimsSortFieldEnumSchema,
    gte_value: z.union([z.string(), z.number()]).optional(),
    lte_value: z.union([z.string(), z.number()]).optional()
  })
  .describe('ClaimRangeFilterSchema')

export const ClaimFilterSchema = z.discriminatedUnion('type', [
  ClaimTermsFilterSchema,
  ClaimRangeFilterSchema
])

// Request/response schemas for the Claims API
export const ClaimListRequestSchema = z
  .object({
    pageSize: z.number().int().positive().max(1000).default(50).optional(),
    search: z.string().optional(),
    sort: z
      .object({
        field: ClaimsSortFieldEnumSchema,
        order: ClaimsSortOrderEnumSchema.default('asc').optional()
      })
      .optional(),
    searchAfter: z.array(z.union([z.string(), z.number()])).optional(),
    organizationIds: z.array(z.string()).optional(),
    dateRange: DateRangeSchema.optional(),
    claimFilters: z.array(ClaimFilterSchema).optional()
  })
  .describe('ClaimListRequestSchema')

export const ClaimListResponseSchema = z
  .object({
    totals: z.object({
      count: z.number().int().nonnegative()
    }),
    docs: z.array(ClaimSummarySchema),
    searchAfter: z.array(z.union([z.string(), z.number()])).optional()
  })
  .describe('ClaimListResponseSchema')
