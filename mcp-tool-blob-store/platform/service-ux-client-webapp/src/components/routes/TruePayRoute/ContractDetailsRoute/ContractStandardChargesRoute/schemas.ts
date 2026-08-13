import type { ColDef } from 'ag-grid-enterprise'
import { z } from 'zod'
import { SortOrderEnumSchema } from '@/library-common-resources/validators/domains/Common/entities/sort'
import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'

/**
 * Default filter visibility configuration
 * Note: Backend no longer supports filtering/sorting/pagination - these are client-side only
 */
export const DEFAULT_FILTER_VISIBILITY = {
  codeType: true,
  code: true
}

/**
 * Valid filter keys for ContractChargesStore
 * Derived from the filter configurations
 */
export type ContractChargeFilterKey = keyof typeof DEFAULT_FILTER_VISIBILITY

/**
 * Union type of valid column field names for ContractChargeEntity
 * These are the actual properties that should be used as grid columns
 * Constrained to be valid keys of ContractChargeEntity
 */
export type ContractChargeColumnField =
  | 'id'
  | 'methodology'
  | 'codeType'
  | 'code'
  | 'contractedRate'
  | 'estimatedAmount'
  | 'plan'
  | 'description'
  | 'negotiatedAlgorithm'
  | 'payerId'
  | 'grossCharge'
  | 'discountedCash'
  | 'minimumCharge'
  | 'maximumCharge'
  | 'contractId'
  | 'setting'
  | 'standardChargePercentage'
  | 'standardChargeAlgorithm'
  | 'drugUnitOfMeasurement'
  | 'drugTypeOfMeasurement'
  | 'additionalGenericNotes'
  | 'additionalPayerNotes'
  | 'modifiers'

/**
 * Type for column definitions with restricted field names
 */
export type ContractChargeColDef = ColDef<ContractChargeEntity> & {
  field?: ContractChargeColumnField
}

/**
 * Enum of sortable fields for contract charges (client-side sorting only)
 */
export const ContractChargeSortFieldEnumSchema = z.enum([
  'id',
  'code',
  'codeType',
  'description',
  'contractedRate',
  'estimatedAmount',
  'plan'
])

/**
 * URL search parameter schema for contract standard charges route
 * Note: Backend now returns all charges without filtering/sorting/pagination
 * These parameters are used for client-side filtering and sorting only
 */
export const contractStandardChargesSearchSchema = z.object({
  // Sorting - client-side only, uses common SortOrderEnumSchema
  sort: ContractChargeSortFieldEnumSchema.optional(),
  sortOrder: SortOrderEnumSchema.optional(),

  // Filters - arrays to allow multi-select, client-side only
  code: z.array(z.string()).optional(),
  // Use the code type enum from the common schema
  codeType: z.array(ContractDomain.validators.CodeTypeEnumSchema).optional()
})

export type ContractStandardChargesUrlState = z.infer<
  typeof contractStandardChargesSearchSchema
>

/**
 * Union type of sortable column field names
 * Derived directly from the sort enum in the search schema
 */
export type SortableChargeColumn = NonNullable<
  ContractStandardChargesUrlState['sort']
>
