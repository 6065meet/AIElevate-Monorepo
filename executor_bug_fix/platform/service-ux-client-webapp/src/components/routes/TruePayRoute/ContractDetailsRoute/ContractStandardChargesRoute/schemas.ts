import type { ColDef } from 'ag-grid-enterprise'
import { z } from 'zod'
import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'

/**
 * Sortable column field names from ContractChargeEntity
 * Derived directly from ContractChargesListRequestSchema.sort.field
 */
export type SortableChargeColumn = NonNullable<
  ContractDomain.ContractChargesListRequest['sort']
>['field']

/**
 * Default filter visibility configuration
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
  | 'amountUnit'
  | 'codeType'
  | 'code'
  | 'contractedRate'
  | 'estimatedAmount'
  | 'plan'
  | 'description'
  | ('negotiatedAlgorithm' & keyof ContractChargeEntity)

/**
 * Type for column definitions with restricted field names
 */
export type ContractChargeColDef = ColDef<ContractChargeEntity> & {
  field?: ContractChargeColumnField
}
/**
 * URL search parameter schema for contract standard charges route
 * Automatically synced with ContractChargesListRequestSchema from the common library
 *
 * - Filters: code, codeType (matches column names)
 * - Note: description and plan filters removed as they are not currently supported by the API
 */
export const contractStandardChargesSearchSchema = z.object({
  // Sorting - derives from ContractChargesListRequestSchema.sort
  sort: ContractDomain.validators.ContractChargesListRequestSchema.shape.sort
    .unwrap()
    .shape.field.optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),

  // Filters - arrays to allow multi-select, names match column names
  code: z.array(z.string()).optional(),
  codeType: z
    .array(
      ContractDomain.validators.ContractChargesListRequestSchema.shape.codeType.unwrap()
    )
    .optional()
})

export type ContractStandardChargesUrlState = z.infer<
  typeof contractStandardChargesSearchSchema
>
