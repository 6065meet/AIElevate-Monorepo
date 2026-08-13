import { z } from 'zod'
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
import { ContractStandardChargeSchema } from './entities/standardCharges'

export const ContractStandardChargeFieldsMetadata = {
  additional_generic_notes: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'additionalGenericNotes'
  },
  additional_payer_notes: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'additionalPayerNotes'
  },
  code: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'code'
  },
  code_type: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'codeType'
  },
  contract_id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'contractId'
  },
  contract_name: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    caseInsensitiveSort: true,
    columnId: 'contractName'
  },
  description: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    caseInsensitiveSort: true,
    columnId: 'description'
  },
  discounted_cash: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'discountedCash'
  },
  drug_type_of_measurement: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'drugTypeOfMeasurement'
  },
  drug_unit_of_measurement: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'drugUnitOfMeasurement'
  },
  estimated_amount: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'estimatedAmount'
  },
  gross_charge: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'grossCharge'
  },
  id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'id'
  },
  maximum_charge: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'maximumCharge'
  },
  methodology: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'methodology'
  },
  minimum_charge: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'minimumCharge'
  },
  modifiers: {
    type: 'keyword',
    filterable: true,
    sortable: true, // FIXME: sorting is not working
    columnId: 'modifiers'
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
  plan_type: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'plan'
  },
  setting: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'setting'
  },
  standard_charge_algorithm: {
    type: 'keyword',
    filterable: true,
    sortable: true, // FIXME: sorting is not working
    columnId: 'standardChargeAlgorithm'
  },
  standard_charge_dollar: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'contractedRate'
  },
  standard_charge_percentage: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'standardChargePercentage'
  }
} as const

export const ContractStandardChargeFilterFieldsEnumSchema = buildEnumSchema(
  extractFilterableFields(ContractStandardChargeFieldsMetadata)
)
export const ContractStandardChargeSortFieldsEnumSchema = buildEnumSchema(
  extractSortableFields(ContractStandardChargeFieldsMetadata)
)

// Re-export generated column ID constants
export {
  ContractStandardChargeAllColumnIds,
  ContractStandardChargeFilterableColumnIds,
  ContractStandardChargeSortableColumnIds
} from './ContractStandardChargesGet.generated'

/**
 * Enum schema for fields that support distinct value queries
 * These are string fields where we want to fetch unique values for filtering
 */
export const ContractStandardChargeDistinctFieldEnumSchema = buildEnumSchema(
  extractDistinctableFields(ContractStandardChargeFieldsMetadata)
)

export const ContractStandardChargesGetListParamsSchema =
  createOffsetPaginationListParamsSchema({
    FilterFieldsEnumSchema: ContractStandardChargeFilterFieldsEnumSchema,
    SortFieldsEnumSchema: ContractStandardChargeSortFieldsEnumSchema,
    DistinctFieldsEnumSchema: ContractStandardChargeDistinctFieldEnumSchema,
    fieldsMetadata: ContractStandardChargeFieldsMetadata
  })

export const ContractStandardChargesGetParamsSchema = z.object({
  contractId: z.string().describe('The unique identifier of the contract')
})

export const ContractStandardChargesGetResponseSchema =
  createListParamsSearchResultsOutputSchema({
    DataItemSchema: ContractStandardChargeSchema,
    FilterFieldsEnumSchema: ContractStandardChargeFilterFieldsEnumSchema,
    SortFieldsEnumSchema: ContractStandardChargeSortFieldsEnumSchema,
    fieldsMetadata: ContractStandardChargeFieldsMetadata
  })

/**
 * Pre-computed field mapping for ContractStandardCharge fields.
 * Maps between columnId (used in UI) and field names (used in backend queries).
 * Computed once for the entire package for performance.
 */
export const ContractChargeFieldMapping = createListParamsFieldMapping(
  ContractStandardChargeFieldsMetadata
)

/**
 * Type-safe mapping for ContractStandardCharge fields.
 * Pre-computed bidirectional mapping between columnIds and field names for the entire package.
 */
export type ContractChargeFieldMapping = typeof ContractChargeFieldMapping
