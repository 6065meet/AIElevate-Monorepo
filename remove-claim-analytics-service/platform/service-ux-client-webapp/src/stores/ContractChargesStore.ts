import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import type {
  ContractChargeColDef,
  ContractChargeColumnField,
  ContractChargeFilterKey,
  ContractStandardChargesUrlState,
  SortableChargeColumn
} from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractStandardChargesRoute/schemas'
import { DEFAULT_FILTER_VISIBILITY } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractStandardChargesRoute/schemas'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { ContractChargeResponseEntity } from '@/src/entities/ContractChargeResponseEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type { RootStore } from '@/src/stores/RootStore'
import {
  BaseDataGridStore,
  type BaseDataGridStoreConfig,
  type DataGridFilterConfig
} from './GridStore'

/**
 * Store for managing contract standard charges table data, filters, and state
 * Each instance is tied to a specific contract ID
 */
export class ContractChargesStore extends BaseDataGridStore<
  ContractChargeEntity,
  ContractChargeColumnField,
  SortableChargeColumn,
  ContractChargeFilterKey,
  ContractStandardChargesUrlState
> {
  private readonly _contractId: string | null

  /**
   * Valid sortable columns (client-side sorting only)
   * Note: Backend no longer supports server-side sorting
   */
  static readonly SORT_COLUMNS = [
    'id',
    'code',
    'codeType',
    'description',
    'contractedRate',
    'estimatedAmount',
    'plan'
  ] as const

  /**
   * Checks if a given field is sortable (static version)
   * @param field - The field name to check
   * @returns True if the field is sortable
   */
  static isSortableField(
    field: string
  ): field is (typeof ContractChargesStore.SORT_COLUMNS)[number] {
    return ContractChargesStore.SORT_COLUMNS.includes(
      field as (typeof ContractChargesStore.SORT_COLUMNS)[number]
    )
  }

  /**
   * Processes column definitions to automatically set properties based on conventions:
   * - sortable: Set based on the sortable fields schema
   * - headerName: Auto-generated from field using translation key pattern
   *   routes.truePay.contractDetails.contractId.standardCharges.columns.{field}
   *
   * @param columnDefs - Array of column definitions
   * @param t - Translation function
   * @returns Processed column definitions with auto-generated properties
   */
  static processColumnDefinitions(
    columnDefs: ContractChargeColDef[],
    t: UseTypedI18n['t']
  ): ContractChargeColDef[] {
    return columnDefs.map(colDef => {
      const processed = { ...colDef }

      // Auto-set sortable unless explicitly false
      if (colDef.sortable !== false) {
        const fieldId = colDef.field || colDef.colId
        const isSortable = fieldId
          ? ContractChargesStore.isSortableField(fieldId)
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
   * Constructs a new ContractChargesStore instance for a specific contract
   */
  constructor(rootStore: RootStore, contractId: string | null = null) {
    const { t } = rootStore.i18nHelpers

    const config: BaseDataGridStoreConfig<
      ContractChargeEntity,
      ContractChargeFilterKey
    > = {
      gridName: 'contractCharges',
      defaultFilterVisibility: DEFAULT_FILTER_VISIBILITY,
      urlFilterPersistence: {
        filterKeyToUrlKey: {
          codeType: 'codeType',
          code: 'code'
        },
        sortUrlKey: 'sort',
        sortOrderUrlKey: 'sortOrder'
      },
      createColumnDefinitions: () => {
        // Column definitions will be created dynamically with translations
        // This is a placeholder that returns empty array
        // Actual columns are created in the component with translations
        return []
      },
      filterConfigs: ContractChargesStore._createFilterConfigs(rootStore),
      searchPlaceholder: t(
        'routes.truePay.contractDetails.contractId.standardCharges.search.placeholder'
      ),
      searchAriaLabel: t(
        'routes.truePay.contractDetails.contractId.standardCharges.search.ariaLabel'
      ),
      getRowId: params => params.data.id
    }

    super(rootStore, config)

    this._contractId = contractId
  }

  /**
   * Public Methods
   */

  /**
   * Fetches rows for the grid
   * Note: Backend now returns ALL charges without pagination/filtering/sorting
   * Client-side filtering and sorting should be handled by AG Grid
   */
  async fetchRows(
    startRow: number,
    pageSize: number
  ): Promise<{ rows: ContractChargeEntity[]; totalRows: number }> {
    if (!this._contractId) {
      throw new Error(
        'ContractChargesStore.fetchRows requires a contractId. Use AllStandardChargesStore for all charges.'
      )
    }

    // Fetch all charges from the backend (no pagination/filtering/sorting)
    const response =
      await this.environment.contractsRestService.getContractCharges({
        id: this._contractId
      })

    const responseEntity = new ContractChargeResponseEntity(response)

    // Return all rows - AG Grid will handle client-side pagination/filtering/sorting
    return {
      rows: responseEntity.charges,
      totalRows: responseEntity.totalCount
    }
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the contract ID this store is managing
   * Returns null for stores that manage charges across all contracts
   */
  get contractId(): string | null {
    return this._contractId
  }

  /**
   * Gets the list of sortable columns
   */
  get sortableColumns(): readonly (typeof ContractChargesStore.SORT_COLUMNS)[number][] {
    return ContractChargesStore.SORT_COLUMNS
  }

  /**
   * Private Methods
   */

  /**
   * Creates filter configurations for the contract charges grid
   */
  private static _createFilterConfigs(
    rootStore: RootStore
  ): DataGridFilterConfig<ContractChargeFilterKey>[] {
    const { t, tPlural } = rootStore.i18nHelpers
    const basePath =
      'routes.truePay.contractDetails.contractId.standardCharges.filters'

    return [
      {
        filterKey: 'codeType',
        lang: {
          placeholder: t(`${basePath}.codeType.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.codeType.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.codeType.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.codeType.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        staticOptions: ContractDomain.validators.CodeTypeEnumSchema.options.map(
          codeType => ({
            label: codeType,
            value: codeType
          })
        )
      },
      {
        filterKey: 'code',
        lang: {
          placeholder: t(`${basePath}.code.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.code.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.code.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.code.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        }
        // Note: fetchOptions removed - backend no longer provides filter options endpoint
        // Filter options will be derived from loaded data client-side by AG Grid
      }
      // Note: Backend now returns all charges without server-side filtering/sorting/pagination
      // All filtering, sorting, and pagination is handled client-side by AG Grid
    ]
  }

  /**
   * Static Methods
   */
}
