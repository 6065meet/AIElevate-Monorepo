import type {
  ContractProvisionColDef,
  ContractProvisionColumnField,
  ContractProvisionFilterKey,
  ContractProvisionsUrlState,
  SortableProvisionField
} from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractProvisionsRoute/schemas'
import { sortableProvisionFields } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractProvisionsRoute/schemas'
import type { ContractProvisionEntity } from '@/src/entities/ContractProvisionEntity'
import { ContractProvisionResponseEntity } from '@/src/entities/ContractProvisionResponseEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type { RootStore } from '@/src/stores/RootStore'
import {
  BaseDataGridStore,
  type BaseDataGridStoreConfig,
  type DataGridFilterConfig,
  type FilterLanguageContext
} from './GridStore'

/**
 * Storage key prefix for persisting ContractProvisionsStore filter state in localStorage
 */
const FILTER_STORAGE_KEY_PREFIX = 'contractProvisions_filterState'

/**
 * Default filter visibility configuration
 */
const DEFAULT_FILTER_VISIBILITY: Record<ContractProvisionFilterKey, boolean> = {
  payer: true,
  plan: true,
  description: false
}

/**
 * Store for managing contract provisions table data and state
 * Each instance is tied to a specific contract ID
 */
export class ContractProvisionsStore extends BaseDataGridStore<
  ContractProvisionEntity,
  ContractProvisionColumnField,
  SortableProvisionField,
  ContractProvisionFilterKey,
  ContractProvisionsUrlState
> {
  /**
   * Valid sortable columns
   */
  static readonly SORT_COLUMNS = sortableProvisionFields

  /**
   * Checks if a given field is sortable
   * @param field - The field name to check
   * @returns True if the field is sortable
   */
  static isSortableField(
    field: string
  ): field is (typeof ContractProvisionsStore.SORT_COLUMNS)[number] {
    return ContractProvisionsStore.SORT_COLUMNS.includes(
      field as (typeof ContractProvisionsStore.SORT_COLUMNS)[number]
    )
  }
  private readonly _contractId: string

  /**
   * Constructs a new ContractProvisionsStore instance for a specific contract
   */
  constructor(rootStore: RootStore, contractId: string) {
    const { t } = rootStore.i18nHelpers

    const config: BaseDataGridStoreConfig<
      ContractProvisionEntity,
      ContractProvisionFilterKey
    > = {
      gridName: 'contractProvisions',
      filterStorageKey: `${FILTER_STORAGE_KEY_PREFIX}_${contractId}`,
      defaultFilterVisibility: DEFAULT_FILTER_VISIBILITY,
      createColumnDefinitions: () => {
        // Column definitions will be created dynamically with translations
        // This is a placeholder that returns empty array
        // Actual columns are created in the component with translations
        return []
      },
      filterConfigs: ContractProvisionsStore._createFilterConfigs(rootStore),
      searchPlaceholder: t(
        'routes.truePay.contractDetails.contractId.provisions.search.placeholder'
      ),
      searchAriaLabel: t(
        'routes.truePay.contractDetails.contractId.provisions.search.ariaLabel'
      ),
      getRowId: (params: { data: ContractProvisionEntity }) => params.data.id
    }

    super(rootStore, config)

    this._contractId = contractId
  }

  /**
   * Public Methods
   */

  /**
   * Fetches rows for server-side row model using limit/offset pagination
   */
  async fetchRows(
    startRow: number,
    pageSize: number
  ): Promise<{ rows: ContractProvisionEntity[]; totalRows: number }> {
    const response =
      await this.environment.contractsRestService.getContractProvisions({
        id: this._contractId
      })

    const responseEntity = new ContractProvisionResponseEntity(response)

    return {
      rows: responseEntity.provisions,
      totalRows: responseEntity.totalCount
    }
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the contract ID this store is managing
   */
  get contractId(): string {
    return this._contractId
  }

  /**
   * Private Methods
   */

  /**
   * Creates filter configurations for the contract provisions grid
   */
  private static _createFilterConfigs(
    rootStore: RootStore
  ): DataGridFilterConfig<ContractProvisionFilterKey>[] {
    const { t, tPlural } = rootStore.i18nHelpers
    const basePath =
      'routes.truePay.contractDetails.contractId.provisions.filters'

    return [
      {
        filterKey: 'payer',
        lang: {
          placeholder: t(`${basePath}.payer.placeholder`),
          selectedCountLabel: ({ count }: FilterLanguageContext) =>
            t(`${basePath}.payer.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }: FilterLanguageContext) =>
            tPlural(`${basePath}.payer.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }: FilterLanguageContext) =>
            tPlural(`${basePath}.payer.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        }
        // TODO: Add fetchOptions when API is ready
      },
      {
        filterKey: 'plan',
        lang: {
          placeholder: t(`${basePath}.plan.placeholder`),
          selectedCountLabel: ({ count }: FilterLanguageContext) =>
            t(`${basePath}.plan.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }: FilterLanguageContext) =>
            tPlural(`${basePath}.plan.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }: FilterLanguageContext) =>
            tPlural(`${basePath}.plan.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        }
        // TODO: Add fetchOptions when API is ready
      },
      {
        filterKey: 'description',
        lang: {
          placeholder: t(`${basePath}.description.placeholder`),
          selectedCountLabel: ({ count }: FilterLanguageContext) =>
            t(`${basePath}.description.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }: FilterLanguageContext) =>
            tPlural(`${basePath}.description.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }: FilterLanguageContext) =>
            tPlural(`${basePath}.description.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        }
        // TODO: Add fetchOptions when API is ready
      }
    ]
  }

  /**
   * Static Methods
   */

  /**
   * Processes column definitions to automatically set properties based on conventions:
   * - sortable: Set based on the sortable fields schema
   * - headerName: Auto-generated from field using translation key pattern
   *
   * @param columnDefs - Array of column definitions
   * @param t - Translation function
   * @returns Processed column definitions with auto-generated properties
   */
  static processColumnDefinitions(
    columnDefs: ContractProvisionColDef[],
    t: UseTypedI18n['t']
  ): ContractProvisionColDef[] {
    return columnDefs.map(colDef => {
      const processed = { ...colDef }

      // Auto-set sortable unless explicitly false
      if (colDef.sortable !== false) {
        const fieldId = colDef.field || colDef.colId
        const isSortable = fieldId
          ? ContractProvisionsStore.isSortableField(fieldId)
          : false
        processed.sortable = isSortable
      }

      // Auto-generate headerName from field if not already set
      if (!processed.headerName && processed.field) {
        const translationKey =
          `routes.truePay.contractDetails.contractId.provisions.columns.${processed.field}` as const
        processed.headerName = t(translationKey)
      }

      return processed
    })
  }
}
