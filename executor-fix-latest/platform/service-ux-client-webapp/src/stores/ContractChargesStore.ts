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
  private readonly _contractId: string

  /**
   * Valid sortable columns derived from ContractChargeEntity
   * Uses the canonical list from the common library
   */
  static readonly SORT_COLUMNS =
    ContractDomain.validators.SortableChargeFieldEnumSchema.options

  /**
   * Checks if a given field is sortable (static version)
   * @param field - The field name to check
   * @returns True if the field is sortable
   */
  static isSortableField(
    field: string
  ): field is ContractDomain.SortableChargeFieldEnum {
    return ContractChargesStore.SORT_COLUMNS.includes(
      field as ContractDomain.SortableChargeFieldEnum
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

      // Auto-generate headerName from field if not explicitly set
      // Type-safe: only works with valid ContractChargeColumnField values
      if (!colDef.headerName && colDef.field) {
        const field = colDef.field
        processed.headerName = t(
          `routes.truePay.contractDetails.contractId.standardCharges.columns.${field}`
        )
      }

      return processed
    })
  }

  /**
   * Constructs a new ContractChargesStore instance for a specific contract
   */
  constructor(rootStore: RootStore, contractId: string) {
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
      filterConfigs: ContractChargesStore._createFilterConfigs(
        rootStore,
        contractId
      ),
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
   * Fetches rows for server-side row model using limit/offset pagination
   */
  async fetchRows(
    startRow: number,
    pageSize: number
  ): Promise<{ rows: ContractChargeEntity[]; totalRows: number }> {
    // Map AG Grid's sort model to API parameters
    let sort: ContractDomain.ContractChargeSort | undefined

    if (this.sortModel) {
      sort = {
        field: this.sortModel.colId,
        order: this.sortModel.sort
      }
    }

    // Apply legacy filters (codeType and code) if they are selected
    // Note: The merged API doesn't support the advanced chargeFilters yet
    const codeTypeFilter = this.selectedFilters.codeType?.[0]
    const codeFilter = this.selectedFilters.code?.[0]

    const response =
      await this.environment.contractsRestService.getContractCharges({
        id: this._contractId,
        paging: {
          type: 'limit-offset',
          limit: pageSize,
          offset: startRow
        },
        search: this.searchInput || undefined,
        sort,
        codeType: codeTypeFilter as ContractDomain.CodeTypeEnum | undefined,
        code: codeFilter
      })

    const responseEntity = new ContractChargeResponseEntity(response)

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
   */
  get contractId(): string {
    return this._contractId
  }

  /**
   * Gets the list of sortable columns
   */
  get sortableColumns(): readonly ContractDomain.SortableChargeFieldEnum[] {
    return ContractChargesStore.SORT_COLUMNS
  }

  /**
   * Private Methods
   */

  /**
   * Creates filter configurations for the contract charges grid
   */
  private static _createFilterConfigs(
    rootStore: RootStore,
    contractId: string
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
        },
        fetchOptions: async (searchTerm: string) => {
          try {
            const response =
              await rootStore.environment.contractsRestService.getContractChargeFilterOptions(
                {
                  id: contractId,
                  field: 'code',
                  search: searchTerm,
                  limit: 50
                }
              )
            return response.options.map(option => ({
              label: option,
              value: option
            }))
          } catch (error) {
            rootStore.environment.logger.error(
              'Error fetching code filter options:',
              error
            )
            return []
          }
        }
      }
      // TODO: Add back additional filters when API supports them
      // The merged API from feature/truepay-mw-api-modifications only supports
      // code and codeType filters. Additional filters (contractedRate, estimatedAmount,
      // plan, description) can be added once the API is updated to support them.
    ]
  }

  /**
   * Static Methods
   */
}
