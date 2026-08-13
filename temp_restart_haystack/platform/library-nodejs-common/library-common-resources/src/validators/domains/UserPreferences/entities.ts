import { z } from 'zod'
import { Schemas } from '../../../schemas'
import {
  ContractModifierAllColumnIds,
  ContractModifierFilterableColumnIds,
  ContractModifierSortableColumnIds
} from '../Contract/ContractModifiersGet.generated'
import {
  ContractProvisionAllColumnIds,
  ContractProvisionFilterableColumnIds,
  ContractProvisionSortableColumnIds
} from '../Contract/ContractProvisionsGet.generated'
import {
  ContractStandardChargeAllColumnIds,
  ContractStandardChargeFilterableColumnIds,
  ContractStandardChargeSortableColumnIds
} from '../Contract/ContractStandardChargesGet.generated'
import {
  ContractAllColumnIds,
  ContractFilterableColumnIds,
  ContractSortableColumnIds
} from '../Contract/ContractsGet.generated'
import {
  PayerAllColumnIds,
  PayerFilterableColumnIds,
  PayerSortableColumnIds
} from '../Contract/PayersGet.generated'
import {
  EmailDigestReportsAllColumnIds,
  EmailDigestReportsSortableColumnIds
} from '../EmailDigest/EmailDigestReportsGet.generated'
import {
  EmailDigestSchedulersAllColumnIds,
  EmailDigestSchedulersFilterableColumnIds,
  EmailDigestSchedulersSortableColumnIds
} from '../EmailDigest/EmailDigestSchedulersGet.generated'

export const UserPreferenceSchema = Schemas.validators.userPreference.extend({
  _id: z.string().optional()
})

/**
 * Schemas for parsed user preferences based on a discriminated union.
 */

export const ParsedUserPreferenceBaseSchema = z.object({
  _id: z.string().optional()
})

export const ParsedUserPreferenceI18nSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('i18nextLng'),
    value: z.object({
      i18nextLng: z.enum(['en', 'fr'])
    })
  })

export const ParsedUserPreferenceThemeSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('theme'),
    value: z.object({
      theme: z.enum(['light', 'dark', 'system'])
    })
  })

/**
 * Base Zod schemas for column state and grid state
 * These schemas are the single source of truth for validation
 */
export const ColumnStatePreferenceSchema = z.object({
  visible: z.boolean().optional(),
  pinned: z.enum(['left', 'right']).nullable().optional(),
  width: z.number().nullable().optional()
})

/**
 * TypeScript type derived from ColumnStatePreferenceSchema
 * This ensures the type stays in sync with the schema
 */
export type ColumnStatePreference = z.infer<typeof ColumnStatePreferenceSchema>

/**
 * Factory function to create a type-safe grid filter state schema
 *
 * @param sortableColumns - Array of sortable column IDs (use as const)
 * @param filterKeys - Array of filter keys (use as const), can be empty
 * @param allColumns - Optional array of all column IDs for column state validation (use as const)
 * @returns Zod schema for grid filter state with strict enums
 */
export function createGridFilterValueSchema<
  TSortableColumns extends readonly [string, ...string[]],
  TFilterKeys extends readonly string[],
  TAllColumns extends readonly [string, ...string[]] | undefined = undefined
>(
  sortableColumns: TSortableColumns,
  filterKeys: TFilterKeys,
  allColumns?: TAllColumns
) {
  const sortableColumnEnum = [...sortableColumns] as [string, ...string[]]

  const baseSchema: Record<string, any> = {
    sortModel: z
      .object({
        colId: z.enum(sortableColumnEnum),
        sort: z.enum(['asc', 'desc'])
      })
      .optional(),
    // Common fields that apply to all grids
    isColumnsPanelOpen: z.boolean().optional()
  }

  // Only add filter-related schemas if filterKeys is not empty
  if (filterKeys.length > 0) {
    const filterKeyEnum = filterKeys as unknown as [string, ...string[]]
    baseSchema.visibleFilters = z
      .record(z.enum(filterKeyEnum), z.boolean().optional())
      .optional()
    baseSchema.selectedFilters = z
      .record(z.enum(filterKeyEnum), z.array(z.string()).optional())
      .optional()
  }

  // Add columnState validation if allColumns is provided
  if (allColumns && allColumns.length > 0) {
    const columnEnum = [...allColumns] as [string, ...string[]]

    return z.object({
      ...baseSchema,
      columnState: z
        .record(z.enum(columnEnum), ColumnStatePreferenceSchema.optional())
        .optional(),
      columnOrder: z.array(z.enum(columnEnum)).optional()
    })
  }

  return z.object(baseSchema)
}

/**
 * Grid-specific enum constants
 */

