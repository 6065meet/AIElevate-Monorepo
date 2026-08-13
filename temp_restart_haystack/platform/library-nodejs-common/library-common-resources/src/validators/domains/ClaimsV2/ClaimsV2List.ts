import { z } from 'zod'
import {
  ClaimGetRequestSchema,
  ClaimGetResponseSchema
} from '../Claim/ClaimGet'
import { createOffsetPaginationListParamsSchema } from '../Common/entities/listParams'
import {
  extractFilterableFields,
  extractSortableFields
} from '../Common/entities/listParams/filter'
import { createListParamsSearchResultsOutputSchema } from '../Common/entities/listParams/results'

export const ClaimsV2AppealStatusSchema = z.enum([
  'created',
  'approved',
  'submitted',
  'denied'
])

export const ClaimsV2ListItemSchema = z
  .object({
    id: z.string(),
    payer: z.object({
      id: z.string(),
      name: z.string()
    }),
    dateOfService: z.string(),
    daysUntilDue: z.number().int(),
    potentialAmount: z.number(),
    appealStatus: ClaimsV2AppealStatusSchema,
    deniedServicesCount: z.number().int().nonnegative(),
    servicesCount: z.number().int().nonnegative(),
    lastUpdated: z.string(),
    patient: z.object({
      id: z.string(),
      name: z.string()
    })
  })
  .describe('ClaimsV2ListItemSchema')

export const ClaimsV2FieldsMetadata = {
  id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'id'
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
  date_of_service: {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'dateOfService'
  },
  days_until_due: {
    type: 'float',
    filterable: false,
    sortable: false,
    columnId: 'daysUntilDue'
  },
  potential_amount: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'potentialAmount'
  },
  appeal_status: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'appealStatus'
  },
  denied_services_count: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'deniedServicesCount'
  },
  services_count: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'servicesCount'
  },
  updated_at: {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'lastUpdated'
  },
  'patient.id': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'patientId'
  },
  'patient.name': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'patientName'
  }
} as const

export const ClaimsV2FilterFieldsEnumSchema = z.enum(
  extractFilterableFields(ClaimsV2FieldsMetadata)
)

export const ClaimsV2SortFieldsEnumSchema = z.enum(
  extractSortableFields(ClaimsV2FieldsMetadata)
)

export const ClaimsV2GetListParamsSchema =
  createOffsetPaginationListParamsSchema({
    FilterFieldsEnumSchema: ClaimsV2FilterFieldsEnumSchema,
    SortFieldsEnumSchema: ClaimsV2SortFieldsEnumSchema,
    fieldsMetadata: ClaimsV2FieldsMetadata
  })

export const ClaimsV2GetListResponseSchema =
  createListParamsSearchResultsOutputSchema({
    DataItemSchema: ClaimsV2ListItemSchema,
    FilterFieldsEnumSchema: ClaimsV2FilterFieldsEnumSchema,
    SortFieldsEnumSchema: ClaimsV2SortFieldsEnumSchema
  })

export const ClaimsV2GetRequestSchema = ClaimGetRequestSchema
export const ClaimsV2GetResponseSchema = ClaimGetResponseSchema
