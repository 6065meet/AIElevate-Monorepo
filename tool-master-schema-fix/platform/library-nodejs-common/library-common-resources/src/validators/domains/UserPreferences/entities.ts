import { z } from 'zod'
import { Schemas } from '../../../schemas'
import {
  ClaimsV2AllColumnIds,
  ClaimsV2FilterableColumnIds,
  ClaimsV2SortableColumnIds
} from '../ClaimsV2/ClaimsV2List.generated'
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
import {
  EncounterAllColumnIds,
  EncounterFilterableColumnIds,
  EncounterSortableColumnIds
} from '../Encounter/EncounterList.generated'
import {
  ServiceAllColumnIds,
  ServiceFilterableColumnIds,
  ServiceSortableColumnIds
} from '../Service/ServiceList.generated'
import {
  UserAllColumnIds,
  UserFilterableColumnIds,
  UserSortableColumnIds
} from '../User/UserGet.generated'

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
 * Filter state is deliberately absent: selected values are URL-managed and every
 * configured filter is always shown, so no filter state is per-user. Persisting
 * any of it would make applying a filter issue a preference write.
 *
 * @param sortableColumns - Array of sortable column IDs (use as const)
 * @param allColumns - Optional array of all column IDs for column state validation (use as const)
 * @returns Zod schema for grid filter state with strict enums
 */
export function createGridFilterValueSchema<
  TSortableColumns extends readonly [string, ...string[]],
  TAllColumns extends readonly [string, ...string[]] | undefined = undefined
>(sortableColumns: TSortableColumns, allColumns?: TAllColumns) {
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
 * Frontend grid configuration for claim flow v2 claims
 * Derived from backend claims v2 columns metadata
 */
export const CLAIM_FLOW_V2_CLAIMS_ALL_COLUMNS = [
  ...ClaimsV2AllColumnIds,
  // Hide Contract Name until feature is implemented
  // 'contractName', // UI-only: returned in API payload but not an ES filterable/sortable field
  // UI-only: organization display name, resolved at mapping time (not an ES
  // field), so it's display-only — not sortable/filterable.
  'organizationName',
  'actions' // UI-only actions column
] as const

export const CLAIM_FLOW_V2_CLAIMS_SORTABLE_COLUMNS = ClaimsV2SortableColumnIds

export const CLAIM_FLOW_V2_CLAIMS_FILTER_KEYS = ClaimsV2FilterableColumnIds

/**
 * Frontend grid configuration for encounter-scoped claim flow v2 claims.
 * This intentionally mirrors the standalone claims grid with its own preference namespace.
 */
export const CLAIM_FLOW_V2_ENCOUNTER_CLAIMS_ALL_COLUMNS = [
  ...ClaimsV2AllColumnIds,
  // Hide Contract Name until feature is implemented
  // 'contractName', // UI-only: returned in API payload but not an ES filterable/sortable field
  'actions' // UI-only actions column
] as const

export const CLAIM_FLOW_V2_ENCOUNTER_CLAIMS_SORTABLE_COLUMNS =
  ClaimsV2SortableColumnIds

export const CLAIM_FLOW_V2_ENCOUNTER_CLAIMS_FILTER_KEYS =
  ClaimsV2FilterableColumnIds

/**
 * Frontend grid configuration for claim flow v2 encounters
 * Derived from backend encounters columns metadata
 */
export const CLAIM_FLOW_V2_ENCOUNTERS_ALL_COLUMNS = [
  ...EncounterAllColumnIds,
  // Hide Contract Name until feature is implemented
  // 'contractName', // UI-only: returned in API payload but not an ES filterable/sortable field
  // UI-only: organization display name, resolved at mapping time (not an ES
  // field), so it's display-only — not sortable/filterable.
  'organizationName',
  'actions' // UI-only actions column
] as const

export const CLAIM_FLOW_V2_ENCOUNTERS_SORTABLE_COLUMNS =
  EncounterSortableColumnIds

export const CLAIM_FLOW_V2_ENCOUNTERS_FILTER_KEYS = EncounterFilterableColumnIds

/**
 * Frontend grid configuration for claim flow v2 claim files (claim-details Files tab).
 * These columns are UI-defined (the backend has no list endpoint with FieldsMetadata for
 * claim files), so we enumerate them directly instead of importing from a generated file.
 *
 * The `fileTypeLabel` column is a UI-only derived column (formatted from the backend `type`
 * enum) and is intentionally included here so AG Grid can persist its column state.
 */
export const CLAIM_FLOW_V2_CLAIM_FILES_ALL_COLUMNS = [
  'filename',
  'fileTypeLabel',
  'uploadedAt',
  'actions' // UI-only actions column
] as const

/**
 * Sortable columns for the claim files grid.
 * The `actions` column is not sortable.
 *
 * Note: `fileTypeLabel` is a UI-derived column (translated from the backend `type` enum).
 * Sorting by it is locale-sensitive — the sort order will vary if the display labels are
 * ever translated into languages with different collation. If locale-stable sort by file
 * type is needed in the future, sort against the raw `type` enum value via a comparator.
 */
export const CLAIM_FLOW_V2_CLAIM_FILES_SORTABLE_COLUMNS = [
  'filename',
  'fileTypeLabel',
  'uploadedAt'
] as const

/**
 * Filter keys for the claim files grid.
 *
 * Note: the filter key for the file-type filter is `'type'` (the raw backend enum value
 * stored in the filter selection), while the corresponding AG Grid column field is
 * `'fileTypeLabel'` (the translated display label). This intentional asymmetry means the
 * persisted filter values survive label translation changes, and `visibleFilters` in the
 * schema tracks the `'type'` key, not `'fileTypeLabel'`.
 *
 * Matches the `ClaimFlowClaimDetailsFilesFilterKey` union in the webapp store.
 */
export const CLAIM_FLOW_V2_CLAIM_FILES_FILTER_KEYS = [
  'filename',
  'type',
  'uploadedAt'
] as const

/**
 * Frontend grid configuration for claim flow v2 services
 * Derived from backend services columns metadata
 */
export const CLAIM_FLOW_V2_SERVICES_ALL_COLUMNS = [
  ...ServiceAllColumnIds,
  // UI-only: organization display name, resolved at mapping time (not an ES
  // field), so it's display-only — not sortable/filterable.
  'organizationName',
  'actions' // UI-only actions column
] as const

export const CLAIM_FLOW_V2_SERVICES_SORTABLE_COLUMNS = ServiceSortableColumnIds

export const CLAIM_FLOW_V2_SERVICES_FILTER_KEYS = ServiceFilterableColumnIds

/**
 * Frontend grid configuration for accounts
 * Derived from backend user columns metadata
 */
export const ACCOUNTS_ALL_COLUMNS = [
  ...UserAllColumnIds,
  'actions' // UI-only actions column
] as const

export const ACCOUNTS_SORTABLE_COLUMNS = UserSortableColumnIds

export const ACCOUNTS_FILTER_KEYS = UserFilterableColumnIds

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
      CONTRACTS_ALL_COLUMNS
    )
  })

export const ParsedUserPreferenceContractChargesGridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-contract-charges'),
    value: createGridFilterValueSchema(
      CONTRACT_CHARGES_SORTABLE_COLUMNS,
      CONTRACT_CHARGES_ALL_COLUMNS
    )
  })

export const ParsedUserPreferenceAllStandardChargesGridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-all-standard-charges'),
    value: createGridFilterValueSchema(
      ALL_STANDARD_CHARGES_SORTABLE_COLUMNS,
      ALL_STANDARD_CHARGES_ALL_COLUMNS
    )
  })

export const ParsedUserPreferenceClaimFlowV2ClaimsGridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-claim-flow-v2-claims'),
    value: createGridFilterValueSchema(
      CLAIM_FLOW_V2_CLAIMS_SORTABLE_COLUMNS,
      CLAIM_FLOW_V2_CLAIMS_ALL_COLUMNS
    )
  })

export const ParsedUserPreferenceClaimFlowV2EncounterClaimsGridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-claim-flow-v2-encounter-claims'),
    value: createGridFilterValueSchema(
      CLAIM_FLOW_V2_ENCOUNTER_CLAIMS_SORTABLE_COLUMNS,
      CLAIM_FLOW_V2_ENCOUNTER_CLAIMS_ALL_COLUMNS
    )
  })

export const ParsedUserPreferenceClaimFlowV2EncountersGridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-claim-flow-v2-encounters'),
    value: createGridFilterValueSchema(
      CLAIM_FLOW_V2_ENCOUNTERS_SORTABLE_COLUMNS,
      CLAIM_FLOW_V2_ENCOUNTERS_ALL_COLUMNS
    )
  })

