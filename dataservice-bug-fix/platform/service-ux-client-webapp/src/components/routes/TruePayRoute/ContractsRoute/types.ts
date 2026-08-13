import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'

/**
 * Contract filter types that use dropdown pickers (not date ranges)
 */
export type ContractPickerFilterType =
  | 'payer'
  | 'organizationIds'
  | 'status'
  | 'contractName'
export type ContractFilterDateRangeType = 'effectiveDate' | 'endDate'

/**
 * All contract filter types for type-safe filter components
 */
export type ContractFilterType =
  | ContractPickerFilterType
  | ContractFilterDateRangeType

/**
 * Date range filter types for contracts
 */
export type ContractDateFilterType = 'effectiveDate' | 'endDate'

/**
 * Option type for filters
 */
export type FilterOption = { label: string; value: string }

/**
 * Discriminated union return type for getFilterOptions
 * Includes the filter type in the return for proper type narrowing
 */
export type FilterOptionsResult =
  | {
      filterType: 'status'
      options: Array<{
        label: string
        value: ContractDomain.ContractStatusEnum
      }>
    }
  | {
      filterType: 'payer'
      options: FilterOption[]
    }
  | {
      filterType: 'organizationIds'
      options: FilterOption[]
    }
  | {
      filterType: 'contractName'
      options: FilterOption[]
    }
