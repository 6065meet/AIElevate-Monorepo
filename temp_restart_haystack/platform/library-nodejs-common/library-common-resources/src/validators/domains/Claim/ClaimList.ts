import { z } from 'zod'
import { DateRangeSchema } from '../../utils/dates'
import { createOffsetPaginationListParamsSchema } from '../Common/entities/listParams'
import {
  buildEnumSchema,
  extractFilterableFields,
  extractSortableFields
} from '../Common/entities/listParams/filter'
import { createListParamsSearchResultsOutputSchema } from '../Common/entities/listParams/results'
import { SortOrderEnumSchema } from '../Common/entities/sort'
import { ClaimSummarySchema } from './entities'

export const ClaimsSortFieldEnumSchema = z.enum([
  'id',
  'encounterId',
  'patientName',
  'patientId',
  'payer',
  'potentialAmount',
  'lastUpdated',
  'claimStatus'
])

export const ClaimsSortOrderEnumSchema = SortOrderEnumSchema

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
    field: ClaimRangeFilterFieldEnumSchema,
    gte_value: z.coerce.number().optional(),
    lte_value: z.coerce.number().optional()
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

/**
 * List Params
 */

export const ClaimFieldsMetadata = {
  accounts_receivable: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'accountsReceivable'
  },
  created_at: {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'createdAt'
  },
  created_at_dt: {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'createdAtDt'
  },
  'encounter.id': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'encounterId'
  },
  'encounter.checkin': {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'encounterCheckin'
  },
  'encounter.checkout': {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'encounterCheckout'
  },
  id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'id'
  },
  organization_id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'organizationId'
  },
  'patient.id': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'patientId'
  },
  'patient.firstname': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'patientFirstname'
  },
  'patient.lastname': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'patientLastname'
  },
  'patient.middlename': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'patientMiddlename'
  },
  'patient.birthdate': {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'patientBirthdate'
  },
  'patient.sex': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'patientSex'
  },
  'patient.address': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'patientAddress'
  },
  'patient.city': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'patientCity'
  },
  'patient.country': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'patientCountry'
  },
  'payer.id': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'payerId'
  },
  'payer.name': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'payerName'
  },
  potential_revenue_rate: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'potentialRevenueRate'
  },
  'provider.firstname': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'providerFirstname'
  },
  'provider.lastname': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'providerLastname'
  },
  'provider.middlename': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'providerMiddlename'
  },
  'provider.npi': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'providerNpi'
  },
  'recommendation.confidence_score': {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'recommendationConfidenceScore'
  },
  'recommendation.created_at': {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'recommendationCreatedAt'
  },
  'recommendation.summary': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'recommendationSummary'
  },
  'recommendation.x12_837': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'recommendationX12837'
  },
  'recommendation.analysis.instructions': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'recommendationAnalysisInstructions'
  },
  'recommendation.analysis.rationale': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'recommendationAnalysisRationale'
  },
  revenue_recollection_rate: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'revenueRecollectionRate'
  },
  'service_totals.allowed_amount': {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'serviceTotalsAllowedAmount'
  },
  'service_totals.billed_amount': {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'serviceTotalsBilledAmount'
  },
  'service_totals.denied_amount': {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'serviceTotalsDeniedAmount'
  },
  'service_totals.paid_amount': {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'serviceTotalsPaidAmount'
  },
  'service_totals.potential_amount': {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'serviceTotalsPotentialAmount'
  },
  source_claim_guid: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'sourceClaimGuid'
  },
  source_created_at: {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'sourceCreatedAt'
  },
  source_modified_at: {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'sourceModifiedAt'
  },
  status: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'status'
  },
  summary: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'summary'
  },
  updated_at: {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'updatedAt'
  },
  updated_at_dt: {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'updatedAtDt'
  },
  write_off_ratio: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'writeOffRatio'
  }
} as const

export const ClaimFieldsMetadataFilterFieldsEnumSchema = buildEnumSchema(
  extractFilterableFields(ClaimFieldsMetadata)
)

export const ClaimFieldsMetadataSortFieldsEnumSchema = buildEnumSchema(
  extractSortableFields(ClaimFieldsMetadata)
)

export const ClaimGetListParamsSchema = createOffsetPaginationListParamsSchema({
  FilterFieldsEnumSchema: ClaimFieldsMetadataFilterFieldsEnumSchema,
  SortFieldsEnumSchema: ClaimFieldsMetadataSortFieldsEnumSchema,
  fieldsMetadata: ClaimFieldsMetadata
})

export const ClaimGetListResponseSchema =
  createListParamsSearchResultsOutputSchema({
    DataItemSchema: ClaimSummarySchema,
    FilterFieldsEnumSchema: ClaimFieldsMetadataFilterFieldsEnumSchema,
    SortFieldsEnumSchema: ClaimFieldsMetadataSortFieldsEnumSchema
  })
