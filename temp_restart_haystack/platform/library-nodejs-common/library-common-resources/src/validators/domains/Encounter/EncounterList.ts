import { z } from 'zod'
import { Schemas } from '../../../schemas'
import { createOffsetPaginationListParamsSchema } from '../Common/entities/listParams'
import {
  extractFilterableFields,
  extractSortableFields
} from '../Common/entities/listParams/filter'
import { createListParamsSearchResultsOutputSchema } from '../Common/entities/listParams/results'

export const EncounterStatusSchema = z.enum([
  'created',
  'approved',
  'submitted',
  'denied',
  'mixed'
])

export const EncounterListItemSchema = z
  .object({
    id: Schemas.validators.claimEncounters.shape.id,
    payer: Schemas.validators.claimEncounters.shape.payer,
    dateOfService: Schemas.validators.claimEncounters.shape.checkin.unwrap(),
    daysUntilDue: z.number().int(),
    potentialAmount:
      Schemas.validators.claimEncounters.shape.service_totals.shape.potential_amount.unwrap(),
    lastUpdated: Schemas.validators.claimEncounters.shape.updated_at,
    deniedServicesCount: z.number().int().nonnegative(),
    servicesCount: Schemas.validators.claimEncounters.shape.service_count,
    status: EncounterStatusSchema,
    patientId: Schemas.validators.claimEncounters.shape.patient.shape.id
  })
  .describe('EncounterListItemSchema')

export const EncounterFieldsMetadata = {
  id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'encounterId'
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
  checkin: {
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
  'service_totals.potential_amount': {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'potentialAmount'
  },
  updated_at: {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'lastUpdated'
  },
  denied_services_count: {
    type: 'float',
    filterable: false,
    sortable: false,
    columnId: 'deniedServicesCount'
  },
  service_count: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'servicesCount'
  },
  claim_status: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'status'
  },
  'patient.id': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'patientId'
  }
} as const

export const EncounterFilterFieldsEnumSchema = z.enum(
  extractFilterableFields(EncounterFieldsMetadata)
)

export const EncounterSortFieldsEnumSchema = z.enum(
  extractSortableFields(EncounterFieldsMetadata)
)

export const EncounterGetListParamsSchema =
  createOffsetPaginationListParamsSchema({
    FilterFieldsEnumSchema: EncounterFilterFieldsEnumSchema,
    SortFieldsEnumSchema: EncounterSortFieldsEnumSchema,
    fieldsMetadata: EncounterFieldsMetadata
  })

export const EncounterGetListResponseSchema =
  createListParamsSearchResultsOutputSchema({
    DataItemSchema: EncounterListItemSchema,
    FilterFieldsEnumSchema: EncounterFilterFieldsEnumSchema,
    SortFieldsEnumSchema: EncounterSortFieldsEnumSchema
  })

export const EncounterGetRequestSchema = z.object({
  encounterId: z.string()
})

export const EncounterGetResponseSchema = EncounterListItemSchema