export const ParsedUserPreferenceClaimFlowV2ServicesGridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-claim-flow-v2-services'),
    value: createGridFilterValueSchema(
      CLAIM_FLOW_V2_SERVICES_SORTABLE_COLUMNS,
      CLAIM_FLOW_V2_SERVICES_ALL_COLUMNS
    )
  })

export const ParsedUserPreferenceClaimFlowV2ClaimFilesGridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-claim-flow-v2-claim-files'),
    value: createGridFilterValueSchema(
      CLAIM_FLOW_V2_CLAIM_FILES_SORTABLE_COLUMNS,
      CLAIM_FLOW_V2_CLAIM_FILES_ALL_COLUMNS
    )
  })

export const ParsedUserPreferenceAccountsGridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-accounts'),
    value: createGridFilterValueSchema(
      ACCOUNTS_SORTABLE_COLUMNS,
      ACCOUNTS_ALL_COLUMNS
    )
  })

export const ParsedUserPreferenceContractModifiersGridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-contract-modifiers'),
    value: createGridFilterValueSchema(
      CONTRACT_MODIFIERS_SORTABLE_COLUMNS,
      CONTRACT_MODIFIERS_ALL_COLUMNS
    )
  })

export const ParsedUserPreferenceContractProvisionsGridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-contract-provisions'),
    value: createGridFilterValueSchema(
      CONTRACT_PROVISIONS_SORTABLE_COLUMNS,
      CONTRACT_PROVISIONS_ALL_COLUMNS
    )
  })

export const ParsedUserPreferenceEhrConnectionGridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-ehr-connection'),
    value: createGridFilterValueSchema(
      EHR_CONNECTION_SORTABLE_COLUMNS,
      EHR_CONNECTION_ALL_COLUMNS
    )
  })

export const ParsedUserPreferenceEhrConnectionV1GridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-ehr-connection-v1'),
    value: createGridFilterValueSchema(
      EHR_CONNECTION_SORTABLE_COLUMNS,
      EHR_CONNECTION_ALL_COLUMNS
    )
  })

export const ParsedUserPreferenceEhrConnectionV2GridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-ehr-connection-v2'),
    value: createGridFilterValueSchema(
      EHR_CONNECTION_SORTABLE_COLUMNS,
      EHR_CONNECTION_ALL_COLUMNS
    )
  })

export const ParsedUserPreferenceEmailDigestReportsGridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-email-digest-reports'),
    value: createGridFilterValueSchema(
      EMAIL_DIGEST_REPORTS_SORTABLE_COLUMNS,
      EMAIL_DIGEST_REPORTS_ALL_COLUMNS
    )
  })

export const ParsedUserPreferenceEmailDigestSchedulersGridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-email-digest-schedulers'),
    value: createGridFilterValueSchema(
      EMAIL_DIGEST_SCHEDULERS_SORTABLE_COLUMNS,
      EMAIL_DIGEST_SCHEDULERS_ALL_COLUMNS
    )
  })

export const ParsedUserPreferencePayersGridFilterSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('grid-filter-state-payers'),
    value: createGridFilterValueSchema(
      PAYERS_SORTABLE_COLUMNS,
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
  ParsedUserPreferenceClaimFlowV2ClaimsGridFilterSchema,
  ParsedUserPreferenceClaimFlowV2EncounterClaimsGridFilterSchema,
  ParsedUserPreferenceClaimFlowV2EncountersGridFilterSchema,
  ParsedUserPreferenceClaimFlowV2ServicesGridFilterSchema,
  ParsedUserPreferenceClaimFlowV2ClaimFilesGridFilterSchema,
  ParsedUserPreferenceAccountsGridFilterSchema,
  ParsedUserPreferenceContractModifiersGridFilterSchema,
  ParsedUserPreferenceContractProvisionsGridFilterSchema,
  ParsedUserPreferenceEhrConnectionGridFilterSchema,
  ParsedUserPreferenceEhrConnectionV1GridFilterSchema,
  ParsedUserPreferenceEhrConnectionV2GridFilterSchema,
  ParsedUserPreferenceEmailDigestReportsGridFilterSchema,
  ParsedUserPreferenceEmailDigestSchedulersGridFilterSchema,
  ParsedUserPreferencePayersGridFilterSchema
])

export type T = z.infer<typeof ParsedUserPreferenceSchema>
