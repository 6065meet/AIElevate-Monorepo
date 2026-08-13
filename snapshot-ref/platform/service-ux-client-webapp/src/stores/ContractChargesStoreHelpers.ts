import {
  ALL_STANDARD_CHARGES_SORTABLE_COLUMNS,
  CONTRACT_CHARGES_SORTABLE_COLUMNS
} from '@/library-common-resources/validators/domains/UserPreferences'
import type { AllStandardChargeColDef } from '@/src/components/routes/TruePayRoute/AllStandardChargesRoute/schemas'
import type { ContractChargeColDef } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractStandardChargesRoute/schemas'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'

/**
 * Shared helper functions for contract charges stores
 * These helpers avoid code duplication between ContractChargesStore and AllStandardChargesStore
 * without using inheritance
 */

/**
 * Checks if a given field is sortable for contract charges
 * @param field - The field name to check
 * @returns True if the field is sortable
 */
export function isContractChargeSortableField(
  field: string
): field is (typeof CONTRACT_CHARGES_SORTABLE_COLUMNS)[number] {
  return CONTRACT_CHARGES_SORTABLE_COLUMNS.includes(
    field as (typeof CONTRACT_CHARGES_SORTABLE_COLUMNS)[number]
  )
}

/**
 * Checks if a given field is sortable for all standard charges
 * @param field - The field name to check
 * @returns True if the field is sortable
 */
export function isAllStandardChargeSortableField(
  field: string
): field is (typeof ALL_STANDARD_CHARGES_SORTABLE_COLUMNS)[number] {
  return ALL_STANDARD_CHARGES_SORTABLE_COLUMNS.includes(
    field as (typeof ALL_STANDARD_CHARGES_SORTABLE_COLUMNS)[number]
  )
}

/**
 * Processes column definitions for contract charges to automatically set properties based on conventions:
 * - sortable: Set based on the sortable fields schema (from metadata)
 *   - Always uses metadata unless explicitly set to false
 * - headerName: Auto-generated from field using translation key pattern
 *   routes.truePay.contractDetails.contractId.standardCharges.columns.{field}
 *
 * @param columnDefs - Array of column definitions
 * @param t - Translation function
 * @returns Processed column definitions with auto-generated properties
 */
export function processContractChargeColumnDefinitions(
  columnDefs: ContractChargeColDef[],
  t: UseTypedI18n['t']
): ContractChargeColDef[] {
  return columnDefs.map(colDef => {
    const processed = { ...colDef }

    // Auto-set sortable based on metadata, unless explicitly set to false
    // This ensures only columns marked as sortable in backend metadata can be sorted
    if (colDef.sortable !== false && colDef.sortable !== true) {
      const fieldId = colDef.field || colDef.colId
      const isSortable = fieldId
        ? isContractChargeSortableField(fieldId)
        : false
      processed.sortable = isSortable
    } else if (colDef.sortable === true) {
      // If explicitly set to true, verify it's actually sortable per metadata
      const fieldId = colDef.field || colDef.colId
      const isSortable = fieldId
        ? isContractChargeSortableField(fieldId)
        : false
      processed.sortable = isSortable
    }

    // Auto-generate headerName from field if not already set
    if (!processed.headerName && processed.field) {
      const translationKey =
        `routes.truePay.contractDetails.contractId.standardCharges.columns.${processed.field}` as const
      processed.headerName = t(translationKey)
    }

    return processed
  })
}

/**
 * Processes column definitions for all standard charges to automatically set properties based on conventions:
 * - sortable: Set based on the sortable fields schema (from metadata)
 *   - Always uses metadata unless explicitly set to false
 * - headerName: Auto-generated from field using translation key pattern
 *   routes.truePay.contractDetails.contractId.standardCharges.columns.{field} (reuses contract charges translations)
 *   Special columns like contractId use routes.truePay.allStandardCharges.columns.contract.headerName
 *
 * @param columnDefs - Array of column definitions
 * @param t - Translation function
 * @returns Processed column definitions with auto-generated properties
 */
export function processAllStandardChargeColumnDefinitions(
  columnDefs: AllStandardChargeColDef[],
  t: UseTypedI18n['t']
): AllStandardChargeColDef[] {
  return columnDefs.map(colDef => {
    const processed = { ...colDef }

    // Auto-set sortable based on metadata, unless explicitly set to false
    // This ensures only columns marked as sortable in backend metadata can be sorted
    if (colDef.sortable !== false && colDef.sortable !== true) {
      const fieldId = colDef.field || colDef.colId
      const isSortable = fieldId
        ? isAllStandardChargeSortableField(fieldId)
        : false
      processed.sortable = isSortable
    } else if (colDef.sortable === true) {
      // If explicitly set to true, verify it's actually sortable per metadata
      const fieldId = colDef.field || colDef.colId
      const isSortable = fieldId
        ? isAllStandardChargeSortableField(fieldId)
        : false
      processed.sortable = isSortable
    }

    // Auto-generate headerName from field if not already set
    // Special handling for contractId column which has its own translation
    if (!processed.headerName && processed.field) {
      if (processed.field === 'contractId') {
        processed.headerName = t(
          'routes.truePay.allStandardCharges.columns.contract.headerName'
        )
      } else {
        // Reuse contract charges translations for all other columns
        const translationKey =
          `routes.truePay.contractDetails.contractId.standardCharges.columns.${processed.field}` as const
        processed.headerName = t(translationKey)
      }
    }

    return processed
  })
}