/**
 * All available columns from backend plus UI-only columns
 * This represents all possible columns that could be used in any contracts grid view
 */
export const CONTRACTS_ALL_COLUMNS = [
  ...ContractAllColumnIds,
  'actions' // UI-only column not in backend
] as const

/**
 * Frontend grid configuration: columns displayed in the contracts grid
 * Derived from backend sortable columns metadata
 */
export const CONTRACTS_SORTABLE_COLUMNS = ContractSortableColumnIds

/**
 * Frontend grid configuration: columns used as filters in the UI
 * Derived from backend filterable columns metadata
 */
export const CONTRACTS_FILTER_KEYS = ContractFilterableColumnIds

/**
 * Frontend grid configuration for contract charges
 * Derived from backend standard charge columns metadata
 */
export const CONTRACT_CHARGES_ALL_COLUMNS = [
  ...ContractStandardChargeAllColumnIds,
  'methodologyIcon' // UI-only column not in backend
] as const

export const CONTRACT_CHARGES_SORTABLE_COLUMNS =
  ContractStandardChargeSortableColumnIds

export const CONTRACT_CHARGES_FILTER_KEYS =
  ContractStandardChargeFilterableColumnIds

/**
 * Frontend grid configuration for all standard charges (across all contracts)
 * Same as CONTRACT_CHARGES_ALL_COLUMNS but adds an actions UI-only column
 */
export const ALL_STANDARD_CHARGES_ALL_COLUMNS = [
  ...ContractStandardChargeAllColumnIds,
  'methodologyIcon', // UI-only column not in backend
  'actions' // UI-only column not in backend
] as const

export const ALL_STANDARD_CHARGES_SORTABLE_COLUMNS =
  ContractStandardChargeSortableColumnIds

export const ALL_STANDARD_CHARGES_FILTER_KEYS =
  ContractStandardChargeFilterableColumnIds

/**
 * Frontend grid configuration for contract modifiers
 * Derived from backend modifier columns metadata
 */
export const CONTRACT_MODIFIERS_ALL_COLUMNS = ContractModifierAllColumnIds

export const CONTRACT_MODIFIERS_SORTABLE_COLUMNS =
  ContractModifierSortableColumnIds

export const CONTRACT_MODIFIERS_FILTER_KEYS =
  ContractModifierFilterableColumnIds

/**
 * Frontend grid configuration for contract provisions
 * Derived from backend provision columns metadata
 */
export const CONTRACT_PROVISIONS_ALL_COLUMNS = ContractProvisionAllColumnIds

export const CONTRACT_PROVISIONS_SORTABLE_COLUMNS =
  ContractProvisionSortableColumnIds

export const CONTRACT_PROVISIONS_FILTER_KEYS =
  ContractProvisionFilterableColumnIds

export const EHR_CONNECTION_FILTER_KEYS = [
  'name',
  'system',
  'description',
  'status'
] as const
export const EHR_CONNECTION_ALL_COLUMNS = [
  'name',
  'system',
  'status',
  'updatedAt',
  'lastProcessedAt',
  'description',
  'frequency',
  'admins',
  'hostPort',
  'database',
  'username',
  'actions'
] as const
export const EHR_CONNECTION_SORTABLE_COLUMNS = [
  'name',
  'system',
  'status',
  'updatedAt',
  'lastProcessedAt',
  'description',
  'frequency',
  'admins',
  'hostPort',
  'database',
  'username'
] as const

/**
 * Frontend grid configuration for email digest reports
 * Derived from backend reports columns metadata
 */
export const EMAIL_DIGEST_REPORTS_ALL_COLUMNS = EmailDigestReportsAllColumnIds

export const EMAIL_DIGEST_REPORTS_SORTABLE_COLUMNS = [
  ...EmailDigestReportsSortableColumnIds
] as const

export const EMAIL_DIGEST_REPORTS_FILTER_KEYS = [] as const

/**
 * Frontend grid configuration for email digest schedulers
 * Derived from backend scheduler columns metadata
 */
export const EMAIL_DIGEST_SCHEDULERS_ALL_COLUMNS =
  EmailDigestSchedulersAllColumnIds

export const EMAIL_DIGEST_SCHEDULERS_SORTABLE_COLUMNS =
  EmailDigestSchedulersSortableColumnIds

export const EMAIL_DIGEST_SCHEDULERS_FILTER_KEYS =
  EmailDigestSchedulersFilterableColumnIds

/**
 * Frontend grid configuration for payers
 * Derived from backend payer columns metadata
 * actions is a UI-only column for row-level actions (not part of backend metadata)
 */
export const PAYERS_ALL_COLUMNS = [
  ...PayerAllColumnIds,
  'actions' // UI-only actions column
] as const

