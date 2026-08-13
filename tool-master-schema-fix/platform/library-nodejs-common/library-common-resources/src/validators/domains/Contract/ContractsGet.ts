import { createOffsetPaginationListParamsSchema } from '../Common/entities/listParams'
import {
  buildEnumSchema,
  extractDistinctableFields,
  extractFilterableFields,
  extractSortableFields
} from '../Common/entities/listParams/filter'
import {
  createListParamsFieldMapping,
  createListParamsSearchResultsOutputSchema
} from '../Common/entities/listParams/results'
import { ContractSchema } from './entities/contracts'

export const ContractFieldsMetadata = {
  contract_name: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'contractName'
  },
  'cms.hospital_name': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'hospitalName'
  },
  'cms.hospital_address': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'hospitalAddress'
  },
  'cms.hospital_location': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'hospitalLocation'
  },
  'cms.license_information.license_number': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'licenseNumber'
  },
  'cms.license_information.state': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'licenseState'
  },
  'cms.version': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'cmsVersion'
  },
  id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'id'
  },
  organization_ids: {
    type: 'keyword',
    filterable: true,
    sortable: false, // FIXME: sorting on array is not working right now
    columnId: 'organizationIds'
  },
  payer_id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'payerId'
  },
  payer_name: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'payerName'
  },
  organization_names: {
    type: 'keyword',
    filterable: true,
    sortable: false,
    columnId: 'organizationNames'
  },
  status: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'status'
  },
  effective_date_start: {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'effectiveDateStart'
  },
  effective_date_end: {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'effectiveDateEnd'
  },
  'cms.last_updated_on': {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'lastUpdatedOn'
  }
} as const

export const ContractFilterFieldsEnumSchema = buildEnumSchema(
  extractFilterableFields(ContractFieldsMetadata)
)
export const ContractSortFieldsEnumSchema = buildEnumSchema(
  extractSortableFields(ContractFieldsMetadata)
)
export const ContractDistinctFieldEnumSchema = buildEnumSchema(
  extractDistinctableFields(ContractFieldsMetadata)
)

// Re-export generated column ID constants
export {
  ContractAllColumnIds,
  ContractFilterableColumnIds,
  ContractSortableColumnIds
} from './ContractsGet.generated'

export const ContractsGetListParamsSchema =
  createOffsetPaginationListParamsSchema({
    FilterFieldsEnumSchema: ContractFilterFieldsEnumSchema,
    SortFieldsEnumSchema: ContractSortFieldsEnumSchema,
    DistinctFieldsEnumSchema: ContractDistinctFieldEnumSchema,
    fieldsMetadata: ContractFieldsMetadata
  })

export const ContractsGetResponseSchema =
  createListParamsSearchResultsOutputSchema({
    DataItemSchema: ContractSchema,
    FilterFieldsEnumSchema: ContractFilterFieldsEnumSchema,
    SortFieldsEnumSchema: ContractSortFieldsEnumSchema,
    fieldsMetadata: ContractFieldsMetadata
  })

/**
 * Schema for a single contract response (TruePay contract without cms object)
 */
export const ContractGetResponseSchema = ContractSchema.omit({
  cms: true
})

/**
 * Pre-computed field mapping for Contract fields.
 * Maps between columnId (used in UI) and field names (used in backend queries).
 * Computed once for the entire package for performance.
 */
export const ContractFieldMapping = createListParamsFieldMapping(
  ContractFieldsMetadata
)

/**
 * Type-safe mapping for Contract fields.
 * Pre-computed bidirectional mapping between columnIds and field names for the entire package.
 */
export type ContractFieldMapping = typeof ContractFieldMapping
