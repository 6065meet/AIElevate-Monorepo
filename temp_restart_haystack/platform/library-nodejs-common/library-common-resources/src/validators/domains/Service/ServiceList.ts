import { z } from 'zod'
import { Schemas } from '../../../schemas'
import { createOffsetPaginationListParamsSchema } from '../Common/entities/listParams'
import {
  extractFilterableFields,
  extractSortableFields
} from '../Common/entities/listParams/filter'
import { createListParamsSearchResultsOutputSchema } from '../Common/entities/listParams/results'

export const ServiceAppealStatusSchema = z.enum([
  'created',
  'approved',
  'submitted',
  'denied',
  'mixed'
])

export const ServiceListItemSchema = z
  .object({
    id: Schemas.validators.claimServices.shape.id,
    claimId: Schemas.validators.claimServices.shape.claim_id.optional(),
    encounterId: Schemas.validators.claimServices.shape.encounter_id.optional(),
    description:
      Schemas.validators.claimServices.shape.procedure.shape.description.unwrap(),
    procedureCode:
      Schemas.validators.claimServices.shape.procedure.shape.value.optional(),
    procedureType:
      Schemas.validators.claimServices.shape.procedure.shape.type.optional(),
    serviceLine: Schemas.validators.claimServices.shape.procedure.shape.type,
    denialCode:
      Schemas.validators.claimServices.shape.carc_codes.element.nullable(),
    daysUntilDue: z.number().int(),
    billedAmount:
      Schemas.validators.claimServices.shape.payment.shape.billed_amount
        .unwrap()
        .nullable()
        .optional(),
    paidAmount: Schemas.validators.claimServices.shape.payment.shape.paid_amount
      .unwrap()
      .nullable()
      .optional(),
    deniedAmount:
      Schemas.validators.claimServices.shape.payment.shape.denied_amount
        .unwrap()
        .nullable()
        .optional(),
    potentialAmount:
      Schemas.validators.claimServices.shape.recommendation.shape.payment.shape.potential_amount
        .unwrap()
        .nullable(),
    claimStatus: Schemas.validators.claimServices.shape.claim_status.optional(),
    appealStatus: ServiceAppealStatusSchema,
    carcCodes: Schemas.validators.claimServices.shape.carc_codes.optional(),
    rarcCodes: Schemas.validators.claimServices.shape.rarc_codes.optional(),
    serviceStart:
      Schemas.validators.claimServices.shape.dates.shape.start.optional(),
    serviceEnd:
      Schemas.validators.claimServices.shape.dates.shape.end.optional(),
    coverageOutcome:
      Schemas.validators.claimServices.shape.coverage.shape.coverage_outcome.optional(),
    patientId: Schemas.validators.claimServices.shape.patient.shape.id,
    patientName: Schemas.validators.claimServices.shape.patient.shape.firstname,
    payer: Schemas.validators.claimServices.shape.payer
  })
  .describe('ServiceListItemSchema')

export const ServiceFieldsMetadata = {
  id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'id'
  },
  claim_id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'claimId'
  },
  encounter_id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'encounterId'
  },
  'procedure.value': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'procedureCode'
  },
  'procedure.type': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'procedureType'
  },
  'payer.name': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'payer'
  },
  'patient.firstname': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'patientName'
  },
  claim_status: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'claimStatus'
  },
  'payment.billed_amount': {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'billedAmount'
  },
  'payment.paid_amount': {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'paidAmount'
  },
  'payment.denied_amount': {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'deniedAmount'
  },
  days_until_due: {
    type: 'float',
    filterable: false,
    sortable: false,
    columnId: 'daysUntilDue'
  },
  'payment.potential_amount': {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'potentialAmount'
  },
  carc_codes: {
    type: 'keyword',
    filterable: true,
    sortable: false,
    columnId: 'carcCodes'
  },
  rarc_codes: {
    type: 'keyword',
    filterable: true,
    sortable: false,
    columnId: 'rarcCodes'
  },
  'dates.start': {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'serviceStart'
  },
  'dates.end': {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'serviceEnd'
  },
  'coverage.coverage_outcome': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'coverageOutcome'
  }
} as const

export const ServiceFilterFieldsEnumSchema = z.enum(
  extractFilterableFields(ServiceFieldsMetadata)
)

export const ServiceSortFieldsEnumSchema = z.enum(
  extractSortableFields(ServiceFieldsMetadata)
)

export const ServiceGetListParamsSchema =
  createOffsetPaginationListParamsSchema({
    FilterFieldsEnumSchema: ServiceFilterFieldsEnumSchema,
    SortFieldsEnumSchema: ServiceSortFieldsEnumSchema,
    fieldsMetadata: ServiceFieldsMetadata
  })

export const ServiceGetListResponseSchema =
  createListParamsSearchResultsOutputSchema({
    DataItemSchema: ServiceListItemSchema,
    FilterFieldsEnumSchema: ServiceFilterFieldsEnumSchema,
    SortFieldsEnumSchema: ServiceSortFieldsEnumSchema
  })

export const ServiceGetRequestSchema = z.object({
  serviceId: z.string()
})

export const ServiceGetResponseSchema = ServiceListItemSchema