export const PAYERS_SORTABLE_COLUMNS = PayerSortableColumnIds

/**
 * No UI filter keys for the payers grid at this time.
 * Backend filterable fields (id, name, externalPayerId) are used internally but not exposed as filter widgets.
 */
export const PAYERS_FILTER_KEYS = [] as const

// Re-export for consumers that need the backend-filterable column IDs
export { PayerFilterableColumnIds as PAYERS_FILTERABLE_COLUMN_IDS }

/**
 * Grid filter state schemas for specific grids
 * Using createGridFilterValueSchema with strict enums for type safety
 */
export const ParsedUserPreferenceContractsGridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-contracts'),
    value: createGridFilterValueSchema(
      CONTRACTS_SORTABLE_COLUMNS,
      CONTRACTS_FILTER_KEYS,
      CONTRACTS_ALL_COLUMNS
    )
  })

export const ParsedUserPreferenceContractChargesGridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-contract-charges'),
    value: createGridFilterValueSchema(
      CONTRACT_CHARGES_SORTABLE_COLUMNS,
      CONTRACT_CHARGES_FILTER_KEYS,
      CONTRACT_CHARGES_ALL_COLUMNS
    )
  })

export const ParsedUserPreferenceAllStandardChargesGridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-all-standard-charges'),
    value: createGridFilterValueSchema(
      ALL_STANDARD_CHARGES_SORTABLE_COLUMNS,
      ALL_STANDARD_CHARGES_FILTER_KEYS,
      ALL_STANDARD_CHARGES_ALL_COLUMNS
    )
  })

export const ParsedUserPreferenceContractModifiersGridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-contract-modifiers'),
    value: createGridFilterValueSchema(
      CONTRACT_MODIFIERS_SORTABLE_COLUMNS,
      CONTRACT_MODIFIERS_FILTER_KEYS,
      CONTRACT_MODIFIERS_ALL_COLUMNS
    )
  })

export const ParsedUserPreferenceContractProvisionsGridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-contract-provisions'),
    value: createGridFilterValueSchema(
      CONTRACT_PROVISIONS_SORTABLE_COLUMNS,
      CONTRACT_PROVISIONS_FILTER_KEYS,
      CONTRACT_PROVISIONS_ALL_COLUMNS
    )
  })

export const ParsedUserPreferenceEhrConnectionGridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-ehr-connection'),
    value: createGridFilterValueSchema(
      EHR_CONNECTION_SORTABLE_COLUMNS,
      EHR_CONNECTION_FILTER_KEYS,
      EHR_CONNECTION_ALL_COLUMNS
    )
  })

export const ParsedUserPreferenceEmailDigestReportsGridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-email-digest-reports'),
    value: createGridFilterValueSchema(
      EMAIL_DIGEST_REPORTS_SORTABLE_COLUMNS,
      EMAIL_DIGEST_REPORTS_FILTER_KEYS,
      EMAIL_DIGEST_REPORTS_ALL_COLUMNS
    )
  })

export const ParsedUserPreferenceEmailDigestSchedulersGridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-email-digest-schedulers'),
    value: createGridFilterValueSchema(
      EMAIL_DIGEST_SCHEDULERS_SORTABLE_COLUMNS,
      EMAIL_DIGEST_SCHEDULERS_FILTER_KEYS,
      EMAIL_DIGEST_SCHEDULERS_ALL_COLUMNS
    )
  })

export const ParsedUserPreferencePayersGridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-payers'),
    value: createGridFilterValueSchema(
      PAYERS_SORTABLE_COLUMNS,
      PAYERS_FILTER_KEYS,
      PAYERS_ALL_COLUMNS
    )
  })

/**
 * Schema for all user preferences using discriminated union
 */
export const ParsedUserPreferenceSchema = z.discriminatedUnion('name', [
  ParsedUserPreferenceI18nSchema,
  ParsedUserPreferenceThemeSchema,
  ParsedUserPreferenceContractsGridFilterSchema,
  ParsedUserPreferenceContractChargesGridFilterSchema,
  ParsedUserPreferenceAllStandardChargesGridFilterSchema,
  ParsedUserPreferenceContractModifiersGridFilterSchema,
  ParsedUserPreferenceContractProvisionsGridFilterSchema,
  ParsedUserPreferenceEhrConnectionGridFilterSchema,
  ParsedUserPreferenceEmailDigestReportsGridFilterSchema,
  ParsedUserPreferenceEmailDigestSchedulersGridFilterSchema,
  ParsedUserPreferencePayersGridFilterSchema
])

export type T = z.infer<typeof ParsedUserPreferenceSchema>
